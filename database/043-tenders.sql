-- Pool Shed 043 — tenders and accreditations (v1.139).
-- Once a day the server reads the two official UK public contract services (Contracts Finder and Find a Tender; free,
-- Open Government Licence) and keeps the notices that match pool, spa, leisure-water and water-treatment work. Staff can
-- also add jobs from Constructionline (or anywhere else) by hand. Each tender then moves New → Watching → Bidding →
-- Submitted → Won / Lost (or Not for us), with an owner, notes and a linked quote or project.
-- Accreditations (Constructionline, CHAS, SafeContractor, insurance…) are kept with their renewal dates.
-- Rules: staff of the workspace can read; Admin, Management, Sales and Office can change tenders; Admin, Management and
-- Office can change accreditations; only the server adds notices from the official services. The tables cannot be
-- read or written directly. Unworked notices are removed 14 days after they close.
-- Additive: three new tables and ten new functions; nothing existing is changed. Rollback: database/043-rollback.sql.
begin;

create table if not exists public.ps_tenders (
  id bigint generated always as identity primary key,
  workspace_id text not null,
  source text not null check (source in ('Contracts Finder','Find a Tender','Constructionline','Other')),
  source_id text not null,
  url text not null default '',
  title text not null,
  buyer text not null default '',
  summary text not null default '',
  region text not null default '',
  value_low numeric(14,2),
  value_high numeric(14,2),
  published_at timestamptz,
  closes_at timestamptz,
  cpv text not null default '',
  matched text not null default '',
  status text not null default 'New' check (status in ('New','Watching','Bidding','Submitted','Won','Lost','Not for us')),
  owner_id uuid,
  notes text not null default '',
  linked_ref text not null default '',
  added_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (workspace_id, source, source_id));
create index if not exists ps_tenders_open on public.ps_tenders(workspace_id, status, closes_at);
alter table public.ps_tenders enable row level security;
revoke all on public.ps_tenders from public, anon, authenticated;

create table if not exists public.ps_tender_runs (
  workspace_id text primary key,
  ran_at timestamptz not null default now(),
  added integer not null default 0,
  failed jsonb not null default '[]'::jsonb);
alter table public.ps_tender_runs enable row level security;
revoke all on public.ps_tender_runs from public, anon, authenticated;

create table if not exists public.ps_accreditations (
  id bigint generated always as identity primary key,
  workspace_id text not null,
  name text not null,
  level text not null default '',
  reference text not null default '',
  expires_on date,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid);
alter table public.ps_accreditations enable row level security;
revoke all on public.ps_accreditations from public, anon, authenticated;

-- internal: the signed-in person, if their role may make this change
create or replace function public.ps_tender_require(w text, roles text[])
returns uuid language plpgsql stable security definer set search_path=public as $$
declare me uuid := auth.uid(); r text;
begin
  if me is null or not ps_workspace_can_read(w) then raise exception 'Workspace access denied'; end if;
  select role into r from user_profiles where id = me and coalesce(active, true);
  if r is null or not (r = any(roles)) then raise exception 'Only % can change this', array_to_string(roles, ', '); end if;
  return me;
end $$;
revoke all on function public.ps_tender_require(text, text[]) from public, anon, authenticated;

-- server only: notices from the official services. A notice already on the list keeps its status, owner and notes;
-- its title, dates and value follow the latest notice.
create or replace function public.ps_tenders_store(w text, items jsonb, failed jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare n integer := 0; before integer;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'Invalid tenders'; end if;
  select count(*) into before from ps_tenders where workspace_id = w;
  insert into ps_tenders(workspace_id, source, source_id, url, title, buyer, summary, region, value_low, value_high, published_at, closes_at, cpv, matched)
  select distinct on (i->>'source', left(i->>'source_id', 200)) w, i->>'source', left(i->>'source_id', 200), left(coalesce(i->>'url', ''), 1000), left(i->>'title', 400), left(coalesce(i->>'buyer', ''), 200),
         left(coalesce(i->>'summary', ''), 800), left(coalesce(i->>'region', ''), 80),
         case when coalesce(i->>'value_low', '') ~ '^\d+(\.\d+)?$' then (i->>'value_low')::numeric end,
         case when coalesce(i->>'value_high', '') ~ '^\d+(\.\d+)?$' then (i->>'value_high')::numeric end,
         case when coalesce(i->>'published_at', '') ~ '^\d{4}-\d{2}-\d{2}' then (i->>'published_at')::timestamptz end,
         case when coalesce(i->>'closes_at', '') ~ '^\d{4}-\d{2}-\d{2}' then (i->>'closes_at')::timestamptz end,
         left(coalesce(i->>'cpv', ''), 200), left(coalesce(i->>'matched', ''), 120)
    from jsonb_array_elements(items) i
   where i->>'source' in ('Contracts Finder','Find a Tender') and coalesce(i->>'source_id', '') <> '' and coalesce(i->>'title', '') <> ''
     and coalesce(i->>'url', '') ~ '^https://'
  on conflict (workspace_id, source, source_id) do update
     set title = excluded.title, summary = excluded.summary, closes_at = coalesce(excluded.closes_at, ps_tenders.closes_at),
         value_low = coalesce(excluded.value_low, ps_tenders.value_low), value_high = coalesce(excluded.value_high, ps_tenders.value_high), url = excluded.url;
  select count(*) - before into n from ps_tenders where workspace_id = w;
  delete from ps_tenders where workspace_id = w and status in ('New','Not for us') and source in ('Contracts Finder','Find a Tender')
     and coalesce(closes_at, published_at + interval '60 days') < now() - interval '14 days';
  insert into ps_tender_runs(workspace_id, ran_at, added, failed)
  values (w, now(), greatest(n, 0), case when jsonb_typeof(failed) = 'array' then failed else '[]'::jsonb end)
  on conflict (workspace_id) do update set ran_at = excluded.ran_at, added = excluded.added, failed = excluded.failed;
  return jsonb_build_object('added', greatest(n, 0));
end $$;
revoke all on function public.ps_tenders_store(text, jsonb, jsonb) from public, anon, authenticated;

create or replace function public.ps_tenders_last_run(w text)
returns timestamptz language sql stable security definer set search_path=public as $$
  select ran_at from ps_tender_runs where workspace_id = w $$;
revoke all on function public.ps_tenders_last_run(text) from public, anon, authenticated;

-- staff: every tender still on the list, the accreditations, and when the services were last read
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

-- p: {id, status?, owner_id? ('' = nobody), notes?, linked_ref?}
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

-- p: {source ('Constructionline' | 'Other'), title, buyer, url, reference, value, closes_at, region, notes}
-- The same job already on the list (same link, or same title and buyer) is not added twice: its id comes back instead.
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

-- only jobs added by hand can be removed; public notices are set to "Not for us" instead
create or replace function public.ps_tender_remove(w text, tender_id bigint)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Sales','Office']); n integer;
begin
  delete from ps_tenders where workspace_id = w and id = tender_id and source in ('Constructionline','Other');
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Only jobs added by hand can be removed; set a public notice to Not for us instead'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ps_tender_remove(text, bigint) from public, anon;
grant execute on function public.ps_tender_remove(text, bigint) to authenticated;

-- p: {id? (empty = new), name, level, reference, expires_on, notes}
create or replace function public.ps_accreditation_save(w text, p jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Office']); nm text := btrim(coalesce(p->>'name', '')); rid bigint;
        exp date := case when coalesce(p->>'expires_on', '') ~ '^\d{4}-\d{2}-\d{2}$' then (p->>'expires_on')::date end;
begin
  if nm = '' then raise exception 'Enter the accreditation name'; end if;
  if coalesce(p->>'id', '') <> '' then
    update ps_accreditations set name = left(nm, 120), level = left(coalesce(p->>'level', ''), 80), reference = left(coalesce(p->>'reference', ''), 120),
           expires_on = exp, notes = left(coalesce(p->>'notes', ''), 2000), updated_at = now(), updated_by = me
     where workspace_id = w and id = (p->>'id')::bigint returning id into rid;
    if rid is null then raise exception 'That accreditation is no longer on the list'; end if;
  else
    insert into ps_accreditations(workspace_id, name, level, reference, expires_on, notes, updated_by)
    values (w, left(nm, 120), left(coalesce(p->>'level', ''), 80), left(coalesce(p->>'reference', ''), 120), exp, left(coalesce(p->>'notes', ''), 2000), me)
    returning id into rid;
  end if;
  return jsonb_build_object('ok', true, 'id', rid);
end $$;
revoke all on function public.ps_accreditation_save(text, jsonb) from public, anon;
grant execute on function public.ps_accreditation_save(text, jsonb) to authenticated;

create or replace function public.ps_accreditation_remove(w text, accreditation_id bigint)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := ps_tender_require(w, array['Admin','Management','Office']);
begin
  delete from ps_accreditations where workspace_id = w and id = accreditation_id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ps_accreditation_remove(text, bigint) from public, anon;
grant execute on function public.ps_accreditation_remove(text, bigint) to authenticated;

commit;
