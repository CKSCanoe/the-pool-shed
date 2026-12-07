-- Pool Shed 042 — UK pool industry news (v1.138).
-- Once a day the server reads a few free public news feeds (trade press, GOV.UK, news searches), keeps the stories
-- about pools, spas and leisure, and stores the headline, source, date, topic and link here. Only the headline and link
-- are kept, never the article. Staff read them on their hub; only the server (service key) can add them.
-- Additive: two new tables and three new functions; nothing existing is changed. Stories older than 60 days are removed.
-- Rollback: database/042-rollback.sql.
begin;

create table if not exists public.ps_industry_news (
  id bigint generated always as identity primary key,
  workspace_id text not null,
  url text not null,
  title text not null,
  source text not null default '',
  topic text not null default 'Business',
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  unique (workspace_id, url));
create index if not exists ps_industry_news_recent on public.ps_industry_news(workspace_id, published_at desc nulls last);
alter table public.ps_industry_news enable row level security;
revoke all on public.ps_industry_news from public, anon, authenticated;

-- one row per workspace: when the feeds were last read, how many stories were new, which feeds failed
create table if not exists public.ps_industry_news_runs (
  workspace_id text primary key,
  ran_at timestamptz not null default now(),
  added integer not null default 0,
  failed jsonb not null default '[]'::jsonb);
alter table public.ps_industry_news_runs enable row level security;
revoke all on public.ps_industry_news_runs from public, anon, authenticated;

-- items: [{url, title, source, topic, published_at}]; server only
create or replace function public.ps_news_store(w text, items jsonb, failed jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare n integer := 0;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'Invalid news items'; end if;
  insert into ps_industry_news(workspace_id, url, title, source, topic, published_at)
  select w, left(i->>'url', 1000), left(i->>'title', 300), left(coalesce(i->>'source', ''), 80), left(coalesce(nullif(i->>'topic', ''), 'Business'), 40),
         case when coalesce(i->>'published_at', '') ~ '^\d{4}-\d{2}-\d{2}' then (i->>'published_at')::timestamptz end
    from jsonb_array_elements(items) i
   where coalesce(i->>'url', '') ~ '^https?://' and coalesce(i->>'title', '') <> ''
     and not (coalesce(i->>'published_at', '') ~ '^\d{4}-\d{2}-\d{2}' and (i->>'published_at')::timestamptz < now() - interval '60 days')
  on conflict (workspace_id, url) do nothing;
  get diagnostics n = row_count;
  delete from ps_industry_news where workspace_id = w and coalesce(published_at, fetched_at) < now() - interval '60 days';
  insert into ps_industry_news_runs(workspace_id, ran_at, added, failed)
  values (w, now(), n, case when jsonb_typeof(failed) = 'array' then failed else '[]'::jsonb end)
  on conflict (workspace_id) do update set ran_at = excluded.ran_at, added = excluded.added, failed = excluded.failed;
  return jsonb_build_object('added', n);
end $$;
revoke all on function public.ps_news_store(text, jsonb, jsonb) from public, anon, authenticated;

-- server only: when the feeds were last read (the refresh button may run at most every 30 minutes)
create or replace function public.ps_news_last_run(w text)
returns timestamptz language sql stable security definer set search_path=public as $$
  select ran_at from ps_industry_news_runs where workspace_id = w $$;
revoke all on function public.ps_news_last_run(text) from public, anon, authenticated;

-- staff: newest stories first, and when the feeds were last read
create or replace function public.ps_news_list(w text, max_rows integer default 60)
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or not ps_workspace_can_read(w) then raise exception 'Workspace access denied'; end if;
  return jsonb_build_object(
    'ran_at', (select ran_at from ps_industry_news_runs where workspace_id = w),
    'items', coalesce((select jsonb_agg(to_jsonb(x) order by x.published_at desc nulls last, x.id desc) from (
       select n.id, n.url, n.title, n.source, n.topic, coalesce(n.published_at, n.fetched_at) as published_at
         from ps_industry_news n where n.workspace_id = w
        order by coalesce(n.published_at, n.fetched_at) desc, n.id desc limit greatest(1, least(max_rows, 200))) x), '[]'::jsonb));
end $$;
revoke all on function public.ps_news_list(text, integer) from public, anon;
grant execute on function public.ps_news_list(text, integer) to authenticated;

commit;
