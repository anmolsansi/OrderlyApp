"""RS-10 / CON-10 / W7-C/D synthetic acceptance through restricted PostgreSQL runtime login."""
from __future__ import annotations

import copy
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys
from threading import Barrier, Event
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import ValidationError

from test_staff_memberships import auth, client, error, staff_runtime_url, tenants

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app import live_menu, store
from app.staff_db_security import assert_staff_runtime_role
from app.staff_identity import StaffPrincipal
from app.staff_memberships import MAX_VERSION, MembershipError
from scripts.configure_staff_runtime import grant_staff_runtime
from scripts.migrate import migration_checksum, validated_migrations


def menu_url(rid: str) -> str:
    return f"/v1/live/staff/restaurants/{rid}/menu"


def item_url(rid: str, item_id: str) -> str:
    return f"{menu_url(rid)}/{item_id}"


def availability_url(rid: str, item_id: str) -> str:
    return f"{item_url(rid, item_id)}/availability"


def make_modifier_group(**overrides):
    base = {
        "id": "size",
        "name": "Portion Size",
        "type": "single",
        "required": True,
        "min_selected": 1,
        "max_selected": 1,
        "default_option_id": "regular",
        "options": [
            {"id": "regular", "name": "Regular", "price_delta_cents": 0, "available": True},
            {"id": "large", "name": "Large", "price_delta_cents": 5000, "available": True},
        ],
    }
    return base | overrides


def make_item(item_id: str | None = None, **overrides):
    base = {
        "id": item_id or str(uuid4()),
        "name": "Masala Dosa",
        "description": "Crisp rice crepe with spiced potato filling.",
        "price_cents": 18000,
        "image_emoji": "🥞",
        "popular": True,
        "available": True,
        "modifier_groups": [make_modifier_group()],
    }
    return base | overrides


def menu_state(url: str, rid: str) -> dict:
    with psycopg.connect(url, row_factory=dict_row) as conn:
        parent = conn.execute(
            "SELECT version, catalog_version FROM live_restaurants WHERE restaurant_id = %s",
            (rid,),
        ).fetchone()
        items = conn.execute(
            """SELECT id::text, restaurant_id, name, description, price_cents,
                      image_emoji, popular, available, modifier_groups
               FROM live_menu_items WHERE restaurant_id = %s ORDER BY id ASC""",
            (rid,),
        ).fetchall()
        return {"parent": parent, "items": items}


def next_live_unit_minor(item: dict, selections: dict[str, list[str]]) -> int:
    """Compute canonical INR paise unit total strictly with integers (RS-17 consumer preview)."""
    total = item["price_cents"]
    assert type(total) is int and 0 <= total <= live_menu.MAX_PRICE_MINOR
    groups = {g["id"]: g for g in item["modifier_groups"]}
    for group_id, option_ids in selections.items():
        options = {o["id"]: o for o in groups[group_id]["options"]}
        for opt_id in option_ids:
            opt = options[opt_id]
            assert opt["available"] is True
            delta = opt["price_delta_cents"]
            assert type(delta) is int and 0 <= delta <= live_menu.MAX_PRICE_MINOR
            total += delta
    return total


def _apply_mutation(payload: dict, case: dict) -> dict:
    doc = copy.deepcopy(payload)
    parts = case["path"].split(".")
    target = doc
    for part in parts[:-1]:
        target = target[int(part)] if isinstance(target, list) else target[part]
    leaf = int(parts[-1]) if isinstance(target, list) else parts[-1]
    if case["action"] == "add" or case["action"] == "replace":
        target[leaf] = case["value"]
    elif case["action"] == "remove":
        target.pop(leaf)
    return doc


def test_con10_fixture_bundle_positive_and_negative_contracts():
    fixture = json.loads((ROOT / "tests/fixtures/restaurant-service/v1.json").read_text())
    contract = fixture["contracts"]["CON-10"]
    wires = {case["id"]: case for case in fixture["wire_cases"] if case["contract"] == "CON-10"}

    # DTO-level positive fixture (legacy opaque fixture id "i-one" stays readable).
    parsed = live_menu.Menu.model_validate(contract["positive"]["payload"])
    assert parsed.restaurant_id == "r-demo"
    assert parsed.catalog_version == 1
    assert parsed.items[0].id == "i-one"
    assert parsed.items[0].price_cents == 1200

    assert live_menu.Menu.model_validate(wires["CON-10-1"]["response"]) == parsed
    avail = live_menu.AvailabilityUpdate.model_validate(wires["CON-10-2"]["request"])
    assert avail.expected_catalog_version == 1 and avail.available is True
    assert live_menu.Menu.model_validate(wires["CON-10-2"]["response"]) == parsed

    # Write DTO rejects opaque non-UUID fixture id (new live items require canonical UUID).
    with pytest.raises(ValidationError):
        live_menu.LiveMenuItemInput.model_validate(contract["positive"]["payload"]["items"][0])

    # Negative schema cases from CON-10 fixture.
    for neg in contract["negative"]:
        if neg["name"] == "foreign_restaurant":
            assert neg["expected_status"] == 404
            continue
        mutated = _apply_mutation(contract["positive"]["payload"], neg)
        with pytest.raises(ValidationError):
            live_menu.Menu.model_validate(mutated)


@pytest.mark.parametrize(
    "item_overrides",
    [
        {"price_cents": -1},
        {"price_cents": 2_147_483_648},
        {"price_cents": True},
        {"price_cents": 12.5},
        {"price_cents": "1200"},
        {"id": str(uuid4()).upper()},
        {"id": "{" + str(uuid4()) + "}"},
        {"id": "i-one"},
        {"name": " "},
        {"name": "Line1\nLine2"},
        {"name": "Bad\x00Name"},
        {"name": "x" * 121},
        {"description": "x" * 1001},
        {"description": "bad\x00desc"},
        {"description": "bad\x7fdesc"},
        {"description": "bad\x85desc"},
        {"image_emoji": "bad\ndesc"},
        {"image_emoji": "bad\x85"},
        {"image_emoji": "🍕" * 17},
        {"popular": 1},
        {"available": "true"},
        {"extra_field": "nope"},
        {"modifier_groups": [make_modifier_group(id="g1"), make_modifier_group(id="g1")]},
        {"modifier_groups": [make_modifier_group(options=[])]},
        {
            "modifier_groups": [
                make_modifier_group(
                    options=[
                        {"id": "dup", "name": "A", "price_delta_cents": 0, "available": True},
                        {"id": "dup", "name": "B", "price_delta_cents": 100, "available": True},
                    ]
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    options=[{"id": "r", "name": "A", "price_delta_cents": -1, "available": True}],
                    default_option_id="r",
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    options=[{"id": "r", "name": "A", "price_delta_cents": 2_147_483_648, "available": True}],
                    default_option_id="r",
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    options=[{"id": "r", "name": "A", "price_delta_cents": True, "available": True}],
                    default_option_id="r",
                )
            ]
        },
        {"modifier_groups": [make_modifier_group(max_selected=2)]},
        {"modifier_groups": [make_modifier_group(min_selected=2, max_selected=2)]},
        {"modifier_groups": [make_modifier_group(required=True, min_selected=0)]},
        {"modifier_groups": [make_modifier_group(default_option_id="missing")]},
        {
            "modifier_groups": [
                make_modifier_group(
                    default_option_id="soldout",
                    options=[
                        {"id": "regular", "name": "Regular", "price_delta_cents": 0, "available": True},
                        {"id": "soldout", "name": "Sold Out", "price_delta_cents": 100, "available": False},
                    ],
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    type="multiple",
                    required=False,
                    min_selected=0,
                    max_selected=1,
                    default_option_id="regular",
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    type="multiple",
                    required=False,
                    min_selected=2,
                    max_selected=1,
                    default_option_id=None,
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    type="multiple",
                    required=False,
                    min_selected=0,
                    max_selected=3,
                    default_option_id=None,
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    type="multiple",
                    required=True,
                    min_selected=0,
                    max_selected=1,
                    default_option_id=None,
                )
            ]
        },
        {
            "modifier_groups": [
                make_modifier_group(
                    type="multiple",
                    required=True,
                    min_selected=2,
                    max_selected=2,
                    default_option_id=None,
                    options=[
                        {"id": "a", "name": "A", "price_delta_cents": 0, "available": True},
                        {"id": "b", "name": "B", "price_delta_cents": 100, "available": False},
                    ],
                )
            ]
        },
    ],
)
def test_strict_item_and_modifier_validation_rejects_invalid_inputs(item_overrides):
    with pytest.raises(ValidationError):
        live_menu.LiveMenuItemInput.model_validate(make_item(**item_overrides))


def test_valid_edge_values_and_no_silent_default_fill():
    zero_item = live_menu.LiveMenuItemInput.model_validate(
        make_item(
            price_cents=0,
            description="Line 1\n\tLine 2",
            image_emoji="👨‍🍳",
            modifier_groups=[
                make_modifier_group(default_option_id=None),  # required=True stays None, no silent fill
                make_modifier_group(
                    id="addons",
                    name="Add-ons",
                    type="multiple",
                    required=False,
                    min_selected=0,
                    max_selected=2,
                    default_option_id=None,
                ),
                make_modifier_group(
                    id="optional_single_unavailable",
                    name="Seasonal",
                    type="single",
                    required=False,
                    min_selected=0,
                    max_selected=1,
                    default_option_id=None,
                    options=[{"id": "x", "name": "Gone", "price_delta_cents": 0, "available": False}],
                ),
            ],
        )
    )
    assert zero_item.price_cents == 0
    assert zero_item.modifier_groups[0].default_option_id is None
    assert zero_item.image_emoji == "👨‍🍳"

    max_item = live_menu.LiveMenuItemInput.model_validate(
        make_item(price_cents=2_147_483_647, description="", image_emoji="", modifier_groups=[])
    )
    assert max_item.price_cents == 2_147_483_647


def test_round_trip_ordering_noop_and_availability_lifecycle(client, auth, tenants, postgres_database_url):
    rid = tenants["a"]
    owner_headers = auth(tenants["owner"])
    staff_headers = auth(tenants["staff"])

    empty = client.get(menu_url(rid), headers=owner_headers)
    assert empty.status_code == 200
    assert empty.headers["Cache-Control"] == "no-store"
    assert empty.json() == {"restaurant_id": rid, "catalog_version": 1, "items": []}

    id_high = "ffffffff-ffff-4fff-8fff-ffffffffffff"
    id_low = "00000000-0000-4000-8000-000000000001"
    item_a = make_item(id_high, price_cents=0, name="Complimentary Chutney", modifier_groups=[])
    item_b = make_item(id_low, price_cents=18000, name="Masala Dosa")

    created_a = client.put(
        item_url(rid, id_high),
        headers=owner_headers,
        json={"expected_catalog_version": 1, "item": item_a},
    )
    assert created_a.status_code == 201, created_a.text
    assert created_a.headers["Cache-Control"] == "no-store"
    assert created_a.json() == {"restaurant_id": rid, "catalog_version": 2, "items": [item_a]}

    created_b = client.put(
        item_url(rid, id_low),
        headers=owner_headers,
        json={"expected_catalog_version": 2, "item": item_b},
    )
    assert created_b.status_code == 201, created_b.text
    # Deterministic ORDER BY id ASC regardless of insertion order.
    assert [i["id"] for i in created_b.json()["items"]] == [id_low, id_high]
    assert created_b.json()["catalog_version"] == 3

    # Identical current-version full PUT is a true no-op.
    noop_full = client.put(
        item_url(rid, id_low),
        headers=owner_headers,
        json={"expected_catalog_version": 3, "item": item_b},
    )
    assert noop_full.status_code == 200
    assert noop_full.json()["catalog_version"] == 3

    # order_staff reads menu and toggles availability only.
    staff_read = client.get(menu_url(rid), headers=staff_headers)
    assert staff_read.status_code == 200
    assert staff_read.headers["Cache-Control"] == "no-store"
    assert staff_read.json() == created_b.json()

    disabled = client.put(
        availability_url(rid, id_low),
        headers=staff_headers,
        json={"expected_catalog_version": 3, "available": False},
    )
    assert disabled.status_code == 200
    assert disabled.headers["Cache-Control"] == "no-store"
    assert disabled.json()["catalog_version"] == 4
    updated_b = disabled.json()["items"][0]
    assert updated_b["available"] is False
    assert updated_b["price_cents"] == item_b["price_cents"]
    assert updated_b["modifier_groups"] == item_b["modifier_groups"]

    # Availability no-op keeps catalog_version unchanged.
    noop_avail = client.put(
        availability_url(rid, id_low),
        headers=staff_headers,
        json={"expected_catalog_version": 4, "available": False},
    )
    assert noop_avail.status_code == 200
    assert noop_avail.json()["catalog_version"] == 4

    # order_staff cannot edit price/modifiers via full PUT or availability route.
    tampered_item = dict(updated_b, price_cents=100)
    error(
        client.put(
            item_url(rid, id_low),
            headers=staff_headers,
            json={"expected_catalog_version": 4, "item": tampered_item},
        ),
        403,
        "permission_denied",
    )
    error(
        client.put(
            availability_url(rid, id_low),
            headers=staff_headers,
            json={"expected_catalog_version": 4, "available": True, "price_cents": 100},
        ),
        422,
        "invalid_input",
        ["price_cents"],
    )
    error(
        client.put(
            availability_url(rid, id_low),
            headers=staff_headers,
            json={"expected_catalog_version": 4, "available": True, "modifier_groups": []},
        ),
        422,
        "invalid_input",
        ["modifier_groups"],
    )
    assert client.get(menu_url(rid), headers=staff_headers).json()["catalog_version"] == 4
    assert client.get(menu_url(rid), headers=staff_headers).json()["items"][0]["price_cents"] == item_b["price_cents"]

    # Owner edit updates price and modifiers atomically.
    edited_b = make_item(id_low, price_cents=22500, name="Special Masala Dosa", available=True)
    edited = client.put(
        item_url(rid, id_low),
        headers=owner_headers,
        json={"expected_catalog_version": 4, "item": edited_b},
    )
    assert edited.status_code == 200
    assert edited.json()["catalog_version"] == 5
    assert edited.json()["items"][0] == edited_b

    # Stale expected_catalog_version returns 409 even for no-op payload.
    error(
        client.put(
            item_url(rid, id_low),
            headers=owner_headers,
            json={"expected_catalog_version": 4, "item": edited_b},
        ),
        409,
        "version_conflict",
        ["expected_catalog_version"],
    )
    error(
        client.put(
            availability_url(rid, id_low),
            headers=staff_headers,
            json={"expected_catalog_version": 4, "available": True},
        ),
        409,
        "version_conflict",
        ["expected_catalog_version"],
    )


def test_authorization_tenant_isolation_and_foreign_uuid_collision(
    client, auth, tenants, postgres_database_url, monkeypatch
):
    rid_a, rid_b, rid_demo = tenants["a"], tenants["b"], tenants["demo"]
    owner_a = auth(tenants["owner"])
    owner_b = auth(tenants["foreign"])
    staff_a = auth(tenants["staff"])
    cashier_a = auth(tenants["cashier"])

    item_a_id = str(uuid4())
    item_b_id = str(uuid4())
    item_a = make_item(item_a_id)
    item_b = make_item(item_b_id, name="Tenant B Secret Dish")

    assert client.put(item_url(rid_a, item_a_id), headers=owner_a, json={"expected_catalog_version": 1, "item": item_a}).status_code == 201
    assert client.put(item_url(rid_b, item_b_id), headers=owner_b, json={"expected_catalog_version": 1, "item": item_b}).status_code == 201

    before_a = menu_state(postgres_database_url, rid_a)
    before_b = menu_state(postgres_database_url, rid_b)

    # Unauthenticated calls fail 401.
    error(client.get(menu_url(rid_a)), 401, "staff_auth_required", [])
    error(client.put(item_url(rid_a, item_a_id), json={"expected_catalog_version": 2, "item": item_a}), 401, "staff_auth_required", [])
    error(client.put(availability_url(rid_a, item_a_id), json={"expected_catalog_version": 2, "available": False}), 401, "staff_auth_required", [])

    # Cashier denied on all three routes.
    error(client.get(menu_url(rid_a), headers=cashier_a), 403, "permission_denied")
    error(client.put(item_url(rid_a, item_a_id), headers=cashier_a, json={"expected_catalog_version": 2, "item": item_a}), 403, "permission_denied")
    error(client.put(availability_url(rid_a, item_a_id), headers=cashier_a, json={"expected_catalog_version": 2, "available": False}), 403, "permission_denied")

    # Unauthorized roles get 403/404 before malformed item_id validation.
    error(client.put(item_url(rid_a, "not-a-uuid"), headers=staff_a, json={"expected_catalog_version": 2, "item": item_a}), 403, "permission_denied")
    error(client.put(item_url(rid_a, "not-a-uuid"), headers=owner_b, json={"expected_catalog_version": 2, "item": item_a}), 404, "not_found")

    # Foreign restaurant and synthetic restaurant return 404.
    for actor_headers, target_rid in ((owner_b, rid_a), (owner_a, rid_demo)):
        error(client.get(menu_url(target_rid), headers=actor_headers), 404, "not_found")
        error(client.put(item_url(target_rid, item_a_id), headers=actor_headers, json={"expected_catalog_version": 2, "item": item_a}), 404, "not_found")
        error(client.put(availability_url(target_rid, item_a_id), headers=actor_headers, json={"expected_catalog_version": 2, "available": False}), 404, "not_found")

    # Cross-tenant UUID collision on create returns 404 without touching either tenant.
    colliding = make_item(item_b_id, name="Attempted Overwrite")
    error(
        client.put(item_url(rid_a, item_b_id), headers=owner_a, json={"expected_catalog_version": 2, "item": colliding}),
        404,
        "not_found",
    )
    # Foreign/missing item availability update returns 404.
    error(
        client.put(availability_url(rid_a, item_b_id), headers=staff_a, json={"expected_catalog_version": 2, "available": False}),
        404,
        "not_found",
    )

    # Path/body mismatch, malformed path UUID, duplicate keys, and oversized body return 422.
    error(client.put(item_url(rid_a, "not-a-uuid"), headers=owner_a, json={"expected_catalog_version": 2, "item": item_a}), 422, "invalid_input", ["item_id"])
    error(client.put(item_url(rid_a, str(uuid4())), headers=owner_a, json={"expected_catalog_version": 2, "item": item_a}), 422, "invalid_input", ["item.id"])
    error(client.put(availability_url(rid_a, "BAD"), headers=staff_a, json={"expected_catalog_version": 2, "available": False}), 422, "invalid_input", ["item_id"])
    error(client.put(item_url(rid_a, item_a_id), headers=owner_a, content='{"expected_catalog_version":2,"expected_catalog_version":3}'), 422, "invalid_input", ["body"])
    error(client.put(availability_url(rid_a, item_a_id), headers=staff_a, content=" " * (64 * 1024 + 1)), 422, "invalid_input", ["body"])
    error(client.put(availability_url(rid_a, item_a_id), headers=staff_a, json={"expected_catalog_version": 0, "available": False}), 422, "invalid_input", ["expected_catalog_version"])
    error(client.put(availability_url(rid_a, item_a_id), headers=staff_a, json={"expected_catalog_version": True, "available": False}), 422, "invalid_input", ["expected_catalog_version"])

    assert menu_state(postgres_database_url, rid_a) == before_a
    assert menu_state(postgres_database_url, rid_b) == before_b

    # Revoked membership immediately loses access; disabled flag fails closed 503.
    with psycopg.connect(postgres_database_url) as conn:
        conn.execute("UPDATE live_memberships SET active = false WHERE restaurant_id = %s AND clerk_user_id = %s", (rid_a, tenants["owner"]))
    error(client.get(menu_url(rid_a), headers=owner_a), 404, "not_found")
    error(client.put(item_url(rid_a, item_a_id), headers=owner_a, json={"expected_catalog_version": 2, "item": item_a}), 404, "not_found")

    monkeypatch.setenv("ORDERLY_LIVE_ENABLED", "0")
    error(client.get(menu_url(rid_a), headers=staff_a), 503, "storage_unavailable")


def test_concurrent_edits_and_queued_revocation(client, auth, tenants, staff_runtime_url, postgres_database_url, monkeypatch):
    rid = tenants["a"]
    seed_id = str(uuid4())
    seed_item = make_item(seed_id, price_cents=15000, available=True)
    assert client.put(item_url(rid, seed_id), headers=auth(tenants["owner"]), json={"expected_catalog_version": 1, "item": seed_item}).status_code == 201

    barrier = Barrier(2)

    def concurrent_edit(actor_key: str, price: int):
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
            barrier.wait(timeout=5)
            try:
                body = live_menu.MenuItemUpdate.model_validate(
                    {"expected_catalog_version": 2, "item": make_item(seed_id, price_cents=price)}
                )
                menu, _ = live_menu.put_menu_item(conn, StaffPrincipal(sub=tenants[actor_key]), rid, seed_id, body)
                return menu.catalog_version
            except MembershipError as exc:
                return exc.code

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda args: concurrent_edit(*args), [("owner", 16000), ("second", 17000)]))
    assert sorted(str(r) for r in results) == ["3", "version_conflict"]
    assert menu_state(postgres_database_url, rid)["parent"]["catalog_version"] == 3

    # Concurrent owner price edit vs order_staff availability toggle.
    barrier2 = Barrier(2)

    def owner_price():
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
            barrier2.wait(timeout=5)
            try:
                body = live_menu.MenuItemUpdate.model_validate(
                    {"expected_catalog_version": 3, "item": make_item(seed_id, price_cents=19000)}
                )
                menu, _ = live_menu.put_menu_item(conn, StaffPrincipal(sub=tenants["owner"]), rid, seed_id, body)
                return menu.catalog_version
            except MembershipError as exc:
                return exc.code

    def staff_toggle():
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
            barrier2.wait(timeout=5)
            try:
                body = live_menu.AvailabilityUpdate.model_validate({"expected_catalog_version": 3, "available": False})
                menu = live_menu.put_item_availability(conn, StaffPrincipal(sub=tenants["staff"]), rid, seed_id, body)
                return menu.catalog_version
            except MembershipError as exc:
                return exc.code

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(owner_price)
        f2 = pool.submit(staff_toggle)
        pair = sorted([str(f1.result(timeout=5)), str(f2.result(timeout=5))])
    assert pair == ["4", "version_conflict"]
    assert menu_state(postgres_database_url, rid)["parent"]["catalog_version"] == 4

    # Queued write rechecks membership revocation after waiting on parent FOR UPDATE lock.
    reached = Event()
    real_lock = live_menu._lock_restaurant

    def observed_lock(*args, **kwargs):
        reached.set()
        return real_lock(*args, **kwargs)

    monkeypatch.setattr(live_menu, "_lock_restaurant", observed_lock)
    before = menu_state(postgres_database_url, rid)

    def queued_writer():
        with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
            try:
                body = live_menu.AvailabilityUpdate.model_validate({"expected_catalog_version": 4, "available": True})
                live_menu.put_item_availability(conn, StaffPrincipal(sub=tenants["staff"]), rid, seed_id, body)
            except MembershipError as exc:
                return exc.code
        return "unexpected_success"

    with ThreadPoolExecutor(max_workers=1) as pool:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute("SELECT restaurant_id FROM live_restaurants WHERE restaurant_id = %s FOR UPDATE", (rid,))
            admin.execute("UPDATE live_memberships SET active = false WHERE restaurant_id = %s AND clerk_user_id = %s", (rid, tenants["staff"]))
            future = pool.submit(queued_writer)
            assert reached.wait(timeout=5)
        assert future.result(timeout=5) == "not_found"
    assert menu_state(postgres_database_url, rid) == before


def test_max_version_exhaustion_atomic_rollback_and_corrupt_data(client, auth, tenants, staff_runtime_url, postgres_database_url):
    rid = tenants["a"]
    headers = auth(tenants["owner"])
    iid = str(uuid4())
    item = make_item(iid)
    assert client.put(item_url(rid, iid), headers=headers, json={"expected_catalog_version": 1, "item": item}).status_code == 201

    # Atomic rollback if catalog_version bump fails after item write.
    constraint = sql.Identifier("rs10_fail_" + uuid4().hex)
    before = menu_state(postgres_database_url, rid)
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute(
            sql.SQL("ALTER TABLE live_restaurants ADD CONSTRAINT {} CHECK (restaurant_id <> {} OR catalog_version <> 3)").format(
                constraint, sql.Literal(rid)
            )
        )
    try:
        changed = dict(item, price_cents=25000)
        error(client.put(item_url(rid, iid), headers=headers, json={"expected_catalog_version": 2, "item": changed}), 503, "storage_unavailable")
        assert menu_state(postgres_database_url, rid) == before
    finally:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute(sql.SQL("ALTER TABLE live_restaurants DROP CONSTRAINT {}").format(constraint))

    # MAX_VERSION exhaustion: no-op succeeds, changed edit/create returns 409.
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute("UPDATE live_restaurants SET catalog_version = %s WHERE restaurant_id = %s", (MAX_VERSION, rid))
    assert client.put(item_url(rid, iid), headers=headers, json={"expected_catalog_version": MAX_VERSION, "item": item}).status_code == 200
    error(client.put(item_url(rid, iid), headers=headers, json={"expected_catalog_version": MAX_VERSION, "item": dict(item, price_cents=20000)}), 409, "version_conflict", ["expected_catalog_version"])
    error(client.put(availability_url(rid, iid), headers=headers, json={"expected_catalog_version": MAX_VERSION, "available": False}), 409, "version_conflict", ["expected_catalog_version"])
    new_id = str(uuid4())
    error(client.put(item_url(rid, new_id), headers=headers, json={"expected_catalog_version": MAX_VERSION, "item": make_item(new_id)}), 409, "version_conflict", ["expected_catalog_version"])

    # Non-READ-COMMITTED isolation rejected for direct callers.
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as conn:
        conn.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        with pytest.raises(MembershipError) as exc_info:
            live_menu.get_menu(conn, StaffPrincipal(sub=tenants["owner"]), rid)
        assert exc_info.value.status_code == 503

    # Corrupt stored JSONB fails closed.
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute("UPDATE live_restaurants SET catalog_version = 2 WHERE restaurant_id = %s", (rid,))
        admin.execute("UPDATE live_menu_items SET modifier_groups = %s WHERE restaurant_id = %s AND id = %s", (Jsonb([{"bad": True}]), rid, iid))
    error(client.get(menu_url(rid), headers=headers), 503, "storage_unavailable")
    error(client.put(availability_url(rid, iid), headers=headers, json={"expected_catalog_version": 2, "available": False}), 503, "storage_unavailable")


def test_db_constraints_least_privilege_grants_and_guard(client, auth, tenants, staff_runtime_url, postgres_database_url):
    rid = tenants["a"]
    role = conninfo_to_dict(staff_runtime_url)["user"]
    iid = str(uuid4())
    assert client.put(item_url(rid, iid), headers=auth(tenants["owner"]), json={"expected_catalog_version": 1, "item": make_item(iid)}).status_code == 201

    # Schema CHECK constraints enforce non-negative price, non-blank name, array modifier_groups.
    with psycopg.connect(postgres_database_url) as admin:
        for bad_sql, params in (
            ("INSERT INTO live_menu_items (id, restaurant_id, name, description, price_cents, image_emoji) VALUES (%s,%s,'Ok','',-1,'')", (uuid4(), rid)),
            ("INSERT INTO live_menu_items (id, restaurant_id, name, description, price_cents, image_emoji) VALUES (%s,%s,'   ','',100,'')", (uuid4(), rid)),
            ("INSERT INTO live_menu_items (id, restaurant_id, name, description, price_cents, image_emoji, modifier_groups) VALUES (%s,%s,'Ok','',100,'','{}'::jsonb)", (uuid4(), rid)),
        ):
            with pytest.raises(psycopg.errors.CheckViolation), admin.transaction():
                admin.execute(bad_sql, params)

    # Runtime login passes guard and cannot perform forbidden writes.
    with psycopg.connect(staff_runtime_url, row_factory=dict_row) as runtime:
        assert_staff_runtime_role(runtime)
        forbidden_statements = [
            ("INSERT INTO public.live_menu_items (id, restaurant_id, name, description, price_cents, image_emoji, created_at) VALUES (%s,%s,'X','',1,'',now())", (uuid4(), rid)),
            ("INSERT INTO public.live_menu_items (id, restaurant_id, name, description, price_cents, image_emoji, updated_at) VALUES (%s,%s,'X','',1,'',now())", (uuid4(), rid)),
            ("UPDATE public.live_menu_items SET id = %s WHERE id = %s", (uuid4(), iid)),
            ("UPDATE public.live_menu_items SET restaurant_id = %s WHERE id = %s", (tenants["b"], iid)),
            ("UPDATE public.live_menu_items SET created_at = now() WHERE id = %s", (iid,)),
            ("DELETE FROM public.live_menu_items WHERE id = %s", (iid,)),
            ("TRUNCATE TABLE public.live_menu_items", ()),
            ("INSERT INTO public.menu_items (id, restaurant_id, name, description, price_cents, image_emoji) VALUES (%s,%s,'X','',1,'')", ("m-" + uuid4().hex, rid)),
            ("UPDATE public.menu_items SET price_cents = 1 WHERE restaurant_id = %s", (rid,)),
            ("DELETE FROM public.menu_items WHERE restaurant_id = %s", (rid,)),
            ("UPDATE public.live_restaurants SET ordering_enabled = ordering_enabled WHERE restaurant_id = %s", (rid,)),
            ("UPDATE public.live_restaurants SET pricing_profile = pricing_profile WHERE restaurant_id = %s", (rid,)),
            ("UPDATE public.live_restaurants SET synthetic = synthetic WHERE restaurant_id = %s", (rid,)),
            ("UPDATE public.live_restaurants SET demo_owner_id = demo_owner_id WHERE restaurant_id = %s", (rid,)),
        ]
        for stmt, params in forbidden_statements:
            with pytest.raises(psycopg.errors.InsufficientPrivilege), runtime.transaction():
                runtime.execute(stmt, params)

    # Guard rejects accidental excess grants and missing catalog_version grant.
    headers = auth(tenants["owner"])
    for grant_stmt, revoke_stmt in (
        (sql.SQL("GRANT INSERT (created_at) ON public.live_menu_items TO {}"), sql.SQL("REVOKE INSERT (created_at) ON public.live_menu_items FROM {}")),
        (sql.SQL("GRANT UPDATE (price_cents) ON public.menu_items TO {}"), sql.SQL("REVOKE UPDATE (price_cents) ON public.menu_items FROM {}")),
        (sql.SQL("GRANT UPDATE (pricing_profile) ON public.live_restaurants TO {}"), sql.SQL("REVOKE UPDATE (pricing_profile) ON public.live_restaurants FROM {}")),
        (sql.SQL("GRANT DELETE ON public.live_menu_items TO {}"), sql.SQL("REVOKE DELETE ON public.live_menu_items FROM {}")),
        (sql.SQL("REVOKE UPDATE (catalog_version) ON public.live_restaurants FROM {}"), sql.SQL("GRANT UPDATE (catalog_version) ON public.live_restaurants TO {}")),
    ):
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute(grant_stmt.format(sql.Identifier(role)))
        try:
            error(client.get(menu_url(rid), headers=headers), 503, "storage_unavailable")
        finally:
            with psycopg.connect(postgres_database_url) as admin:
                admin.execute(revoke_stmt.format(sql.Identifier(role)))

    # PUBLIC grant must also be rejected by effective-privilege guard.
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute("GRANT SELECT ON public.live_menu_items TO PUBLIC")
        admin.execute("GRANT DELETE ON public.live_menu_items TO PUBLIC")
    try:
        error(client.get(menu_url(rid), headers=headers), 503, "storage_unavailable")
    finally:
        with psycopg.connect(postgres_database_url) as admin:
            admin.execute("REVOKE ALL ON public.live_menu_items FROM PUBLIC")

    # Re-running grant_staff_runtime twice revokes accidental direct grants and stays valid.
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        admin.execute(sql.SQL("GRANT DELETE ON public.live_menu_items TO {}").format(sql.Identifier(role)))
        grant_staff_runtime(admin, role)
        grant_staff_runtime(admin, role)
    assert client.get(menu_url(rid), headers=headers).status_code == 200


def test_price_edit_updates_next_calculation_preserves_receipt_and_mock_catalog(
    client, auth, tenants, postgres_database_url
):
    rid = tenants["a"]
    headers = auth(tenants["owner"])
    oid = uuid4()
    iid = str(uuid4())
    mock_item_id = "mock-" + uuid4().hex
    receipt = {
        "id": str(oid),
        "restaurant_id": rid,
        "items": [{"menu_item_id": iid, "name": "Masala Dosa", "unit_minor": 23000, "line_minor": 23000}],
        "totals": {"currency": "INR", "total_minor": 23000},
    }
    with psycopg.connect(postgres_database_url) as admin:
        admin.execute(
            "INSERT INTO menu_items (id, restaurant_id, name, description, price_cents, image_emoji) VALUES (%s,%s,'Mock Burger','USD cents',1299,'🍔')",
            (mock_item_id, rid),
        )
        admin.execute(
            "INSERT INTO live_orders (restaurant_id, id, status, created_at, updated_at) VALUES (%s,%s,'Completed',now(),now())",
            (rid, oid),
        )
        admin.execute("INSERT INTO live_receipts (restaurant_id, id, snapshot) VALUES (%s,%s,%s)", (rid, oid, Jsonb(receipt)))

    item_v1 = make_item(iid, price_cents=18000)
    assert client.put(item_url(rid, iid), headers=headers, json={"expected_catalog_version": 1, "item": item_v1}).status_code == 201
    # Zero-price live INR item must not leak into mock catalog or crash MenuItem(gt=0).
    zero_id = str(uuid4())
    assert client.put(item_url(rid, zero_id), headers=headers, json={"expected_catalog_version": 2, "item": make_item(zero_id, price_cents=0, modifier_groups=[])}).status_code == 201

    live_items = client.get(menu_url(rid), headers=headers).json()["items"]
    live_item_before = next(i for i in live_items if i["id"] == iid)
    assert next_live_unit_minor(live_item_before, {"size": ["large"]}) == 23000

    item_v2 = make_item(
        iid,
        price_cents=21000,
        modifier_groups=[
            make_modifier_group(
                options=[
                    {"id": "regular", "name": "Regular", "price_delta_cents": 0, "available": True},
                    {"id": "large", "name": "Large", "price_delta_cents": 7500, "available": True},
                ]
            )
        ],
    )
    edited = client.put(item_url(rid, iid), headers=headers, json={"expected_catalog_version": 3, "item": item_v2})
    assert edited.status_code == 200
    live_item_after = next(i for i in edited.json()["items"] if i["id"] == iid)
    assert next_live_unit_minor(live_item_after, {"size": ["large"]}) == 28500

    # Preserved historical receipt snapshot is byte-identical.
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        saved_receipt = admin.execute("SELECT snapshot FROM live_receipts WHERE restaurant_id = %s AND id = %s", (rid, oid)).fetchone()["snapshot"]
        assert saved_receipt == receipt

    # Mock catalog remains isolated (only mock USD burger appears, live items & zero-price item absent).
    with psycopg.connect(postgres_database_url, row_factory=dict_row) as admin:
        snapshot = store.get_catalog_snapshot(connection=admin)
    mock_menu = snapshot.restaurant(rid).menu
    assert [m.id for m in mock_menu] == [mock_item_id]
    assert mock_menu[0].price_cents == 1299


def test_migration_011_upgrades_from_010_idempotently(postgres_database_url):
    import os
    import subprocess

    temp_db = "rs10_mig_" + uuid4().hex[:12]
    admin_url = make_conninfo(postgres_database_url, dbname="postgres")
    temp_url = make_conninfo(postgres_database_url, dbname=temp_db)
    with psycopg.connect(admin_url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(temp_db)))
    try:
        migs_010 = [p for p in validated_migrations() if int(p.name[:3]) <= 10]
        assert len(migs_010) == 10
        with psycopg.connect(temp_url) as conn:
            with conn.transaction():
                conn.execute(
                    """
                    CREATE TABLE schema_migrations (
                      version TEXT PRIMARY KEY,
                      checksum_sha256 TEXT NULL,
                      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
                    )
                    """
                )
                for path in migs_010:
                    conn.execute(path.read_text(encoding="utf-8"))
                    conn.execute(
                        "INSERT INTO schema_migrations (version, checksum_sha256) VALUES (%s, %s)",
                        (path.name, migration_checksum(path)),
                    )
            conn.execute("INSERT INTO restaurants (id, name, cuisine, rating, delivery_minutes, delivery_fee_cents, image_emoji, is_open, tags) VALUES ('r1','Old','Indian',4.5,'20m',100,'🍛',true,'[\"t\"]'::jsonb)")
            conn.execute("INSERT INTO menu_items (id, restaurant_id, name, description, price_cents, image_emoji) VALUES ('m1','r1','Curry','Hot',999,'🍛')")
            conn.execute("INSERT INTO live_restaurants (restaurant_id, brand_label) VALUES ('r1','Old Brand')")

        # Upgrade the exact historical 001..010 baseline through 011, 012 and 013; rerun via migrate.py CLI.
        env = dict(os.environ, DATABASE_URL=temp_url)
        for _ in range(2):
            run = subprocess.run(
                [sys.executable, "backend/scripts/migrate.py"],
                cwd=ROOT,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            assert run.returncode == 0, run.stderr

        with psycopg.connect(temp_url, row_factory=dict_row) as conn:
            assert conn.execute("SELECT count(*) AS n FROM schema_migrations").fetchone()["n"] == 13
            assert conn.execute("SELECT count(*) AS n FROM restaurants WHERE id='r1'").fetchone()["n"] == 1
            assert conn.execute("SELECT price_cents FROM menu_items WHERE id='m1'").fetchone()["price_cents"] == 999
            assert conn.execute("SELECT brand_label FROM live_restaurants WHERE restaurant_id='r1'").fetchone()["brand_label"] == "Old Brand"
            mig_row = conn.execute("SELECT checksum_sha256 FROM schema_migrations WHERE version='011_live_menu_items.sql'").fetchone()
            assert mig_row["checksum_sha256"] == "cd57f30fd2db9b37bac939bb3ecf7654065e63d94fd62bacbe557351b6a21b92"
            promotion_row = conn.execute("SELECT checksum_sha256 FROM schema_migrations WHERE version='012_live_promotions.sql'").fetchone()
            assert promotion_row["checksum_sha256"] == "30a6c5d6cf315abb74a71d1ac5dfba0b7b62fddbe0f81b5c815a40e3ff3b70ab"
            audit_row = conn.execute("SELECT checksum_sha256 FROM schema_migrations WHERE version='013_live_offer_audit_guard.sql'").fetchone()
            assert audit_row["checksum_sha256"] == "08e3cf8e7152142d4014eadf5d7eb3ead7ed8a7ee92477c33129277b2db50a04"
    finally:
        with psycopg.connect(admin_url, autocommit=True) as admin:
            admin.execute(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s AND pid <> pg_backend_pid()",
                (temp_db,),
            )
            admin.execute(sql.SQL("DROP DATABASE IF EXISTS {}").format(sql.Identifier(temp_db)))
