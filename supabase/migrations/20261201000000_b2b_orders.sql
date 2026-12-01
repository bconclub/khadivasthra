-- B2B (trade) orders, created by an admin. Rates are before GST and GST is
-- added on top (gst_amount); the courier charge is billed separately.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS is_b2b BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS buyer_gstin TEXT,
  ADD COLUMN IF NOT EXISTS gst_amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_gst_amount_nonneg;
ALTER TABLE orders ADD CONSTRAINT orders_gst_amount_nonneg CHECK (gst_amount >= 0);

-- Bank details printed on B2B invoices.
ALTER TABLE settings ADD COLUMN IF NOT EXISTS bank_details TEXT;
UPDATE settings SET bank_details = E'Bank : Federal Bank\nBranch : Ernakulam/Marine Drive Branch\nBank IFSC : FDRL0001375\nAccount No: 13750200052566'
WHERE bank_details IS NULL;

-- Only admins may create a B2B order; checkout orders are always retail.
CREATE OR REPLACE FUNCTION public.orders_apply_coupon()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
BEGIN
  IF NEW.coupon_code IS NULL OR trim(NEW.coupon_code) = '' THEN
    NEW.coupon_code := NULL;
    NEW.discount := 0;
    NEW.referrer_name := NULL;
    NEW.referral_source := NULL;
  ELSE
    SELECT * INTO r FROM public.evaluate_coupon(NEW.coupon_code, NEW.subtotal);
    IF NOT r.valid THEN
      RAISE EXCEPTION 'Coupon %: %', NEW.coupon_code, r.message USING ERRCODE = 'check_violation';
    END IF;
    NEW.coupon_code := r.code;
    NEW.discount := r.discount;
    NEW.referrer_name := nullif(r.owner_name, '');
    IF NEW.referral_source IS NULL THEN NEW.referral_source := 'code'; END IF;
    UPDATE coupons SET used_count = used_count + 1 WHERE coupons.code = r.code;
  END IF;

  IF coalesce(NEW.is_b2b, false) AND public.is_admin() THEN
    NEW.is_b2b := true;
    NEW.gst_amount := greatest(coalesce(NEW.gst_amount, 0), 0);
  ELSE
    NEW.is_b2b := false;
    NEW.buyer_gstin := NULL;
    NEW.gst_amount := 0;
  END IF;

  -- COD charge and total follow the discounted amount, unless an admin typed
  -- the fee in when creating the order.
  IF NEW.payment_method = 'cod' THEN
    IF public.is_admin() AND NEW.cod_charges IS NOT NULL THEN
      NEW.cod_charges := greatest(NEW.cod_charges, 0);
    ELSE
      NEW.cod_charges := round((NEW.subtotal - NEW.discount + coalesce(NEW.shipping,0)) * 0.016 * 1.18);
    END IF;
  ELSE
    NEW.cod_charges := 0;
  END IF;
  NEW.total := NEW.subtotal - NEW.discount + NEW.gst_amount + coalesce(NEW.shipping,0) + coalesce(NEW.cod_charges,0);

  IF NEW.payment_method = 'cod' AND public.is_admin() THEN
    NEW.advance_paid := least(greatest(coalesce(NEW.advance_paid, 0), 0), NEW.total);
  ELSE
    NEW.advance_paid := 0;
  END IF;
  RETURN NEW;
END
$$;
