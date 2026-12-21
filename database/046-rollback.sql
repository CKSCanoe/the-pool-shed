-- Pool Shed 046 rollback: puts back the quote and project history guards exactly as they were before 046 (007/006)
-- and removes ps_quote_history_problem. Note: with the old quote guard, deleting any quote is refused again.
begin;

CREATE OR REPLACE FUNCTION public.ps_quote_history_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare old_quote jsonb; old_version jsonb; current_quote jsonb;
begin
 if old.data is null then return new; end if;
 for old_quote in select value from jsonb_array_elements(coalesce(old.data->'quotes','[]'::jsonb)) loop
  select value into current_quote from jsonb_array_elements(coalesce(new.data->'quotes','[]'::jsonb)) where value->>'id'=old_quote->>'id' limit 1;
  if current_quote is null and (jsonb_array_length(coalesce(old_quote->'versions','[]'::jsonb))>0 or old_quote->'acceptance' is not null) then raise exception 'Published or accepted quote history cannot be removed'; end if;
  if current_quote is not null then
   for old_version in select value from jsonb_array_elements(coalesce(old_quote->'versions','[]'::jsonb)) loop
    if coalesce(old_version->>'status','') in ('Published','Sent','Accepted') and not exists(select 1 from jsonb_array_elements(coalesce(current_quote->'versions','[]'::jsonb)) v where v=old_version) then raise exception 'Published quote versions are immutable'; end if;
   end loop;
   if old_quote->'acceptance' is not null and current_quote->'acceptance' is distinct from old_quote->'acceptance' then raise exception 'Accepted quote evidence is immutable'; end if;
  end if;
 end loop;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.ps_project_history_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare old_job jsonb; new_job jsonb; old_item jsonb; new_item jsonb;
begin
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
end $function$
;

drop function if exists public.ps_quote_history_problem(jsonb, jsonb);

commit;
