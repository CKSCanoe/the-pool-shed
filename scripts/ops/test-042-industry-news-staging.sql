-- 042 UK pool industry news: proof on STAGING ONLY. Everything rolls back.
begin;
select set_config('ps.a', (select id::text from user_profiles where role='Admin' order by email limit 1), true) is not null;
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true) $$;
do $$
declare w text := 'pool-bros-main'; r jsonb; l jsonb; n integer;
begin
  -- 1. The server stores stories once; bad links and blank titles are skipped; old ones are removed.
  r := ps_news_store(w, '[{"url":"https://t.example/a","title":"Pool story A","source":"Trade","topic":"Commercial","published_at":"2026-12-05T10:00:00Z"},
                         {"url":"https://t.example/a","title":"Pool story A again","source":"Trade"},
                         {"url":"javascript:alert(1)","title":"Bad link"},
                         {"url":"https://t.example/b","title":""},
                         {"url":"https://t.example/old","title":"Old","published_at":"2025-01-01T00:00:00Z"}]'::jsonb, '[{"feed":"X","error":"HTTP 503"}]'::jsonb);
  raise notice '1 added %', r->>'added';
  if (r->>'added')::int <> 1 then raise exception '1 FAIL expected 1 added'; end if;
  select count(*) into n from ps_industry_news where workspace_id = w and url like 'https://t.example/%';
  if n <> 1 then raise exception '1 FAIL expected 1 stored, got %', n; end if;
  r := ps_news_store(w, '[{"url":"https://t.example/a","title":"Pool story A","source":"Trade"}]'::jsonb);
  if (r->>'added')::int <> 0 then raise exception '1b FAIL stored twice'; end if;
  raise notice '1b same story not stored twice; last run %', ps_news_last_run(w) is not null;

  -- 2. Staff read the list.
  perform pg_temp.as_user(current_setting('ps.a'));
  l := ps_news_list(w, 10);
  raise notice '2 staff list: % items, ran_at set %', jsonb_array_length(l->'items'), (l->>'ran_at') is not null;
  if not exists (select 1 from jsonb_array_elements(l->'items') x where x->>'title' = 'Pool story A') then raise exception '2 FAIL'; end if;
end $$;

-- 3. Signed-in staff cannot write or read the tables directly, nor call the server-only functions.
set local role authenticated;
do $$ begin
  begin perform ps_news_store('pool-bros-main', '[]'::jsonb); raise exception '3 FAIL'; exception when insufficient_privilege then raise notice '3a store refused to staff'; end;
  begin perform ps_news_last_run('pool-bros-main'); raise exception '3 FAIL'; exception when insufficient_privilege then raise notice '3b last run refused to staff'; end;
  begin perform 1 from ps_industry_news limit 1; raise exception '3 FAIL'; exception when insufficient_privilege then raise notice '3c table refused to staff'; end;
end $$;
reset role;
-- 4. The public app key gets nothing.
set local role anon;
do $$ begin
  begin perform ps_news_list('pool-bros-main', 5); raise exception '4 FAIL'; exception when insufficient_privilege then raise notice '4 anon refused'; end;
end $$;
reset role;
do $$ begin raise notice 'ALL PASSED'; end $$;
rollback;
