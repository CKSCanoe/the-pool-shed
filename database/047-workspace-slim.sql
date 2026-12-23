-- Pool Shed 047 — a lighter shared workspace, with nothing lost (v1.180).
--
-- Why: every save rewrites the whole shared workspace (about 8.5 MB in December 2026), so its size sets how long each
-- save takes and how much disk work the database does. Two things filled it with data nobody reads day to day:
--   * most products stored the same blank fields ("barcode": "", "warranty": "", "isVariant": false ...),
--     about 1.4 MB in all;
--   * the undo details of old catalogue imports (one line per product imported), about 0.6 MB.
--
-- What changes:
--   1. Products are stored without their blank fields ("slim" form). A slim product carries "_slim": a list of the
--      optional fields the product never had, so the app puts back exactly the fields it had, with exactly their blank
--      values, and nothing else (ps_product_unslim, and workspaceUnslimProduct in the app). A product without "_slim"
--      is an ordinary full product and is read exactly as before. The app (v1.180) saves products in slim form.
--      The fields, and their blank values, are fixed and listed in ps_product_slim_fields(); the app has the same list.
--   2. The undo details of finished catalogue imports move to their own table (ps_import_batch_changes). The import
--      stays in the import history with "changesArchived": true and "changeCount"; Undo fetches the details from the
--      table (ps_import_batch_changes_get). An import whose details are not stored identically in the table keeps them.
--   3. The save safety check (ps_workspace_validate) skips the stock and permanent-ledger checks when that part of the
--      workspace is unchanged (most saves). The checks themselves are exactly as before.
--   4. ps_workspace_slim(w) makes the change once on the server: it first keeps a full copy of the workspace as it
--      was (ps_workspace_revisions), checks that the record store matches the workspace (otherwise it changes nothing),
--      then slims the products and archives the import details, in the record store and the workspace together.
--      Record history is not written for this, because no value changes: the full copy is the before picture.
--      Running it again changes nothing.
-- Rollback: database/047-rollback.sql (puts every product and import back in full form, restores the old check).
begin;

-- 1. The slim fields. "always" fields are filled in by the app on every load anyway, so their absence is never listed.
create or replace function public.ps_product_slim_fields()
returns table(pos integer, k text, blank jsonb, always boolean)
language sql immutable set search_path = public as $fn$
  values
    (1, 'deleted', 'false'::jsonb, true), (2, 'wholesale', '0'::jsonb, true), (3, 'reorder', '0'::jsonb, true), (4, 'trade', '0'::jsonb, true),
    (5, 'purchaseAccount', '""'::jsonb, false), (6, 'stockAccount', '""'::jsonb, false), (7, 'salesAccount', '""'::jsonb, false),
    (8, 'variantSortOrder', '0'::jsonb, false), (9, 'warranty', '""'::jsonb, false), (10, 'barcode', '""'::jsonb, false),
    (11, 'variantValue', '""'::jsonb, false), (12, 'isVariant', 'false'::jsonb, false), (13, 'variantName', '""'::jsonb, false),
    (14, 'special', '0'::jsonb, false), (15, 'parentName', '""'::jsonb, false), (16, 'parentSku', '""'::jsonb, false)
$fn$;

-- Full product -> slim product. A product that is already slim (has "_slim") is returned unchanged.
create or replace function public.ps_product_slim(p jsonb)
returns jsonb language sql immutable set search_path = public as $fn$
  select case
    when jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'_slim') = 'string' then p
    else (p - coalesce((select array_agg(f.k) from public.ps_product_slim_fields() f where p->f.k = f.blank), '{}'::text[]))
         || jsonb_build_object('_slim', coalesce((select string_agg(f.k, ',' order by f.pos) from public.ps_product_slim_fields() f
                                                  where not f.always and not (p ? f.k)), ''))
  end
$fn$;

-- Slim product -> the exact full product. A product without "_slim" is returned unchanged.
create or replace function public.ps_product_unslim(p jsonb)
returns jsonb language sql immutable set search_path = public as $fn$
  select case
    when jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'_slim') is distinct from 'string' then p
    else (p - '_slim') || coalesce((select jsonb_object_agg(f.k, f.blank) from public.ps_product_slim_fields() f
                                    where not (p ? f.k)
                                      and (f.always or not coalesce(f.k = any(string_to_array(p->>'_slim', ',')), false))), '{}'::jsonb)
  end
$fn$;

-- 2. Undo details of finished imports.
create table if not exists public.ps_import_batch_changes (
  workspace_id text not null,
  batch_id text not null,
  changes jsonb not null,
  change_count integer not null,
  archived_at timestamptz not null default now(),
  primary key (workspace_id, batch_id)
);
alter table public.ps_import_batch_changes enable row level security;
revoke all on public.ps_import_batch_changes from public, anon, authenticated;

-- The app's Undo asks for one import's details. Same access as saving the workspace.
create or replace function public.ps_import_batch_changes_get(w text, batch text)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
begin
  if not exists(
    select 1 from ps_workspace_members wm join user_profiles p on p.id = wm.user_id
    where wm.workspace_id = w and wm.user_id = auth.uid() and wm.role in ('admin','operator') and p.active = true
  ) then raise exception 'Workspace access denied'; end if;
  return (select c.changes from ps_import_batch_changes c where c.workspace_id = w and c.batch_id = batch);
end $fn$;
revoke all on function public.ps_import_batch_changes_get(text, text) from public, anon;
grant execute on function public.ps_import_batch_changes_get(text, text) to authenticated, service_role;

-- 3. The save safety check, skipping unchanged parts. Rules unchanged (014).
create or replace function public.ps_workspace_validate(previous jsonb, snapshot jsonb, check_duplicates boolean)
returns void language plpgsql stable set search_path = public as $fn$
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

 -- 047: stock that is unchanged was checked when it was saved.
 if previous is null or (previous->'stock') is distinct from (snapshot->'stock') then
  for item in select value from jsonb_array_elements(snapshot->'stock') loop
   if jsonb_typeof(item->'qty') is distinct from 'number'
     or jsonb_typeof(item->'allocated') is distinct from 'number'
     or (item->>'qty')::numeric<0 or (item->>'allocated')::numeric<0
     or (item->>'allocated')::numeric>(item->>'qty')::numeric
   then raise exception 'Invalid stock balance or reservation'; end if;
  end loop;
 end if;

 foreach ledger in array array['receiptEvents','putawayTransfers'] loop
  -- 047: an unchanged ledger has nothing changed or removed, and was checked when it was saved.
  continue when previous is not null and (previous->ledger) is not distinct from (snapshot->ledger);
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
end $fn$;
revoke all on function public.ps_workspace_validate(jsonb,jsonb,boolean) from public,anon,authenticated;

-- 4. The one-time server change (safe to run again).
create or replace function public.ps_workspace_slim(w text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  previous public.workspace_snapshots; sec text; rebuilt jsonb; new_data jsonb; v_seq bigint; stamp timestamptz;
  n_products integer := 0; n_batches integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended(w, 0));
  select * into previous from workspace_snapshots where workspace_id = w for update;
  if previous.workspace_id is null then return jsonb_build_object('changed', false, 'reason', 'no workspace'); end if;
  if coalesce((select needs_full from ps_record_sync_state where workspace_id = w), false) then
    raise exception 'The record store is waiting for a full resync; nothing was changed';
  end if;
  foreach sec in array array['products', 'productImportBatches'] loop
    select coalesce(jsonb_agg(r.data order by r.ord), '[]'::jsonb) into rebuilt
      from ps_records r where r.workspace_id = w and r.section = sec and r.deleted_at is null;
    if rebuilt is distinct from coalesce(previous.data->sec, '[]'::jsonb) then
      raise exception 'The record store does not match the workspace for %; nothing was changed', sec;
    end if;
  end loop;

  -- Archive the undo details first; an import is slimmed only if its stored copy is identical.
  insert into ps_import_batch_changes(workspace_id, batch_id, changes, change_count)
  select w, r.data->>'id', r.data->'changes', jsonb_array_length(r.data->'changes')
  from ps_records r
  where r.workspace_id = w and r.section = 'productImportBatches' and r.deleted_at is null
    and r.data->>'status' in ('Completed', 'Undone') and coalesce(r.data->>'id', '') <> ''
    and jsonb_typeof(r.data->'changes') = 'array' and jsonb_array_length(r.data->'changes') > 0
  on conflict (workspace_id, batch_id) do nothing;

  v_seq := nextval('ps_record_change_seq');
  with x as (
    select r.key, public.ps_product_slim(r.data) d from ps_records r
    where r.workspace_id = w and r.section = 'products' and r.deleted_at is null
  )
  update ps_records r set data = x.d, hash = md5(x.d::text), version = r.version + 1, updated_at = now(), change_seq = v_seq
  from x where r.workspace_id = w and r.section = 'products' and r.key = x.key and x.d is distinct from r.data;
  get diagnostics n_products = row_count;

  with x as (
    select r.key, (r.data - 'changes') || jsonb_build_object('changesArchived', true, 'changeCount', jsonb_array_length(r.data->'changes')) d
    from ps_records r
    where r.workspace_id = w and r.section = 'productImportBatches' and r.deleted_at is null
      and r.data->>'status' in ('Completed', 'Undone')
      and jsonb_typeof(r.data->'changes') = 'array' and jsonb_array_length(r.data->'changes') > 0
      and exists(select 1 from ps_import_batch_changes c where c.workspace_id = w and c.batch_id = r.data->>'id' and c.changes = r.data->'changes')
  )
  update ps_records r set data = x.d, hash = md5(x.d::text), version = r.version + 1, updated_at = now(), change_seq = v_seq
  from x where r.workspace_id = w and r.section = 'productImportBatches' and r.key = x.key;
  get diagnostics n_batches = row_count;

  if n_products = 0 and n_batches = 0 then
    return jsonb_build_object('changed', false, 'reason', 'already slim', 'updated_at', previous.updated_at);
  end if;

  new_data := previous.data;
  foreach sec in array array['products', 'productImportBatches'] loop
    continue when sec = 'products' and n_products = 0;
    continue when sec = 'productImportBatches' and n_batches = 0;
    select coalesce(jsonb_agg(r.data order by r.ord), '[]'::jsonb) into rebuilt
      from ps_records r where r.workspace_id = w and r.section = sec and r.deleted_at is null;
    new_data := jsonb_set(new_data, array[sec], rebuilt, true);
    insert into ps_record_sections as rs (workspace_id, section, kind, change_seq, order_seq) values (w, sec, 'list', v_seq, 0)
    on conflict (workspace_id, section) do update set kind = 'list', change_seq = v_seq;
  end loop;
  perform ps_workspace_validate(previous.data, new_data, true);

  -- The before picture: a full copy of the workspace as it was.
  insert into ps_workspace_revisions(workspace_id, data, updated_by, updated_at)
  select w, previous.data, previous.updated_by, previous.updated_at
  where not exists(select 1 from ps_workspace_revisions v where v.workspace_id = w and v.updated_at = previous.updated_at);

  stamp := greatest(clock_timestamp(), previous.updated_at + interval '1 millisecond');
  perform set_config('ps.records_applied', v_seq::text, true);
  update workspace_snapshots set data = new_data, updated_at = stamp where workspace_id = w;
  perform set_config('ps.records_applied', '', true);

  return jsonb_build_object('changed', true, 'products_slimmed', n_products, 'imports_archived', n_batches,
    'bytes_before', octet_length(previous.data::text), 'bytes_after', octet_length(new_data::text), 'updated_at', stamp);
end $fn$;
revoke all on function public.ps_workspace_slim(text) from public, anon, authenticated;
grant execute on function public.ps_workspace_slim(text) to service_role;
revoke all on function public.ps_product_slim(jsonb) from public, anon;
revoke all on function public.ps_product_unslim(jsonb) from public, anon;
revoke all on function public.ps_product_slim_fields() from public, anon;
grant execute on function public.ps_product_slim(jsonb), public.ps_product_unslim(jsonb), public.ps_product_slim_fields() to authenticated, service_role;

-- Make the change now for the Pool Bros workspace (does nothing on a database without it).
select public.ps_workspace_slim('pool-bros-main');

commit;
