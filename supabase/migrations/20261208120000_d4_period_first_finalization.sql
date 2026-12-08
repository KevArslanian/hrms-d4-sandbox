-- A closed period takes its first scorecard (decision 8 Dec 2026). Replaces HR reopening a period (20261124150000).
-- Since Performance Review became HR's finalization of stored Daily KPI (Mas Bram, 1 Dec 2026), the score of a period
-- comes from Daily KPI rows that cannot change, so finalizing a period late no longer rewrites anything. Mirrors
-- assertFinalizablePeriod and assertPeriodOpen in modules/d4/shared/rules.ts for writes that bypass the app:
-- * Open: the running month and the month before it, in WIB. Nothing before 2026-09 and nothing in a future month.
-- * d4_kpi_assessments: a closed period accepts its first row per employee, never a second one (a revision).
-- * d4_performance_evaluations (legacy manual reviews): only an open period, as before.
-- * New rows of both tables get evaluation_date = today (WIB), as before.
-- Self-contained: it can be applied with or without 20261124150000. It drops d4_period_reopenings if that exists.
--
-- Apply only with PO approval; not applied by the D4 team.
-- Rollback: drop both *_open_period triggers, then d4_require_open_period() and d4_period_is_open(text, date), and delete
-- version 20261208120000 from supabase_migrations.schema_migrations. Do not rerun 20261124150000: its strict trigger
-- would refuse the first finalizations the app accepts.

create or replace function public.d4_period_is_open(p_period text, p_today date default (now() at time zone 'Asia/Jakarta')::date)
returns boolean
language sql
immutable
as $$
  select p_period >= '2026-09'
    and p_period <= to_char(p_today, 'YYYY-MM')
    and p_period >= to_char(date_trunc('month', p_today) - interval '1 month', 'YYYY-MM')
$$;
revoke all on function public.d4_period_is_open(text, date) from public;
grant execute on function public.d4_period_is_open(text, date) to authenticated, service_role;

-- security definer: the "already has a row" check must see every row of the period, whatever the caller may read.
-- TG_ARGV[0] = 'first_in_closed' lets a closed period take its first row per employee.
create or replace function public.d4_require_open_period()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_has_row boolean;
begin
  if new.period < '2026-09' or new.period > to_char(v_today, 'YYYY-MM') then
    raise exception 'Periode % belum dimulai atau sebelum September 2026.', new.period using errcode = 'P0001';
  end if;
  if not public.d4_period_is_open(new.period, v_today) then
    if coalesce(tg_argv[0], '') <> 'first_in_closed' then
      raise exception 'Periode % sudah ditutup. Evaluasi manual hanya bisa disimpan untuk bulan ini dan bulan lalu.', new.period
        using errcode = 'P0001';
    end if;
    -- Two finalizations of one employee and period at once would each miss the other's uncommitted row.
    perform pg_advisory_xact_lock(hashtextextended('d4_period_first:' || tg_table_name || ':' || new.employee_id::text || ':' || new.period, 0));
    execute format('select exists (select 1 from public.%I where employee_id = $1 and period = $2)', tg_table_name)
      into v_has_row using new.employee_id, new.period;
    if v_has_row then
      raise exception 'Periode % sudah ditutup dan pegawai ini sudah difinalisasi. Revisi hanya bisa disimpan untuk bulan ini dan bulan lalu.', new.period
        using errcode = 'P0001';
    end if;
  end if;
  new.evaluation_date := v_today;
  return new;
end;
$$;
revoke all on function public.d4_require_open_period() from public;

-- "open_period" sorts before "revision_limit", so a closed period is reported before the revision rule, as in the API.
drop trigger if exists d4_kpi_assessments_open_period on public.d4_kpi_assessments;
create trigger d4_kpi_assessments_open_period
  before insert on public.d4_kpi_assessments
  for each row execute function public.d4_require_open_period('first_in_closed');

drop trigger if exists d4_performance_evaluations_open_period on public.d4_performance_evaluations;
create trigger d4_performance_evaluations_open_period
  before insert on public.d4_performance_evaluations
  for each row execute function public.d4_require_open_period();

drop table if exists public.d4_period_reopenings;
