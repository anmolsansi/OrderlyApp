"""RS-16 synthetic contract and actual restricted-login PostgreSQL proof."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier
from uuid import uuid4
import base64
import json

import psycopg
from psycopg import sql
from psycopg.rows import dict_row
from psycopg.conninfo import conninfo_to_dict
import pytest
from pydantic import ValidationError

from test_staff_memberships import auth, client, error, staff_runtime_url, tenants
from app import live_promotions as offers
from app.staff_db_security import assert_staff_runtime_role
from scripts.configure_staff_runtime import grant_staff_runtime

ROOT = Path(__file__).resolve().parents[2]


def path(rid, oid=None):
    base = f"/v1/live/staff/restaurants/{rid}/offers"
    return base if oid is None else f"{base}/{oid}"


def body(version=0, code="demo-10", **changes):
    return dict(expected_version=version, code=code, starts_at="2026-10-11T09:00:00+00:00",
                ends_at="2026-10-11T10:00:00+00:00", min_subtotal_minor=100, percent_bps=1000,
                max_discount_minor=200, max_redemptions=50, active=False) | changes


def state(database, rid):
    with psycopg.connect(database, row_factory=dict_row) as conn:
        return (conn.execute("SELECT * FROM live_offers WHERE restaurant_id=%s ORDER BY id", (rid,)).fetchall(),
                conn.execute("SELECT * FROM live_offer_audit WHERE restaurant_id=%s ORDER BY offer_id, version", (rid,)).fetchall(),
                conn.execute("SELECT * FROM live_redemptions WHERE restaurant_id=%s ORDER BY order_id", (rid,)).fetchall())


def test_contract_fixture():
    fixture = json.loads((ROOT / "tests/fixtures/restaurant-service/v1.json").read_text())
    record = fixture["contracts"]["CON-16"]
    wire = next(x for x in fixture["wire_cases"] if x["contract"] == "CON-16")
    assert offers.Offer.model_validate(record["positive"]["payload"]).model_dump() == wire["response"]
    assert offers.OfferUpdate.model_validate(wire["request"]).model_dump() == body(1, "DEMO-10")
    assert offers.Offers(offers=[], next_cursor=None).model_dump() == {"offers": [], "next_cursor": None}
    for case in record["negative"]:
        if case["name"] == "foreign_restaurant":
            assert case["expected_status"] == 404
        else:
            with pytest.raises(ValidationError):
                offers.OfferUpdate.model_validate(body() | {case["path"]: case["value"]})


@pytest.mark.parametrize("patch", [
    {"code": "ßAA"}, {"code": "abc "}, {"code": "a_b"}, {"code": "ab"}, {"code": "x"*33},
    {"starts_at": "2026-10-11"}, {"starts_at": "2026-10-11T09:00:00+05:30"},
    {"starts_at": 1}, {"ends_at": "2026-10-11T09:00:00Z"}, {"ends_at": "2026-02-30T10:00:00Z"},
    {"percent_bps": 0}, {"percent_bps": 10001}, {"percent_bps": 1.1},
    {"max_discount_minor": 0}, {"max_discount_minor": True}, {"max_discount_minor": "10"},
    {"min_subtotal_minor": -1}, {"min_subtotal_minor": 2147483648}, {"max_redemptions": 0},
    {"max_redemptions": 2147483648}, {"expected_version": True}, {"expected_version": -1},
    {"expected_version": offers.MAX_VERSION + 1}, {"active": 1}, {"consumed": 0},
])
def test_strict_validation(patch):
    with pytest.raises(ValidationError):
        offers.OfferUpdate.model_validate(body() | patch)


def test_create_update_counter_and_noop(client, auth, tenants, postgres_database_url):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    created = client.put(path(rid, oid), headers=h, json=body())
    assert created.status_code == 201, created.text
    expected = body(0, "DEMO-10")
    del expected["expected_version"]
    expected.update(id=oid, restaurant_id=rid, version=1, consumed=0)
    assert created.json() == expected
    assert client.get(path(rid, oid), headers=h).json() == expected
    assert client.put(path(rid, oid), headers=h, json=body(1)).json() == expected
    # Model consumption using the isolated administrative fixture, not the runtime.
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_offers SET consumed=4 WHERE restaurant_id=%s AND id=%s", (rid, oid))
    before = state(postgres_database_url, rid)
    error(client.put(path(rid, oid), headers=h, json=body(1, max_redemptions=3)), 422, "invalid_input", ["max_redemptions"])
    error(client.put(path(rid, oid), headers=h, json=body(0)), 409, "version_conflict", ["expected_version"])
    assert state(postgres_database_url, rid) == before
    edited = client.put(path(rid, oid), headers=h, json=body(1, max_redemptions=4, active=True))
    assert edited.status_code == 200, edited.text
    assert edited.json() == expected | {"version": 2, "consumed": 4, "max_redemptions": 4, "active": True}
    assert [x["version"] for x in state(postgres_database_url, rid)[1]] == [1, 2]


def test_tenant_denials_duplicate_and_revoke(client, auth, tenants, postgres_database_url):
    rid, other, oid = tenants["a"], tenants["b"], str(uuid4())
    h, foreign = auth(tenants["owner"]), auth(tenants["foreign"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    error(client.put(path(rid, str(uuid4())), headers=h, json=body(code="DEMO-10")), 409, "code_conflict", ["code"])
    for headers, status, code in [({}, 401, "staff_auth_required"),
            (auth(tenants["staff"]), 403, "permission_denied"), (auth(tenants["cashier"]), 403, "permission_denied"),
            (foreign, 404, "not_found")]:
        error(client.get(path(rid), headers=headers), status, code)
        error(client.get(path(rid, oid), headers=headers), status, code)
        error(client.put(path(rid, oid), headers=headers, json=body(1, active=True)), status, code)
    error(client.put(path(other, oid), headers=foreign, json=body(1)), 404, "not_found")
    assert client.put(path(other, oid), headers=foreign, json=body()).status_code == 201
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_memberships SET active=false WHERE restaurant_id=%s AND clerk_user_id=%s", (rid, tenants["owner"]))
    error(client.put(path(rid, oid), headers=h, json=body(1)), 404, "not_found")
    assert state(postgres_database_url, rid) == before


def test_keyset_pagination_and_query_validation(client, auth, tenants, postgres_database_url):
    rid, other = tenants["a"], tenants["b"]
    h = auth(tenants["owner"])
    ids = sorted(str(uuid4()) for _ in range(3))
    for i, oid in enumerate(reversed(ids)):
        assert client.put(path(rid, oid), headers=h, json=body(code=f"P-{i}")).status_code == 201
    p1 = client.get(path(rid), params={"limit": 2}, headers=h).json()
    assert [x["id"] for x in p1["offers"]] == ids[:2]
    assert p1["next_cursor"]
    p2 = client.get(path(rid), params={"limit": 2, "cursor": p1["next_cursor"]}, headers=h).json()
    assert [x["id"] for x in p2["offers"]] == ids[2:] and p2["next_cursor"] is None
    error(client.get(path(other), params={"cursor": p1["next_cursor"]}, headers=auth(tenants["foreign"])), 422, "invalid_input", ["cursor"])
    for query, field in [("limit=0","limit"), ("limit=101","limit"), ("limit=1&limit=2","limit"), ("cursor=bad!","cursor"), ("foo=1","foo")]:
        error(client.get(path(rid)+"?"+query, headers=h), 422, "invalid_input", [field])


def test_offer_cursor_openapi_matches_nonempty_validation():
    from fastapi import FastAPI
    from app.staff_routes import router

    app = FastAPI()
    app.include_router(router)
    operation = app.openapi()["paths"]["/v1/live/staff/restaurants/{rid}/offers"]["get"]
    cursor = next(p for p in operation["parameters"] if p["name"] == "cursor")
    assert cursor["required"] is False
    assert cursor["schema"] == {"type": "string", "minLength": 1, "maxLength": 2048}


def test_invalid_list_queries_do_not_open_database(client, auth, tenants, monkeypatch):
    from app import staff_routes

    def forbidden_connection():
        pytest.fail("malformed query opened a database connection")

    monkeypatch.setattr(staff_routes, "staff_connection", forbidden_connection)
    h = auth(tenants["owner"])
    malformed_cursors = (
        "bad!", "a", "e30", "a" * 2049,
        base64.urlsafe_b64encode(json.dumps(
            [tenants["a"], "not-a-timestamp", str(uuid4())]).encode()
        ).decode().rstrip("="),
        base64.urlsafe_b64encode(json.dumps(
            [tenants["a"], body()["starts_at"], "not-a-uuid"]).encode()
        ).decode().rstrip("="),
        base64.urlsafe_b64encode(json.dumps(
            [tenants["b"], body()["starts_at"], str(uuid4())]).encode()
        ).decode().rstrip("="),
    )
    for query, field in (("limit=abc", "limit"), ("limit=101", "limit"),
                         ("limit=1&limit=2", "limit"), ("foo=1", "foo"), ("cursor=", "cursor"),
                         ("cursor=a&cursor=b", "cursor"),
                         *((f"cursor={cursor}", "cursor") for cursor in malformed_cursors)):
        error(client.get(path(tenants["a"]) + "?" + query, headers=h), 422, "invalid_input", [field])


def test_database_requires_version_and_audit_for_rule_edit(client, auth, tenants, staff_runtime_url, postgres_database_url):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    for statement, exc in (
        ("UPDATE live_offers SET active=true WHERE restaurant_id=%s AND id=%s", psycopg.errors.CheckViolation),
        ("UPDATE live_offers SET active=true, version=version+2 WHERE restaurant_id=%s AND id=%s", psycopg.errors.CheckViolation),
        ("UPDATE live_offers SET active=true, version=version+1 WHERE restaurant_id=%s AND id=%s", psycopg.errors.ForeignKeyViolation),
    ):
        with pytest.raises(exc), psycopg.connect(staff_runtime_url) as conn:
            conn.execute(statement, (rid, oid))
        assert state(postgres_database_url, rid) == before
    # Even two direct edits in one transaction cannot skip an intermediate audit.
    with pytest.raises(psycopg.errors.ForeignKeyViolation), psycopg.connect(staff_runtime_url) as conn:
        conn.execute("UPDATE live_offers SET active=true, version=version+1 WHERE restaurant_id=%s AND id=%s", (rid, oid))
        conn.execute("UPDATE live_offers SET active=false, version=version+1 WHERE restaurant_id=%s AND id=%s", (rid, oid))
        conn.execute("INSERT INTO live_offer_audit (restaurant_id,offer_id,version,actor) VALUES (%s,%s,3,%s)", (rid, oid, tenants["owner"]))
    assert state(postgres_database_url, rid) == before
    assert client.put(path(rid, oid), headers=h, json=body(1, active=True)).status_code == 200
    rows, audit, _ = state(postgres_database_url, rid)
    assert rows[0]["version"] == 2 and [a["version"] for a in audit] == [1, 2]


def test_audit_rejects_future_version_and_nonowner_actor(client, auth, tenants, staff_runtime_url, postgres_database_url):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    insert = "INSERT INTO live_offer_audit (restaurant_id,offer_id,version,actor) VALUES (%s,%s,2,%s)"
    with pytest.raises(psycopg.errors.CheckViolation), psycopg.connect(staff_runtime_url) as conn:
        conn.execute(insert, (rid, oid, tenants["owner"]))
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_memberships SET active=false WHERE restaurant_id=%s AND clerk_user_id=%s", (rid, tenants["second"]))
    for actor in (tenants["staff"], tenants["cashier"], tenants["foreign"], tenants["unknown"], tenants["second"]):
        with pytest.raises(psycopg.errors.CheckViolation), psycopg.connect(staff_runtime_url) as conn:
            conn.execute("UPDATE live_offers SET active=true, version=version+1 WHERE restaurant_id=%s AND id=%s", (rid, oid))
            conn.execute(insert, (rid, oid, actor))
        assert state(postgres_database_url, rid) == before
    assert client.put(path(rid, oid), headers=h, json=body(1, active=True)).status_code == 200
    assert [a["actor"] for a in state(postgres_database_url, rid)[1]] == [tenants["owner"]] * 2


def test_concurrent_edit_and_duplicate_race(client, auth, tenants, postgres_database_url):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    def race(paths, bodies):
        barrier = Barrier(2)
        def action(i):
            barrier.wait(timeout=5)
            return client.put(paths[i], headers=h, json=bodies[i]).status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            return sorted(pool.map(action, range(2)))
    assert race([path(rid,oid)]*2, [body(1, percent_bps=2000), body(1, percent_bps=3000)]) == [200,409]
    assert race([path(rid,str(uuid4())),path(rid,str(uuid4()))], [body(code="RACE")]*2) == [201,409]
    rows, audit, _ = state(postgres_database_url, rid)
    assert len(rows) == 2 and len(audit) == 3


def test_privileges_and_failed_audit_roll_back(client, auth, tenants, staff_runtime_url, postgres_database_url):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
        assert_staff_runtime_role(conn)
        for statement in (
            "UPDATE live_offers SET consumed=1",
            "UPDATE live_offers SET id=id",
            "UPDATE live_offers SET restaurant_id=restaurant_id",
            "DELETE FROM live_offers",
            "TRUNCATE live_offers",
            "SELECT * FROM live_redemptions",
            "DELETE FROM live_offer_audit",
        ):
            with pytest.raises(psycopg.errors.InsufficientPrivilege), conn.transaction():
                conn.execute(statement)
    assert state(postgres_database_url, rid) == before
    role = sql.Identifier(conninfo_to_dict(staff_runtime_url)["user"])
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        admin.execute(sql.SQL("GRANT UPDATE (consumed) ON live_offers TO {}").format(role))
    error(client.put(path(rid, oid), headers=h, json=body(1, active=True)), 503, "storage_unavailable")
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        grant_staff_runtime(admin, conninfo_to_dict(staff_runtime_url)["user"])
        # Inject an isolated tenant-specific audit INSERT failure; the write must roll back.
        trigger = sql.Identifier("test_offer_audit_failure_" + uuid4().hex)
        admin.execute(sql.SQL("CREATE TRIGGER {} BEFORE INSERT ON live_offer_audit FOR EACH ROW WHEN (NEW.restaurant_id = {}) EXECUTE FUNCTION public.live_reject_history_mutation()").format(trigger, sql.Literal(rid)))
    try:
        before = state(postgres_database_url, rid)
        error(client.put(path(rid, oid), headers=h, json=body(1, active=True)), 503, "storage_unavailable")
        assert state(postgres_database_url, rid) == before
    finally:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute(sql.SQL("DROP TRIGGER {} ON live_offer_audit").format(trigger))


@pytest.mark.parametrize("phantom", [False, True])
def test_migration_013_preserves_history_or_rolls_back_on_phantom(postgres_database_url, phantom):
    import os
    import subprocess
    import sys
    from psycopg.conninfo import make_conninfo
    from scripts.migrate import migration_checksum, validated_migrations

    db = "rs16_audit_upgrade_" + uuid4().hex[:12]
    admin_url = make_conninfo(postgres_database_url, dbname="postgres")
    temp_url = make_conninfo(postgres_database_url, dbname=db)
    with psycopg.connect(admin_url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(db)))
    try:
        oid = str(uuid4())
        with psycopg.connect(temp_url) as conn:
            conn.execute("CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, checksum_sha256 TEXT, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())")
            for migration in validated_migrations()[:12]:
                conn.execute(migration.read_text(encoding="utf-8"))
                conn.execute("INSERT INTO schema_migrations(version,checksum_sha256) VALUES (%s,%s)", (migration.name, migration_checksum(migration)))
            conn.execute("INSERT INTO restaurants (id,name,cuisine,rating,delivery_minutes,delivery_fee_cents,image_emoji,is_open,tags) VALUES ('r1','Old','Indian',4.5,'20m',100,'🍛',true,'[]'::jsonb)")
            conn.execute("INSERT INTO live_restaurants (restaurant_id,brand_label) VALUES ('r1','Old Brand')")
            conn.execute("INSERT INTO live_memberships(restaurant_id,clerk_user_id,role) VALUES ('r1','owner','owner')")
            conn.execute("INSERT INTO live_offers(restaurant_id,id,code,starts_at,ends_at,min_subtotal_minor,percent_bps,max_discount_minor,max_redemptions) VALUES ('r1',%s,'OLD','2026-10-11T09:00:00Z','2026-10-11T10:00:00Z',100,1000,200,50)", (oid,))
            conn.execute("INSERT INTO live_offer_audit(restaurant_id,offer_id,version,actor) VALUES ('r1',%s,1,'owner')", (oid,))
            if phantom:
                conn.execute("INSERT INTO live_offer_audit(restaurant_id,offer_id,version,actor) VALUES ('r1',%s,2,'owner')", (oid,))
        before = state(temp_url, "r1")
        with psycopg.connect(temp_url) as conn:
            ledger = conn.execute("SELECT version,checksum_sha256,applied_at FROM schema_migrations ORDER BY version").fetchall()
        run = subprocess.run([sys.executable, "backend/scripts/migrate.py"], cwd=ROOT,
                             env=dict(os.environ, DATABASE_URL=temp_url), capture_output=True, text=True, check=False)
        if phantom:
            assert run.returncode != 0
            assert "offer audit contains future-version evidence" in run.stderr
        else:
            assert run.returncode == 0, run.stderr
        assert state(temp_url, "r1") == before
        with psycopg.connect(temp_url) as conn:
            after = conn.execute("SELECT version,checksum_sha256,applied_at FROM schema_migrations ORDER BY version").fetchall()
            assert after[:12] == ledger
            assert len(after) == (12 if phantom else 13)
            count = conn.execute("SELECT count(*) FROM pg_trigger WHERE tgrelid='public.live_offer_audit'::regclass AND tgname='live_offer_audit_insert_guard'").fetchone()[0]
            assert count == (0 if phantom else 1)
    finally:
        with psycopg.connect(admin_url, autocommit=True) as admin:
            admin.execute("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=%s AND pid<>pg_backend_pid()", (db,))
            admin.execute(sql.SQL("DROP DATABASE IF EXISTS {}").format(sql.Identifier(db)))


def test_runtime_guard_rejects_offer_audit_trigger_drift(client, auth, tenants, staff_runtime_url, postgres_database_url):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    before = state(postgres_database_url, rid)
    runtime = sql.Identifier(conninfo_to_dict(staff_runtime_url)["user"])
    with psycopg.connect(postgres_database_url) as admin:
        owner = sql.Identifier(admin.execute("SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid = 'public.live_validate_offer_audit_insert()'::regprocedure").fetchone()[0])
        admin.execute(sql.SQL("ALTER FUNCTION public.live_validate_offer_audit_insert() OWNER TO {}").format(runtime))
    try:
        error(client.get(path(rid), headers=h), 503, "storage_unavailable")
        error(client.put(path(rid, oid), headers=h, json=body(1, active=True)), 503, "storage_unavailable")
        assert state(postgres_database_url, rid) == before
    finally:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute(sql.SQL("ALTER FUNCTION public.live_validate_offer_audit_insert() OWNER TO {}").format(owner))
    assert client.get(path(rid), headers=h).status_code == 200
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute("ALTER TABLE public.live_offer_audit DISABLE TRIGGER live_offer_audit_insert_guard")
    try:
        error(client.put(path(rid, oid), headers=h, json=body(1, active=True)), 503, "storage_unavailable")
        assert state(postgres_database_url, rid) == before
    finally:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute("ALTER TABLE public.live_offer_audit ENABLE TRIGGER live_offer_audit_insert_guard")
    assert client.put(path(rid, oid), headers=h, json=body(1, active=True)).status_code == 200


def test_queued_membership_revocation(client, auth, tenants, staff_runtime_url, postgres_database_url, monkeypatch):
    from threading import Event
    from app.staff_identity import StaffPrincipal
    from app.staff_memberships import MembershipError
    rid, oid = tenants["a"], str(uuid4())
    assert client.put(path(rid, oid), headers=auth(tenants["owner"]), json=body()).status_code == 201
    reached = Event()
    real_lock = offers._lock_restaurant
    def observed_lock(*args, **kwargs):
        reached.set()
        return real_lock(*args, **kwargs)
    monkeypatch.setattr(offers, "_lock_restaurant", observed_lock)
    before = state(postgres_database_url, rid)
    def queued():
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
            try:
                offers.put_offer(conn, StaffPrincipal(tenants["owner"]), rid, oid,
                                 offers.OfferUpdate.model_validate(body(1, active=True)))
            except MembershipError as exc:
                return exc.code
        return "unexpected_success"
    with ThreadPoolExecutor(max_workers=1) as pool:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute("SELECT 1 FROM live_restaurants WHERE restaurant_id=%s FOR UPDATE", (rid,))
            admin.execute("UPDATE live_memberships SET active=false WHERE restaurant_id=%s AND clerk_user_id=%s",
                          (rid, tenants["owner"]))
            future = pool.submit(queued)
            assert reached.wait(timeout=5)
        assert future.result(timeout=5) == "not_found"
    assert state(postgres_database_url, rid) == before


def test_redemption_and_receipt_history_survive_edit(client, auth, tenants, postgres_database_url):
    rid, other, oid, order_id = tenants["a"], tenants["b"], str(uuid4()), str(uuid4())
    h = auth(tenants["owner"])
    assert client.put(path(rid, oid), headers=h, json=body()).status_code == 201
    # Admin-only seed simulates the future consumer's already committed history.
    snapshot = {"restaurant_id": rid, "id": order_id, "offer_version": 1}
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        for tenant in (rid, other):
            admin.execute("INSERT INTO live_orders(restaurant_id,id,status,created_at,updated_at) VALUES (%s,%s,'Submitted',now(),now())", (tenant, order_id))
        admin.execute("INSERT INTO live_receipts(restaurant_id,id,snapshot) VALUES (%s,%s,%s::jsonb)", (rid, order_id, json.dumps(snapshot)))
        admin.execute("INSERT INTO live_redemptions(restaurant_id,offer_id,order_id,offer_version) VALUES (%s,%s,%s,1)", (rid, oid, order_id))
        admin.execute("UPDATE live_offers SET consumed=1 WHERE restaurant_id=%s AND id=%s", (rid, oid))
        with pytest.raises(psycopg.errors.ForeignKeyViolation), admin.transaction():
            admin.execute("INSERT INTO live_redemptions(restaurant_id,offer_id,order_id,offer_version) VALUES (%s,%s,%s,1)", (other, oid, order_id))
    before = state(postgres_database_url, rid)
    result = client.put(path(rid, oid), headers=h, json=body(1, active=True))
    assert result.status_code == 200 and result.json()["consumed"] == 1
    assert state(postgres_database_url, rid)[2] == before[2]
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        assert admin.execute("SELECT snapshot FROM live_receipts WHERE restaurant_id=%s AND id=%s", (rid, order_id)).fetchone()["snapshot"] == snapshot


@pytest.mark.parametrize("patch,field", [({"percent_bps": 10001},"percent_bps"), ({"max_discount_minor": True},"max_discount_minor"),
                                        ({"ends_at": "2026-10-11T08:00:00Z"},"ends_at"), ({"max_redemptions": 0},"max_redemptions")])
def test_invalid_http_does_not_write(client, auth, tenants, postgres_database_url, patch, field):
    rid, oid = tenants["a"], str(uuid4())
    before = state(postgres_database_url, rid)
    error(client.put(path(rid, oid), headers=auth(tenants["owner"]), json=body() | patch), 422, "invalid_input", [field])
    assert state(postgres_database_url, rid) == before


def test_ordering_and_index_across_start_times(client, auth, tenants, postgres_database_url):
    rid, h = tenants["a"], auth(tenants["owner"])
    early, later = str(uuid4()), str(uuid4())
    assert client.put(path(rid, early), headers=h, json=body(code="EARLY")).status_code == 201
    assert client.put(path(rid, later), headers=h, json=body(code="LATER",
        starts_at="2026-10-11T09:30:00Z")).status_code == 201
    first = client.get(path(rid), headers=h, params={"limit": 1}).json()
    assert first["offers"][0]["id"] == later
    second = client.get(path(rid), headers=h, params={"limit": 1, "cursor": first["next_cursor"]}).json()
    assert second["offers"][0]["id"] == early and second["next_cursor"] is None
    with psycopg.connect(postgres_database_url) as admin:
        definition = admin.execute("SELECT indexdef FROM pg_indexes WHERE indexname='live_offers_restaurant_start_id'").fetchone()[0]
        assert "(restaurant_id, starts_at DESC, id)" in definition


def test_oversized_duplicate_body_and_disabled_entrypoint(client, auth, tenants, postgres_database_url, monkeypatch):
    rid, oid = tenants["a"], str(uuid4())
    h = auth(tenants["owner"])
    before = state(postgres_database_url, rid)
    error(client.put(path(rid, oid), headers=h, content="x"*65537), 422, "invalid_input", ["body"])
    error(client.put(path(rid, oid), headers=h, content='{"code":"ABC","code":"DEF"}'), 422, "invalid_input", ["body"])
    monkeypatch.setenv("ORDERLY_LIVE_ENABLED", "0")
    error(client.put(path(rid, oid), headers=h, json=body()), 503, "storage_unavailable")
    assert state(postgres_database_url, rid) == before
