-- 023: Delete monthly_sku_data in batches so deleting a month never hits the
-- 8s statement_timeout, however many SKUs a month holds.
-- SECURITY INVOKER: RLS (monthly_sku_data_delete_admin) still decides who may delete;
-- a non-admin deletes 0 rows and the client loop stops.

CREATE OR REPLACE FUNCTION public.delete_monthly_sku_batch(p_month text, p_limit int DEFAULT 10000)
RETURNS int
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  WITH d AS (
    DELETE FROM monthly_sku_data m
    USING (SELECT item_code FROM monthly_sku_data WHERE snapshot_month = p_month LIMIT p_limit) s
    WHERE m.snapshot_month = p_month AND m.item_code = s.item_code
    RETURNING 1
  )
  SELECT count(*)::int FROM d;
$$;

REVOKE ALL ON FUNCTION public.delete_monthly_sku_batch(text, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_monthly_sku_batch(text, int) TO authenticated;

-- Leftover policies (from 022's skip list) that still call auth.uid() bare.
-- Wrap every bare auth.uid() not already written as "SELECT auth.uid()".
DO $$
DECLARE
  p record;
  pat constant text := '(?<!SELECT )auth\.uid\(\)';
  q text;
  c text;
  stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public' AND (qual ~ pat OR with_check ~ pat)
  LOOP
    q := regexp_replace(p.qual, pat, '(SELECT auth.uid())', 'g');
    c := regexp_replace(p.with_check, pat, '(SELECT auth.uid())', 'g');
    stmt := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    IF q IS NOT NULL THEN stmt := stmt || format(' USING (%s)', q); END IF;
    IF c IS NOT NULL THEN stmt := stmt || format(' WITH CHECK (%s)', c); END IF;
    EXECUTE stmt;
  END LOOP;
END $$;
