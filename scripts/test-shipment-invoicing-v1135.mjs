// v1.135: invoice what has shipped. Money rules in the database (041, proven on staging by
// scripts/ops/test-041-shipment-invoicing-staging.sql); the screens list shipped notes, show the invoice and post it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// ---------- database 041 ----------
const sql = read('database/041-shipment-invoicing.sql'), bare = sql.replace(/--.*$/gm, '');
const body = fn => { const i = bare.indexOf('function public.' + fn + '('); assert.ok(i > 0, fn); return bare.slice(i, bare.indexOf('$$;', bare.indexOf('$$', i) + 2)); };
for (const fn of ['ps_shipments_to_invoice', 'ps_shipment_invoice_preview', 'ps_sales_shipment_invoice_create']) {
  assert.match(body(fn), /ps_ledger_require_finance\(w\)/, fn + ' is for finance roles only');
  assert.ok(bare.includes('grant execute on function public.' + fn + '('), fn + ' can be called by signed-in staff');
}
for (const fn of ['ps_order_line_non_stock(text,jsonb)', 'ps_order_shipment_invoices(text,text)', 'ps_shipment_invoice_lines(text,text)'])
  assert.ok(bare.includes('revoke all on function public.' + fn + ' from public, anon, authenticated;'), fn + ' is internal only');
const create = body('ps_sales_shipment_invoice_create');
for (const [re, why] of [
  [/has not shipped yet/, 'only shipped notes'],
  [/is already invoiced/, 'each note once'],
  [/has now shipped in full; raise its final invoice instead/, 'a fully shipped order uses the final invoice'],
  [/was invoiced before the ledger/, 'never orders invoiced before the ledger'],
  [/belongs to a project billed by stage/, 'never project-stage orders'],
  [/changed since you opened it/, 'the total the person checked is the one posted'],
  [/more than the % agreed/, 'never more than the order total'],
  [/pg_advisory_xact_lock/, 'two people cannot invoice the same units at once'],
  [/'kind', 'shipment', 'goods_note_id', nid/, 'the invoice records its goods-out note'],
]) assert.match(create, re, why);
assert.match(body('ps_shipment_invoice_lines'), /ps_sales_order_pricing\(w, o->>'id'\)/, 'priced exactly as the full-order invoice');
assert.match(body('ps_shipment_invoice_lines'), /if first then/, 'non-stock lines on the first shipment invoice');
assert.match(body('ps_order_shipment_invoices'), /< d\.gross - 0\.004/, 'an invoice credited in full no longer counts');
assert.ok(!/create or replace function public\.(ps_sales_invoice_create|ps_invoicing_queue|ps_sales_order_pricing|ps_sales_billed)\(/.test(bare), 'additive: existing invoicing untouched');
assert.ok(!/\b(drop|alter|delete|update|insert)\b/i.test(bare.replace(/insert into ps_ledger_allocations/g, '')), 'no changes to existing tables or data');
const rb = read('database/041-rollback.sql');
for (const fn of ['ps_sales_shipment_invoice_create', 'ps_shipment_invoice_preview', 'ps_shipments_to_invoice', 'ps_shipment_invoice_lines', 'ps_order_shipment_invoices', 'ps_order_line_non_stock'])
  assert.ok(rb.includes('drop function if exists public.' + fn + '('), 'rollback removes ' + fn);
assert.ok(fs.existsSync(new URL('../scripts/ops/test-041-shipment-invoicing-staging.sql', import.meta.url)));

// ---------- the screens ----------
const src = read('public/sales-invoicing-workspace.js');
function run(opts = {}) {
  const listeners = {}, calls = [], saved = [], els = {};
  const store = { goodsNotes: [{ id: 'GN-0060', salesOrderId: 'SO-2070', shipped: true }], salesOrders: [{ id: 'SO-2070', status: 'Part Shipped' }], customers: [] };
  const rows = opts.rows || [{ goods_note_id: 'GN-0060', order_id: 'SO-2070', customer: 'Sample <b>Customer</b>', sequence: 1, units: 4, first: true, gross: 378, shipped_at: '2026-12-07T10:00:00Z' }];
  const preview = { goods_note_id: 'GN-0060', order_id: 'SO-2070', sequence: 1, shipped: true, net: 315, vat: 63, gross: 378, next_number: 'INV-2060', terms: 'Due on receipt',
    customer: { name: 'Sample Customer', email: 'c@example.test' }, billed: { documents: [] },
    lines: [{ description: 'Pump', qty: 2, unit_net: 100, vat_rate: 20, net: 200 }, { description: 'Delivery', qty: 1, unit_net: 15, vat_rate: 20, net: 15, non_stock: true }] };
  const db = { rpc: async (name, args) => {
    calls.push({ name, args });
    if (name === 'ps_shipments_to_invoice') return opts.missing ? { error: { message: 'Could not find the function public.ps_shipments_to_invoice' } } : { data: rows };
    if (name === 'ps_shipment_invoice_preview') return { data: preview };
    if (name === 'ps_sales_shipment_invoice_create') return { data: { id: 'u1', doc_number: 'INV-2060', gross: 378, due_date: '2026-12-07' } };
    if (name === 'ps_invoicing_queue') return { data: { orders: [], jobs: [] } };
    return { data: name === 'ps_invoice_profile_get' ? {} : [] };
  } };
  const document = { head: { appendChild() {} }, body: { appendChild() {} }, addEventListener: (t, f) => { listeners[t] = f; },
    getElementById: id => els[id] || null, createElement: () => ({ setAttribute() {}, remove() {} }), querySelector: () => null, querySelectorAll: () => [] };
  const g = { document, console, Intl, Promise, Date, Math, Number, String, JSON, Object, Array, setTimeout: f => f(), URL, Blob: class {}, navigator: {},
    __POOL_SHED_DB__: () => db, __POOL_SHED_WORKSPACE_ID__: () => 'pool-bros-main', __POOL_SHED_GET_DATA__: () => store, __POOL_SHED_CAN_ACCESS__: () => true,
    __POOL_SHED_SAVE_APP_DATA__: () => saved.push(1), toast() {}, render() {},
    FormData: class { constructor(f) { this.v = f._values; } get(k) { return this.v[k]; } } };
  g.window = g; vm.createContext(g); vm.runInContext(src, g);
  const click = (action, id) => listeners.click({ target: { closest: () => ({ dataset: { siAction: action, id } }) } });
  const submit = (kind, values) => listeners.submit({ target: { dataset: { siForm: kind }, _values: values }, preventDefault() {} });
  return { ui: g.PoolShedSalesUI, s: g.PoolShedSalesUI._state, calls, saved, store, click, submit };
}
const tick = () => new Promise(r => setTimeout(r, 0));

let t = run();
t.ui.readyPage(); await tick(); await tick();
let html = t.ui.readyPage();
assert.ok(html.includes('Shipped, ready to invoice') && html.includes('Shipment 1 · GN-0060') && html.includes('incl. delivery'), 'shipped notes listed');
assert.ok(html.includes('Sample &lt;b&gt;Customer&lt;/b&gt;') && !html.includes('<b>Customer'), 'text is escaped');
assert.ok(html.includes('data-si-action="ship-review" data-id="GN-0060"'));
t.click('ship-review', 'GN-0060'); await tick(); await tick();
html = t.ui.readyPage();
assert.ok(html.includes('Invoice INV-2060 for SO-2070, shipment 1 (GN-0060)') && html.includes('first shipment invoice') && html.includes('data-si-form="shipment"'), 'review shown');
t.submit('shipment', { date: '2026-12-07', po: 'PO-9' }); await tick(); await tick(); await tick();
const post = t.calls.find(c => c.name === 'ps_sales_shipment_invoice_create');
assert.deepEqual(JSON.parse(JSON.stringify(post.args.p)), { goods_note_id: 'GN-0060', invoice_date: '2026-12-07', customer_po: 'PO-9', expected_gross: 378 }, 'posts the total the person checked');
assert.equal(t.store.goodsNotes[0].ledgerInvoice, 'INV-2060', 'the note shows its invoice'); assert.ok(t.saved.length);
assert.equal(t.store.salesOrders[0].status, 'Part Shipped', 'the order is not marked Invoiced: the rest is still to ship');
assert.ok(t.s.last.ok && t.s.last.html.includes('INV-2060'));

// A database without 041: the list is simply not shown, nothing breaks
t = run({ missing: true }); t.ui.readyPage(); await tick(); await tick();
assert.ok(!t.ui.readyPage().includes('Shipped, ready to invoice'));

// ---------- the goods-out note ----------
const pf = read('public/partial-fulfilment.js');
assert.ok(pf.includes('data-si-action="ship-inline" data-id="\' + esc(note.id) + \'">Invoice this shipment</button>'));
assert.ok(/if \(note\.ledgerInvoice\) return '<span class="goods-note-invoiced">Invoiced '/.test(pf), 'an invoiced note shows its number');
assert.ok(/if \(!note\.shipped \|\| !window\.PoolShedSalesUI/.test(pf), 'only shipped notes');
assert.ok(src.includes("inlineShipment: inlineShipment"));

console.log('Shipment invoicing v1.135: database rules (041) in place and additive; shipped notes listed, reviewed and posted at the checked total; note shows its invoice; works without 041');
