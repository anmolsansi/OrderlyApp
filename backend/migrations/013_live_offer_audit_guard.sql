-- RS-16 retrospective review: prevent prewritten/phantom version evidence and
-- reject audit actors who are not active owners of the offer's restaurant.
-- The verified application principal remains the source of caller identity;
-- the shared DB login cannot independently authenticate an individual owner.
-- Serialize writes while checking the existing ledger and installing the guard.
LOCK TABLE public.live_offers, public.live_offer_audit IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.live_offer_audit a
        JOIN public.live_offers o ON o.restaurant_id = a.restaurant_id AND o.id = a.offer_id
        WHERE a.version > o.version
    ) THEN
        RAISE EXCEPTION 'offer audit contains future-version evidence; operator review required';
    END IF;
END;
$$;

CREATE FUNCTION live_validate_offer_audit_insert() RETURNS trigger
    LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    -- Lock the current offer key so concurrent version changes cannot invalidate
    -- the evidence check before commit. Existing audit keys remain immutable.
    PERFORM 1 FROM public.live_offers o
    WHERE o.restaurant_id = NEW.restaurant_id AND o.id = NEW.offer_id
      AND o.version = NEW.version
    FOR KEY SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'offer audit requires current offer version' USING ERRCODE = '23514';
    END IF;
    PERFORM 1 FROM public.live_memberships m
    JOIN public.live_restaurants r ON r.restaurant_id = m.restaurant_id
    WHERE m.restaurant_id = NEW.restaurant_id AND m.clerk_user_id = NEW.actor
      AND m.active AND m.role = 'owner' AND NOT r.synthetic
    FOR SHARE OF m;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'offer audit requires active restaurant owner' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER live_offer_audit_insert_guard
    BEFORE INSERT ON public.live_offer_audit
    FOR EACH ROW EXECUTE FUNCTION live_validate_offer_audit_insert();
REVOKE ALL ON FUNCTION live_validate_offer_audit_insert() FROM PUBLIC;
