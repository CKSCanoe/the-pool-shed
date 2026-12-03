-- Pool Shed 039 — two database functions could be run by anyone, without signing in (v1.126 audit).
--   next_document_number: an unused leftover (document_sequences is not used by the app) that moves a number counter.
--   ps_engineer_job_ids: used only inside the role rules (019); called directly it lists job ids for a name.
-- Both run with the owner's rights, so take them away from anonymous callers. Signed-in staff keep them, and the
-- role rules that call ps_engineer_job_ids run as the owner, so nothing in the app changes.
-- next_document_number was made by hand on live (it is not in these files), so it is only changed where it exists.
-- Rollback: database/039-rollback.sql
begin;
do $$
begin
  if to_regprocedure('public.next_document_number(text)') is not null then
    revoke execute on function public.next_document_number(text) from public, anon;
    grant execute on function public.next_document_number(text) to authenticated, service_role;
  end if;
end $$;
revoke execute on function public.ps_engineer_job_ids(text, jsonb) from public, anon;
grant execute on function public.ps_engineer_job_ids(text, jsonb) to authenticated, service_role;
commit;
