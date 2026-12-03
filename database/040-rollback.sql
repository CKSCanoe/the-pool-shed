-- Pool Shed 040 rollback: remove browser error reports (the reports themselves are deleted).
begin;
drop function if exists public.ps_error_reports_clear(text, bigint[]);
drop function if exists public.ps_error_reports_list(text, integer);
drop function if exists public.ps_error_report(text, jsonb);
drop table if exists public.ps_error_reports;
commit;
