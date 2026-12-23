-- Pool Shed 047 rollback — puts every product and catalogue import back in full form and restores the 014 save check.
-- Products: every slim product (with "_slim") becomes the exact full product again (ps_product_unslim).
-- Imports: every import marked "changesArchived" gets its undo details back from ps_import_batch_changes.
-- The table ps_import_batch_changes is kept as a safety copy (drop it by hand once you no longer need it).
-- Like 047, this writes the record store and the workspace together, keeps a full copy of the workspace first,
-- and changes nothing if the record store does not match the workspace.
begin;

create or replace function public.ps_workspace_unslim(w text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  previous public.workspace_snapshots; sec text; rebuilt jsonb; new_data jsonb; v_seq bigint; stamp timestamptz;
  n_products integer := 0; n_batches integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended(w, 0));
  select * into previous from workspace_snapshots where workspace_id = w for update;
  if previous.workspace_id is null then return jsonb_build_object('changed', false, 'reason', 'no workspace'); end if;
  foreach sec in array array['products', 'productImportBatches'] loop
    select coalesce(jsonb_agg(r.data order by r.ord), '[]'::jsonb) into rebuilt
      from ps_records r where r.workspace_id = w and r.section = sec and r.deleted_at is null;
    if rebuilt is distinct from coalesce(previous.data->sec, '[]'::jsonb) then
      raise exception 'The record store does not match the workspace for %; nothing was changed', sec;
    end if;
  end loop;
  v_seq := nextval('ps_record_change_seq');
  with x as (
    select r.key, public.ps_product_unslim(r.data) d from ps_records r
    where r.workspace_id = w and r.section = 'products' and r.deleted_at is null and jsonb_typeof(r.data->'_slim') = 'string'
  )
  update ps_records r set data = x.d, hash = md5(x.d::text), version = r.version + 1, updated_at = now(), change_seq = v_seq
  from x where r.workspace_id = w and r.section = 'products' and r.key = x.key;
  get diagnostics n_products = row_count;
  with x as (
    select r.key, (r.data - 'changesArchived' - 'changeCount') || jsonb_build_object('changes', c.changes) d
    from ps_records r join ps_import_batch_changes c on c.workspace_id = w and c.batch_id = r.data->>'id'
    where r.workspace_id = w and r.section = 'productImportBatches' and r.deleted_at is null
      and r.data->'changesArchived' = 'true'::jsonb and not (r.data ? 'changes')
  )
  update ps_records r set data = x.d, hash = md5(x.d::text), version = r.version + 1, updated_at = now(), change_seq = v_seq
  from x where r.workspace_id = w and r.section = 'productImportBatches' and r.key = x.key;
  get diagnostics n_batches = row_count;
  if n_products = 0 and n_batches = 0 then return jsonb_build_object('changed', false, 'reason', 'already full'); end if;
  new_data := previous.data;
  foreach sec in array array['products', 'productImportBatches'] loop
    select coalesce(jsonb_agg(r.data order by r.ord), '[]'::jsonb) into rebuilt
      from ps_records r where r.workspace_id = w and r.section = sec and r.deleted_at is null;
    continue when rebuilt is not distinct from coalesce(previous.data->sec, '[]'::jsonb);
    new_data := jsonb_set(new_data, array[sec], rebuilt, true);
    insert into ps_record_sections as rs (workspace_id, section, kind, change_seq, order_seq) values (w, sec, 'list', v_seq, 0)
    on conflict (workspace_id, section) do update set kind = 'list', change_seq = v_seq;
  end loop;
  insert into ps_workspace_revisions(workspace_id, data, updated_by, updated_at)
  select w, previous.data, previous.updated_by, previous.updated_at
  where not exists(select 1 from ps_workspace_revisions v where v.workspace_id = w and v.updated_at = previous.updated_at);
  stamp := greatest(clock_timestamp(), previous.updated_at + interval '1 millisecond');
  perform set_config('ps.records_applied', v_seq::text, true);
  update workspace_snapshots set data = new_data, updated_at = stamp where workspace_id = w;
  perform set_config('ps.records_applied', '', true);
  return jsonb_build_object('changed', true, 'products_restored', n_products, 'imports_restored', n_batches, 'updated_at', stamp);
end $fn$;
revoke all on function public.ps_workspace_unslim(text) from public, anon, authenticated;

select public.ps_workspace_unslim('pool-bros-main');

-- The save check exactly as it was before 047 (014).
CREATE OR REPLACE FUNCTION public.ps_workspace_validate(previous jsonb, snapshot jsonb, check_duplicates boolean)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
 core_key text; ledger text; item jsonb; old_count integer; new_count integer;
begin
 if jsonb_typeof(snapshot)<>'object' then raise exception 'Invalid workspace data'; end if;

 foreach core_key in array array['jobs','salesOrders','purchaseOrders','customers','products','suppliers','stock','receiptEvents','putawayTransfers'] loop
  if jsonb_typeof(snapshot->core_key) is distinct from 'array' then
   raise exception 'Invalid workspace data: % must be an array',core_key;
  end if;
  if previous is not null then
   old_count=jsonb_array_length(coalesce(previous->core_key,'[]'::jsonb));
   new_count=jsonb_array_length(snapshot->core_key);
   -- Small lists (e.g. the last 1-2 jobs) may legitimately be cleared; wiping an established list may not.
   if old_count>=3 and new_count=0 then
    raise exception 'Safety lock: refusing to erase all % from the shared workspace',core_key;
   end if;
  end if;
 end loop;

 for item in select value from jsonb_array_elements(snapshot->'stock') loop
  if jsonb_typeof(item->'qty') is distinct from 'number'
    or jsonb_typeof(item->'allocated') is distinct from 'number'
    or (item->>'qty')::numeric<0 or (item->>'allocated')::numeric<0
    or (item->>'allocated')::numeric>(item->>'qty')::numeric
  then raise exception 'Invalid stock balance or reservation'; end if;
 end loop;

 foreach ledger in array array['receiptEvents','putawayTransfers'] loop
  if exists(
   with old_e as (select e, md5(e::text) h from jsonb_array_elements(coalesce(previous->ledger,'[]'::jsonb)) e),
        new_e as (select e, md5(e::text) h from jsonb_array_elements(snapshot->ledger) e),
        missing as (select o.e from old_e o where not exists(select 1 from new_e n where n.h=o.h))
   select 1 from missing m
   where not exists(select 1 from jsonb_array_elements(snapshot->ledger) c where c=m.e)
  ) then raise exception 'Permanent receipt and transfer history cannot be changed or removed'; end if;
  if check_duplicates and exists(
   select 1 from jsonb_array_elements(snapshot->ledger) e group by e->>'id' having count(*)>1
  ) then raise exception 'Duplicate ledger event'; end if;
 end loop;
end $function$;

revoke all on function public.ps_workspace_validate(jsonb,jsonb,boolean) from public,anon,authenticated;

drop function if exists public.ps_workspace_slim(text);
drop function if exists public.ps_import_batch_changes_get(text, text);
drop function if exists public.ps_workspace_unslim(text);
drop function if exists public.ps_product_slim(jsonb);
drop function if exists public.ps_product_unslim(jsonb);
drop function if exists public.ps_product_slim_fields();

commit;
