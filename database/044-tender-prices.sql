-- Pool Shed 044 — tender prices and success rate (v1.140).
-- Each tender can now carry an estimated value (when the notice gives none, or for a job added by hand) and Pool Bros'
-- own price (what was bid). When a tender is marked Won or Lost the date is kept, so the success rate can be worked out
-- over the last 12 months.
-- Additive: three new, empty columns on ps_tenders (043); the list, update and add functions are replaced with versions
-- that also read and write them. Nothing else changes; no existing value is altered. Rollback: database/044-rollback.sql.
begin;

alter table public.ps_tenders add column if not exists value_estimate numeric(14,2);
alter table public.ps_tenders add column if not exists bid_value numeric(14,2);
alter table public.ps_tenders add column if not exists decided_at timestamptz;
-- tenders already marked Won or Lost: decided when last changed
update public.ps_tenders set decided_at = updated_at where status in ('Won','Lost') and decided_at is null;

-- '' or missing = no amount; otherwise a positive number of pounds (commas and £ already taken out by the app)
create or replace function public.ps_tender_money(v text)
returns numeric language plpgsql immutable set search_path=public as $$
begin
  if coalesce(btrim(v), '') = '' then return null; end if;
  if btrim(v) !~ '^\d{1,12}(\.\d{1,2})?$' then raise exception 'Enter an amount in pounds, for example 85000'; end if;
  return btrim(v)::numeric;
end $$;
revoke all on function public.ps_tender_money(text) from public, anon, authenticated;

create or replace function public.ps_tenders_list(w text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or not ps_workspace_can_read(w) then raise exception 'Workspace access denied'; end if;
  return jsonb_build_object(
    'ran_at', (select ran_at from ps_tender_runs where workspace_id = w),
    'failed', (select failed from ps_tender_runs where workspace_id = w),
    'tenders', coalesce((select jsonb_agg(to_jsonb(x) order by x.closes_at nulls last, x.id desc) from (
       select t.id, t.source, t.source_id, t.url, t.title, t.buyer, t.summary, t.region, t.value_low, t.value_high, t.value_estimate, t.bid_value,
              t.published_at, t.closes_at, t.decided_at,
              t.cpv, t.matched, t.status, t.owner_id, coalesce(nullif(o.full_name, ''), o.email, '') as owner_name, t.notes, t.linked_ref,
              t.created_at, t.updated_at, coalesce(nullif(u.full_name, ''), u.email, '') as updated_by_name
         from ps_tenders t left join user_profiles o on o.id = t.owner_id left join user_profiles u on u.id = t.updated_by
        where t.workspace_id = w order by t.closes_at nulls last limit 500) x), '[]'::jsonb),
    'accreditations', coalesce((select jsonb_agg(to_jsonb(a) order by a.expires_on nulls last, a.name) from (
       select id, name, level, reference, expires_on, notes, updated_at from ps_accreditations where workspace_id = w) a), '[]'::jsonb));
end $$;
revoke all on function public.ps_tenders_list(text) from public, anon;
grant execute on function public.ps_tenders_list(text) to authenticated;

-- p: {id, status?, owner_id? ('' = nobody), notes?, linked_ref?, value_estimate? ('' = none), bid_value? ('' = none)}
create or replace function public.ps_tender_update(w text, p jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Sales','Office']); t ps_tenders; new_status text;
begin
  select * into t from ps_tenders where workspace_id = w and id = (p->>'id')::bigint for update;
  if not found then raise exception 'That tender is no longer on the list'; end if;
  if p ? 'status' and not (p->>'status' in ('New','Watching','Bidding','Submitted','Won','Lost','Not for us')) then raise exception 'Unknown tender status'; end if;
  if coalesce(p->>'owner_id', '') <> '' and not exists (select 1 from user_profiles where id = (p->>'owner_id')::uuid and coalesce(active, true)) then raise exception 'Choose an active member of staff'; end if;
  new_status := case when p ? 'status' then p->>'status' else t.status end;
  update ps_tenders set
    status = new_status,
    decided_at = case when new_status in ('Won','Lost') then case when t.status = new_status then coalesce(t.decided_at, now()) else now() end else null end,
    owner_id = case when p ? 'owner_id' then nullif(p->>'owner_id', '')::uuid else owner_id end,
    notes = case when p ? 'notes' then left(coalesce(p->>'notes', ''), 4000) else notes end,
    linked_ref = case when p ? 'linked_ref' then left(coalesce(p->>'linked_ref', ''), 60) else linked_ref end,
    value_estimate = case when p ? 'value_estimate' then ps_tender_money(p->>'value_estimate') else value_estimate end,
    bid_value = case when p ? 'bid_value' then ps_tender_money(p->>'bid_value') else bid_value end,
    updated_at = now(), updated_by = me
  where id = t.id;
  return jsonb_build_object('ok', true, 'id', t.id);
end $$;
revoke all on function public.ps_tender_update(text, jsonb) from public, anon;
grant execute on function public.ps_tender_update(text, jsonb) to authenticated;

-- p: {source ('Constructionline' | 'Other'), title, buyer, url, reference, value, bid_value, closes_at, region, notes}
-- value = what the job is worth (the buyer's figure or your estimate); bid_value = Pool Bros' price, if known.
-- The same job already on the list (same link, or same title and buyer) is not added twice: its id comes back instead.
create or replace function public.ps_tender_add(w text, p jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Sales','Office']); src text := coalesce(p->>'source', 'Constructionline');
        ttl text := btrim(coalesce(p->>'title', '')); buy text := btrim(coalesce(p->>'buyer', '')); link text := btrim(coalesce(p->>'url', ''));
        norm text; dup bigint; new_id bigint; val numeric := ps_tender_money(p->>'value'); bid numeric := ps_tender_money(p->>'bid_value');
begin
  if src not in ('Constructionline','Other') then raise exception 'Add Constructionline or other jobs here; public notices arrive on their own'; end if;
  if ttl = '' then raise exception 'Enter the job title'; end if;
  if link <> '' and link !~ '^https?://' then raise exception 'The link must start with http:// or https://'; end if;
  norm := lower(regexp_replace(ttl, '[^A-Za-z0-9]+', ' ', 'g'));
  select id into dup from ps_tenders where workspace_id = w and (
      (link <> '' and rtrim(lower(url), '/') = rtrim(lower(link), '/'))
   or (lower(regexp_replace(title, '[^A-Za-z0-9]+', ' ', 'g')) = norm and (buy = '' or lower(buyer) = lower(buy)))) order by id limit 1;
  if dup is not null then return jsonb_build_object('duplicate', true, 'id', dup); end if;
  insert into ps_tenders(workspace_id, source, source_id, url, title, buyer, summary, region, value_estimate, bid_value, closes_at, status, notes, owner_id, added_by, updated_by)
  values (w, src, 'manual-' || md5(random()::text || clock_timestamp()::text), link, left(ttl, 400), left(buy, 200), left(coalesce(p->>'reference', ''), 200),
          left(coalesce(p->>'region', ''), 80), val, bid,
          case when coalesce(p->>'closes_at', '') ~ '^\d{4}-\d{2}-\d{2}' then (p->>'closes_at')::timestamptz end,
          'Watching', left(coalesce(p->>'notes', ''), 4000), me, me, me)
  returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id);
end $$;
revoke all on function public.ps_tender_add(text, jsonb) from public, anon;
grant execute on function public.ps_tender_add(text, jsonb) to authenticated;

commit;
