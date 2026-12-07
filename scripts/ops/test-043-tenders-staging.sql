-- 043 tenders and accreditations: proof on STAGING ONLY. Everything rolls back.
begin;
select set_config('ps.a', (select id::text from user_profiles where role='Admin' order by email limit 1), true) is not null;
select set_config('ps.b', (select id::text from user_profiles where role='Admin' order by email desc limit 1), true) is not null;
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true) $$;
do $$
declare w text := 'pool-bros-main'; a text := current_setting('ps.a'); b text := current_setting('ps.b'); r jsonb; l jsonb; tid bigint; n integer;
begin
  -- 1. Server stores notices once; bad ones skipped; a later copy updates the dates but keeps the status.
  r := ps_tenders_store(w, '[{"source":"Contracts Finder","source_id":"ocds-t43-1","url":"https://www.contractsfinder.service.gov.uk/Notice/t43","title":"Leisure centre pool plant replacement","buyer":"Test Council","value_high":"250000","closes_at":"2099-01-31T12:00:00Z","matched":"pool plant"},
                             {"source":"Contracts Finder","source_id":"ocds-t43-1","url":"https://www.contractsfinder.service.gov.uk/Notice/t43","title":"dupe in same batch"},
                             {"source":"Constructionline","source_id":"x","url":"https://x.example","title":"Not allowed from the server"},
                             {"source":"Find a Tender","source_id":"ocds-t43-2","url":"javascript:alert(1)","title":"Bad link"},
                             {"source":"Find a Tender","source_id":"ocds-t43-old","url":"https://www.find-tender.service.gov.uk/Notice/old","title":"Closed long ago","closes_at":"2020-01-01T00:00:00Z"}]'::jsonb);
  select count(*) into n from ps_tenders where workspace_id = w and source_id like 'ocds-t43-%';
  raise notice '1 stored % (expected 1; closed-long-ago removed)', n;
  if n <> 1 then raise exception '1 FAIL'; end if;
  select id into tid from ps_tenders where workspace_id = w and source_id = 'ocds-t43-1';

  -- 2. Staff move it to Bidding with an owner and notes; the next server copy keeps all of that.
  perform pg_temp.as_user(a);
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'status', 'Bidding', 'owner_id', b, 'notes', 'Site visit Tuesday', 'linked_ref', 'Q-1001'));
  r := ps_tenders_store(w, '[{"source":"Contracts Finder","source_id":"ocds-t43-1","url":"https://www.contractsfinder.service.gov.uk/Notice/t43","title":"Leisure centre pool plant replacement (amended)","closes_at":"2099-02-28T12:00:00Z"}]'::jsonb);
  select jsonb_build_object('status', status, 'notes', notes, 'title', title, 'closes', closes_at::date, 'owner', owner_id::text = b) into r from ps_tenders where id = tid;
  raise notice '2 after re-read: %', r;
  if r->>'status' <> 'Bidding' or r->>'notes' <> 'Site visit Tuesday' or r->>'closes' <> '2099-02-28' or not (r->>'owner')::boolean then raise exception '2 FAIL'; end if;
  begin perform ps_tender_update(w, jsonb_build_object('id', tid, 'status', 'Maybe')); raise exception '2 FAIL';
  exception when others then if sqlerrm like '2 FAIL%' then raise; end if; raise notice '2b unknown status refused: %', sqlerrm; end;

  -- 3. Constructionline job by hand; the same job again comes back as the existing one.
  r := ps_tender_add(w, '{"source":"Constructionline","title":"Hotel spa pool refurbishment","buyer":"Test Hotels Ltd","url":"https://example.com/cl/123","value":"80000","closes_at":"2099-03-01"}');
  raise notice '3 added %', r;
  l := ps_tender_add(w, '{"source":"Constructionline","title":"Hotel  spa pool REFURBISHMENT","buyer":"test hotels ltd"}');
  if not coalesce((l->>'duplicate')::boolean, false) or (l->>'id') <> (r->>'id') then raise exception '3 FAIL duplicate not caught: %', l; end if;
  raise notice '3b same job not added twice';
  begin perform ps_tender_add(w, '{"source":"Contracts Finder","title":"Pretend public notice"}'); raise exception '3 FAIL';
  exception when others then if sqlerrm like '3 FAIL%' then raise; end if; raise notice '3c public notices cannot be typed in: %', sqlerrm; end;
  begin perform ps_tender_remove(w, tid); raise exception '3 FAIL';
  exception when others then if sqlerrm like '3 FAIL%' then raise; end if; raise notice '3d public notice cannot be removed: %', sqlerrm; end;
  perform ps_tender_remove(w, (r->>'id')::bigint);
  raise notice '3e hand-added job removed';

  -- 4. Accreditations.
  r := ps_accreditation_save(w, '{"name":"Constructionline","level":"Gold","reference":"CL-T43","expires_on":"2099-06-30"}');
  perform ps_accreditation_save(w, jsonb_build_object('id', r->>'id', 'name', 'Constructionline', 'level', 'Platinum', 'reference', 'CL-T43', 'expires_on', '2099-07-31'));
  l := ps_tenders_list(w);
  raise notice '4 list: % tenders, accreditation %', jsonb_array_length(l->'tenders'), (select x->>'level' || ' to ' || (x->>'expires_on') from jsonb_array_elements(l->'accreditations') x where x->>'reference' = 'CL-T43');
  perform ps_accreditation_remove(w, (r->>'id')::bigint);

  -- 5. A Sales user can work tenders but not accreditations; a Warehouse user can only read.
  update user_profiles set role = 'Sales' where id = b::uuid; perform pg_temp.as_user(b);
  perform ps_tender_update(w, jsonb_build_object('id', tid, 'notes', 'Sales note'));
  begin perform ps_accreditation_save(w, '{"name":"CHAS"}'); raise exception '5 FAIL';
  exception when others then if sqlerrm like '5 FAIL%' then raise; end if; raise notice '5a Sales cannot change accreditations: %', sqlerrm; end;
  perform pg_temp.as_user(a); update user_profiles set role = 'Warehouse' where id = b::uuid; perform pg_temp.as_user(b);
  l := ps_tenders_list(w);
  begin perform ps_tender_update(w, jsonb_build_object('id', tid, 'notes', 'x')); raise exception '5 FAIL';
  exception when others then if sqlerrm like '5 FAIL%' then raise; end if; raise notice '5b Warehouse reads (% tenders) but cannot change: %', jsonb_array_length(l->'tenders'), sqlerrm; end;
end $$;

set local role authenticated;
do $$ begin
  begin perform ps_tenders_store('pool-bros-main', '[]'::jsonb); raise exception '6 FAIL'; exception when insufficient_privilege then raise notice '6a store refused to staff'; end;
  begin perform ps_tenders_last_run('pool-bros-main'); raise exception '6 FAIL'; exception when insufficient_privilege then raise notice '6b last run refused to staff'; end;
  begin perform ps_tender_require('pool-bros-main', array['Admin']); raise exception '6 FAIL'; exception when insufficient_privilege then raise notice '6c internal check refused to staff'; end;
  begin perform 1 from ps_tenders limit 1; raise exception '6 FAIL'; exception when insufficient_privilege then raise notice '6d tenders table refused'; end;
  begin perform 1 from ps_accreditations limit 1; raise exception '6 FAIL'; exception when insufficient_privilege then raise notice '6e accreditations table refused'; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform ps_tenders_list('pool-bros-main'); raise exception '7 FAIL'; exception when insufficient_privilege then raise notice '7 anon refused'; end;
end $$;
reset role;
do $$ begin raise notice 'ALL PASSED'; end $$;
rollback;
