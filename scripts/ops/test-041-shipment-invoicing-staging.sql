-- 041 invoice what has shipped: proof on STAGING ONLY. Sample records made here; everything rolls back.
begin;
select set_config('ps.a', (select id::text from user_profiles where role='Admin' order by email limit 1), true) is not null;
select set_config('ps.b', (select id::text from user_profiles where role='Admin' order by email desc limit 1), true) is not null;
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true) $$;
create or replace function pg_temp.put(sec text, d jsonb) returns void language sql as $$
  insert into ps_records(workspace_id, section, key, ord, data, hash) values ('pool-bros-main', sec, 'id:' || (d->>'id'), 0, d, md5(d::text)) $$;
do $$
declare w text := 'pool-bros-main'; a text := current_setting('ps.a'); b text := current_setting('ps.b');
        l jsonb; pv jsonb; r1 jsonb; r2 jsonb; fin jsonb; cr jsonb; q jsonb; st jsonb; n integer;
begin
  perform pg_temp.as_user(a);
  perform pg_temp.put('customers', '{"id":"C-T41","name":"Shipment Test Customer","email":"t41@example.test"}');
  perform pg_temp.put('products', '{"id":"P-T41A","sku":"T41A","name":"Test pump","rrp":100}');
  perform pg_temp.put('products', '{"id":"P-T41B","sku":"T41B","name":"Test filter","rrp":50}');
  perform pg_temp.put('salesOrders', '{"id":"SO-T41","customerId":"C-T41","status":"Part Shipped","lines":[
     {"productId":"P-T41A","qty":4,"unitPrice":100,"taxCode":"20% VAT"},
     {"productId":"P-T41B","qty":2,"unitPrice":50,"taxCode":"20% VAT"},
     {"productId":"SHIP","lineType":"shipping","description":"Delivery","qty":1,"unitPrice":15,"taxCode":"20% VAT"}]}');
  perform pg_temp.put('goodsNotes', '{"id":"GN-T41-1","salesOrderId":"SO-T41","shipped":true,"shippedAt":"2026-12-07T10:00:00Z","shipmentSequence":1,"lines":[{"productId":"P-T41A","qty":2,"shipped":2},{"productId":"P-T41B","qty":2,"shipped":2}]}');
  perform pg_temp.put('goodsNotes', '{"id":"GN-T41-2","salesOrderId":"SO-T41","shipped":true,"shippedAt":"2026-12-07T11:00:00Z","shipmentSequence":2,"lines":[{"productId":"P-T41A","qty":1,"shipped":1}]}');
  perform pg_temp.put('goodsNotes', '{"id":"GN-T41-3","salesOrderId":"SO-T41","shipped":false,"shipmentSequence":3,"lines":[{"productId":"P-T41A","qty":1}]}');

  -- 1. Shipped notes on a part-shipped order are listed; the unshipped one is not.
  l := ps_shipments_to_invoice(w);
  raise notice '1 listed for SO-T41: %', (select string_agg((x->>'goods_note_id') || ' £' || (x->>'gross'), ', ') from jsonb_array_elements(l) x where x->>'order_id' = 'SO-T41');

  -- 2. First shipment: 2 pumps + 2 filters + delivery = 315 net, 378 gross.
  pv := ps_shipment_invoice_preview(w, 'GN-T41-1');
  raise notice '2 preview GN-T41-1: net % vat % gross % first % lines %', pv->>'net', pv->>'vat', pv->>'gross', pv->>'first', jsonb_array_length(pv->'lines');
  if (pv->>'gross')::numeric <> 378 then raise exception '2 FAIL expected 378'; end if;

  -- 3. A changed total is refused; the right one posts.
  begin perform ps_sales_shipment_invoice_create(w, '{"goods_note_id":"GN-T41-1","expected_gross":377}'); raise exception '3 FAIL';
  exception when others then if sqlerrm like '3 FAIL%' then raise; end if; raise notice '3a changed total refused: %', sqlerrm; end;
  r1 := ps_sales_shipment_invoice_create(w, '{"goods_note_id":"GN-T41-1","expected_gross":378}');
  raise notice '3 posted % gross %', r1->>'doc_number', r1->>'gross';

  -- 4. The same note cannot be invoiced twice; an unshipped note cannot be invoiced.
  begin perform ps_sales_shipment_invoice_create(w, '{"goods_note_id":"GN-T41-1"}'); raise exception '4 FAIL';
  exception when others then if sqlerrm like '4 FAIL%' then raise; end if; raise notice '4a second invoice refused: %', sqlerrm; end;
  begin perform ps_sales_shipment_invoice_create(w, '{"goods_note_id":"GN-T41-3"}'); raise exception '4 FAIL';
  exception when others then if sqlerrm like '4 FAIL%' then raise; end if; raise notice '4b unshipped refused: %', sqlerrm; end;

  -- 5. Second shipment: 1 pump only (delivery already on the first) = 100 net, 120 gross.
  pv := ps_shipment_invoice_preview(w, 'GN-T41-2');
  raise notice '5 preview GN-T41-2: gross % first %', pv->>'gross', pv->>'first';
  if (pv->>'gross')::numeric <> 120 then raise exception '5 FAIL expected 120'; end if;
  r2 := ps_sales_shipment_invoice_create(w, jsonb_build_object('goods_note_id','GN-T41-2','expected_gross',120));
  raise notice '5 posted % gross %', r2->>'doc_number', r2->>'gross';

  -- 6. Credited in full, the second shipment can be invoiced again.
  cr := ps_sales_credit_create(w, jsonb_build_object('invoice_id', r2->>'id', 'full', true, 'reason', 'test'));
  l := ps_shipments_to_invoice(w);
  raise notice '6 after full credit, GN-T41-2 listed again: %', exists(select 1 from jsonb_array_elements(l) x where x->>'goods_note_id' = 'GN-T41-2');

  -- 7. Fully shipped: shipment invoices are refused and the final invoice charges the rest (515 - 315 = 200 net, 240 gross).
  update ps_records set data = jsonb_set(data, '{status}', '"Shipped"') where workspace_id = w and section = 'salesOrders' and key = 'id:SO-T41';
  begin perform ps_sales_shipment_invoice_create(w, '{"goods_note_id":"GN-T41-2"}'); raise exception '7 FAIL';
  exception when others then if sqlerrm like '7 FAIL%' then raise; end if; raise notice '7a after full shipment refused: %', sqlerrm; end;
  fin := ps_sales_invoice_create(w, '{"source":"sales_order","id":"SO-T41","kind":"final"}');
  raise notice '7 final % net % gross %', fin->>'doc_number', fin->>'net', fin->>'gross';
  if (fin->>'gross')::numeric <> 240 then raise exception '7 FAIL expected 240'; end if;
  select x into q from jsonb_array_elements(ps_invoicing_queue(w)->'orders') x where x->>'order_id' = 'SO-T41';
  raise notice '7b order state now %', q->>'state';

  -- 8. Ledger still balances.
  select jsonb_agg(t) into st from ps_ledger_trial_balance(w) t;
  raise notice '8 trial balance debits - credits = %', (select sum(coalesce((x->>'debit')::numeric,0)) - sum(coalesce((x->>'credit')::numeric,0)) from jsonb_array_elements(st) x);

  -- 9. Only finance roles.
  update user_profiles set role = 'Sales' where id = b::uuid;
  perform pg_temp.as_user(b);
  begin perform ps_shipments_to_invoice(w); raise exception '9 FAIL';
  exception when others then if sqlerrm like '9 FAIL%' then raise; end if; raise notice '9 Sales refused: %', sqlerrm; end;
  raise notice 'ALL PASSED';
end $$;
rollback;
