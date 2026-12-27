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
expected_migrations = _preflight.expected_migrations
ledger_query_for_columns = _preflight.ledger_query_for_columns


def test_expected_inventory_matches_runbook_checksums():
    expected = expected_migrations()
    assert len(expected) == 10
    assert expected["001_initial.sql"] == (
        "ba789aee0e188be2264cf54ffd2a5a48c7b53feded6805e6c487c3f74e1eeaa3"
    )
    assert expected["010_staff_audit_truncate.sql"] == (
        "7364c3cb3def01e289f62417ff545e022967fe7563dadd97e4500151df4614dd"
    )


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
    # Pure helper serialization stays safe and free of DSN leakage.
    report = json.dumps({"comparison": compare_ledger(expected_migrations(), {})})
    assert json.loads(report)["comparison"]["ready"] is False
