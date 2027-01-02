"""Verify the actual login role, not a SET ROLE simulation, at the staff boundary."""
from .staff_memberships import unavailable


def assert_staff_runtime_role(conn):
    row = conn.execute("""
        SELECT current_user = session_user
          AND NOT (r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
          AND NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid)
          AND NOT has_schema_privilege(current_user, 'public', 'CREATE')
          AND NOT has_database_privilege(current_user, current_database(), 'CREATE')
          AND NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datname = current_database() AND d.datdba = r.oid)
          AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                          WHERE n.nspname = 'public' AND c.relname IN ('live_membership_audit', 'live_restaurants', 'restaurants', 'menu_items', 'live_menu_items', 'live_tables', 'live_offers', 'live_offer_audit', 'live_redemptions') AND c.relowner = r.oid)
          AND NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                          WHERE n.nspname = 'public' AND p.proname IN ('live_reject_history_mutation', 'live_check_offer_version', 'live_validate_offer_audit_insert') AND p.proowner = r.oid)
          AND NOT has_table_privilege(current_user, 'public.live_membership_audit', 'DELETE,TRUNCATE,TRIGGER')
          AND NOT has_any_column_privilege(current_user, 'public.live_membership_audit', 'UPDATE')
          AND has_table_privilege(current_user, 'public.live_membership_audit', 'INSERT')
          -- Exact reviewed CON-09 + CON-10 (W7-C/D) allowlist. Mock menu_items remains
          -- SELECT-only; activation, pricing_profile, synthetic scope, and live_menu_items
          -- id/restaurant_id/created_at mutations and deletes remain forbidden.
          AND has_table_privilege(current_user, 'public.menu_items', 'SELECT')
          AND NOT has_table_privilege(current_user, 'public.menu_items', 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
          AND NOT has_any_column_privilege(current_user, 'public.menu_items', 'INSERT,UPDATE')
          -- C02-F01: W6-C/W7-C/D forbid REFERENCES and delegation, including
          -- column-level and PUBLIC grants that survive an operator regrant.
          AND NOT EXISTS (
              SELECT 1
              FROM (VALUES ('public.restaurants'), ('public.live_restaurants'),
                           ('public.menu_items'), ('public.live_menu_items')) AS target(table_name)
              WHERE has_table_privilege(current_user, target.table_name,
                          'REFERENCES,SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION')
                 OR has_any_column_privilege(current_user, target.table_name,
                          'REFERENCES,SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION')
          )
          AND NOT EXISTS (
              SELECT 1 FROM (VALUES
                ('public.restaurants', 'name'), ('public.restaurants', 'is_open'),
                ('public.live_restaurants', 'version'), ('public.live_restaurants', 'catalog_version'),
                ('public.live_restaurants', 'brand_label'), ('public.live_restaurants', 'hours'),
                ('public.live_restaurants', 'updated_at'),
                ('public.live_menu_items', 'name'), ('public.live_menu_items', 'description'),
                ('public.live_menu_items', 'price_cents'), ('public.live_menu_items', 'image_emoji'),
                ('public.live_menu_items', 'popular'), ('public.live_menu_items', 'available'),
                ('public.live_menu_items', 'modifier_groups'), ('public.live_menu_items', 'updated_at')
              ) AS allowed(table_name, column_name)
              WHERE NOT has_column_privilege(current_user, allowed.table_name, allowed.column_name, 'UPDATE')
          )
          AND has_table_privilege(current_user, 'public.live_menu_items', 'SELECT')
          AND NOT EXISTS (
              SELECT 1 FROM (VALUES
                ('public.live_menu_items', 'id'), ('public.live_menu_items', 'restaurant_id'),
                ('public.live_menu_items', 'name'), ('public.live_menu_items', 'description'),
                ('public.live_menu_items', 'price_cents'), ('public.live_menu_items', 'image_emoji'),
                ('public.live_menu_items', 'popular'), ('public.live_menu_items', 'available'),
                ('public.live_menu_items', 'modifier_groups')
              ) AS allowed(table_name, column_name)
              WHERE NOT has_column_privilege(current_user, allowed.table_name, allowed.column_name, 'INSERT')
          )
          AND NOT EXISTS (
              SELECT 1 FROM (VALUES ('public.live_restaurants'), ('public.restaurants')) AS target(table_name)
              WHERE has_table_privilege(current_user, target.table_name, 'UPDATE,DELETE,TRUNCATE,TRIGGER')
                 OR has_any_column_privilege(current_user, target.table_name, 'INSERT')
          )
          AND NOT has_table_privilege(current_user, 'public.live_menu_items', 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
          AND NOT EXISTS (
              SELECT 1 FROM pg_attribute a
              WHERE a.attnum > 0 AND NOT a.attisdropped
                AND ((a.attrelid = 'public.live_restaurants'::regclass
                      AND a.attname NOT IN ('version','catalog_version','brand_label','hours','updated_at'))
                  OR (a.attrelid = 'public.restaurants'::regclass
                      AND a.attname NOT IN ('name','is_open'))
                  OR (a.attrelid = 'public.live_menu_items'::regclass
                      AND a.attname NOT IN ('name','description','price_cents','image_emoji','popular','available','modifier_groups','updated_at')))
                AND has_column_privilege(current_user, a.attrelid, a.attnum, 'UPDATE')
          )
          AND NOT EXISTS (
              SELECT 1 FROM pg_attribute a
              WHERE a.attnum > 0 AND NOT a.attisdropped
                AND a.attrelid = 'public.live_menu_items'::regclass
                AND a.attname NOT IN ('id','restaurant_id','name','description','price_cents','image_emoji','popular','available','modifier_groups')
                AND has_column_privilege(current_user, a.attrelid, a.attnum, 'INSERT')
          )
          -- CON-12: actual effective privileges, including PUBLIC, must match
          -- the exact table-provider allowlist. Do not permit delegation.
          AND has_table_privilege(current_user, 'public.live_tables', 'SELECT')
          AND NOT has_table_privilege(current_user, 'public.live_tables', 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,SELECT WITH GRANT OPTION')
          AND NOT has_any_column_privilege(current_user, 'public.live_tables', 'REFERENCES,SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION')
          AND NOT EXISTS (
              SELECT 1 FROM (VALUES ('restaurant_id'), ('id'), ('label'), ('active')) AS required(name)
              WHERE NOT has_column_privilege(current_user, 'public.live_tables', required.name, 'INSERT')
          )
          AND NOT EXISTS (
              SELECT 1 FROM (VALUES ('label'), ('active'), ('version')) AS required(name)
              WHERE NOT has_column_privilege(current_user, 'public.live_tables', required.name, 'UPDATE')
          )
          AND NOT EXISTS (
              SELECT 1 FROM pg_attribute a
              WHERE a.attrelid = 'public.live_tables'::regclass AND a.attnum > 0 AND NOT a.attisdropped
                AND ((a.attname NOT IN ('restaurant_id','id','label','active')
                      AND has_column_privilege(current_user, a.attrelid, a.attnum, 'INSERT'))
                  OR (a.attname NOT IN ('label','active','version')
                      AND has_column_privilege(current_user, a.attrelid, a.attnum, 'UPDATE')))
          )

          -- 013: fail closed if the audit INSERT trigger is missing/disabled or
          -- points at an unexpected function; ownership check above prevents
          -- an accidentally privileged runtime from altering this function.
          AND EXISTS (
              SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
              JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE t.tgrelid = 'public.live_offer_audit'::regclass
                AND t.tgname = 'live_offer_audit_insert_guard' AND NOT t.tgisinternal
                AND t.tgtype = 7 AND t.tgenabled IN ('O', 'A')
                AND n.nspname = 'public' AND p.proname = 'live_validate_offer_audit_insert'
          )
          -- CON-16: offers are read and edited; the runtime cannot alter identity,
          -- consumption or redemption history. Audit permits only explicit INSERT.
          AND has_table_privilege(current_user, 'public.live_offers', 'SELECT')
          AND NOT has_table_privilege(current_user, 'public.live_offers', 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,SELECT WITH GRANT OPTION')
          AND NOT has_any_column_privilege(current_user, 'public.live_offers', 'REFERENCES,SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION')
          AND NOT has_table_privilege(current_user, 'public.live_redemptions', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
          AND NOT has_any_column_privilege(current_user, 'public.live_redemptions', 'SELECT,INSERT,UPDATE,REFERENCES')
          AND NOT has_table_privilege(current_user, 'public.live_offer_audit', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
          AND NOT has_any_column_privilege(current_user, 'public.live_offer_audit', 'SELECT,UPDATE,REFERENCES,INSERT WITH GRANT OPTION')
          AND NOT EXISTS (
              SELECT 1 FROM pg_attribute a
              WHERE a.attnum > 0 AND NOT a.attisdropped AND (
                  (a.attrelid = 'public.live_offers'::regclass AND (
                      has_column_privilege(current_user, a.attrelid, a.attnum, 'INSERT')
                          <> (a.attname IN ('restaurant_id','id','code','starts_at','ends_at','min_subtotal_minor','percent_bps','max_discount_minor','max_redemptions','active'))
                      OR has_column_privilege(current_user, a.attrelid, a.attnum, 'UPDATE')
                          <> (a.attname IN ('version','code','starts_at','ends_at','min_subtotal_minor','percent_bps','max_discount_minor','max_redemptions','active'))))
                  OR (a.attrelid = 'public.live_offer_audit'::regclass AND
                      has_column_privilege(current_user, a.attrelid, a.attnum, 'INSERT')
                          <> (a.attname IN ('restaurant_id','offer_id','version','actor'))))
          )
          AS safe
        FROM pg_roles r WHERE r.rolname = current_user
        """).fetchone()
    if row is None or not row["safe"]:
        raise unavailable()
