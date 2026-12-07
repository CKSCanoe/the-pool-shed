-- Pool Shed 043 rollback: remove tenders and accreditations (their rows are deleted; nothing else is touched).
begin;
drop function if exists public.ps_accreditation_remove(text, bigint);
drop function if exists public.ps_accreditation_save(text, jsonb);
drop function if exists public.ps_tender_remove(text, bigint);
drop function if exists public.ps_tender_add(text, jsonb);
drop function if exists public.ps_tender_update(text, jsonb);
drop function if exists public.ps_tenders_list(text);
drop function if exists public.ps_tenders_last_run(text);
drop function if exists public.ps_tenders_store(text, jsonb, jsonb);
drop function if exists public.ps_tender_require(text, text[]);
drop table if exists public.ps_accreditations;
drop table if exists public.ps_tender_runs;
drop table if exists public.ps_tenders;
commit;
