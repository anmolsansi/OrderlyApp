"""Read-only hosted migration ledger & schema preflight for #99 / OPE-359.

Never writes to the database: the PostgreSQL session is opened with
``default_transaction_read_only=on`` and ``statement_timeout``. Never prints or
persists connection strings, credentials, raw hostnames, or personal data.
Use ``--summary-only`` in public CI so exact server patch versions, role flags,
timestamps, and row counts are never published to public logs or artifacts.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import sys
from typing import Any
from urllib.parse import urlparse

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from migrate import migration_checksum, validated_migrations  # noqa: E402

COUNT_TABLES = (
    "restaurants",
    "menu_items",
    "carts",
    "orders",
    "guest_sessions",
    "guest_carts",
    "guest_orders",
    "order_idempotency",
    "live_restaurants",
    "live_memberships",
)


def expected_migrations() -> dict[str, str]:
    return {path.name: migration_checksum(path) for path in validated_migrations()}


def host_fingerprint(url: str) -> str | None:
    """Return a non-reversible SHA-256 prefix of the connection host and port."""
    try:
        parsed = urlparse(url)
    except Exception:
        return None
    if not parsed.hostname:
        return None
    target = f"{parsed.hostname.lower()}:{parsed.port or 5432}"
    return hashlib.sha256(target.encode("utf-8")).hexdigest()[:16]


def normalized_endpoint_fingerprint(url: str) -> str | None:
    """Return a SHA-256 prefix normalizing Neon pooled vs direct endpoints.

    Neon pooled hosts append ``-pooler`` to the first DNS label of ``*.neon.tech``
    (e.g. ``ep-abc-pooler.region.aws.neon.tech`` vs ``ep-abc.region.aws.neon.tech``).
    Stripping that suffix lets operators privately compare pooled and direct DSNs
    without printing hostnames, endpoint IDs, or credentials.
    """
    try:
        parsed = urlparse(url)
    except Exception:
        return None
    if not parsed.hostname:
        return None
    host = parsed.hostname.lower()
    if host.endswith(".neon.tech"):
        first, rest = host.split(".", 1)
        if first.endswith("-pooler"):
            host = f"{first[:-7]}.{rest}"
    target = f"{host}:{parsed.port or 5432}"
    return hashlib.sha256(target.encode("utf-8")).hexdigest()[:16]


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


def _normalize_sql_text(value: str | None) -> str | None:
    if value is None:
        return None
    return " ".join(value.split())


def compare_schema_snapshots(
    baseline: dict[str, Any], actual: dict[str, Any]
) -> dict[str, Any]:
    """Compare public schema structure (excluding owners, grants, and legacy checksum column)."""
    def col_map(snap: dict[str, Any]) -> dict[tuple[str, str], tuple[Any, ...]]:
        out: dict[tuple[str, str], tuple[Any, ...]] = {}
        for row in snap.get("columns", []):
            key = (row["table"], row["column"])
            # Legacy schema_migrations may predate checksum_sha256; migrate.py adds it idempotently.
            if key == ("schema_migrations", "checksum_sha256"):
                continue
            out[key] = (
                row["data_type"],
                row["udt_name"],
                row["is_nullable"],
                _normalize_sql_text(row.get("column_default")),
            )
        return out

    base_cols = col_map(baseline)
    act_cols = col_map(actual)
    missing_columns = [f"{t}.{c}" for (t, c) in sorted(set(base_cols) - set(act_cols))]
    extra_columns = [f"{t}.{c}" for (t, c) in sorted(set(act_cols) - set(base_cols))]
    column_mismatches = [
        {
            "column": f"{t}.{c}",
            "expected": list(base_cols[(t, c)]),
            "actual": list(act_cols[(t, c)]),
        }
        for (t, c) in sorted(set(base_cols) & set(act_cols))
        if base_cols[(t, c)] != act_cols[(t, c)]
    ]

    def keyed_defs(snap: dict[str, Any], section: str, key_fields: tuple[str, ...]) -> dict[str, str]:
        out: dict[str, str] = {}
        for row in snap.get(section, []):
            key = ".".join(str(row[f]) for f in key_fields)
            val = row.get("definition") or row.get("body_sha256") or ""
            out[key] = _normalize_sql_text(val) or ""
        return out

    def diff_section(section: str, key_fields: tuple[str, ...]) -> tuple[list[str], list[str], list[str]]:
        base_map = keyed_defs(baseline, section, key_fields)
        act_map = keyed_defs(actual, section, key_fields)
        missing = sorted(set(base_map) - set(act_map))
        extra = sorted(set(act_map) - set(base_map))
        mismatched = sorted(k for k in (set(base_map) & set(act_map)) if base_map[k] != act_map[k])
        return missing, extra, mismatched

    missing_constraints, extra_constraints, constraint_mismatches = diff_section(
        "constraints", ("table", "name")
    )
    missing_indexes, extra_indexes, index_mismatches = diff_section(
        "indexes", ("table", "name")
    )
    missing_triggers, extra_triggers, trigger_mismatches = diff_section(
        "triggers", ("table", "name")
    )
    missing_functions, extra_functions, function_mismatches = diff_section(
        "functions", ("name", "args")
    )

    clean = not any(
        (
            missing_columns,
            extra_columns,
            column_mismatches,
            missing_constraints,
            extra_constraints,
            constraint_mismatches,
            missing_indexes,
            extra_indexes,
            index_mismatches,
            missing_triggers,
            extra_triggers,
            trigger_mismatches,
            missing_functions,
            extra_functions,
            function_mismatches,
        )
    )
    return {
        "clean_for_backfill": clean,
        "missing_columns": missing_columns,
        "extra_columns": extra_columns,
        "column_mismatches": column_mismatches,
        "missing_constraints": missing_constraints,
        "extra_constraints": extra_constraints,
        "constraint_mismatches": constraint_mismatches,
        "missing_indexes": missing_indexes,
        "extra_indexes": extra_indexes,
        "index_mismatches": index_mismatches,
        "missing_triggers": missing_triggers,
        "extra_triggers": extra_triggers,
        "trigger_mismatches": trigger_mismatches,
        "missing_functions": missing_functions,
        "extra_functions": extra_functions,
        "function_mismatches": function_mismatches,
    }


def ledger_query_for_columns(columns: list[str]) -> str:
    if "checksum_sha256" in columns and "applied_at" in columns:
        return "SELECT version, checksum_sha256, applied_at FROM public.schema_migrations ORDER BY version"
    if "checksum_sha256" in columns:
        return "SELECT version, checksum_sha256 FROM public.schema_migrations ORDER BY version"
    if "applied_at" in columns:
        return "SELECT version, applied_at FROM public.schema_migrations ORDER BY version"
    return "SELECT version FROM public.schema_migrations ORDER BY version"


def collect_schema_snapshot(conn: Any) -> dict[str, Any]:
    columns = [
        dict(row)
        for row in conn.execute(
            """
            SELECT c.table_name AS table,
                   c.column_name AS column,
                   c.data_type,
                   c.udt_name,
                   c.is_nullable,
                   c.column_default
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema AND t.table_name = c.table_name
            WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
            ORDER BY c.table_name, c.ordinal_position
            """
        ).fetchall()
    ]
    constraints = [
        dict(row)
        for row in conn.execute(
            """
            SELECT cl.relname AS table,
                   co.conname AS name,
                   co.contype AS type,
                   pg_get_constraintdef(co.oid) AS definition
            FROM pg_constraint co
            JOIN pg_class cl ON cl.oid = co.conrelid
            JOIN pg_namespace n ON n.oid = cl.relnamespace
            WHERE n.nspname = 'public'
            ORDER BY cl.relname, co.conname
            """
        ).fetchall()
    ]
    indexes = [
        dict(row)
        for row in conn.execute(
            """
            SELECT tablename AS table,
                   indexname AS name,
                   indexdef AS definition
            FROM pg_indexes
            WHERE schemaname = 'public'
            ORDER BY tablename, indexname
            """
        ).fetchall()
    ]
    triggers = [
        dict(row)
        for row in conn.execute(
            """
            SELECT cl.relname AS table,
                   tr.tgname AS name,
                   pg_get_triggerdef(tr.oid) AS definition
            FROM pg_trigger tr
            JOIN pg_class cl ON cl.oid = tr.tgrelid
            JOIN pg_namespace n ON n.oid = cl.relnamespace
            WHERE n.nspname = 'public' AND NOT tr.tgisinternal
            ORDER BY cl.relname, tr.tgname
            """
        ).fetchall()
    ]
    functions = []
    for row in conn.execute(
        """
        SELECT p.proname AS name,
               pg_get_function_identity_arguments(p.oid) AS args,
               pg_get_function_result(p.oid) AS result_type,
               pg_get_functiondef(p.oid) AS definition
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')
        ORDER BY p.proname, args
        """
    ).fetchall():
        definition = row["definition"] or ""
        functions.append(
            {
                "name": row["name"],
                "args": row["args"],
                "result_type": row["result_type"],
                "body_sha256": hashlib.sha256(definition.encode("utf-8")).hexdigest(),
            }
        )
    owners = [
        dict(row)
        for row in conn.execute(
            """
            SELECT 'table' AS kind,
                   cl.relname AS name,
                   pg_get_userbyid(cl.relowner) AS owner
            FROM pg_class cl
            JOIN pg_namespace n ON n.oid = cl.relnamespace
            WHERE n.nspname = 'public' AND cl.relkind = 'r'
            UNION ALL
            SELECT 'function' AS kind,
                   p.proname AS name,
                   pg_get_userbyid(p.proowner) AS owner
            FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')
            ORDER BY kind, name
            """
        ).fetchall()
    ]
    grants = [
        dict(row)
        for row in conn.execute(
            """
            SELECT table_name AS table, grantee, privilege_type
            FROM information_schema.role_table_grants
            WHERE table_schema = 'public'
            ORDER BY table_name, grantee, privilege_type
            """
        ).fetchall()
    ]
    return {
        "columns": columns,
        "constraints": constraints,
        "indexes": indexes,
        "triggers": triggers,
        "functions": functions,
        "owners": owners,
        "table_grants": grants,
    }


def collect_readonly_snapshot(url: str, expected: dict[str, str]) -> dict[str, Any]:
    import psycopg
    from psycopg.rows import dict_row

    options = "-c default_transaction_read_only=on -c statement_timeout=10000"
    with psycopg.connect(url, row_factory=dict_row, options=options) as conn:
        with conn.transaction():
            identity = dict(
                conn.execute(
                    """
                    SELECT current_database() AS database,
                           current_user AS role,
                           session_user AS session_user,
                           version() AS server_version,
                           pg_is_in_recovery() AS is_replica,
                           r.rolsuper AS is_superuser,
                           r.rolcreatedb AS can_create_db,
                           r.rolcreaterole AS can_create_role,
                           r.rolbypassrls AS can_bypass_rls,
                           r.rolreplication AS is_replication,
                           EXISTS (SELECT 1 FROM pg_database d WHERE d.datname = current_database() AND d.datdba = r.oid) AS is_db_owner,
                           has_schema_privilege(current_user, 'public', 'CREATE') AS has_public_create,
                           has_database_privilege(current_user, current_database(), 'CREATE') AS has_db_create,
                           (SELECT to_regclass('public.schema_migrations') IS NOT NULL) AS has_ledger
                    FROM pg_roles r
                    WHERE r.rolname = current_user
                    """
                ).fetchone()
            )
            identity["host_sha256_prefix"] = host_fingerprint(url)
            identity["normalized_endpoint_sha256_prefix"] = normalized_endpoint_fingerprint(url)
            identity["role_memberships"] = [
                row["role_name"]
                for row in conn.execute(
                    """
                    SELECT g.rolname AS role_name
                    FROM pg_auth_members m
                    JOIN pg_roles r ON r.oid = m.member
                    JOIN pg_roles g ON g.oid = m.roleid
                    WHERE r.rolname = current_user
                    ORDER BY g.rolname
                    """
                ).fetchall()
            ]
            identity["extensions"] = [
                dict(row)
                for row in conn.execute(
                    "SELECT extname AS name, extversion AS version FROM pg_extension ORDER BY extname"
                ).fetchall()
            ]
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
            schema_snapshot = collect_schema_snapshot(conn)

    comparison = compare_ledger(expected, applied)
    return {
        "schema_version": 2,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "read_only_enforced": True,
        "identity": identity,
        "schema_migrations_columns": ledger_columns,
        "expected_migrations": expected,
        "applied_migrations": applied,
        "applied_at": applied_at,
        "comparison": comparison,
        "table_counts": counts,
        "schema_snapshot": schema_snapshot,
        "note": "No migrations applied, no privileges changed, no credentials, raw hostnames, or personal data recorded.",
    }


def public_summary(snapshot: dict[str, Any]) -> dict[str, Any]:
    """Emit minimal non-sensitive status suitable for public CI logs."""
    comparison = snapshot["comparison"]
    schema_cmp = snapshot.get("schema_comparison")
    return {
        "schema_version": snapshot["schema_version"],
        "read_only_enforced": snapshot["read_only_enforced"],
        "legacy_ledger_missing_checksum_column": "checksum_sha256" not in snapshot.get(
            "schema_migrations_columns", []
        ),
        "comparison": comparison,
        "schema_clean_for_backfill": (
            schema_cmp["clean_for_backfill"] if isinstance(schema_cmp, dict) else None
        ),
        "note": "Public CI summary intentionally omits DB identity, patch version, role flags, timestamps, host hash, and row counts. Run locally with --out /private/... (mode 0600) for full operator evidence.",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", help="write full sanitized JSON report to this path (mode 0600)")
    parser.add_argument(
        "--compare-baseline",
        help="compare public schema snapshot against a clean baseline JSON produced by this script",
    )
    parser.add_argument(
        "--summary-only",
        action="store_true",
        help="print only minimal non-sensitive status to stdout (recommended for public CI)",
    )
    args = parser.parse_args()

    url = os.getenv("DATABASE_URL")
    if not url or os.getenv("ORDERLY_FORCE_JSON_STORE") == "1":
        raise SystemExit(
            "DATABASE_URL must be set explicitly (and ORDERLY_FORCE_JSON_STORE must not be 1)"
        )

    snapshot = collect_readonly_snapshot(url, expected_migrations())
    schema_drift = False
    if args.compare_baseline:
        baseline_doc = json.loads(Path(args.compare_baseline).read_text(encoding="utf-8"))
        baseline_snap = baseline_doc.get("schema_snapshot", baseline_doc)
        snapshot["schema_comparison"] = compare_schema_snapshots(
            baseline_snap, snapshot["schema_snapshot"]
        )
        schema_drift = not snapshot["schema_comparison"]["clean_for_backfill"]

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(snapshot, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        os.chmod(out, 0o600)

    rendered = public_summary(snapshot) if args.summary_only else snapshot
    sys.stdout.write(json.dumps(rendered, indent=2, sort_keys=True) + "\n")
    if schema_drift:
        return 3
    return 0 if snapshot["comparison"]["ready"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
