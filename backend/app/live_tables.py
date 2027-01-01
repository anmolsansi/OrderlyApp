"""CON-12 table administration and context validation, never guest/staff authority."""
from __future__ import annotations

import unicodedata
from typing import Any
from urllib.parse import quote, urlencode
from uuid import UUID

from psycopg.errors import UniqueViolation
from psycopg.pq import TransactionStatus
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from .staff_identity import StaffPrincipal
from .staff_memberships import (
    MAX_VERSION, OWNER_ONLY, MembershipError, _lock_restaurant,
    invalid, not_found, require_read_committed, require_role, unavailable,
)

_COLUMNS = "id, restaurant_id, label, active, version"


def _canonical_id(value: str) -> str:
    try:
        if str(UUID(value)) == value:
            return value
    except (ValueError, TypeError, AttributeError):
        pass
    raise ValueError("canonical UUID required")


def _display_label(value: str) -> str:
    # Reject controls instead of silently incorporating them into an owner label.
    if not value.isprintable():
        raise ValueError("printable label required")
    result = " ".join(unicodedata.normalize("NFC", value).split())
    if not 1 <= len(result) <= 30:
        raise ValueError("label must have 1–30 characters")
    return result


def _label_key(value: str) -> str:
    # Compare canonical Unicode, collapsed spaces and case without rewriting case
    # in the displayed label. All CON-12 writers serialize on the tenant parent.
    return unicodedata.normalize("NFC", _display_label(value).casefold())


class TableUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    expected_version: int = Field(ge=0, le=MAX_VERSION)
    label: str = Field(min_length=1, max_length=30)
    active: bool

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str) -> str:
        return _display_label(value)


class Table(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    id: str
    restaurant_id: str
    label: str = Field(min_length=1, max_length=30)
    active: bool
    version: int = Field(ge=1, le=MAX_VERSION)
    url: str

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        return _canonical_id(value)


class Tables(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    tables: list[Table]


def _share_url(rid: str, table_id: str) -> str:
    # A dot-only path segment is normalized by browsers even when percent encoded.
    if rid in (".", ".."):
        raise unavailable()
    return f"/r/{quote(rid, safe='')}?{urlencode({'table': table_id})}"


def _table(row: dict[str, Any]) -> Table:
    try:
        return Table.model_validate({
            **row, "id": str(row["id"]),
            "url": _share_url(row["restaurant_id"], str(row["id"])),
        })
    except (ValidationError, UnicodeError):
        raise unavailable() from None


def _authorize(conn: Any, principal: StaffPrincipal, rid: str, *, write: bool) -> None:
    require_read_committed(conn)
    require_role(conn, principal, rid, OWNER_ONLY)
    _lock_restaurant(conn, rid, write=write)
    # Membership writers use this same parent lock; no stale authorization.
    require_role(conn, principal, rid, OWNER_ONLY)


def _table_id(table_id: str) -> str:
    try:
        return _canonical_id(table_id)
    except ValueError:
        raise invalid(["table_id"]) from None


def list_tables(conn: Any, principal: StaffPrincipal, rid: str) -> Tables:
    with conn.transaction():
        _authorize(conn, principal, rid, write=False)
        rows = conn.execute(
            f"SELECT {_COLUMNS} FROM live_tables WHERE restaurant_id = %s ORDER BY label, id",
            (rid,),
        ).fetchall()
        return Tables(tables=[_table(row) for row in rows])


def get_table(conn: Any, principal: StaffPrincipal, rid: str, table_id: str) -> Table:
    with conn.transaction():
        _authorize(conn, principal, rid, write=False)
        row = conn.execute(
            f"SELECT {_COLUMNS} FROM live_tables WHERE restaurant_id = %s AND id = %s",
            (rid, _table_id(table_id)),
        ).fetchone()
        if row is None:
            raise not_found()
        return _table(row)


def _version_conflict() -> MembershipError:
    return MembershipError(409, "version_conflict", "Changed since review", ["expected_version"])


def _label_conflict() -> MembershipError:
    return MembershipError(409, "label_conflict", "Table label already exists", ["label"])


def put_table(conn: Any, principal: StaffPrincipal, rid: str, table_id: str,
              change: TableUpdate) -> tuple[Table, bool]:
    """Versioned create/update. IDs and labels are unique within a restaurant."""
    try:
        with conn.transaction():
            _authorize(conn, principal, rid, write=True)
            table_id = _table_id(table_id)
            # Check the actual target before checking labels; a foreign UUID
            # never resolves outside the tenant's composite key.
            row = conn.execute(
                f"SELECT {_COLUMNS} FROM live_tables WHERE restaurant_id = %s AND id = %s FOR UPDATE",
                (rid, table_id),
            ).fetchone()
            if row is None:
                if change.expected_version != 0:
                    raise not_found()
            else:
                if row["version"] != change.expected_version:
                    raise _version_conflict()
                if row["label"] == change.label and row["active"] == change.active:
                    return _table(row), False
                if row["version"] == MAX_VERSION:
                    raise _version_conflict()
            candidate_key = _label_key(change.label)
            labels = conn.execute(
                "SELECT label FROM live_tables WHERE restaurant_id = %s AND id <> %s",
                (rid, table_id),
            ).fetchall()
            try:
                if any(_label_key(other["label"]) == candidate_key for other in labels):
                    raise _label_conflict()
            except ValueError:
                # A corrupt pre-existing label is not safe to compare.
                raise unavailable() from None
            created = row is None
            if created:
                row = conn.execute(
                    f"""INSERT INTO live_tables (restaurant_id, id, label, active)
                        VALUES (%s, %s, %s, %s) RETURNING {_COLUMNS}""",
                    (rid, table_id, change.label, change.active),
                ).fetchone()
            else:
                row = conn.execute(
                    f"""UPDATE live_tables SET label = %s, active = %s, version = version + 1
                        WHERE restaurant_id = %s AND id = %s AND version = %s
                        RETURNING {_COLUMNS}""",
                    (change.label, change.active, rid, table_id, change.expected_version),
                ).fetchone()
                if row is None:
                    raise _version_conflict()
            return _table(row), created
    except UniqueViolation as exc:
        # Roll back before mapping a DB uniqueness failure; do not leak SQL detail.
        if exc.diag.constraint_name == "live_tables_restaurant_id_label_key":
            raise _label_conflict() from None
        if exc.diag.constraint_name == "live_tables_pkey":
            raise _version_conflict() from None
        raise unavailable() from None


def require_active_table(conn: Any, rid: str, table_id: str) -> None:
    """CON-12 context-only predicate for future quote/checkout transactions.

    The caller must already own its guest/cart/order authorization and transaction.
    If it also locks the restaurant parent, acquire that lock before this predicate
    to preserve the parent-before-table writer lock order. A shared row lock
    prevents deactivation before that transaction completes.
    No guest, order, or membership data is read or returned.
    """
    if conn.info.transaction_status != TransactionStatus.INTRANS:
        raise unavailable()
    require_read_committed(conn)
    try:
        canonical = _canonical_id(table_id)
    except ValueError:
        raise MembershipError(422, "table_invalid", "Table is unavailable", ["table_id"]) from None
    row = conn.execute(
        "SELECT 1 FROM live_tables WHERE restaurant_id = %s AND id = %s AND active FOR SHARE",
        (rid, canonical),
    ).fetchone()
    if row is None:
        raise MembershipError(422, "table_invalid", "Table is unavailable", ["table_id"])
