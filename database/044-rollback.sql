-- Pool Shed 044 rollback: put back the 043 tender functions and remove the price columns (their values are lost;
-- tenders, statuses, owners and notes are kept).
begin;
create or replace function public.ps_tenders_list(w text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or not ps_workspace_can_read(w) then raise exception 'Workspace access denied'; end if;
  return jsonb_build_object(
    'ran_at', (select ran_at from ps_tender_runs where workspace_id = w),
    'failed', (select failed from ps_tender_runs where workspace_id = w),
    'tenders', coalesce((select jsonb_agg(to_jsonb(x) order by x.closes_at nulls last, x.id desc) from (
       select t.id, t.source, t.source_id, t.url, t.title, t.buyer, t.summary, t.region, t.value_low, t.value_high, t.published_at, t.closes_at,
              t.cpv, t.matched, t.status, t.owner_id, coalesce(nullif(o.full_name, ''), o.email, '') as owner_name, t.notes, t.linked_ref,
              t.created_at, t.updated_at, coalesce(nullif(u.full_name, ''), u.email, '') as updated_by_name
         from ps_tenders t left join user_profiles o on o.id = t.owner_id left join user_profiles u on u.id = t.updated_by
        where t.workspace_id = w order by t.closes_at nulls last limit 500) x), '[]'::jsonb),
    'accreditations', coalesce((select jsonb_agg(to_jsonb(a) order by a.expires_on nulls last, a.name) from (
       select id, name, level, reference, expires_on, notes, updated_at from ps_accreditations where workspace_id = w) a), '[]'::jsonb));
end $$;
revoke all on function public.ps_tenders_list(text) from public, anon;
grant execute on function public.ps_tenders_list(text) to authenticated;

create or replace function public.ps_tender_update(w text, p jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Sales','Office']); t ps_tenders;
begin
  select * into t from ps_tenders where workspace_id = w and id = (p->>'id')::bigint for update;
  if not found then raise exception 'That tender is no longer on the list'; end if;
  if p ? 'status' and not (p->>'status' in ('New','Watching','Bidding','Submitted','Won','Lost','Not for us')) then raise exception 'Unknown tender status'; end if;
  if coalesce(p->>'owner_id', '') <> '' and not exists (select 1 from user_profiles where id = (p->>'owner_id')::uuid and coalesce(active, true)) then raise exception 'Choose an active member of staff'; end if;
  update ps_tenders set
    status = case when p ? 'status' then p->>'status' else status end,
    owner_id = case when p ? 'owner_id' then nullif(p->>'owner_id', '')::uuid else owner_id end,
    notes = case when p ? 'notes' then left(coalesce(p->>'notes', ''), 4000) else notes end,
    linked_ref = case when p ? 'linked_ref' then left(coalesce(p->>'linked_ref', ''), 60) else linked_ref end,
    updated_at = now(), updated_by = me
  where id = t.id;
  return jsonb_build_object('ok', true, 'id', t.id);
end $$;
revoke all on function public.ps_tender_update(text, jsonb) from public, anon;
grant execute on function public.ps_tender_update(text, jsonb) to authenticated;

create or replace function public.ps_tender_add(w text, p jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Sales','Office']); src text := coalesce(p->>'source', 'Constructionline');
        ttl text := btrim(coalesce(p->>'title', '')); buy text := btrim(coalesce(p->>'buyer', '')); link text := btrim(coalesce(p->>'url', ''));
        norm text; dup bigint; new_id bigint;
begin
  if src not in ('Constructionline','Other') then raise exception 'Add Constructionline or other jobs here; public notices arrive on their own'; end if;
  if ttl = '' then raise exception 'Enter the job title'; end if;
  if link <> '' and link !~ '^https?://' then raise exception 'The link must start with http:// or https://'; end if;
  norm := lower(regexp_replace(ttl, '[^A-Za-z0-9]+', ' ', 'g'));
  select id into dup from ps_tenders where workspace_id = w and (
      (link <> '' and rtrim(lower(url), '/') = rtrim(lower(link), '/'))
   or (lower(regexp_replace(title, '[^A-Za-z0-9]+', ' ', 'g')) = norm and (buy = '' or lower(buyer) = lower(buy)))) order by id limit 1;
  if dup is not null then return jsonb_build_object('duplicate', true, 'id', dup); end if;
  insert into ps_tenders(workspace_id, source, source_id, url, title, buyer, summary, region, value_low, value_high, closes_at, status, notes, owner_id, added_by, updated_by)
  values (w, src, 'manual-' || md5(random()::text || clock_timestamp()::text), link, left(ttl, 400), left(buy, 200), left(coalesce(p->>'reference', ''), 200),
          left(coalesce(p->>'region', ''), 80),
          case when coalesce(p->>'value', '') ~ '^\d+(\.\d+)?$' then (p->>'value')::numeric end,
          case when coalesce(p->>'value', '') ~ '^\d+(\.\d+)?$' then (p->>'value')::numeric end,
          case when coalesce(p->>'closes_at', '') ~ '^\d{4}-\d{2}-\d{2}' then (p->>'closes_at')::timestamptz end,
          'Watching', left(coalesce(p->>'notes', ''), 4000), me, me, me)
  returning id into new_id;
  return jsonb_build_object('ok', true, 'id', new_id);
end $$;
revoke all on function public.ps_tender_add(text, jsonb) from public, anon;
grant execute on function public.ps_tender_add(text, jsonb) to authenticated;

drop function if exists public.ps_tender_money(text);
alter table public.ps_tenders drop column if exists decided_at;
alter table public.ps_tenders drop column if exists bid_value;
alter table public.ps_tenders drop column if exists value_estimate;
commit;
