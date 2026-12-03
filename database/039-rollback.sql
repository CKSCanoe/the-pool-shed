-- Rollback for 039: let anonymous callers run the two functions again (the state before v1.126).
begin;
do $$
begin
  if to_regprocedure('public.next_document_number(text)') is not null then
    grant execute on function public.next_document_number(text) to public, anon;
  end if;
end $$;
grant execute on function public.ps_engineer_job_ids(text, jsonb) to public, anon;
commit;
