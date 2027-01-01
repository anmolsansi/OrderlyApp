"""RS-12 provider tests with real restricted PostgreSQL login and signed synthetic JWTs."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import json
from pathlib import Path
from threading import Barrier, Event
from urllib.parse import parse_qs, unquote, urlsplit
from uuid import uuid4

import psycopg
from psycopg.rows import dict_row
import pytest
from pydantic import ValidationError
from fastapi.testclient import TestClient

from test_guest_isolation import TEST_ORIGIN, TEST_SECRET, bootstrap, guest_id_for_token
from app.main import app

from test_staff_memberships import auth, client, error, staff_runtime_url, tenants
from app import live_tables
from app.staff_identity import StaffPrincipal
from app.staff_memberships import MAX_VERSION, MembershipError

ROOT = Path(__file__).resolve().parents[2]


def url(rid, tid=None):
    base = f"/v1/live/staff/restaurants/{rid}/tables"
    return base if tid is None else f"{base}/{tid}"


def body(version=0, label="T1", active=True):
    return {"expected_version": version, "label": label, "active": active}


def state(database, rid):
    with psycopg.connect(database, row_factory=dict_row) as conn:
        return conn.execute(
            "SELECT id::text, restaurant_id, label, active, version FROM live_tables "
            "WHERE restaurant_id = %s ORDER BY id", (rid,),
        ).fetchall()


def test_con12_fixture_dtos_and_share_url():
    fixtures = json.loads((ROOT / "tests/fixtures/restaurant-service/v1.json").read_text())
    contract = fixtures["contracts"]["CON-12"]
    wires = {w["id"]: w for w in fixtures["wire_cases"] if w["contract"] == "CON-12"}
    expected = contract["positive"]["payload"]
    parsed = live_tables.Table.model_validate(expected)
    assert parsed.model_dump() == wires["CON-12-2"]["response"]
    assert live_tables.Tables.model_validate(wires["CON-12-1"]["response"]).tables == [parsed]
    assert live_tables.TableUpdate.model_validate(wires["CON-12-2"]["request"]).model_dump() == body(1)
    for case in contract["negative"]:
        if case["name"] == "unknown_mutation_field":
            with pytest.raises(ValidationError):
                live_tables.TableUpdate.model_validate(body() | {case["path"]: case["value"]})
        else:
            assert case["name"] == "foreign_restaurant" and case["expected_status"] == 404
    # The fixture uses a synthetic origin; the provider returns the documented relative URL.
    assert live_tables._share_url(parsed.restaurant_id, parsed.id) == urlsplit(parsed.url).path + "?" + urlsplit(parsed.url).query
    rid = "café #?&/percent%test"
    link = urlsplit(live_tables._share_url(rid, parsed.id))
    assert not link.scheme and not link.netloc and not link.fragment
    assert unquote(link.path.removeprefix("/r/")) == rid
    assert parse_qs(link.query) == {"table": [parsed.id]}
    for dot_segment in (".", ".."):
        with pytest.raises(MembershipError) as exc:
            live_tables._share_url(dot_segment, parsed.id)
        assert exc.value.status_code == 503


@pytest.mark.parametrize("patch", [
    {"expected_version": True}, {"expected_version": -1}, {"expected_version": 1.0},
    {"expected_version": MAX_VERSION + 1}, {"expected_version": "0"},
    {"label": ""}, {"label": " "}, {"label": "a" * 31}, {"label": "T\n1"},
    {"label": "T\x001"}, {"label": 1}, {"active": "true"}, {"active": 1},
    {"unexpected_field": "not_allowed"},
])
def test_strict_update_validation(patch):
    with pytest.raises(ValidationError):
        live_tables.TableUpdate.model_validate(body() | patch)


def test_label_normalization():
    assert live_tables.TableUpdate.model_validate(body(label="  Table   7 ")).label == "Table 7"
    assert live_tables.TableUpdate.model_validate(body(label="a" * 30)).label == "a" * 30
    assert live_tables.TableUpdate.model_validate(body(label="🪑")).label == "🪑"
    assert live_tables._label_key("Café") == live_tables._label_key("CAFE\u0301")


def test_http_create_list_read_update_noop_and_stale(client, auth, tenants, postgres_database_url):
    rid = tenants["a"]
    headers = auth(tenants["owner"])
    assert client.get(url(rid), headers=headers).json() == {"tables": []}
    ids = [str(uuid4()) for _ in range(3)]
    for tid, label in zip(ids, ["T9", "T1", "T4"]):
        result = client.put(url(rid, tid), headers=headers, json=body(label=label))
        assert result.status_code == 201, result.text
        expected = {"id": tid, "restaurant_id": rid, "label": label, "active": True,
                    "version": 1, "url": f"/r/{rid}?table={tid}"}
        assert result.json() == expected
        assert result.headers["Cache-Control"] == "no-store"
        assert client.get(url(rid, tid), headers=headers).json() == expected
    listed = client.get(url(rid), headers=headers)
    assert listed.status_code == 200
    assert [(r["label"], r["id"]) for r in listed.json()["tables"]] == [("T1", ids[1]), ("T4", ids[2]), ("T9", ids[0])]
    same = client.put(url(rid, ids[1]), headers=headers, json=body(1))
    assert same.status_code == 200 and same.json()["version"] == 1
    changed = client.put(url(rid, ids[1]), headers=headers, json=body(1, "T2", False))
    assert changed.status_code == 200 and changed.json()["version"] == 2
    assert changed.json()["active"] is False
    before = state(postgres_database_url, rid)
    error(client.put(url(rid, ids[1]), headers=headers, json=body(1)), 409, "version_conflict", ["expected_version"])
    error(client.put(url(rid, ids[1]), headers=headers, json=body(0)), 409, "version_conflict", ["expected_version"])
    assert state(postgres_database_url, rid) == before
    reactivated = client.put(url(rid, ids[1]), headers=headers, json=body(2, "T2", True))
    assert reactivated.status_code == 200 and reactivated.json()["version"] == 3


def test_duplicate_normalized_labels_and_tenant_scope(client, auth, tenants, postgres_database_url):
    rid, other = tenants["a"], tenants["b"]
    h, foreign_h = auth(tenants["owner"]), auth(tenants["foreign"])
    first, second = str(uuid4()), str(uuid4())
    assert client.put(url(rid, first), headers=h, json=body(label="  Café   1 ")).status_code == 201
    before = state(postgres_database_url, rid)
    duplicate = client.put(url(rid, second), headers=h, json=body(label="CAFE\u0301 1"))
    error(duplicate, 409, "label_conflict", ["label"])
    assert state(postgres_database_url, rid) == before
    assert client.put(url(rid, second), headers=h, json=body(label="T2")).status_code == 201
    before = state(postgres_database_url, rid)
    error(client.put(url(rid, second), headers=h, json=body(1, "café 1")), 409, "label_conflict", ["label"])
    assert state(postgres_database_url, rid) == before
    # Composite IDs intentionally allow the same UUID and label in two tenants.
    error(client.get(url(other, first), headers=foreign_h), 404, "not_found")
    error(client.put(url(other, first), headers=foreign_h, json=body(1)), 404, "not_found")
    assert client.put(url(other, first), headers=foreign_h, json=body(label="Café 1")).status_code == 201
    assert client.get(url(other, first), headers=foreign_h).json()["restaurant_id"] == other
    assert state(postgres_database_url, rid) == before


def test_http_auth_and_validation_fail_without_mutation(client, auth, tenants, postgres_database_url):
    rid = tenants["a"]
    owner, tid = auth(tenants["owner"]), str(uuid4())
    assert client.put(url(rid, tid), headers=owner, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    for headers, status, code in [
        ({}, 401, "staff_auth_required"),
        (auth(tenants["unknown"], role="owner"), 404, "not_found"),
        (auth(tenants["staff"], role="owner"), 403, "permission_denied"),
        (auth(tenants["cashier"]), 403, "permission_denied"),
        (auth(tenants["foreign"]), 404, "not_found"),
    ]:
        error(client.get(url(rid), headers=headers), status, code)
        error(client.get(url(rid, tid), headers=headers), status, code)
        error(client.put(url(rid, tid), headers=headers, json=body(1, "Denied")), status, code)
    error(client.put(url(rid, tid), headers=owner, json=body(1) | {"unexpected_field": 1}), 422, "invalid_input", ["unexpected_field"])
    error(client.put(url(rid, tid), headers=owner, content='{"expected_version":1,"label":"A","label":"B","active":true}'), 422, "invalid_input", ["body"])
    error(client.put(url(rid, tid), headers=owner, content="x" * 65537), 422, "invalid_input", ["body"])
    error(client.get(url(rid, "invalid"), headers=owner), 422, "invalid_input", ["table_id"])
    error(client.get(url(tenants["demo"]), headers=owner), 404, "not_found")
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_memberships SET active=false WHERE restaurant_id=%s AND clerk_user_id=%s", (rid, tenants["owner"]))
    error(client.put(url(rid, tid), headers=owner, json=body(1, "Denied")), 404, "not_found")
    assert state(postgres_database_url, rid) == before


def test_active_table_is_context_only_and_rejects_foreign_inactive_and_missing(client, auth, tenants, staff_runtime_url):
    rid, other = tenants["a"], tenants["b"]
    tid = str(uuid4())
    owner = auth(tenants["owner"])
    assert client.put(url(rid, tid), headers=owner, json=body()).status_code == 201
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
        with conn.transaction():
            assert live_tables.require_active_table(conn, rid, tid) is None
            for invalid_rid, invalid_id in [(other, tid), (rid, str(uuid4())), (rid, "bad")]:
                with pytest.raises(MembershipError) as exc:
                    live_tables.require_active_table(conn, invalid_rid, invalid_id)
                assert (exc.value.status_code, exc.value.code, exc.value.fields) == (422, "table_invalid", ["table_id"])
    # Possession of a link/table UUID does not make a staff token; no actor IDs in URL.
    error(client.get(url(rid, tid), headers={"X-Table-ID": tid}), 401, "staff_auth_required")
    assert client.put(url(rid, tid), headers=owner, json=body(1, active=False)).status_code == 200
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
        with conn.transaction(), pytest.raises(MembershipError) as exc:
            live_tables.require_active_table(conn, rid, tid)
        assert exc.value.code == "table_invalid"


def test_concurrency_version_duplicate_and_queued_revocation(client, auth, tenants, staff_runtime_url, postgres_database_url, monkeypatch):
    rid = tenants["a"]
    tid = str(uuid4())
    assert client.put(url(rid, tid), headers=auth(tenants["owner"]), json=body()).status_code == 201

    def race(cases):
        barrier = Barrier(2)

        def mutate(case):
            target, change, actor = case
            with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
                barrier.wait(timeout=5)
                try:
                    result, _ = live_tables.put_table(conn, StaffPrincipal(sub=tenants[actor]), rid, target, live_tables.TableUpdate.model_validate(change))
                    return str(result.version)
                except MembershipError as exc:
                    return exc.code

        with ThreadPoolExecutor(max_workers=2) as pool:
            return sorted(pool.map(mutate, cases))

    assert race([(tid, body(1, "T2"), "owner"), (tid, body(1, "T3"), "second")]) == ["2", "version_conflict"]
    assert race([(str(uuid4()), body(label="Café"), "owner"),
                 (str(uuid4()), body(label="CAFE\u0301"), "second")]) == ["1", "label_conflict"]
    assert len(state(postgres_database_url, rid)) == 2

    reached = Event()
    real_lock = live_tables._lock_restaurant

    def observed_lock(*args, **kwargs):
        reached.set()
        return real_lock(*args, **kwargs)

    monkeypatch.setattr(live_tables, "_lock_restaurant", observed_lock)
    before = state(postgres_database_url, rid)

    def queued():
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
            try:
                live_tables.put_table(conn, StaffPrincipal(sub=tenants["owner"]), rid, tid,
                                      live_tables.TableUpdate.model_validate(body(2, "T4")))
            except MembershipError as exc:
                return exc.code
        return "unexpected_success"

    with ThreadPoolExecutor(max_workers=1) as pool:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute("SELECT 1 FROM live_restaurants WHERE restaurant_id=%s FOR UPDATE", (rid,))
            admin.execute("UPDATE live_memberships SET active=false WHERE restaurant_id=%s AND clerk_user_id=%s", (rid, tenants["owner"]))
            future = pool.submit(queued)
            assert reached.wait(timeout=5)
        assert future.result(timeout=5) == "not_found"
    assert state(postgres_database_url, rid) == before


def test_overflow_and_rollback_after_mutation(client, auth, tenants, postgres_database_url, staff_runtime_url, monkeypatch):
    rid, tid = tenants["a"], str(uuid4())
    headers = auth(tenants["owner"])
    assert client.put(url(rid, tid), headers=headers, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    real = live_tables._table

    def fail_response(row):
        raise MembershipError(503, "storage_unavailable", "Try later")

    monkeypatch.setattr(live_tables, "_table", fail_response)
    error(client.put(url(rid, tid), headers=headers, json=body(1, "Rolled back")), 503, "storage_unavailable")
    error(client.put(url(rid, str(uuid4())), headers=headers, json=body(label="New")), 503, "storage_unavailable")
    assert state(postgres_database_url, rid) == before
    monkeypatch.setattr(live_tables, "_table", real)
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_tables SET version=%s WHERE restaurant_id=%s AND id=%s", (MAX_VERSION, rid, tid))
    before = state(postgres_database_url, rid)
    error(client.put(url(rid, tid), headers=headers, json=body(MAX_VERSION, "Overflow")), 409, "version_conflict")
    assert state(postgres_database_url, rid) == before
    # A failed quote/checkout context check cannot be reused as a successful check.
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
        with pytest.raises(MembershipError) as exc:
            live_tables.require_active_table(conn, rid, tid)
        assert exc.value.status_code == 503


def test_same_table_context_does_not_change_existing_guest_identity_cart_or_receipt(
    client, auth, tenants, staff_runtime_url, postgres_database_url, monkeypatch
):
    """Existing guest endpoints only, not a claim of live quote/checkout E2E."""
    rid, tid = tenants["a"], str(uuid4())
    owner = auth(tenants["owner"])
    table = client.put(url(rid, tid), headers=owner, json=body())
    assert table.status_code == 201
    link = table.json()["url"]
    query = urlsplit(link).query
    monkeypatch.setenv("ORDERLY_DATA_MODE", "api")
    monkeypatch.setenv("ORDERLY_SESSION_SECRET", TEST_SECRET)
    monkeypatch.setenv("ORDERLY_ALLOWED_ORIGINS", TEST_ORIGIN)
    with TestClient(app, base_url=TEST_ORIGIN) as a, TestClient(app, base_url=TEST_ORIGIN) as b:
        token_a, token_b = bootstrap(a), bootstrap(b)
        assert token_a != token_b
        receipt_template = json.loads((ROOT / "tests/fixtures/contracts/c5.json").read_text())["positive"]["receipt"]
        ids = [str(uuid4()), str(uuid4())]
        with psycopg.connect(postgres_database_url) as admin:
            guests = [guest_id_for_token(admin, token) for token in (token_a, token_b)]
            assert guests[0] != guests[1]
            for guest, order_id, line in zip(guests, ids, ("line-a", "line-b")):
                receipt = deepcopy(receipt_template)
                receipt["id"] = order_id
                admin.execute(
                    "INSERT INTO guest_orders (id, owner_id, snapshot, created_at) VALUES (%s,%s,%s::jsonb,%s)",
                    (order_id, guest, json.dumps(receipt), receipt["created_at"]),
                )
                cart_item = {"id": line, "restaurant_id": rid, "menu_item_id": "fixture-item",
                             "name": "Synthetic item", "quantity": 1, "base_price_cents": 500,
                             "modifiers": []}
                admin.execute("INSERT INTO guest_carts (owner_id, revision, items) VALUES (%s,1,%s::jsonb)",
                              (guest, json.dumps([cart_item])))
        for guest in guests + ids + [token_a, token_b]:
            assert guest not in link
        for who, own, foreign, line in [(a, ids[0], ids[1], "line-a"), (b, ids[1], ids[0], "line-b")]:
            assert who.get(f"/v1/cart?{query}").json()["items"][0]["id"] == line
            assert [r["id"] for r in who.get(f"/v1/orders?{query}").json()] == [own]
            assert who.get(f"/v1/orders/{own}?{query}").status_code == 200
            assert who.get(f"/v1/orders/{foreign}?{query}").status_code == 404
        # Deactivation changes only table context, not the previously saved receipts.
        assert client.put(url(rid, tid), headers=owner, json=body(1, active=False)).status_code == 200
        assert a.get(f"/v1/orders/{ids[0]}?{query}").status_code == 200
        assert b.get(f"/v1/orders/{ids[0]}?{query}").status_code == 404


def test_active_context_row_lock_prevents_concurrent_deactivation(
    client, auth, tenants, staff_runtime_url, postgres_database_url
):
    rid, tid = tenants["a"], str(uuid4())
    headers = auth(tenants["owner"])
    assert client.put(url(rid, tid), headers=headers, json=body()).status_code == 201
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as reader:
        with reader.transaction():
            live_tables.require_active_table(reader, rid, tid)
            # Another real connection cannot make the table inactive while the
            # context-validation lock is held by the consumer's transaction.
            with psycopg.connect(staff_runtime_url, row_factory=dict_row) as writer:
                with writer.transaction():
                    writer.execute("SET LOCAL lock_timeout = '100ms'")
                    with pytest.raises(psycopg.errors.LockNotAvailable):
                        live_tables.put_table(writer, StaffPrincipal(sub=tenants["owner"]), rid, tid,
                                              live_tables.TableUpdate.model_validate(body(1, active=False)))
    assert client.put(url(rid, tid), headers=headers, json=body(1, active=False)).status_code == 200
    assert state(postgres_database_url, rid)[0]["active"] is False


def test_table_grants_and_effective_guard(client, auth, tenants, staff_runtime_url, postgres_database_url):
    from psycopg import sql
    from psycopg.conninfo import conninfo_to_dict
    from app.staff_db_security import assert_staff_runtime_role
    from scripts.configure_staff_runtime import grant_staff_runtime

    rid, tid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    role = conninfo_to_dict(staff_runtime_url)["user"]
    identity = sql.Identifier(role)
    assert client.put(url(rid, tid), headers=h, json=body()).status_code == 201
    before = state(postgres_database_url, rid)

    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as runtime:
        assert_staff_runtime_role(runtime)
        denied = [
            ("INSERT INTO live_tables (restaurant_id,id,label,active,version) VALUES (%s,%s,'Forbidden',true,7)", (rid, uuid4())),
            ("UPDATE live_tables SET id=%s WHERE restaurant_id=%s AND id=%s", (uuid4(), rid, tid)),
            ("UPDATE live_tables SET restaurant_id=%s WHERE restaurant_id=%s AND id=%s", (tenants["b"], rid, tid)),
            ("DELETE FROM live_tables WHERE restaurant_id=%s AND id=%s", (rid, tid)),
            ("TRUNCATE live_tables", ()),
            ("ALTER TABLE live_tables ADD COLUMN forbidden boolean", ()),
        ]
        for statement, params in denied:
            with pytest.raises(psycopg.errors.InsufficientPrivilege), runtime.transaction():
                runtime.execute(statement, params)

    # Each missing or excessive grant independently fails closed at the actual login.
    for statement in (
        "REVOKE SELECT ON public.live_tables FROM {}",
        "REVOKE INSERT (active) ON public.live_tables FROM {}",
        "REVOKE UPDATE (version) ON public.live_tables FROM {}",
        "GRANT INSERT ON public.live_tables TO {}",
        "GRANT INSERT (version) ON public.live_tables TO {}",
        "GRANT UPDATE (id) ON public.live_tables TO {}",
        "GRANT UPDATE (restaurant_id) ON public.live_tables TO {}",
        "GRANT DELETE ON public.live_tables TO {}",
        "GRANT TRUNCATE ON public.live_tables TO {}",
        "GRANT TRIGGER ON public.live_tables TO {}",
        "GRANT REFERENCES (id) ON public.live_tables TO {}",
        "GRANT UPDATE (label) ON public.live_tables TO {} WITH GRANT OPTION",
    ):
        with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
            admin.execute(sql.SQL(statement).format(identity))
        try:
            error(client.get(url(rid), headers=h), 503, "storage_unavailable")
            error(client.put(url(rid, tid), headers=h, json=body(1, "Denied")), 503, "storage_unavailable")
            assert state(postgres_database_url, rid) == before
        finally:
            with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
                grant_staff_runtime(admin, role)
        assert client.get(url(rid), headers=h).status_code == 200

    # Effective PUBLIC column rights must fail closed, not be hidden by direct grants.
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute("GRANT UPDATE (id) ON public.live_tables TO PUBLIC")
    try:
        error(client.get(url(rid), headers=h), 503, "storage_unavailable")
        error(client.put(url(rid, tid), headers=h, json=body(1, "Denied")), 503, "storage_unavailable")
    finally:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute("REVOKE UPDATE (id) ON public.live_tables FROM PUBLIC")

    # Ownership is forbidden even when the role has no elevated role attributes.
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        original_owner = admin.execute("SELECT current_user AS owner").fetchone()["owner"]
        admin.execute(sql.SQL("ALTER TABLE public.live_tables OWNER TO {}").format(identity))
    try:
        error(client.get(url(rid), headers=h), 503, "storage_unavailable")
    finally:
        with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
            admin.execute(sql.SQL("ALTER TABLE public.live_tables OWNER TO {}").format(sql.Identifier(original_owner)))
            grant_staff_runtime(admin, role)
            grant_staff_runtime(admin, role)

    assert state(postgres_database_url, rid) == before
    assert client.put(url(rid, tid), headers=h, json=body(1, "Allowed")).status_code == 200


def test_cycle02_settings_menu_guard_rejects_references_and_delegation(
    client, auth, tenants, staff_runtime_url, postgres_database_url
):
    """Independent C02-F01 reproduction: prior grants must fail closed too."""
    from psycopg import sql
    from psycopg.conninfo import conninfo_to_dict
    from app.staff_db_security import assert_staff_runtime_role
    from scripts.configure_staff_runtime import grant_staff_runtime

    rid, tid = tenants["a"], str(uuid4())
    headers = auth(tenants["owner"])
    role = conninfo_to_dict(staff_runtime_url)["user"]
    identity = sql.Identifier(role)
    assert client.put(url(rid, tid), headers=headers, json=body()).status_code == 201
    before = state(postgres_database_url, rid)

    def blocked():
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as runtime:
            with pytest.raises(MembershipError) as exc:
                assert_staff_runtime_role(runtime)
            assert (exc.value.status_code, exc.value.code) == (503, "storage_unavailable")
        error(client.get(url(rid), headers=headers), 503, "storage_unavailable")
        error(client.put(url(rid, tid), headers=headers, json=body(1, "Denied")), 503, "storage_unavailable")
        assert state(postgres_database_url, rid) == before

    for table, column in (
        ("restaurants", "id"), ("live_restaurants", "restaurant_id"),
        ("menu_items", "id"), ("live_menu_items", "id"),
    ):
        target = sql.Identifier("public", table)
        col = sql.Identifier(column)
        for grantee in (identity, sql.SQL("PUBLIC")):
            with psycopg.connect(postgres_database_url) as admin:
                admin.execute(sql.SQL("GRANT REFERENCES ({}) ON {} TO {}").format(col, target, grantee))
            try:
                blocked()
                if grantee == sql.SQL("PUBLIC"):
                    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
                        grant_staff_runtime(admin, role)
                    blocked()  # Direct regrant must not mask effective PUBLIC rights.
            finally:
                with psycopg.connect(postgres_database_url) as admin:
                    admin.execute(sql.SQL("REVOKE REFERENCES ({}) ON {} FROM {}").format(col, target, grantee))
            assert client.get(url(rid), headers=headers).status_code == 200
        # Table-level REFERENCES must be rejected, not only column privileges.
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute(sql.SQL("GRANT REFERENCES ON {} TO {}").format(target, identity))
        try:
            blocked()
        finally:
            with psycopg.connect(postgres_database_url) as admin:
                admin.execute(sql.SQL("REVOKE REFERENCES ON {} FROM {}").format(target, identity))

    for table, privilege in (
        ("restaurants", "UPDATE (name)"), ("live_restaurants", "UPDATE (brand_label)"),
        ("live_menu_items", "INSERT (id)"), ("live_menu_items", "UPDATE (name)"),
        ("restaurants", "SELECT"), ("live_restaurants", "SELECT"),
        ("menu_items", "SELECT"), ("live_menu_items", "SELECT"),
        ("menu_items", "SELECT (id)"),
    ):
        target = sql.Identifier("public", table)
        right = sql.SQL(privilege)  # Fixed test-owned SQL privilege expressions.
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute(sql.SQL("GRANT {} ON {} TO {} WITH GRANT OPTION").format(right, target, identity))
        try:
            blocked()
        finally:
            with psycopg.connect(postgres_database_url) as admin:
                admin.execute(sql.SQL("REVOKE GRANT OPTION FOR {} ON {} FROM {}").format(right, target, identity))
        assert client.get(url(rid), headers=headers).status_code == 200

    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        admin.execute(sql.SQL("GRANT UPDATE (name) ON public.restaurants TO {} WITH GRANT OPTION").format(identity))
        grant_staff_runtime(admin, role)
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as runtime:
        assert_staff_runtime_role(runtime)
        assert not runtime.execute("SELECT has_column_privilege(current_user, 'public.restaurants', 'name', 'UPDATE WITH GRANT OPTION') AS allowed").fetchone()["allowed"]
    assert client.put(url(rid, tid), headers=headers, json=body(1, "Allowed")).status_code == 200
