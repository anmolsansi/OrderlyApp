"""Operator-only grants for an already-created, dedicated login role.

Use migration-owner DATABASE_URL. Never run in the API process. Grant the existing mock API baseline as well as current staff rights. CON-09 adds only reviewed settings columns; CON-10 (W7-C/D) adds column-level live_menu_items rights and live_restaurants.catalog_version UPDATE. CON-12 adds only SELECT, four create columns and three update columns on live_tables. Activation, pricing_profile, synthetic scope, and mock menu writes remain denied.
"""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import sys

from psycopg import sql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.database import get_connection


def grant_staff_runtime(conn, role: str):
    identity = sql.Identifier(role)
    with conn.transaction():
        row = conn.execute("""
            SELECT rolcanlogin AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
              AND NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS safe
            FROM pg_roles r WHERE rolname = %s AND rolname <> current_user
            """, (role,)).fetchone()
        if not row or not row["safe"]:
            raise ValueError("dedicated unprivileged login required")
        # Remove any old table-wide or column-level UPDATE/INSERT grant before applying
        # the exact reviewed allowlist; effective inherited/PUBLIC rights are
        # independently checked by the actual-login guard.
        for table in ("restaurants", "live_restaurants", "live_menu_items", "live_tables", "live_offers", "live_redemptions", "live_offer_audit"):
            columns = conn.execute("""
                SELECT attname FROM pg_attribute
                WHERE attrelid = %s::regclass AND attnum > 0 AND NOT attisdropped
                ORDER BY attnum
                """, ("public." + table,)).fetchall()
            qualified = sql.Identifier("public", table)
            conn.execute(sql.SQL("REVOKE ALL ON {} FROM {}").format(qualified, identity))
            for column in columns:
                name = sql.Identifier(column["attname"])
                conn.execute(sql.SQL("REVOKE UPDATE ({}), INSERT ({}) ON {} FROM {}").format(
                    name, name, qualified, identity))
                if table in ("live_tables", "live_offers", "live_redemptions", "live_offer_audit"):
                    conn.execute(sql.SQL("REVOKE SELECT ({}), REFERENCES ({}) ON {} FROM {}").format(
                        name, name, qualified, identity))
        for template in (
            "GRANT USAGE ON SCHEMA public TO {}",
            "GRANT SELECT ON public.schema_migrations, public.restaurants, public.menu_items TO {}",
            "GRANT SELECT, INSERT, UPDATE, DELETE ON public.guest_sessions, public.guest_carts TO {}",
            "GRANT SELECT, INSERT ON public.guest_orders, public.order_idempotency TO {}",
            "GRANT UPDATE (name, is_open) ON public.restaurants TO {}",
            "GRANT SELECT, UPDATE (version, catalog_version, brand_label, hours, updated_at) ON public.live_restaurants TO {}",
            "GRANT SELECT ON public.live_menu_items TO {}",
            "GRANT INSERT (id, restaurant_id, name, description, price_cents, image_emoji, popular, available, modifier_groups) ON public.live_menu_items TO {}",
            "GRANT UPDATE (name, description, price_cents, image_emoji, popular, available, modifier_groups, updated_at) ON public.live_menu_items TO {}",
            "GRANT SELECT ON public.live_tables TO {}",
            "GRANT INSERT (restaurant_id, id, label, active) ON public.live_tables TO {}",
            "GRANT UPDATE (label, active, version) ON public.live_tables TO {}",
            "GRANT SELECT ON public.live_offers TO {}",
            "GRANT INSERT (restaurant_id, id, code, starts_at, ends_at, min_subtotal_minor, percent_bps, max_discount_minor, max_redemptions, active) ON public.live_offers TO {}",
            "GRANT UPDATE (version, code, starts_at, ends_at, min_subtotal_minor, percent_bps, max_discount_minor, max_redemptions, active) ON public.live_offers TO {}",
            "GRANT INSERT (restaurant_id, offer_id, version, actor) ON public.live_offer_audit TO {}",
            "GRANT SELECT, INSERT, UPDATE ON public.live_memberships TO {}",
            "REVOKE ALL ON public.live_membership_audit FROM {}",
            "GRANT INSERT ON public.live_membership_audit TO {}",
        ):
            conn.execute(sql.SQL(template).format(identity))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--role", required=True)
    args = parser.parse_args()
    if not os.getenv("ORDERLY_ENVIRONMENT", "").strip() or not os.getenv("DATABASE_URL", "").strip():
        parser.error("explicit operator environment and database required")
    try:
        with get_connection() as conn:
            grant_staff_runtime(conn, args.role)
    except Exception:
        print("error: staff runtime role configuration failed", file=sys.stderr)
        return 2
    print("Staff runtime grants configured; verify by connecting as the runtime login.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
