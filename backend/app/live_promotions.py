"""CON-16 owner promotion rules; no redemption execution or public lookup."""
from __future__ import annotations

import base64
import binascii
import json
import re
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from psycopg.errors import UniqueViolation
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, ValidationInfo

from .staff_identity import StaffPrincipal
from .staff_memberships import (
    MAX_VERSION, OWNER_ONLY, MembershipError, _lock_restaurant,
    invalid, not_found, require_read_committed, require_role, unavailable,
)

MAX_INT = 2147483647
_COLUMNS = "id, restaurant_id, version, code, starts_at, ends_at, min_subtotal_minor, percent_bps, max_discount_minor, max_redemptions, consumed, active"
_RULES = ("code", "starts_at", "ends_at", "min_subtotal_minor", "percent_bps", "max_discount_minor", "max_redemptions", "active")
_UTC = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?(?:Z|\+00:00)\Z")


def _code(value: str) -> str:
    # Reject Unicode before uppercasing (e.g. ß -> SS).
    if not re.fullmatch(r"[A-Za-z0-9-]{3,32}", value, re.ASCII):
        raise ValueError("ASCII promotion code required")
    return value.upper()


def _utc(value: str) -> datetime:
    if not _UTC.fullmatch(value):
        raise ValueError("UTC ISO timestamp required")
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _id(value: str) -> str:
    if str(UUID(value)) != value:
        raise ValueError("canonical UUID required")
    return value


class OfferUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    expected_version: int = Field(ge=0, le=MAX_VERSION)
    code: str = Field(min_length=3, max_length=32)
    starts_at: str
    ends_at: str
    min_subtotal_minor: int = Field(ge=0, le=MAX_INT)
    percent_bps: int = Field(ge=1, le=10000)
    max_discount_minor: int = Field(ge=1, le=MAX_INT)
    max_redemptions: int = Field(ge=1, le=MAX_INT)
    active: bool

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return _code(value)

    @field_validator("starts_at", "ends_at")
    @classmethod
    def validate_time(cls, value: str, info: ValidationInfo) -> str:
        stamp = _utc(value)
        if info.field_name == "ends_at" and "starts_at" in info.data and stamp <= _utc(info.data["starts_at"]):
            raise ValueError("end must be after start")
        return stamp.isoformat()


class Offer(OfferUpdate):
    # Response excludes the mutation's expected_version field.
    expected_version: int = Field(default=0, exclude=True)
    id: str
    restaurant_id: str
    version: int = Field(ge=1, le=MAX_VERSION)
    consumed: int = Field(ge=0, le=MAX_INT)

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _id(value)


class Offers(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    offers: list[Offer]
    next_cursor: str | None


def _offer(row: dict[str, Any]) -> Offer:
    try:
        # Always emit UTC independent of database session timezone.
        parsed = Offer.model_validate({**row, "id": str(row["id"]),
            "starts_at": row["starts_at"].astimezone(timezone.utc).isoformat(),
            "ends_at": row["ends_at"].astimezone(timezone.utc).isoformat()})
        if parsed.consumed > parsed.max_redemptions or parsed.code != row["code"]:
            raise ValueError("invalid stored offer")
        return parsed
    except (ValidationError, ValueError, OverflowError):
        raise unavailable() from None


def _offer_id(value: str) -> str:
    try:
        return _id(value)
    except (ValueError, TypeError, AttributeError):
        raise invalid(["id"]) from None


def _authorize(conn: Any, principal: StaffPrincipal, rid: str, *, write: bool) -> None:
    require_read_committed(conn)
    require_role(conn, principal, rid, OWNER_ONLY)
    _lock_restaurant(conn, rid, write=write)
    require_role(conn, principal, rid, OWNER_ONLY)


def _encode_cursor(rid: str, offer: Offer) -> str:
    data = json.dumps([rid, offer.starts_at, offer.id], ensure_ascii=True, separators=(",", ":"))
    return base64.urlsafe_b64encode(data.encode()).decode().rstrip("=")


def _decode_cursor(rid: str, cursor: str) -> tuple[datetime, str]:
    try:
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,2048}", cursor):
            raise ValueError
        raw = base64.b64decode(cursor + "=" * (-len(cursor) % 4), altchars=b"-_", validate=True)
        values = json.loads(raw)
        if not isinstance(values, list) or len(values) != 3 or not all(isinstance(v, str) for v in values) or values[0] != rid:
            raise ValueError
        return _utc(values[1]), _id(values[2])
    except (ValueError, TypeError, UnicodeError, binascii.Error, RecursionError):
        raise invalid(["cursor"]) from None


def list_offers(conn: Any, principal: StaffPrincipal, rid: str, limit: int, cursor: str | None) -> Offers:
    with conn.transaction():
        _authorize(conn, principal, rid, write=False)
        if type(limit) is not int or not 1 <= limit <= 100:
            raise invalid(["limit"])
        params: tuple = (rid,)
        predicate = ""
        if cursor is not None:
            stamp, oid = _decode_cursor(rid, cursor)
            predicate = " AND (starts_at < %s OR (starts_at = %s AND id > %s))"
            params += (stamp, stamp, oid)
        rows = conn.execute(
            f"SELECT {_COLUMNS} FROM live_offers WHERE restaurant_id = %s{predicate} ORDER BY starts_at DESC, id ASC LIMIT %s",
            (*params, limit + 1)).fetchall()
        offers = [_offer(row) for row in rows[:limit]]
        return Offers(offers=offers, next_cursor=_encode_cursor(rid, offers[-1]) if len(rows) > limit else None)


def get_offer(conn: Any, principal: StaffPrincipal, rid: str, offer_id: str) -> Offer:
    with conn.transaction():
        _authorize(conn, principal, rid, write=False)
        row = conn.execute(f"SELECT {_COLUMNS} FROM live_offers WHERE restaurant_id = %s AND id = %s",
                           (rid, _offer_id(offer_id))).fetchone()
        if row is None:
            raise not_found()
        return _offer(row)


def _conflict() -> MembershipError:
    return MembershipError(409, "version_conflict", "Changed since review", ["expected_version"])


def put_offer(conn: Any, principal: StaffPrincipal, rid: str, offer_id: str, change: OfferUpdate) -> tuple[Offer, bool]:
    try:
        with conn.transaction():
            _authorize(conn, principal, rid, write=True)
            offer_id = _offer_id(offer_id)
            row = conn.execute(f"SELECT {_COLUMNS} FROM live_offers WHERE restaurant_id = %s AND id = %s FOR UPDATE",
                               (rid, offer_id)).fetchone()
            values = tuple(getattr(change, key) for key in _RULES)
            created = row is None
            if created:
                if change.expected_version != 0:
                    raise not_found()
                row = conn.execute(f"""INSERT INTO live_offers (restaurant_id, id, code, starts_at, ends_at,
                    min_subtotal_minor, percent_bps, max_discount_minor, max_redemptions, active)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING {_COLUMNS}""",
                    (rid, offer_id, *values)).fetchone()
            else:
                before = _offer(row)
                if before.version != change.expected_version:
                    raise _conflict()
                if change.max_redemptions < before.consumed:
                    raise invalid(["max_redemptions"])
                if all(getattr(before, key) == getattr(change, key) for key in _RULES):
                    return before, False
                if before.version == MAX_VERSION:
                    raise _conflict()
                row = conn.execute(f"""UPDATE live_offers SET code=%s, starts_at=%s, ends_at=%s,
                    min_subtotal_minor=%s, percent_bps=%s, max_discount_minor=%s, max_redemptions=%s, active=%s,
                    version=version+1 WHERE restaurant_id=%s AND id=%s AND version=%s RETURNING {_COLUMNS}""",
                    (*values, rid, offer_id, change.expected_version)).fetchone()
                if row is None:
                    raise _conflict()
            result = _offer(row)
            conn.execute("INSERT INTO live_offer_audit (restaurant_id, offer_id, version, actor) VALUES (%s,%s,%s,%s)",
                         (rid, offer_id, result.version, principal.sub))
            return result, created
    except UniqueViolation as exc:
        if exc.diag.constraint_name == "live_offers_restaurant_id_code_key":
            raise MembershipError(409, "code_conflict", "Promotion code already exists", ["code"]) from None
        if exc.diag.constraint_name == "live_offers_pkey":
            raise _conflict() from None
        raise unavailable() from None
