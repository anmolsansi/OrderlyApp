-- RS-10 / CON-10 / W7-C/D: additive live-v1 menu item storage.
-- Separate from mock USD menu_items; strict integer INR paise 0..2147483647.
-- No mock catalog rows are migrated, adopted, or reinterpreted; no deletes permitted.
CREATE TABLE live_menu_items (
    id UUID PRIMARY KEY,
    restaurant_id TEXT NOT NULL REFERENCES live_restaurants(restaurant_id) ON DELETE RESTRICT,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120 AND btrim(name) <> ''),
    description TEXT NOT NULL CHECK (char_length(description) <= 1000),
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    image_emoji TEXT NOT NULL CHECK (char_length(image_emoji) <= 16),
    popular BOOLEAN NOT NULL DEFAULT false,
    available BOOLEAN NOT NULL DEFAULT true,
    modifier_groups JSONB NOT NULL DEFAULT '[]'::jsonb
        CHECK (jsonb_typeof(modifier_groups) = 'array'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX live_menu_items_restaurant_id
    ON live_menu_items (restaurant_id, id);

REVOKE ALL ON live_menu_items FROM PUBLIC;
