-- RS-16 / CON-16: tenant-owned public offer rules; no redemption execution.
CREATE TABLE live_offers (
    restaurant_id TEXT NOT NULL REFERENCES live_restaurants(restaurant_id) ON DELETE RESTRICT,
    id UUID NOT NULL,
    version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
    code TEXT NOT NULL CHECK (code COLLATE "C" ~ '^[A-Z0-9-]{3,32}$'),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    min_subtotal_minor INTEGER NOT NULL CHECK (min_subtotal_minor >= 0),
    percent_bps INTEGER NOT NULL CHECK (percent_bps BETWEEN 1 AND 10000),
    max_discount_minor INTEGER NOT NULL CHECK (max_discount_minor > 0),
    max_redemptions INTEGER NOT NULL CHECK (max_redemptions > 0),
    consumed INTEGER NOT NULL DEFAULT 0 CHECK (consumed >= 0 AND consumed <= max_redemptions),
    active BOOLEAN NOT NULL DEFAULT true,
    PRIMARY KEY (restaurant_id, id),
    UNIQUE (restaurant_id, code),
    CHECK (isfinite(starts_at) AND isfinite(ends_at) AND ends_at > starts_at)
);

CREATE INDEX live_offers_restaurant_start_id
    ON live_offers (restaurant_id, starts_at DESC, id ASC);

CREATE TABLE live_redemptions (
    restaurant_id TEXT NOT NULL,
    offer_id UUID NOT NULL,
    order_id UUID NOT NULL,
    offer_version BIGINT NOT NULL CHECK (offer_version > 0),
    PRIMARY KEY (restaurant_id, order_id),
    FOREIGN KEY (restaurant_id, offer_id) REFERENCES live_offers(restaurant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (restaurant_id, order_id) REFERENCES live_orders(restaurant_id, id) ON DELETE RESTRICT
);

-- Minimal append-only evidence for the ticket's owner-edit audit requirement.
-- No token, customer data, or promotion code is duplicated into the audit.
CREATE TABLE live_offer_audit (
    restaurant_id TEXT NOT NULL,
    offer_id UUID NOT NULL,
    version BIGINT NOT NULL CHECK (version > 0),
    actor TEXT NOT NULL,
    previous_version BIGINT GENERATED ALWAYS AS (CASE WHEN version > 1 THEN version - 1 END) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (restaurant_id, offer_id, version),
    FOREIGN KEY (restaurant_id, offer_id) REFERENCES live_offers(restaurant_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (restaurant_id, offer_id, previous_version)
        REFERENCES live_offer_audit(restaurant_id, offer_id, version)
        DEFERRABLE INITIALLY DEFERRED
);
CREATE TRIGGER live_offer_audit_immutable
    BEFORE UPDATE OR DELETE ON live_offer_audit
    FOR EACH ROW EXECUTE FUNCTION live_reject_history_mutation();
CREATE TRIGGER live_offer_audit_no_truncate
    BEFORE TRUNCATE ON live_offer_audit
    FOR EACH STATEMENT EXECUTE FUNCTION live_reject_history_mutation();

-- Enforce one audit record for every current version at commit. Insert the
-- offer before its audit row; the audit predecessor FK prevents skipped history.
ALTER TABLE live_offers ADD CONSTRAINT live_offers_current_audit_fk
    FOREIGN KEY (restaurant_id, id, version)
    REFERENCES live_offer_audit(restaurant_id, offer_id, version)
    DEFERRABLE INITIALLY DEFERRED;

-- Rule edits must advance exactly one version. Consumption-only updates are
-- deliberately separate (future redemption owner); no elevated function rights.
CREATE FUNCTION live_check_offer_version() RETURNS trigger
    LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    IF ROW(NEW.code, NEW.starts_at, NEW.ends_at, NEW.min_subtotal_minor,
           NEW.percent_bps, NEW.max_discount_minor, NEW.max_redemptions, NEW.active)
       IS DISTINCT FROM
       ROW(OLD.code, OLD.starts_at, OLD.ends_at, OLD.min_subtotal_minor,
           OLD.percent_bps, OLD.max_discount_minor, OLD.max_redemptions, OLD.active) THEN
        IF NEW.version <= OLD.version OR NEW.version - OLD.version <> 1 THEN
            RAISE EXCEPTION 'offer rule edit requires next version' USING ERRCODE = '23514';
        END IF;
    ELSIF NEW.version <> OLD.version THEN
        RAISE EXCEPTION 'offer version requires rule edit' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER live_offer_version_guard
    BEFORE UPDATE ON live_offers
    FOR EACH ROW EXECUTE FUNCTION live_check_offer_version();
REVOKE ALL ON FUNCTION live_check_offer_version() FROM PUBLIC;

REVOKE ALL ON live_offers, live_redemptions, live_offer_audit FROM PUBLIC;
