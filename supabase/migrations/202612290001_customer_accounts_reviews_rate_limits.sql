-- Draft additive migration for customer accounts, moderated package reviews,
-- and server-side rate limiting. Review and verify the live schema before use.
-- This migration intentionally aborts if any target table/function already exists.

BEGIN;

DO $preflight$
DECLARE
  target_name text;
BEGIN
  FOREACH target_name IN ARRAY ARRAY[
    'public.customers',
    'public.reviews',
    'public.rate_limit_events'
  ]
  LOOP
    IF to_regclass(target_name) IS NOT NULL THEN
      RAISE EXCEPTION 'Migration stopped: % already exists; inspect it before proceeding', target_name;
    END IF;
  END LOOP;

  IF to_regprocedure('public.kv_customer_review_touch_updated_at()') IS NOT NULL
     OR to_regprocedure('public.kv_customer_review_validate_insert()') IS NOT NULL THEN
    RAISE EXCEPTION 'Migration stopped: a helper function already exists; inspect it before proceeding';
  END IF;

  IF to_regclass('public.bookings') IS NULL OR to_regclass('public.packages') IS NULL THEN
    RAISE EXCEPTION 'Migration stopped: required public.bookings or public.packages table is missing';
  END IF;

  IF to_regprocedure('gen_random_uuid()') IS NULL THEN
    RAISE EXCEPTION 'Migration stopped: gen_random_uuid() is unavailable';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM (VALUES
      ('bookings', 'reference', 'text'),
      ('bookings', 'customer_email', 'text'),
      ('bookings', 'kind', 'text'),
      ('bookings', 'status', 'text'),
      ('bookings', 'is_demo', 'boolean'),
      ('bookings', 'details', 'jsonb'),
      ('packages', 'id', 'text')
    ) AS expected(table_name, column_name, data_type)
    LEFT JOIN information_schema.columns actual
      ON actual.table_schema = 'public'
     AND actual.table_name = expected.table_name
     AND actual.column_name = expected.column_name
    WHERE actual.column_name IS NULL
       OR actual.data_type <> expected.data_type
       OR actual.is_nullable <> 'NO'
  ) THEN
    RAISE EXCEPTION 'Migration stopped: supplied booking/package column assumptions do not match this database';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    WHERE c.conrelid = 'public.bookings'::regclass
      AND c.contype = 'u'
      AND c.convalidated
      AND pg_get_constraintdef(c.oid) = 'UNIQUE (reference)'
  ) THEN
    RAISE EXCEPTION 'Migration stopped: bookings.reference is not uniquely constrained';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    WHERE c.conrelid = 'public.packages'::regclass
      AND c.contype IN ('p', 'u')
      AND c.convalidated
      AND pg_get_constraintdef(c.oid) IN ('PRIMARY KEY (id)', 'UNIQUE (id)')
  ) THEN
    RAISE EXCEPTION 'Migration stopped: packages.id is not a validated primary or unique key';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    RAISE EXCEPTION 'Migration stopped: expected Supabase roles are missing';
  END IF;
END
$preflight$;

CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT customers_email_normalized
    CHECK (email = lower(btrim(email))),
  CONSTRAINT customers_email_unique
    UNIQUE (email),
  CONSTRAINT customers_password_hash_format
    CHECK (password_hash ~ '^scrypt\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{86}$')
);

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL
    REFERENCES public.customers(id) ON DELETE RESTRICT,
  package_id text NOT NULL
    REFERENCES public.packages(id) ON DELETE RESTRICT,
  booking_reference text NOT NULL
    REFERENCES public.bookings(reference) ON DELETE RESTRICT,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT reviews_one_per_customer_package
    UNIQUE (customer_id, package_id),
  CONSTRAINT reviews_title_length
    CHECK (title IS NULL OR (title = btrim(title) AND char_length(title) <= 80)),
  CONSTRAINT reviews_body_length
    CHECK (body = btrim(body) AND char_length(body) BETWEEN 10 AND 1000)
);

CREATE INDEX reviews_package_status_created_idx
  ON public.reviews (package_id, status, created_at DESC);

CREATE INDEX reviews_booking_reference_idx
  ON public.reviews (booking_reference);

CREATE TABLE public.rate_limit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route text NOT NULL,
  client text NOT NULL
    CHECK (client ~ '^[0-9a-f]{64}$'),
  at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX rate_limit_events_lookup_idx
  ON public.rate_limit_events (route, client, at);

CREATE INDEX rate_limit_events_cleanup_idx
  ON public.rate_limit_events (at);

CREATE FUNCTION public.kv_customer_review_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$function$;

CREATE TRIGGER customers_touch_updated_at
BEFORE UPDATE ON public.customers
FOR EACH ROW
EXECUTE FUNCTION public.kv_customer_review_touch_updated_at();

CREATE TRIGGER reviews_touch_updated_at
BEFORE UPDATE ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.kv_customer_review_touch_updated_at();

CREATE FUNCTION public.kv_customer_review_validate_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NEW.status <> 'pending' THEN
    RAISE EXCEPTION 'New reviews must be pending'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.customers c
    JOIN public.bookings b
      ON lower(btrim(b.customer_email)) = c.email
    WHERE c.id = NEW.customer_id
      AND b.reference = NEW.booking_reference
      AND b.kind = 'package'
      AND b.is_demo = false
      AND b.status IN ('confirmed', 'completed')
      AND b.details ->> 'packageId' = NEW.package_id
  ) THEN
    RAISE EXCEPTION 'Review requires an eligible package booking'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END
$function$;

CREATE TRIGGER reviews_validate_insert
BEFORE INSERT ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.kv_customer_review_validate_insert();

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY customers_deny_browser_access
  ON public.customers AS RESTRICTIVE FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY reviews_deny_browser_access
  ON public.reviews AS RESTRICTIVE FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY rate_limit_events_deny_browser_access
  ON public.rate_limit_events AS RESTRICTIVE FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON public.customers, public.reviews, public.rate_limit_events
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON public.customers TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.reviews TO service_role;
GRANT SELECT, INSERT, DELETE ON public.rate_limit_events TO service_role;

-- The review eligibility trigger reads bookings, and PostgREST review joins
-- read packages. These are also used by existing server-side application code.
GRANT SELECT ON public.bookings, public.packages TO service_role;

REVOKE ALL ON FUNCTION public.kv_customer_review_touch_updated_at()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.kv_customer_review_validate_insert()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.kv_customer_review_touch_updated_at()
  TO service_role;
GRANT EXECUTE ON FUNCTION public.kv_customer_review_validate_insert()
  TO service_role;

COMMIT;
