-- Pool Shed 041 — invoice what has shipped (v1.135; owner approved the plan 7 Dec 2026).
-- An order that ships in parts can be invoiced one goods-out note at a time:
--   * a shipment invoice charges exactly the units on that shipped note, at the order's own prices, discounts and VAT
--     (worked out by ps_sales_order_pricing from 029, the same as the full-order invoice);
--   * delivery charges and other non-stock lines go on the first shipment invoice of the order;
--   * once the whole order has shipped, the existing final invoice charges whatever is left and lists
--     "Less already invoiced", which takes off shipment invoices and deposits alike;
--   * each note is invoiced once (unless that invoice was credited in full), only once it has shipped, and an order
--     can never be invoiced for more than its total (the 029 rule).
-- Additive: new functions only. Nothing that exists is changed. Rollback: database/041-rollback.sql. Requires 022 and 029.
begin;

-- Is this order line a stock line (shipped on goods-out notes) or a non-stock line (delivery, custom, not stock-tracked)?
create or replace function public.ps_order_line_non_stock(w text, l jsonb)
returns boolean language sql stable security definer set search_path=public as $$
  select lower(coalesce(l->>'lineType','')) in ('custom','shipping')
      or coalesce((select (p.data->>'stockTracked') = 'false' from ps_records p
                    where p.workspace_id = w and p.section = 'products' and p.deleted_at is null and p.key = 'id:' || (l->>'productId')), false);
$$;
revoke all on function public.ps_order_line_non_stock(text,jsonb) from public, anon, authenticated;

-- Shipment invoices already posted for an order and still standing (not credited in full).
create or replace function public.ps_order_shipment_invoices(w text, order_id text)
returns table(id uuid, doc_number text, goods_note_id text, lines jsonb)
language sql stable security definer set search_path=public as $$
  select d.id, d.doc_number, d.meta->>'goods_note_id', coalesce(d.meta->'lines', '[]'::jsonb)
    from ps_ledger_documents d
   where d.workspace_id = w and d.status = 'posted' and d.doc_type = 'sales_invoice'
     and d.source_type = 'sales_order' and d.source_id = order_id and d.meta->>'kind' = 'shipment'
     and coalesce((select sum(c.gross) from ps_ledger_documents c where c.workspace_id = w and c.doc_type = 'sales_credit'
                     and c.status = 'posted' and (c.meta->>'credits')::uuid = d.id), 0) < d.gross - 0.004;
$$;
revoke all on function public.ps_order_shipment_invoices(text,text) from public, anon, authenticated;

-- What the invoice for one shipped goods-out note would be. Internal: callers check the finance role first.
create or replace function public.ps_shipment_invoice_lines(w text, note_id text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare n jsonb; o jsonb; pr jsonb; ol jsonb; pl jsonb; nl jsonb; i integer; cnt integer; want numeric; take numeric; left_q numeric;
        used jsonb := '{}'::jsonb; first boolean; lines jsonb := '[]'::jsonb; g jsonb := '{}'::jsonb; k text; groups jsonb := '[]'::jsonb;
        net numeric := 0; vat numeric := 0; rate numeric; ln_net numeric; done text; units numeric := 0; missing text := '';
begin
  select data into n from ps_records where workspace_id = w and section = 'goodsNotes' and deleted_at is null and key = 'id:' || note_id;
  if n is null then raise exception 'Goods-out note % not found', note_id; end if;
  select data into o from ps_records where workspace_id = w and section = 'salesOrders' and deleted_at is null and key = 'id:' || (n->>'salesOrderId');
  if o is null then raise exception 'The order for goods-out note % was not found', note_id; end if;
  pr := ps_sales_order_pricing(w, o->>'id');
  cnt := jsonb_array_length(case when jsonb_typeof(o->'lines') = 'array' then o->'lines' else '[]'::jsonb end);
  select s.doc_number into done from ps_order_shipment_invoices(w, o->>'id') s where s.goods_note_id = note_id limit 1;
  first := not exists(select 1 from ps_order_shipment_invoices(w, o->>'id'));
  -- quantity of each order line already on standing shipment invoices
  for pl in select x from ps_order_shipment_invoices(w, o->>'id') s, jsonb_array_elements(s.lines) x where x ? 'line_no' loop
    k := pl->>'line_no'; used := jsonb_set(used, array[k], to_jsonb(coalesce((used->>k)::numeric, 0) + coalesce((pl->>'qty')::numeric, 0)));
  end loop;
  -- stock lines: the note's units, matched to the order's lines for that product in order
  for nl in select value from jsonb_array_elements(case when jsonb_typeof(n->'lines') = 'array' then n->'lines' else '[]'::jsonb end) loop
    want := coalesce(ps_num(nl->'shipped'), ps_num(nl->'qty'), 0);
    units := units + want;
    for i in 0 .. cnt - 1 loop
      exit when want <= 0;
      ol := o->'lines'->i; pl := pr->'lines'->i;
      continue when coalesce(ol->>'productId','') <> coalesce(nl->>'productId','') or ps_order_line_non_stock(w, ol);
      left_q := coalesce(ps_num(ol->'qty'), 0) - coalesce((used->>(i::text))::numeric, 0);
      continue when left_q <= 0;
      take := least(want, left_q); want := want - take;
      used := jsonb_set(used, array[i::text], to_jsonb(coalesce((used->>(i::text))::numeric, 0) + take));
      rate := (pl->>'vat_rate')::numeric; ln_net := (pl->>'unit_net')::numeric * take;
      lines := lines || jsonb_build_object('description', pl->>'description', 'sku', pl->>'sku', 'product_id', pl->>'product_id', 'line_no', i,
        'qty', take, 'unit_net', (pl->>'unit_net')::numeric, 'net', round(ln_net, 2), 'vat_rate', rate, 'vat', round(ln_net * rate / 100, 2));
      k := rate::text; g := jsonb_set(g, array[k], jsonb_build_object('net', coalesce((g->k->>'net')::numeric, 0) + ln_net, 'vat', coalesce((g->k->>'vat')::numeric, 0) + ln_net * rate / 100));
    end loop;
    if want > 0 then missing := missing || case when missing = '' then '' else ', ' end || coalesce(nl->>'productId','?'); end if;
  end loop;
  -- non-stock lines (delivery, custom work) go on the first shipment invoice
  if first then
    for i in 0 .. cnt - 1 loop
      ol := o->'lines'->i; pl := pr->'lines'->i;
      continue when not ps_order_line_non_stock(w, ol) or coalesce((pl->>'qty')::numeric, 0) = 0;
      rate := (pl->>'vat_rate')::numeric; ln_net := (pl->>'net')::numeric;
      lines := lines || jsonb_build_object('description', pl->>'description', 'sku', pl->>'sku', 'product_id', pl->>'product_id', 'line_no', i,
        'qty', (pl->>'qty')::numeric, 'unit_net', (pl->>'unit_net')::numeric, 'net', round(ln_net, 2), 'vat_rate', rate, 'vat', round(ln_net * rate / 100, 2), 'non_stock', true);
      k := rate::text; g := jsonb_set(g, array[k], jsonb_build_object('net', coalesce((g->k->>'net')::numeric, 0) + ln_net, 'vat', coalesce((g->k->>'vat')::numeric, 0) + ln_net * rate / 100));
    end loop;
  end if;
  for k in select jsonb_object_keys(g) loop
    groups := groups || jsonb_build_object('rate', k::numeric, 'net', round((g->k->>'net')::numeric, 2), 'vat', round((g->k->>'vat')::numeric, 2));
    net := net + round((g->k->>'net')::numeric, 2); vat := vat + round((g->k->>'vat')::numeric, 2);
  end loop;
  return jsonb_build_object('goods_note_id', note_id, 'order_id', o->>'id', 'customer_id', o->>'customerId', 'customer_po', o->>'customerPo',
    'shipped', coalesce((n->>'shipped')::boolean, false), 'shipped_at', n->>'shippedAt', 'sequence', n->'shipmentSequence', 'units', units,
    'already_invoiced', done, 'first', first, 'not_on_order', nullif(missing, ''), 'order_status', o->>'status',
    'lines', lines, 'groups', groups, 'net', net, 'vat', vat, 'gross', net + vat);
end $$;
revoke all on function public.ps_shipment_invoice_lines(text,text) from public, anon, authenticated;

-- Shipped goods-out notes not yet invoiced, on orders still part-way through (finance roles).
-- A fully shipped order is invoiced with the final invoice instead (029), which takes off anything already invoiced.
create or replace function public.ps_shipments_to_invoice(w text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare me uuid := ps_ledger_require_finance(w); out jsonb := '[]'::jsonb; r record; q jsonb; x jsonb; queue jsonb;
begin
  queue := ps_invoicing_queue(w)->'orders';
  for r in select n.data as note from ps_records n
            where n.workspace_id = w and n.section = 'goodsNotes' and n.deleted_at is null and coalesce((n.data->>'shipped')::boolean, false)
            order by n.data->>'shippedAt' loop
    select value into q from jsonb_array_elements(queue) where value->>'order_id' = r.note->>'salesOrderId';
    continue when q is null or q->>'state' not in ('in_progress', 'on_hold');
    x := ps_shipment_invoice_lines(w, r.note->>'id');
    continue when x->>'already_invoiced' is not null or (x->>'net')::numeric <= 0;
    out := out || jsonb_build_object('goods_note_id', r.note->>'id', 'order_id', q->>'order_id', 'customer', q->>'customer', 'customer_po', q->>'customer_po',
      'status', q->>'status', 'shipped_at', x->>'shipped_at', 'sequence', x->'sequence', 'units', x->'units', 'first', x->'first',
      'net', x->'net', 'vat', x->'vat', 'gross', x->'gross', 'order_gross', q->'gross', 'billed_net', q->'billed_net', 'invoices', q->'invoices');
  end loop;
  return out;
end $$;
revoke all on function public.ps_shipments_to_invoice(text) from public, anon;
grant execute on function public.ps_shipments_to_invoice(text) to authenticated;

-- What the invoice for a shipment will look like before it is posted (finance roles).
create or replace function public.ps_shipment_invoice_preview(w text, note_id text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare me uuid := ps_ledger_require_finance(w); x jsonb; cust jsonb; billed jsonb;
begin
  x := ps_shipment_invoice_lines(w, note_id);
  cust := ps_customer_info(w, x->>'customer_id');
  billed := ps_sales_billed(w, 'sales_order', x->>'order_id');
  return x || jsonb_build_object('customer', cust, 'billed', billed,
    'terms', case when cust is null then null when (cust->>'basis') = 'pro_forma' then 'Pro forma: due on receipt'
                  when coalesce((cust->>'days')::integer, 0) = 0 then 'Due on receipt' else 'Due in ' || (cust->>'days') || ' days' end,
    'next_number', (select 'INV-' || next_value from ps_ledger_counters where workspace_id = w and doc_type = 'sales_invoice'));
end $$;
revoke all on function public.ps_shipment_invoice_preview(text,text) from public, anon;
grant execute on function public.ps_shipment_invoice_preview(text,text) to authenticated;

-- ---------- Raise a shipment invoice ----------
-- p: {goods_note_id, invoice_date?, customer_po?, expected_gross?}
create or replace function public.ps_sales_shipment_invoice_create(w text, p jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare actor uuid := ps_ledger_require_finance(w); nid text := p->>'goods_note_id'; x jsonb; q jsonb; billed jsonb; pr jsonb; cust jsonb;
        inv_date date; due date; net numeric; vat numeric; g jsonb; gnet numeric; posting jsonb; doc jsonb;
begin
  inv_date := coalesce((p->>'invoice_date')::date, current_date);
  if inv_date > current_date then raise exception 'The invoice date cannot be in the future'; end if;
  -- one shipment invoice at a time for an order, so two people cannot invoice the same units at once
  perform pg_advisory_xact_lock(hashtext(w || ':shipment-invoice'));
  x := ps_shipment_invoice_lines(w, nid);
  if not (x->>'shipped')::boolean then raise exception 'Goods-out note % has not shipped yet; invoice it once it has gone', nid; end if;
  if x->>'already_invoiced' is not null then raise exception 'Goods-out note % is already invoiced (%)', nid, x->>'already_invoiced'; end if;
  if x->>'not_on_order' is not null then raise exception 'Goods-out note % has items no longer on order % (%); fix the order first', nid, x->>'order_id', x->>'not_on_order'; end if;
  select value into q from jsonb_array_elements(ps_invoicing_queue(w)->'orders') where value->>'order_id' = x->>'order_id';
  if q is null then raise exception 'Order % not found', x->>'order_id'; end if;
  if q->>'state' = 'before_ledger' then raise exception 'Order % was invoiced before the ledger (%); it cannot be invoiced again', q->>'order_id', coalesce(q->>'legacy_ref', 'marked Invoiced'); end if;
  if q->>'state' = 'invoiced' then raise exception 'Order % is already fully invoiced', q->>'order_id'; end if;
  if q->>'state' = 'project_stages' then raise exception 'Order % belongs to a project billed by stage; invoice the project stage instead', q->>'order_id'; end if;
  if q->>'state' = 'ready' then raise exception 'Order % has now shipped in full; raise its final invoice instead (it takes off anything already invoiced)', q->>'order_id'; end if;
  net := round((x->>'net')::numeric, 2); vat := round((x->>'vat')::numeric, 2);
  if net <= 0 then raise exception 'Nothing to invoice on goods-out note %', nid; end if;
  if p ? 'expected_gross' and abs((p->>'expected_gross')::numeric - (net + vat)) > 0.009 then
    raise exception 'Goods-out note % or its order changed since you opened it (now % to invoice); refresh and check it again', nid, net + vat;
  end if;
  pr := ps_sales_order_pricing(w, x->>'order_id');
  billed := ps_sales_billed(w, 'sales_order', x->>'order_id');
  if round(coalesce((billed->>'net')::numeric, 0) + net, 2) > round((pr->>'net')::numeric, 2) + 0.004 then
    raise exception 'This would invoice % net in total, more than the % agreed (% left to invoice). Invoice the rest with the final invoice once the order has shipped',
      round(coalesce((billed->>'net')::numeric, 0) + net, 2), round((pr->>'net')::numeric, 2), round((pr->>'net')::numeric - coalesce((billed->>'net')::numeric, 0), 2);
  end if;
  cust := ps_customer_info(w, x->>'customer_id');
  if cust is null then raise exception 'The customer on this order is missing; fix the customer first'; end if;
  due := case when (cust->>'basis') = 'pro_forma' or coalesce((cust->>'days')::integer, 0) = 0 then inv_date else inv_date + (cust->>'days')::integer end;

  posting := jsonb_build_array(jsonb_build_object('account_role','debtors','debit',net + vat,'description',cust->>'name'));
  for g in select value from jsonb_array_elements(x->'groups') loop
    gnet := round((g->>'net')::numeric, 2);
    if gnet > 0 then posting := posting || jsonb_build_object('account_role','sales','credit',gnet,'description','Sales at ' || (g->>'rate') || '% VAT'); end if;
  end loop;
  if vat > 0 then posting := posting || jsonb_build_object('account_role','vat_output','credit',vat,'description','VAT'); end if;

  doc := ps_ledger_post(w, jsonb_build_object('doc_type','sales_invoice','doc_date',inv_date,'due_date',due,
      'contact_type','customer','contact_key',cust->>'key','contact_name',cust->>'name',
      'reference', coalesce(nullif(p->>'customer_po',''), x->>'customer_po', x->>'order_id'),
      'source_type', 'sales_order', 'source_id', x->>'order_id', 'net', net, 'vat', vat, 'gross', net + vat,
      'meta', jsonb_build_object('kind', 'shipment', 'goods_note_id', nid, 'lines', x->'lines', 'groups', x->'groups',
                                 'customer', cust, 'customer_po', coalesce(nullif(p->>'customer_po',''), x->>'customer_po'),
                                 'source_label', (x->>'order_id') || ' · shipment ' || coalesce(x->>'sequence', '') || ' (' || nid || ')')),
    posting);
  return jsonb_build_object('id', doc->>'id', 'doc_number', doc->>'doc_number', 'order_id', x->>'order_id', 'goods_note_id', nid,
                            'net', net, 'vat', vat, 'gross', net + vat, 'due_date', due);
end $$;
revoke all on function public.ps_sales_shipment_invoice_create(text,jsonb) from public, anon;
grant execute on function public.ps_sales_shipment_invoice_create(text,jsonb) to authenticated;

commit;
