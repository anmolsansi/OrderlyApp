"""Read-only hosted migration ledger preflight for #99 / OPE-359.

Never writes to the database: the PostgreSQL session is opened with
``default_transaction_read_only=on`` and ``statement_timeout``. Never prints or
persists connection strings, credentials, or personal data; only sanitized
metadata, ledger versions/checksums, and aggregate row counts are emitted.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sys
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from migrate import migration_checksum, validated_migrations  # noqa: E402

COUNT_TABLES = (
    "restaurants",
    "menu_items",
    "guest_sessions",
    "guest_carts",
    "guest_orders",
    "order_idempotency",
    "live_restaurants",
    "live_memberships",
)


def expected_migrations() -> dict[str, str]:
    return {path.name: migration_checksum(path) for path in validated_migrations()}


def compare_ledger(
    expected: dict[str, str], applied: dict[str, str | None]
) -> dict[str, Any]:
    missing = sorted(version for version in expected if version not in applied)
    extra = sorted(version for version in applied if version not in expected)
    null_checksum = sorted(
        version for version in expected if version in applied and applied[version] is None
    )
    drift = sorted(
        version
        for version in expected
        if version in applied
        and applied[version] is not None
        and applied[version] != expected[version]
    )
    return {
        "missing": missing,
        "extra": extra,
        "null_checksum": null_checksum,
        "drift": drift,
        "ready": not (missing or extra or null_checksum or drift),
    }


def ledger_query_for_columns(columns: list[str]) -> str:
    if "checksum_sha256" in columns and "applied_at" in columns:
        return "SELECT version, checksum_sha256, applied_at FROM public.schema_migrations ORDER BY version"
    if "checksum_sha256" in columns:
        return "SELECT version, checksum_sha256 FROM public.schema_migrations ORDER BY version"
    if "applied_at" in columns:
        return "SELECT version, applied_at FROM public.schema_migrations ORDER BY version"
    return "SELECT version FROM public.schema_migrations ORDER BY version"


def collect_readonly_snapshot(url: str, expected: dict[str, str]) -> dict[str, Any]:
    import psycopg
    from psycopg.rows import dict_row

    options = "-c default_transaction_read_only=on -c statement_timeout=10000"
    with psycopg.connect(url, row_factory=dict_row, options=options) as conn:
        with conn.transaction():
            identity = conn.execute(
                """
                SELECT current_database() AS database,
                       current_user AS role,
                       version() AS server_version,
                       pg_is_in_recovery() AS is_replica,
                       (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser,
                       (SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user) AS can_create_db,
                       (SELECT rolcreaterole FROM pg_roles WHERE rolname = current_user) AS can_create_role,
                       (SELECT to_regclass('public.schema_migrations') IS NOT NULL) AS has_ledger
                """
            ).fetchone()
            applied: dict[str, str | None] = {}
            applied_at: dict[str, str] = {}
            ledger_columns: list[str] = []
            if identity["has_ledger"]:
                ledger_columns = [
                    row["column_name"]
                    for row in conn.execute(
                        """
                        SELECT column_name FROM information_schema.columns
                        WHERE table_schema = 'public' AND table_name = 'schema_migrations'
                        ORDER BY ordinal_position
                        """
                    ).fetchall()
                ]
                ledger_query = ledger_query_for_columns(ledger_columns)
                for row in conn.execute(ledger_query).fetchall():
                    applied[row["version"]] = row.get("checksum_sha256")
                    value = row.get("applied_at")
                    applied_at[row["version"]] = value.isoformat() if value is not None else ""

            counts: dict[str, int | None] = {}
            for table in COUNT_TABLES:
                exists = conn.execute(
                    "SELECT to_regclass(%s) IS NOT NULL AS exists", (f"public.{table}",)
                ).fetchone()["exists"]
                counts[table] = (
                    int(conn.execute(f'SELECT count(*) AS n FROM public."{table}"').fetchone()["n"])
                    if exists
                    else None
                )

    comparison = compare_ledger(expected, applied)
    return {
        "schema_version": 1,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "read_only_enforced": True,
        "identity": dict(identity),
        "schema_migrations_columns": ledger_columns,
        "expected_migrations": expected,
        "applied_migrations": applied,
        "applied_at": applied_at,
        "comparison": comparison,
        "table_counts": counts,
        "note": "No migrations applied, no privileges changed, no credentials or personal data recorded.",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", help="write sanitized JSON report to this path")
    args = parser.parse_args()

    url = os.getenv("DATABASE_URL")
    if not url or os.getenv("ORDERLY_FORCE_JSON_STORE") == "1":
        raise SystemExit(
            "DATABASE_URL must be set explicitly (and ORDERLY_FORCE_JSON_STORE must not be 1)"
        )

    snapshot = collect_readonly_snapshot(url, expected_migrations())
    text = json.dumps(snapshot, indent=2, sort_keys=True) + "\n"
    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8")
        os.chmod(out, 0o600)
    sys.stdout.write(text)
    return 0 if snapshot["comparison"]["ready"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
