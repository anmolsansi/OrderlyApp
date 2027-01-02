"""Additive CON-06 staff API; live mode is disabled by default."""
from __future__ import annotations

import json
import os

from anyio import fail_after
from contextlib import contextmanager

import psycopg
from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, ValidationError
from starlette.concurrency import run_in_threadpool
from starlette.requests import ClientDisconnect

from .database import database_url, get_connection
from .staff_identity import StaffPrincipal, verify_staff_token
from .staff_db_security import assert_staff_runtime_role
from .live_menu import (
    AvailabilityUpdate, Menu, MenuItemUpdate, get_menu, put_item_availability, put_menu_item,
)
from .live_settings import Settings, SettingsUpdate, get_settings, put_settings
from .live_tables import Table, Tables, TableUpdate, get_table, list_tables, put_table
from .live_promotions import Offer, Offers, OfferUpdate, decode_offer_cursor, get_offer, list_offers, put_offer
from .staff_memberships import (
    Membership, MembershipSummary, MembershipUpdate, get_member, invalid,
    list_members, list_own_memberships, put_member, unavailable,
)

router = APIRouter(prefix="/v1/live/staff", tags=["live-staff"])
MAX_BODY_BYTES = 64 * 1024


class OwnMemberships(BaseModel):
    model_config = ConfigDict(extra="forbid")
    memberships: list[MembershipSummary]


class RestaurantMembers(BaseModel):
    model_config = ConfigDict(extra="forbid")
    memberships: list[Membership]


def staff_principal(request: Request) -> StaffPrincipal:
    # Do not contact Clerk at all while live service is disabled.
    if os.getenv("ORDERLY_LIVE_ENABLED", "0") != "1":
        raise unavailable()
    return verify_staff_token(request)


@contextmanager
def staff_connection():
    if not database_url():
        raise unavailable()
    try:
        # Commit errors also propagate through this boundary before returning success.
        with get_connection(connect_timeout_seconds=2) as conn:
            # Force a fresh statement snapshot even if the DSN/database default
            # is REPEATABLE READ. Establish before the first SQL statement.
            conn.isolation_level = psycopg.IsolationLevel.READ_COMMITTED
            with conn.transaction():
                conn.execute("SET LOCAL search_path = pg_catalog, public, pg_temp")
                conn.execute("SET LOCAL lock_timeout = '2s'")
                conn.execute("SET LOCAL statement_timeout = '4s'")
                assert_staff_runtime_role(conn)
                yield conn
    except psycopg.Error:
        raise unavailable() from None


@router.get("/memberships", response_model=OwnMemberships)
def own_memberships(response: Response, principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return OwnMemberships(memberships=list_own_memberships(conn, principal))


@router.get("/restaurants/{rid}/members", response_model=RestaurantMembers)
def restaurant_members(rid: str, response: Response, principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return RestaurantMembers(memberships=list_members(conn, principal, rid))


@router.get("/restaurants/{rid}/members/{subject}", response_model=Membership)
def restaurant_member(rid: str, subject: str, response: Response,
                      principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return get_member(conn, principal, rid, subject)


def _unique_json_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON field")
        result[key] = value
    return result


async def _read_update(request: Request, model=MembershipUpdate):
    # Stream-limit the direct backend too; do not rely on the future gateway.
    body = bytearray()
    try:
        with fail_after(5):
            async for chunk in request.stream():
                if len(body) + len(chunk) > MAX_BODY_BYTES:
                    raise invalid(["body"])
                body.extend(chunk)
    except (ClientDisconnect, TimeoutError):
        raise invalid(["body"]) from None
    try:
        # Reject duplicate fields before the strict DTO sees the document.
        json.loads(bytes(body), object_pairs_hook=_unique_json_object)
        return model.model_validate_json(bytes(body))
    except ValidationError as exc:
        fields = list(dict.fromkeys(
            ".".join(str(part) for part in error["loc"]) or "body"
            for error in exc.errors()
        ))
        raise invalid(fields) from None
    except (ValueError, UnicodeError, RecursionError):
        raise invalid(["body"]) from None


def _write(principal: StaffPrincipal, rid: str, subject: str, change: MembershipUpdate):
    with staff_connection() as conn:
        return put_member(conn, principal, rid, subject, change)


@router.put("/restaurants/{rid}/members/{subject}", response_model=Membership,
            responses={201: {"model": Membership}},
            openapi_extra={"requestBody": {"required": True, "content": {
                "application/json": {"schema": MembershipUpdate.model_json_schema()}
            }}})
async def update_restaurant_member(rid: str, subject: str, request: Request, response: Response,
                                   principal: StaffPrincipal = Depends(staff_principal)):
    change = await _read_update(request)
    membership, created = await run_in_threadpool(_write, principal, rid, subject, change)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return membership


@router.get("/restaurants/{rid}/settings", response_model=Settings)
def restaurant_settings(rid: str, response: Response, principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return get_settings(conn, principal, rid)


def _write_settings(principal: StaffPrincipal, rid: str, change: SettingsUpdate):
    with staff_connection() as conn:
        return put_settings(conn, principal, rid, change)


@router.put("/restaurants/{rid}/settings", response_model=Settings,
            openapi_extra={"requestBody": {"required": True, "content": {
                "application/json": {"schema": SettingsUpdate.model_json_schema()}
            }}})
async def update_restaurant_settings(rid: str, request: Request, response: Response,
                                     principal: StaffPrincipal = Depends(staff_principal)):
    change = await _read_update(request, SettingsUpdate)
    settings = await run_in_threadpool(_write_settings, principal, rid, change)
    response.headers["Cache-Control"] = "no-store"
    return settings


@router.get("/restaurants/{rid}/menu", response_model=Menu)
def restaurant_menu(rid: str, response: Response, principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return get_menu(conn, principal, rid)


def _write_menu_item(principal: StaffPrincipal, rid: str, item_id: str, change: MenuItemUpdate):
    with staff_connection() as conn:
        return put_menu_item(conn, principal, rid, item_id, change)


@router.put("/restaurants/{rid}/menu/{item_id}", response_model=Menu,
            responses={201: {"model": Menu}},
            openapi_extra={"requestBody": {"required": True, "content": {
                "application/json": {"schema": MenuItemUpdate.model_json_schema()}
            }}})
async def update_restaurant_menu_item(rid: str, item_id: str, request: Request, response: Response,
                                      principal: StaffPrincipal = Depends(staff_principal)):
    change = await _read_update(request, MenuItemUpdate)
    menu, created = await run_in_threadpool(_write_menu_item, principal, rid, item_id, change)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return menu


def _write_item_availability(principal: StaffPrincipal, rid: str, item_id: str, change: AvailabilityUpdate):
    with staff_connection() as conn:
        return put_item_availability(conn, principal, rid, item_id, change)


@router.put("/restaurants/{rid}/menu/{item_id}/availability", response_model=Menu,
            openapi_extra={"requestBody": {"required": True, "content": {
                "application/json": {"schema": AvailabilityUpdate.model_json_schema()}
            }}})
async def update_restaurant_menu_item_availability(rid: str, item_id: str, request: Request,
                                                   response: Response,
                                                   principal: StaffPrincipal = Depends(staff_principal)):
    change = await _read_update(request, AvailabilityUpdate)
    menu = await run_in_threadpool(_write_item_availability, principal, rid, item_id, change)
    response.headers["Cache-Control"] = "no-store"
    return menu


@router.get("/restaurants/{rid}/tables", response_model=Tables)
def restaurant_tables(rid: str, response: Response, principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return list_tables(conn, principal, rid)


@router.get("/restaurants/{rid}/tables/{table_id}", response_model=Table)
def restaurant_table(rid: str, table_id: str, response: Response,
                     principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return get_table(conn, principal, rid, table_id)


def _write_table(principal: StaffPrincipal, rid: str, table_id: str, change: TableUpdate):
    with staff_connection() as conn:
        return put_table(conn, principal, rid, table_id, change)


@router.put("/restaurants/{rid}/tables/{table_id}", response_model=Table,
            responses={201: {"model": Table}},
            openapi_extra={"requestBody": {"required": True, "content": {
                "application/json": {"schema": TableUpdate.model_json_schema()}
            }}})
async def update_restaurant_table(rid: str, table_id: str, request: Request, response: Response,
                                  principal: StaffPrincipal = Depends(staff_principal)):
    change = await _read_update(request, TableUpdate)
    table, created = await run_in_threadpool(_write_table, principal, rid, table_id, change)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return table

@router.get("/restaurants/{rid}/offers", response_model=Offers,
            openapi_extra={"parameters": [
                {"name": "limit", "in": "query", "required": False,
                 "schema": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50}},
                {"name": "cursor", "in": "query", "required": False,
                 "schema": {"type": "string", "minLength": 1, "maxLength": 2048}},
            ]})
def restaurant_offers(rid: str, request: Request, response: Response,
                      principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    # Direct backend enforces the same query allowlist as the gateway.
    query = request.query_params
    for key in query:
        if key not in ("limit", "cursor") or len(query.getlist(key)) != 1:
            raise invalid([key])
    raw = query.get("limit", "50")
    if not raw.isascii() or not raw.isdecimal() or len(raw) > 3 or not 1 <= int(raw) <= 100:
        raise invalid(["limit"])
    raw_cursor = query.get("cursor")
    cursor = decode_offer_cursor(rid, raw_cursor) if raw_cursor is not None else None
    with staff_connection() as conn:
        return list_offers(conn, principal, rid, int(raw), cursor)


@router.get("/restaurants/{rid}/offers/{offer_id}", response_model=Offer)
def restaurant_offer(rid: str, offer_id: str, response: Response,
                     principal: StaffPrincipal = Depends(staff_principal)):
    response.headers["Cache-Control"] = "no-store"
    with staff_connection() as conn:
        return get_offer(conn, principal, rid, offer_id)


def _write_offer(principal: StaffPrincipal, rid: str, offer_id: str, change: OfferUpdate):
    with staff_connection() as conn:
        return put_offer(conn, principal, rid, offer_id, change)


@router.put("/restaurants/{rid}/offers/{offer_id}", response_model=Offer,
            responses={201: {"model": Offer}},
            openapi_extra={"requestBody": {"required": True, "content": {
                "application/json": {"schema": OfferUpdate.model_json_schema()}
            }}})
async def update_restaurant_offer(rid: str, offer_id: str, request: Request, response: Response,
                                  principal: StaffPrincipal = Depends(staff_principal)):
    change = await _read_update(request, OfferUpdate)
    offer, created = await run_in_threadpool(_write_offer, principal, rid, offer_id, change)
    response.status_code = 201 if created else 200
    response.headers["Cache-Control"] = "no-store"
    return offer
