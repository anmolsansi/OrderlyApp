"""CON-13 public live catalog. No mock fallback, table context or staff authority."""
from __future__ import annotations

import json
import os
import re
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from .identity import IdentityError, load_identity_settings, token_hash, token_nonce_from_signed_token
from .live_menu import LiveMenuItem
from .live_settings import SettingsFields, within_ordering_hours
from .staff_memberships import MAX_VERSION, not_found, unavailable

DISCOVERY_ENV = "ORDERLY_LIVE_DISCOVERABLE_RESTAURANTS"
_RID = re.compile(r"[A-Za-z0-9._~-]{1,100}", re.ASCII)


def valid_rid(value: str) -> bool:
    return bool(_RID.fullmatch(value)) and value not in {".", ".."}


def discoverable_restaurants() -> frozenset[str]:
    """Operator-owned JSON array of exact IDs; absent/empty means public discovery denied."""
    raw = os.getenv(DISCOVERY_ENV)
    if not raw:
        return frozenset()
    try:
        ids = json.loads(raw)
        if not isinstance(ids, list) or any(type(rid) is not str or not valid_rid(rid) for rid in ids):
            raise ValueError
        if len(set(ids)) != len(ids):
            raise ValueError
    except (ValueError, RecursionError):
        raise unavailable() from None
    return frozenset(ids)


class PublicRestaurant(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    id: str
    name: str
    brand_label: str
    is_open: bool
    ordering_enabled: bool
    timezone: Literal["Asia/Kolkata"]


class LiveCatalog(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    schema_version: Literal[1]
    restaurant: PublicRestaurant
    catalog_version: int = Field(ge=1, le=MAX_VERSION)
    items: list[LiveMenuItem]

    @field_validator("schema_version", mode="before")
    @classmethod
    def strict_version(cls, value):
        if type(value) is not int or value != 1:
            raise ValueError("schema_version must be integer 1")
        return value

    def require_restaurant(self, rid: str) -> LiveCatalog:
        if self.restaurant.id != rid:
            raise not_found()
        return self


def _owned_demo(conn: Any, owner_id: str | None, token: str | None, now: datetime) -> bool:
    """Verify existing signed guest identity within the same read-only snapshot.

    Invalid/missing/foreign sessions must not disclose whether a demo exists.
    A verifier configuration or database failure is not a valid discovery denial.
    """
    if not owner_id or not token or len(token) > 512:
        return False
    try:
        settings = load_identity_settings()
        nonce, expires_at = token_nonce_from_signed_token(token, settings.secret, now=now)
    except IdentityError as exc:
        if exc.status_code == 401:
            return False
        raise unavailable() from None
    except (ValueError, TypeError, UnicodeError):
        return False
    guest = conn.execute(
        """SELECT expires_at FROM public.guest_sessions
           WHERE id = %s AND token_hash = %s AND revoked_at IS NULL AND expires_at > %s""",
        (owner_id, token_hash(nonce), now),
    ).fetchone()
    return bool(guest and abs((guest["expires_at"] - expires_at).total_seconds()) <= 1)


def read_catalog(conn: Any, rid: str, *, discoverable: frozenset[str],
                 guest_token: str | None, now: datetime) -> LiveCatalog:
    """Called inside a bounded read-only REPEATABLE READ transaction."""
    if not valid_rid(rid):
        raise not_found()
    row = conn.execute(
        """SELECT r.id, r.name, r.is_open, l.brand_label, l.timezone, l.hours,
                  l.ordering_enabled, l.catalog_version, l.synthetic, l.demo_owner_id
           FROM public.live_restaurants l JOIN public.restaurants r ON r.id = l.restaurant_id
           WHERE l.restaurant_id = %s""",
        (rid,),
    ).fetchone()
    if row is None:
        raise not_found()
    if row["synthetic"]:
        if not _owned_demo(conn, row["demo_owner_id"], guest_token, now):
            raise not_found()
    elif rid not in discoverable:
        raise not_found()

    try:
        settings = SettingsFields.model_validate({key: row[key] for key in (
            "name", "brand_label", "timezone", "hours", "is_open",
        )})
        restaurant = PublicRestaurant(
            id=row["id"], name=settings.name, brand_label=settings.brand_label,
            timezone=settings.timezone, is_open=within_ordering_hours(settings, now),
            ordering_enabled=row["ordering_enabled"],
        )
        # No availability filter: reconciliation needs all items, including sold-out rows.
        items = conn.execute(
            """SELECT id, name, description, price_cents, image_emoji, popular, available, modifier_groups
               FROM public.live_menu_items WHERE restaurant_id = %s ORDER BY id ASC""",
            (rid,),
        ).fetchall()
        return LiveCatalog(
            schema_version=1, restaurant=restaurant, catalog_version=row["catalog_version"],
            items=[LiveMenuItem.model_validate({**item, "id": str(item["id"])}) for item in items],
        ).require_restaurant(rid)
    except (ValidationError, ValueError):
        raise unavailable() from None
