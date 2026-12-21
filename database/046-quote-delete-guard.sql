-- Pool Shed 046 — deleting a quote saves again, and saves that do not touch quotes or jobs skip those checks (v1.179).
--
-- Why: every quote stores "acceptance": null until the customer signs. The quote history guard (007) asked whether the
-- acceptance field *exists* (old_quote->'acceptance' is not null), and a JSON null is not an SQL null, so every quote
-- looked accepted. Deleting any quote (v1.170, Deleted quotes) was refused with "Published or accepted quote history
-- cannot be removed", and the device that deleted it retried every 30 seconds, falling back to a full upload of the
-- whole workspace each time. That kept the database busy enough to stop it on 21 Dec 2026.
--
-- What changes:
--   1. ps_quote_history_problem(old, new) holds the quote rules as one pure check (null = fine):
--      - a quote the customer accepted (acceptance is an object) can never be removed, and its acceptance never changes;
--      - a quote with versions may leave the quote list only into Deleted quotes (quoteSettings.deletedQuotes), with
--        every version it had kept there;
--      - a sent version (Published, Sent, Accepted) is never changed or removed, except that restoring a quote whose
--        link was switched off marks Published/Sent versions as Withdrawn (nothing else in the version may differ).
--   2. ps_quote_history_guard() returns at once when the quotes are unchanged (most saves), otherwise raises the problem.
--   3. ps_project_history_guard() returns at once when the jobs are unchanged; its rules are exactly as before.
-- Nothing else changes; no record is altered. Rollback: database/046-rollback.sql (puts back the 007/006 guards).
begin;

create or replace function public.ps_quote_history_problem(old_data jsonb, new_data jsonb)
returns text
language sql
immutable
set search_path = public
as $fn$
  with
  oq as (select value as q from jsonb_array_elements(case when jsonb_typeof(old_data->'quotes')='array' then old_data->'quotes' else '[]'::jsonb end)),
  nq as (select value as q from jsonb_array_elements(case when jsonb_typeof(new_data->'quotes')='array' then new_data->'quotes' else '[]'::jsonb end)),
  bin as (select value->'quote' as q from jsonb_array_elements(case when jsonb_typeof(new_data->'quoteSettings'->'deletedQuotes')='array' then new_data->'quoteSettings'->'deletedQuotes' else '[]'::jsonb end)),
  pairs as (
    select o.q as before,
           (select n.q from nq n where n.q->>'id' = o.q->>'id' limit 1) as after,
           (select b.q from bin b where b.q->>'id' = o.q->>'id' limit 1) as binned
    from oq o
  )
  select coalesce(
    (select 'Accepted quotes cannot be deleted' from pairs
      where after is null and jsonb_typeof(before->'acceptance') = 'object' limit 1),
    (select 'Published or accepted quote history cannot be removed' from pairs
      where after is null
        and jsonb_typeof(before->'versions') = 'array' and jsonb_array_length(before->'versions') > 0
        and (binned is null or jsonb_typeof(binned->'versions') is distinct from 'array' or not ((binned->'versions') @> (before->'versions')))
      limit 1),
    (select 'Published quote versions are immutable' from pairs p,
            jsonb_array_elements(case when jsonb_typeof(p.before->'versions')='array' then p.before->'versions' else '[]'::jsonb end) ov
      where p.after is not null
        and coalesce(ov->>'status','') in ('Published','Sent','Accepted')
        and not exists (
          select 1 from jsonb_array_elements(case when jsonb_typeof(p.after->'versions')='array' then p.after->'versions' else '[]'::jsonb end) v
          where v = ov
             or (ov->>'status' in ('Published','Sent') and v->>'status' = 'Withdrawn' and (v - 'status') = (ov - 'status')))
      limit 1),
    (select 'Accepted quote evidence is immutable' from pairs
      where after is not null and jsonb_typeof(before->'acceptance') = 'object'
        and after->'acceptance' is distinct from before->'acceptance' limit 1)
  );
$fn$;

create or replace function public.ps_quote_history_guard()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare problem text;
begin
 if old.data is null then return new; end if;
 -- Most saves do not touch quotes: nothing to check.
 if (old.data->'quotes') is not distinct from (new.data->'quotes') then return new; end if;
 problem := ps_quote_history_problem(old.data, new.data);
 if problem is not null then raise exception '%', problem; end if;
 return new;
end $function$;

create or replace function public.ps_project_history_guard()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare old_job jsonb; new_job jsonb; old_item jsonb; new_item jsonb;
begin
 -- Most saves do not touch jobs: nothing to check.
 if (old.data->'jobs') is not distinct from (new.data->'jobs') then return new; end if;
 for old_job in select value from jsonb_array_elements(coalesce(old.data->'jobs','[]'::jsonb)) where value ? 'project' loop
  select j into new_job from jsonb_array_elements(coalesce(new.data->'jobs','[]'::jsonb)) j where j->>'id'=old_job->>'id';
  if coalesce((old_job->'project'->>'quoteAccepted')::boolean,false) then
   if new_job is null or new_job->'project'->>'quoteAccepted' is distinct from 'true' or (new_job->'project'->>'quoteNet')::numeric is distinct from (old_job->'project'->>'quoteNet')::numeric then raise exception 'Accepted project quote is immutable; use an approved variation'; end if;
  end if;
  for old_item in select value from jsonb_array_elements(coalesce(old_job->'project'->'variations','[]'::jsonb)) where value->>'status'='Approved' loop
   if not exists(select 1 from jsonb_array_elements(coalesce(new_job->'project'->'variations','[]'::jsonb)) v where v=old_item) then raise exception 'Approved extra history must be retained'; end if;
  end loop;
  for old_item in select value from jsonb_array_elements(coalesce(old_job->'project'->'costs','[]'::jsonb)) loop
   select c into new_item from jsonb_array_elements(coalesce(new_job->'project'->'costs','[]'::jsonb)) c where c->>'id'=old_item->>'id';
   if new_item is null or (new_item-'voidedAt'-'voidReason') is distinct from (old_item-'voidedAt'-'voidReason') or (old_item ? 'voidedAt' and new_item is distinct from old_item) then raise exception 'Cost history must be retained; record a reasoned correction'; end if;
   if new_item ? 'voidedAt' and coalesce(new_item->>'voidReason','')='' then raise exception 'Cost correction reason required'; end if;
  end loop;
  for old_item in select value from jsonb_array_elements(coalesce(old_job->'project'->'phases','[]'::jsonb)) loop
   if exists(select 1 from ps_finance_documents where workspace_id=old.workspace_id and source_id='PROJECT:'||(old_job->>'id')||':'||(old_item->>'id')) then
    select ph into new_item from jsonb_array_elements(coalesce(new_job->'project'->'phases','[]'::jsonb)) ph where ph->>'id'=old_item->>'id';
    if new_item is null or (new_item-'invoiceRequested'-'financeDocumentId') is distinct from (old_item-'invoiceRequested'-'financeDocumentId') then raise exception 'Queued invoice stage must remain unchanged'; end if;
   end if;
  end loop;
 end loop;
 return new;
end $function$;

revoke all on function public.ps_quote_history_problem(jsonb, jsonb) from public, anon;
grant execute on function public.ps_quote_history_problem(jsonb, jsonb) to authenticated, service_role;

commit;
