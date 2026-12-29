"""CON-10 / W7-C/D live menu management: strict INR paise, tenant-locked versioned writes."""
from __future__ import annotations

from typing import Any, Literal, Optional
from uuid import UUID

from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator

from .staff_identity import StaffPrincipal
from .staff_memberships import (
    MAX_VERSION, OWNER_ONLY, MembershipError, _lock_restaurant,
    invalid, not_found, require_read_committed, require_role, unavailable,
)

MAX_PRICE_MINOR = 2_147_483_647
MAX_CATALOG_ID_LEN = 100
MAX_NAME_LEN = 120
MAX_DESCRIPTION_LEN = 1000
MAX_EMOJI_LEN = 16
MAX_MODIFIER_GROUPS = 20
MAX_MODIFIER_OPTIONS = 30
MENU_READ_ROLES = frozenset({"owner", "order_staff"})
AVAILABILITY_ROLES = frozenset({"owner", "order_staff"})
_ITEM_COLUMNS = "id, name, description, price_cents, image_emoji, popular, available, modifier_groups"


def _require_nonblank_printable(value: str, label: str) -> str:
    if not value.strip() or not value.isprintable():
        raise ValueError(f"nonblank printable {label} required")
    return value


def _reject_control_chars(value: str, *, allow_newlines: bool = False) -> str:
    for ch in value:
        code = ord(ch)
        if code == 127 or 128 <= code <= 159 or (code < 32 and not (allow_newlines and ch in ("\n", "\r", "\t"))):
            raise ValueError("control characters are not permitted")
    return value


def _canonical_uuid(value: str) -> str:
    try:
        parsed = UUID(value)
    except (ValueError, TypeError, AttributeError):
        raise ValueError("canonical UUID required") from None
    if str(parsed) != value:
        raise ValueError("canonical lowercase UUID required")
    return value


class LiveModifierOption(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    id: str = Field(min_length=1, max_length=MAX_CATALOG_ID_LEN)
    name: str = Field(min_length=1, max_length=MAX_NAME_LEN)
    price_delta_cents: int = Field(ge=0, le=MAX_PRICE_MINOR)
    available: bool

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _require_nonblank_printable(value, "option id")

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _require_nonblank_printable(value, "option name")


class LiveModifierGroup(BaseModel):
    """Strict modifier rules matching ModifierGroup DTO without silent normalization."""

    model_config = ConfigDict(extra="forbid", strict=True)

    id: str = Field(min_length=1, max_length=MAX_CATALOG_ID_LEN)
    name: str = Field(min_length=1, max_length=MAX_NAME_LEN)
    type: Literal["single", "multiple"]
    required: bool
    min_selected: int = Field(ge=0)
    max_selected: int = Field(ge=1)
    default_option_id: Optional[str]
    options: list[LiveModifierOption] = Field(min_length=1, max_length=MAX_MODIFIER_OPTIONS)

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _require_nonblank_printable(value, "group id")

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _require_nonblank_printable(value, "group name")

    @model_validator(mode="after")
    def validate_group_rules(self) -> "LiveModifierGroup":
        option_by_id: dict[str, LiveModifierOption] = {}
        for opt in self.options:
            if opt.id in option_by_id:
                raise ValueError("duplicate modifier option id")
            option_by_id[opt.id] = opt

        available_count = sum(1 for opt in self.options if opt.available)
        if self.type == "single":
            if self.min_selected > 1 or self.max_selected != 1:
                raise ValueError("single-choice group requires min_selected in 0..1 and max_selected=1")
            if self.required and self.min_selected != 1:
                raise ValueError("required single-choice group requires min_selected=1")
            if self.min_selected > available_count:
                raise ValueError("not enough available options for min_selected")
            if self.default_option_id is not None:
                default = option_by_id.get(self.default_option_id)
                if default is None or not default.available:
                    raise ValueError("default_option_id must reference an available option")
        else:
            if self.default_option_id is not None:
                raise ValueError("multiple-choice group cannot set default_option_id")
            if self.min_selected > self.max_selected or self.max_selected > len(self.options):
                raise ValueError("invalid multiple-choice selection bounds")
            if self.required and self.min_selected < 1:
                raise ValueError("required multiple-choice group requires min_selected>=1")
            if self.min_selected > available_count:
                raise ValueError("not enough available options for min_selected")
        return self


class LiveMenuItemFields(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    name: str = Field(min_length=1, max_length=MAX_NAME_LEN)
    description: str = Field(max_length=MAX_DESCRIPTION_LEN)
    price_cents: int = Field(ge=0, le=MAX_PRICE_MINOR)
    image_emoji: str = Field(max_length=MAX_EMOJI_LEN)
    popular: bool
    available: bool
    modifier_groups: list[LiveModifierGroup] = Field(max_length=MAX_MODIFIER_GROUPS)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _require_nonblank_printable(value, "item name")

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        return _reject_control_chars(value, allow_newlines=True)

    @field_validator("image_emoji")
    @classmethod
    def validate_emoji(cls, value: str) -> str:
        # Allow multi-codepoint emoji ZWJ sequences; reject ASCII control characters.
        return _reject_control_chars(value, allow_newlines=False)

    @field_validator("modifier_groups")
    @classmethod
    def validate_unique_groups(cls, value: list[LiveModifierGroup]) -> list[LiveModifierGroup]:
        seen: set[str] = set()
        for group in value:
            if group.id in seen:
                raise ValueError("duplicate modifier group id")
            seen.add(group.id)
        return value


class LiveMenuItem(LiveMenuItemFields):
    """CON-10 output DTO; opaque string ID preserves synthetic fixture compatibility."""

    id: str = Field(min_length=1, max_length=MAX_CATALOG_ID_LEN)


class LiveMenuItemInput(LiveMenuItemFields):
    """Write DTO requiring a canonical lowercase UUID for new/edited live items."""

    id: str = Field(min_length=36, max_length=36)

    @field_validator("id")
    @classmethod
    def validate_item_uuid(cls, value: str) -> str:
        return _canonical_uuid(value)


class MenuItemUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    expected_catalog_version: int = Field(ge=1, le=MAX_VERSION)
    item: LiveMenuItemInput


class AvailabilityUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    expected_catalog_version: int = Field(ge=1, le=MAX_VERSION)
    available: bool


class Menu(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    restaurant_id: str
    catalog_version: int = Field(ge=1, le=MAX_VERSION)
    items: list[LiveMenuItem]


def _validate_item_id_param(item_id: str) -> str:
    try:
        return _canonical_uuid(item_id)
    except ValueError:
        raise invalid(["item_id"]) from None


def _version_conflict() -> MembershipError:
    return MembershipError(409, "version_conflict", "Changed since review", ["expected_catalog_version"])


def _read_catalog_version(conn: Any, rid: str) -> int:
    row = conn.execute(
        "SELECT catalog_version FROM live_restaurants WHERE restaurant_id = %s AND NOT synthetic",
        (rid,),
    ).fetchone()
    if row is None:
        raise not_found()
    version = row["catalog_version"]
    if type(version) is not int or not 1 <= version <= MAX_VERSION:
        raise unavailable()
    return version


def _row_to_item(row: dict[str, Any]) -> LiveMenuItem:
    try:
        return LiveMenuItem.model_validate({**row, "id": str(row["id"])})
    except ValidationError:
        raise unavailable() from None


def _read_menu(conn: Any, rid: str) -> Menu:
    catalog_version = _read_catalog_version(conn, rid)
    rows = conn.execute(
        f"SELECT {_ITEM_COLUMNS} FROM live_menu_items WHERE restaurant_id = %s ORDER BY id ASC",
        (rid,),
    ).fetchall()
    return Menu(
        restaurant_id=rid,
        catalog_version=catalog_version,
        items=[_row_to_item(row) for row in rows],
    )


def _authorize_and_lock(
    conn: Any,
    principal: StaffPrincipal,
    rid: str,
    allowed: frozenset[str],
    *,
    write: bool,
) -> None:
    require_read_committed(conn)
    require_role(conn, principal, rid, allowed)
    _lock_restaurant(conn, rid, write=write)
    require_role(conn, principal, rid, allowed)


def get_menu(conn: Any, principal: StaffPrincipal, rid: str) -> Menu:
    with conn.transaction():
        _authorize_and_lock(conn, principal, rid, MENU_READ_ROLES, write=False)
        return _read_menu(conn, rid)


def _advance_catalog_version(conn: Any, rid: str, current_version: int) -> None:
    if current_version == MAX_VERSION:
        raise _version_conflict()
    updated = conn.execute(
        """UPDATE live_restaurants
           SET catalog_version = catalog_version + 1, updated_at = now()
           WHERE restaurant_id = %s AND catalog_version = %s AND NOT synthetic
           RETURNING catalog_version""",
        (rid, current_version),
    ).fetchone()
    if updated is None:
        raise _version_conflict()


def put_menu_item(
    conn: Any,
    principal: StaffPrincipal,
    rid: str,
    item_id: str,
    change: MenuItemUpdate,
) -> tuple[Menu, bool]:
    """Create or replace one tenant-scoped menu item; returns (Menu, created)."""
    with conn.transaction():
        _authorize_and_lock(conn, principal, rid, OWNER_ONLY, write=True)
        canonical_id = _validate_item_id_param(item_id)
        if change.item.id != canonical_id:
            raise invalid(["item.id"])

        current_version = _read_catalog_version(conn, rid)
        if change.expected_catalog_version != current_version:
            raise _version_conflict()

        existing_row = conn.execute(
            f"SELECT {_ITEM_COLUMNS} FROM live_menu_items WHERE restaurant_id = %s AND id = %s FOR UPDATE",
            (rid, canonical_id),
        ).fetchone()

        proposed_fields = change.item.model_dump(exclude={"id"})
        if existing_row is not None:
            current_item = _row_to_item(existing_row)
            if current_item.model_dump(exclude={"id"}) == proposed_fields:
                return _read_menu(conn, rid), False
            if current_version == MAX_VERSION:
                raise _version_conflict()
            conn.execute(
                """UPDATE live_menu_items
                   SET name = %s, description = %s, price_cents = %s, image_emoji = %s,
                       popular = %s, available = %s, modifier_groups = %s, updated_at = now()
                   WHERE restaurant_id = %s AND id = %s""",
                (
                    proposed_fields["name"],
                    proposed_fields["description"],
                    proposed_fields["price_cents"],
                    proposed_fields["image_emoji"],
                    proposed_fields["popular"],
                    proposed_fields["available"],
                    Jsonb(proposed_fields["modifier_groups"]),
                    rid,
                    canonical_id,
                ),
            )
            _advance_catalog_version(conn, rid, current_version)
            return _read_menu(conn, rid), False

        if current_version == MAX_VERSION:
            raise _version_conflict()
        # Global UUID collision across tenants returns 404 without cross-tenant lookup.
        inserted = conn.execute(
            """INSERT INTO live_menu_items
               (id, restaurant_id, name, description, price_cents, image_emoji, popular, available, modifier_groups)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (id) DO NOTHING
               RETURNING id""",
            (
                canonical_id,
                rid,
                proposed_fields["name"],
                proposed_fields["description"],
                proposed_fields["price_cents"],
                proposed_fields["image_emoji"],
                proposed_fields["popular"],
                proposed_fields["available"],
                Jsonb(proposed_fields["modifier_groups"]),
            ),
        ).fetchone()
        if inserted is None:
            raise not_found()
        _advance_catalog_version(conn, rid, current_version)
        return _read_menu(conn, rid), True


def put_item_availability(
    conn: Any,
    principal: StaffPrincipal,
    rid: str,
    item_id: str,
    change: AvailabilityUpdate,
) -> Menu:
    """Toggle availability only for owner/order_staff; price and modifiers remain immutable."""
    with conn.transaction():
        _authorize_and_lock(conn, principal, rid, AVAILABILITY_ROLES, write=True)
        canonical_id = _validate_item_id_param(item_id)

        current_version = _read_catalog_version(conn, rid)
        if change.expected_catalog_version != current_version:
            raise _version_conflict()

        existing_row = conn.execute(
            f"SELECT {_ITEM_COLUMNS} FROM live_menu_items WHERE restaurant_id = %s AND id = %s FOR UPDATE",
            (rid, canonical_id),
        ).fetchone()
        if existing_row is None:
            raise not_found()

        current_item = _row_to_item(existing_row)
        if current_item.available == change.available:
            return _read_menu(conn, rid)

        _advance_catalog_version(conn, rid, current_version)
        conn.execute(
            """UPDATE live_menu_items
               SET available = %s, updated_at = now()
               WHERE restaurant_id = %s AND id = %s""",
            (change.available, rid, canonical_id),
        )
        return _read_menu(conn, rid)
