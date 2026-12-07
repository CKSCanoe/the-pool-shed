-- 044 tender prices and success rate: proof on STAGING ONLY (044 applied to staging first). Everything here rolls back.
begin;
select set_config('ps.a', (select id::text from user_profiles where role='Admin' order by email limit 1), true) is not null;
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true) $$;
do $$
declare w text := 'pool-bros-main'; a text := current_setting('ps.a'); r jsonb; tid bigint; mid bigint; t ps_tenders; d1 timestamptz;
begin
  -- 1. A public notice gets an estimate and our price; the published value is left alone.
  perform ps_tenders_store(w, '[{"source":"Contracts Finder","source_id":"ocds-t44-1","url":"https://www.contractsfinder.service.gov.uk/Notice/t44","title":"Learner pool refurbishment","buyer":"Test Council","value_high":"250000","closes_at":"2099-01-31T12:00:00Z","matched":"learner pool"}]'::jsonb);
  select id into tid from ps_tenders where workspace_id = w and source_id = 'ocds-t44-1';
  perform pg_temp.as_user(a);
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'value_estimate', '240000', 'bid_value', '231500.50', 'status', 'Submitted'));
  select * into t from ps_tenders where id = tid;
  raise notice '1 value_high % estimate % bid % decided %', t.value_high, t.value_estimate, t.bid_value, t.decided_at;
  if t.value_high <> 250000 or t.value_estimate <> 240000 or t.bid_value <> 231500.50 or t.decided_at is not null then raise exception '1 FAIL'; end if;

  -- 2. Won: date kept; saving notes later keeps the same date; back to Bidding clears it; Lost sets it again.
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'status', 'Won'));
  select decided_at into d1 from ps_tenders where id = tid;
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'notes', 'Contract signed'));
  select * into t from ps_tenders where id = tid;
  if d1 is null or t.decided_at <> d1 or t.bid_value <> 231500.50 then raise exception '2 FAIL won date or price lost: %', t.decided_at; end if;
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'status', 'Bidding'));
  if (select decided_at from ps_tenders where id = tid) is not null then raise exception '2 FAIL reopen kept date'; end if;
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'status', 'Lost'));
  if (select decided_at from ps_tenders where id = tid) is null then raise exception '2 FAIL lost not dated'; end if;
  raise notice '2 decided dates: won kept on later saves, cleared on reopen, set on lost';

  -- 3. Clearing and bad amounts.
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'bid_value', ''));
  if (select bid_value from ps_tenders where id = tid) is not null then raise exception '3 FAIL clear'; end if;
  begin perform ps_tender_update(w, jsonb_build_object('id', tid, 'bid_value', '-5')); raise exception '3 FAIL';
  exception when others then if sqlerrm like '3 FAIL%' then raise; end if; raise notice '3 negative refused: %', sqlerrm; end;
  begin perform ps_tender_update(w, jsonb_build_object('id', tid, 'value_estimate', 'lots')); raise exception '3 FAIL';
  exception when others then if sqlerrm like '3 FAIL%' then raise; end if; raise notice '3b words refused: %', sqlerrm; end;

  -- 4. Hand-added job: value is the estimate, bid kept; list returns the new fields.
  r := ps_tender_add(w, '{"source":"Constructionline","title":"T44 hotel spa pool","buyer":"T44 Hotels","value":"80000","bid_value":"76250"}');
  mid := (r->>'id')::bigint;
  select * into t from ps_tenders where id = mid;
  if t.value_estimate <> 80000 or t.bid_value <> 76250 or t.value_high is not null then raise exception '4 FAIL add'; end if;
  r := (select x from jsonb_array_elements(ps_tenders_list(w)->'tenders') x where (x->>'id')::bigint = mid);
  if not (r ? 'value_estimate' and r ? 'bid_value' and r ? 'decided_at') then raise exception '4 FAIL list %', r; end if;
  raise notice '4 add and list carry estimate %, our price %', r->>'value_estimate', r->>'bid_value';

  -- 5. Server-only and table rules unchanged.
  if has_function_privilege('authenticated', 'public.ps_tender_money(text)', 'execute') or has_function_privilege('anon', 'public.ps_tender_money(text)', 'execute') then raise exception '5 FAIL money helper exposed'; end if;
  if has_function_privilege('anon', 'public.ps_tender_update(text, jsonb)', 'execute') or has_table_privilege('authenticated', 'public.ps_tenders', 'select') then raise exception '5 FAIL'; end if;
  raise notice '5 helper server-only; table still closed; anon still refused';
  raise notice 'ALL 044 TESTS PASSED';
end $$;
rollback;
