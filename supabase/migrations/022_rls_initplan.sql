-- 022: Wrap auth helpers in RLS policies with (SELECT ...) so Postgres evaluates
-- them once per statement (initPlan) instead of once per row.
-- is_admin() is SECURITY DEFINER + SET search_path, so it cannot be inlined:
-- deleting ~48k monthly_sku_data rows called it 48k times and hit the 8s
-- statement_timeout ("canceling statement due to statement timeout").
-- Semantics unchanged; idempotent (skips policies already wrapped).

DO $$
DECLARE
  p record;
  fn constant text := '(is_admin\(\)|current_user_role\(\)|auth\.uid\(\))';
  q text;
  c text;
  stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (qual ~ fn OR with_check ~ fn)
      AND coalesce(qual, '') || coalesce(with_check, '') !~* 'select'
  LOOP
    q := regexp_replace(p.qual, fn, '(SELECT \1)', 'g');
    c := regexp_replace(p.with_check, fn, '(SELECT \1)', 'g');
    stmt := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    IF q IS NOT NULL THEN stmt := stmt || format(' USING (%s)', q); END IF;
    IF c IS NOT NULL THEN stmt := stmt || format(' WITH CHECK (%s)', c); END IF;
    EXECUTE stmt;
  END LOOP;
END $$;
