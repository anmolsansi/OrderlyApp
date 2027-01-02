from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "orderly_migration_preflight", ROOT / "backend" / "scripts" / "migration_preflight.py"
)
assert _spec is not None and _spec.loader is not None
_preflight = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_preflight)
compare_ledger = _preflight.compare_ledger
compare_schema_snapshots = _preflight.compare_schema_snapshots
expected_migrations = _preflight.expected_migrations
host_fingerprint = _preflight.host_fingerprint
normalized_endpoint_fingerprint = _preflight.normalized_endpoint_fingerprint
ledger_query_for_columns = _preflight.ledger_query_for_columns
public_summary = _preflight.public_summary


def test_expected_inventory_matches_runbook_checksums():
    expected = expected_migrations()
    assert len(expected) == 13
    assert expected["001_initial.sql"] == (
        "ba789aee0e188be2264cf54ffd2a5a48c7b53feded6805e6c487c3f74e1eeaa3"
    )
    assert expected["010_staff_audit_truncate.sql"] == (
        "7364c3cb3def01e289f62417ff545e022967fe7563dadd97e4500151df4614dd"
    )
    assert expected["011_live_menu_items.sql"] == (
        "cd57f30fd2db9b37bac939bb3ecf7654065e63d94fd62bacbe557351b6a21b92"
    )
    assert expected["012_live_promotions.sql"] == (
        "30a6c5d6cf315abb74a71d1ac5dfba0b7b62fddbe0f81b5c815a40e3ff3b70ab"
    )
    assert expected["013_live_offer_audit_guard.sql"] == "08e3cf8e7152142d4014eadf5d7eb3ead7ed8a7ee92477c33129277b2db50a04"


def test_compare_ledger_detects_missing_drift_null_and_extra():
    expected = {"001": "a", "002": "b"}
    assert compare_ledger(expected, {"001": "a", "002": "b"}) == {
        "missing": [], "extra": [], "null_checksum": [], "drift": [], "ready": True
    }
    assert compare_ledger(expected, {"001": "a", "002": None, "003": "c"}) == {
        "missing": [],
        "extra": ["003"],
        "null_checksum": ["002"],
        "drift": [],
        "ready": False,
    }
    assert compare_ledger(expected, {"001": "a", "003": "c"})["missing"] == ["002"]
    assert compare_ledger(expected, {"001": "bad", "002": "b"})["drift"] == ["001"]


def test_compare_schema_snapshots_allows_legacy_checksum_col_and_catches_drift():
    base = {
        "columns": [
            {"table": "schema_migrations", "column": "version", "data_type": "text", "udt_name": "text", "is_nullable": "NO", "column_default": None},
            {"table": "schema_migrations", "column": "checksum_sha256", "data_type": "text", "udt_name": "text", "is_nullable": "YES", "column_default": None},
            {"table": "restaurants", "column": "id", "data_type": "text", "udt_name": "text", "is_nullable": "NO", "column_default": None},
        ],
        "constraints": [{"table": "restaurants", "name": "restaurants_pkey", "type": "p", "definition": "PRIMARY KEY (id)"}],
        "indexes": [{"table": "restaurants", "name": "restaurants_pkey", "definition": "CREATE UNIQUE INDEX restaurants_pkey ON public.restaurants USING btree (id)"}],
        "triggers": [],
        "functions": [],
    }
    legacy_actual = {
        **base,
        "columns": [c for c in base["columns"] if c["column"] != "checksum_sha256"],
    }
    assert compare_schema_snapshots(base, legacy_actual)["clean_for_backfill"] is True

    drifted = {
        **legacy_actual,
        "columns": [
            {"table": "schema_migrations", "column": "version", "data_type": "text", "udt_name": "text", "is_nullable": "NO", "column_default": None},
            {"table": "restaurants", "column": "id", "data_type": "integer", "udt_name": "int4", "is_nullable": "NO", "column_default": None},
        ],
        "constraints": [],
    }
    diff = compare_schema_snapshots(base, drifted)
    assert diff["clean_for_backfill"] is False
    assert diff["missing_constraints"] == ["restaurants.restaurants_pkey"]
    assert diff["column_mismatches"][0]["column"] == "restaurants.id"


def test_host_fingerprint_and_public_summary_redact_sensitive_metadata():
    direct = "postgresql://secret_user:secret_pass@ep-example.us-east-1.aws.neon.tech:5432/neondb"
    pooled = "postgresql://other:pass@ep-example-pooler.us-east-1.aws.neon.tech/neondb"
    other_ep = "postgresql://other:pass@ep-different.us-east-1.aws.neon.tech/neondb"
    fp = host_fingerprint(direct)
    assert fp is not None and len(fp) == 16
    assert "secret" not in fp and "neon" not in fp
    assert fp == host_fingerprint("postgresql://other:pass@ep-example.us-east-1.aws.neon.tech/otherdb")
    assert fp != host_fingerprint(pooled)
    assert normalized_endpoint_fingerprint(direct) == normalized_endpoint_fingerprint(pooled)
    assert normalized_endpoint_fingerprint(direct) != normalized_endpoint_fingerprint(other_ep)

    summary = public_summary({
        "schema_version": 2,
        "read_only_enforced": True,
        "schema_migrations_columns": ["version", "applied_at"],
        "identity": {
            "database": "neondb",
            "role": "neondb_owner",
            "can_create_db": True,
            "server_version": "17.12",
            "host_sha256_prefix": fp,
            "normalized_endpoint_sha256_prefix": normalized_endpoint_fingerprint(direct),
        },
        "table_counts": {"restaurants": 12},
        "applied_at": {"001_initial.sql": "2026-05-05T06:44:20Z"},
        "comparison": {"missing": ["007_live_restaurants.sql"], "extra": [], "null_checksum": ["001_initial.sql"], "drift": [], "ready": False},
        "schema_comparison": {"clean_for_backfill": True},
    })
    serialized = json.dumps(summary)
    assert "neondb" not in serialized
    assert "17.12" not in serialized
    assert "can_create_db" not in serialized
    assert "table_counts" not in serialized
    assert "applied_at" not in serialized
    assert fp not in serialized
    assert summary["legacy_ledger_missing_checksum_column"] is True
    assert summary["schema_clean_for_backfill"] is True


def test_ledger_query_adapts_to_missing_checksum_column():
    assert ledger_query_for_columns(["version"]) == (
        "SELECT version FROM public.schema_migrations ORDER BY version"
    )
    assert "checksum_sha256" in ledger_query_for_columns(
        ["version", "checksum_sha256"]
    )
    assert "applied_at" in ledger_query_for_columns(["version", "applied_at"])
    assert ledger_query_for_columns(["version", "checksum_sha256", "applied_at"]).count(",") == 2


def test_cli_fails_closed_without_database_url(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ORDERLY_FORCE_JSON_STORE", "1")
    result = subprocess.run(
        [sys.executable, "backend/scripts/migration_preflight.py"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode != 0
    assert "DATABASE_URL must be set explicitly" in result.stderr


def test_cli_accepts_preflight_json_when_no_database_is_configured(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ORDERLY_FORCE_JSON_STORE", "1")
    report = json.dumps({"comparison": compare_ledger(expected_migrations(), {})})
    assert json.loads(report)["comparison"]["ready"] is False
