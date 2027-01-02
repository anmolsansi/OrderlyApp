"""RS-13 provider conformance and actual restricted-login PostgreSQL acceptance."""
from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Event
from uuid import uuid4

import psycopg
import pytest
from pydantic import ValidationError

from test_staff_memberships import auth, client, error, staff_runtime_url, tenants
from test_live_menu import make_item, item_url, availability_url, menu_state, _apply_mutation
from app import live_catalog, live_routes, identity
from app.staff_memberships import MembershipError

ROOT = Path(__file__).resolve().parents[2]
MONDAY = datetime(2027, 1, 4, 4, 0, tzinfo=timezone.utc)  # 09:30 IST
HOURS = '[{"day":1,"opens_minute":540,"closes_minute":600}]'


def url(rid):
    return f"/v1/live/restaurants/{rid}/menu"


@pytest.fixture
def catalog_tenants(tenants, postgres_database_url, monkeypatch):
    monkeypatch.setenv(live_catalog.DISCOVERY_ENV, json.dumps([tenants["a"], tenants["b"]]))
    monkeypatch.setattr(live_routes, "utc_now", lambda: MONDAY)
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_restaurants SET hours=%s::jsonb WHERE restaurant_id = ANY(%s)",
                     (HOURS, [tenants["a"], tenants["b"]]))
        conn.execute("UPDATE restaurants SET is_open=true WHERE id = ANY(%s)",
                     ([tenants["a"], tenants["b"]],))
    return tenants


def insert_item(client, auth, rid, subject, item, version):
    response = client.put(item_url(rid, item["id"]), headers=auth(subject),
                          json={"expected_catalog_version": version, "item": item})
    assert response.status_code == 201, response.text
    return response.json()["catalog_version"]


def test_fixture_shape_and_negative_vectors():
    bundle = json.loads((ROOT / "tests/fixtures/restaurant-service/v1.json").read_text())
    contract = bundle["contracts"]["CON-13"]
    payload = contract["positive"]["payload"]
    catalog = live_catalog.LiveCatalog.model_validate(payload)
    assert catalog.model_dump() == payload
    wire = next(case for case in bundle["wire_cases"] if case["id"] == "CON-13-1")
    assert live_catalog.LiveCatalog.model_validate(wire["response"]) == catalog
    for case in contract["negative"]:
        mutated = _apply_mutation(payload, case)
        if case["name"] == "foreign_restaurant":
            with pytest.raises(MembershipError) as exc:
                live_catalog.LiveCatalog.model_validate(mutated).require_restaurant(payload["restaurant"]["id"])
            assert exc.value.status_code == case["expected_status"]
            assert exc.value.code == case["code"]
        else:
            with pytest.raises(ValidationError):
                live_catalog.LiveCatalog.model_validate(mutated)
    for invalid_version in (True, "1", 2):
        with pytest.raises(ValidationError):
            live_catalog.LiveCatalog.model_validate(dict(payload, schema_version=invalid_version))


@pytest.mark.parametrize("raw", ["null", "{}", '"foo"', "[1]", '["a","a"]', '[".."]', '["a/b"]', "["])
def test_invalid_discovery_config(client, monkeypatch, raw):
    monkeypatch.setenv(live_catalog.DISCOVERY_ENV, raw)
    error(client.get(url("r-any")), 503, "storage_unavailable", [])


def test_disabled_and_missing_storage_fail_closed(client, monkeypatch):
    monkeypatch.setenv("ORDERLY_LIVE_ENABLED", "0")
    monkeypatch.setattr(live_routes, "get_connection", lambda **kw: pytest.fail("disabled route opened DB"))
    error(client.get(url("r-any")), 503, "storage_unavailable", [])
    monkeypatch.setenv("ORDERLY_LIVE_ENABLED", "1")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv(live_catalog.DISCOVERY_ENV, raising=False)
    error(client.get(url("r-any")), 503, "storage_unavailable", [])


def test_scoped_menu_reconciliation_open_closed_empty_and_private_fields(
    client, auth, catalog_tenants, postgres_database_url, monkeypatch,
):
    t = catalog_tenants
    a, b = t["a"], t["b"]
    # Ordering is disabled by provisioning; discovered menus are still readable.
    empty = client.get(url(a))
    assert empty.status_code == 200
    assert empty.json()["items"] == []
    assert empty.json()["restaurant"]["is_open"] is True
    assert empty.json()["restaurant"]["ordering_enabled"] is False
    high = make_item("ffffffff-ffff-4fff-8fff-" + uuid4().hex[-12:], name="Shared name")
    low = make_item("00000000-0000-4000-8000-" + uuid4().hex[-12:], name="Shared name", price_cents=0)
    foreign = make_item(name="Shared name", price_cents=1234)
    assert insert_item(client, auth, a, t["owner"], high, 1) == 2
    assert insert_item(client, auth, a, t["owner"], low, 2) == 3
    assert insert_item(client, auth, b, t["foreign"], foreign, 1) == 2
    toggle = client.put(availability_url(a, high["id"]), headers=auth(t["staff"]),
                        json={"expected_catalog_version": 3, "available": False})
    assert toggle.status_code == 200
    before = menu_state(postgres_database_url, a)
    response = client.get(url(a))
    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    assert response.json() == {
        "schema_version": 1,
        "restaurant": {"id": a, "name": "RS06 Test Restaurant", "brand_label": "Synthetic Test",
                       "is_open": True, "ordering_enabled": False, "timezone": "Asia/Kolkata"},
        "catalog_version": 4, "items": [low, dict(high, available=False)],
    }
    assert client.get(url(b)).json()["items"] == [foreign]
    assert menu_state(postgres_database_url, a) == before
    # Unknown and undiscoverable are indistinguishable, including when staff JWT supplied.
    monkeypatch.setenv(live_catalog.DISCOVERY_ENV, json.dumps([a]))
    hidden = error(client.get(url(b), headers=auth(t["foreign"])), 404, "not_found", [])
    missing = error(client.get(url("missing-" + uuid4().hex)), 404, "not_found", [])
    assert {k:v for k,v in hidden.items() if k != "request_id"} == {k:v for k,v in missing.items() if k != "request_id"}
    monkeypatch.delenv(live_catalog.DISCOVERY_ENV)
    error(client.get(url(a)), 404, "not_found", [])
    monkeypatch.setenv(live_catalog.DISCOVERY_ENV, json.dumps([a]))
    # Time bounds and manual switch both govern open status.
    monkeypatch.setattr(live_routes, "utc_now", lambda: MONDAY + timedelta(minutes=30))
    closed = client.get(url(a)).json()
    assert closed["restaurant"]["is_open"] is False and closed["items"] == response.json()["items"]
    monkeypatch.setattr(live_routes, "utc_now", lambda: MONDAY)
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE restaurants SET is_open=false WHERE id=%s", (a,))
    assert client.get(url(a)).json()["restaurant"]["is_open"] is False


def test_foreign_table_and_unknown_query_fail_without_context(client, catalog_tenants, postgres_database_url):
    t = catalog_tenants
    table_id = uuid4()
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("INSERT INTO live_tables (restaurant_id,id,label) VALUES (%s,%s,%s)",
                     (t["b"], table_id, "Private foreign table"))
    response = client.get(url(t["a"]), params={"table": str(table_id)})
    error(response, 422, "invalid_input", ["table"])
    assert "Private foreign table" not in response.text
    error(client.get(url(t["a"]), params={"unexpected_field": "not_allowed"}), 422,
          "invalid_input", ["unexpected_field"])
    assert "table" not in client.get(url(t["a"])).json()


def test_demo_requires_matching_active_verified_guest(client, auth, catalog_tenants, postgres_database_url, monkeypatch):
    t = catalog_tenants
    now = identity.utc_now()
    monkeypatch.setattr(live_routes, "utc_now", lambda: now)
    secret = b"isolated-rs13-guest-secret-not-production"
    monkeypatch.setenv("ORDERLY_DATA_MODE", "api")
    monkeypatch.setenv("ORDERLY_SESSION_SECRET", secret.decode())
    monkeypatch.setenv("ORDERLY_ALLOWED_ORIGINS", "http://testserver")
    monkeypatch.setenv(live_catalog.DISCOVERY_ENV, json.dumps([t["demo"]]))
    owner_id = "guest-" + uuid4().hex
    foreign_id = "guest-" + uuid4().hex
    expires = now + timedelta(days=1)
    owner_token = identity.create_signed_token(secret, expires)
    foreign_token = identity.create_signed_token(secret, expires)
    with psycopg.connect(postgres_database_url) as conn:
        for guest_id, token in ((owner_id, owner_token), (foreign_id, foreign_token)):
            nonce, expiry = identity.token_nonce_from_signed_token(token, secret, now=now)
            conn.execute("INSERT INTO guest_sessions (id,token_hash,created_at,expires_at) VALUES (%s,%s,%s,%s)",
                         (guest_id, identity.token_hash(nonce), now, expiry))
        conn.execute("UPDATE live_restaurants SET demo_owner_id=%s WHERE restaurant_id=%s", (owner_id, t["demo"]))
    endpoint = url(t["demo"])
    error(client.get(endpoint), 404, "not_found", [])
    error(client.get(endpoint, headers=auth(t["owner"])), 404, "not_found", [])
    for token in (foreign_token, "v1.invalid.9999999999.bad", "invalid"):
        error(client.get(endpoint, headers={"Cookie": "orderly_guest=" + token}), 404, "not_found", [])
    cookie = {"Cookie": "orderly_guest=" + owner_token}
    response = client.get(endpoint, headers=cookie)
    assert response.status_code == 200 and response.json()["restaurant"]["id"] == t["demo"]
    assert response.json()["items"] == [] and "demo_owner_id" not in response.text
    error(client.get("/v1/live/staff/memberships", headers=cookie), 401, "staff_auth_required", [])
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE guest_sessions SET revoked_at=now() WHERE id=%s", (owner_id,))
    error(client.get(endpoint, headers=cookie), 404, "not_found", [])


def test_actual_readonly_role_and_index(catalog_tenants, postgres_database_url):
    a = catalog_tenants["a"]
    with live_routes.catalog_connection() as conn:
        assert conn.execute("SHOW transaction_read_only").fetchone()["transaction_read_only"] == "on"
        assert conn.execute("SHOW transaction_isolation").fetchone()["transaction_isolation"] == "repeatable read"
        assert conn.execute("SELECT current_user").fetchone()["current_user"].startswith("rs06_runtime_")
        conn.execute("SET LOCAL enable_seqscan=off")
        plan = conn.execute(
            "EXPLAIN SELECT id FROM public.live_menu_items WHERE restaurant_id=%s ORDER BY id ASC", (a,),
        ).fetchall()
        assert "live_menu_items_restaurant_id" in str(plan)
    with pytest.raises(MembershipError) as exc:
        with live_routes.catalog_connection() as conn:
            conn.execute("UPDATE public.live_restaurants SET catalog_version=catalog_version+1 WHERE restaurant_id=%s", (a,))
    assert exc.value.status_code == 503
    assert menu_state(postgres_database_url, a)["parent"]["catalog_version"] == 1


def test_snapshot_remains_coherent_while_staff_changes_availability(
    client, auth, catalog_tenants, monkeypatch,
):
    t = catalog_tenants
    a = t["a"]
    item = make_item()
    assert insert_item(client, auth, a, t["owner"], item, 1) == 2
    captured = Event()
    resume = Event()
    original = live_catalog.within_ordering_hours

    def pause(settings, instant):
        captured.set()
        assert resume.wait(10)
        return original(settings, instant)

    monkeypatch.setattr(live_catalog, "within_ordering_hours", pause)
    with ThreadPoolExecutor(max_workers=1) as executor:
        pending = executor.submit(client.get, url(a))
        try:
            assert captured.wait(10)
            update = client.put(availability_url(a, item["id"]), headers=auth(t["staff"]),
                                json={"expected_catalog_version": 2, "available": False})
            assert update.status_code == 200 and update.json()["catalog_version"] == 3
        finally:
            resume.set()
        old = pending.result(timeout=10).json()
    assert old["catalog_version"] == 2 and old["items"] == [item]
    new = client.get(url(a)).json()
    assert new["catalog_version"] == 3 and new["items"] == [dict(item, available=False)]


def test_corrupt_storage_and_connection_failure_are_not_fixture_success(
    client, auth, catalog_tenants, postgres_database_url, monkeypatch,
):
    t = catalog_tenants
    item = make_item()
    insert_item(client, auth, t["a"], t["owner"], item, 1)
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_menu_items SET modifier_groups='[{}]'::jsonb WHERE id=%s", (item["id"],))
    error(client.get(url(t["a"])), 503, "storage_unavailable", [])
    monkeypatch.setenv("DATABASE_URL", "postgresql://nope:nope@127.0.0.1:1/rs13_unavailable")
    error(client.get(url(t["a"])), 503, "storage_unavailable", [])


def test_real_provider_matches_positive_wire_fixture(client, auth, catalog_tenants, postgres_database_url):
    fixture = json.loads((ROOT / "tests/fixtures/restaurant-service/v1.json").read_text())
    wire = next(case for case in fixture["wire_cases"] if case["id"] == "CON-13-1")
    expected = wire["response"]
    rid = catalog_tenants["a"]
    # The deliberately opaque shared fixture IDs are replaced by their isolated DB identities.
    expected["restaurant"]["id"] = rid
    item = dict(expected["items"][0], id=str(uuid4()))
    expected["items"] = [item]
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE restaurants SET name=%s WHERE id=%s", (expected["restaurant"]["name"], rid))
        conn.execute("UPDATE live_restaurants SET brand_label=%s WHERE restaurant_id=%s",
                     (expected["restaurant"]["brand_label"], rid))
    expected["catalog_version"] = insert_item(client, auth, rid, catalog_tenants["owner"], item, 1)
    response = client.get(url(rid))
    assert response.status_code == wire["expected_status"]
    assert response.json() == expected


def test_privileged_connection_rejected(client, catalog_tenants, postgres_database_url, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", postgres_database_url)
    error(client.get(url(catalog_tenants["a"])), 503, "storage_unavailable", [])
