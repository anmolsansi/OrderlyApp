"""Additive CON-13 public route; never authenticates or authorizes staff."""
from __future__ import annotations

from contextlib import contextmanager
import os

import psycopg
from fastapi import APIRouter, Request

from .database import database_url, get_connection
from .identity import COOKIE_NAME, utc_now
from .live_catalog import LiveCatalog, discoverable_restaurants, read_catalog, valid_rid
from .staff_db_security import assert_staff_runtime_role
from .staff_memberships import invalid, not_found, unavailable

router = APIRouter(prefix="/v1/live/restaurants", tags=["live-catalog"])


@contextmanager
def catalog_connection():
    if not database_url():
        raise unavailable()
    try:
        with get_connection(connect_timeout_seconds=2) as conn:
            conn.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
            conn.read_only = True
            with conn.transaction():
                conn.execute("SET LOCAL search_path = pg_catalog, public, pg_temp")
                conn.execute("SET LOCAL lock_timeout = '2s'")
                conn.execute("SET LOCAL statement_timeout = '4s'")
                assert_staff_runtime_role(conn)
                yield conn
    except psycopg.Error:
        raise unavailable() from None


@router.get("/{rid}/menu", response_model=LiveCatalog)
def public_menu(rid: str, request: Request) -> LiveCatalog:
    if os.getenv("ORDERLY_LIVE_ENABLED", "0") != "1":
        raise unavailable()
    if not valid_rid(rid):
        raise not_found()
    # CON-07 permits no query parameters on this endpoint (including table IDs).
    if request.query_params:
        raise invalid(list(dict.fromkeys(request.query_params.keys())))
    discoverable = discoverable_restaurants()
    with catalog_connection() as conn:
        return read_catalog(conn, rid, discoverable=discoverable,
                            guest_token=request.cookies.get(COOKIE_NAME), now=utc_now())
