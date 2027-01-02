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
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (restaurant_id, offer_id, version),
    FOREIGN KEY (restaurant_id, offer_id) REFERENCES live_offers(restaurant_id, id) ON DELETE RESTRICT
);
CREATE TRIGGER live_offer_audit_immutable
    BEFORE UPDATE OR DELETE ON live_offer_audit
    FOR EACH ROW EXECUTE FUNCTION live_reject_history_mutation();
CREATE TRIGGER live_offer_audit_no_truncate
    BEFORE TRUNCATE ON live_offer_audit
    FOR EACH STATEMENT EXECUTE FUNCTION live_reject_history_mutation();

REVOKE ALL ON live_offers, live_redemptions, live_offer_audit FROM PUBLIC;
