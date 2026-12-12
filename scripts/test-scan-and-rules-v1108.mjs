// v1.108: barcode scanning (pick and receive), simple rules, one supplier invoice across several POs, ageing, KPIs.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const data = {
  locations: [{ id: 'L-WH', name: 'Main', type: 'Warehouse' }],
  products: [{ id: 'P1', sku: 'AA-1', name: 'Pump', barcode: '5012345678900', cost: 60 }, { id: 'P2', sku: 'AA-2', name: 'Tabs', cost: 0 }],
  supplierProducts: [{ productId: 'P2', supplier: 'Sup', supplierSku: 'SUP-TABS' }],
  customers: [{ id: 'C1', name: 'Club', creditLimit: 100, creditDays: 30, accountManager: 'Sam' }],
  suppliers: [{ name: 'Sup', terms: 'Net 30' }],
  stock: [], movements: [], notifications: [], settings: {}, salesCredits: [], receiptEvents: [{ poId: 'PO-1', date: day(-3), qty: 2 }],
  salesOrders: [{ id: 'SO-1', customerId: 'C1', status: 'Needs Review', created: day(-10), due: day(-1), channel: 'Phone Order', gross: 600, lines: [{ productId: 'P1', qty: 2, shipped: 2, unitPrice: 100 }, { productId: 'P2', qty: 1, shipped: 0, unitPrice: 50 }] },
    { id: 'SO-2', customerId: 'C1', status: 'Invoiced', created: day(-40), invoicedAt: day(-40), gross: 240, lines: [{ productId: 'P1', qty: 1, shipped: 1, unitPrice: 200 }] }],
  goodsNotes: [{ id: 'GN-1', salesOrderId: 'SO-1', shipped: true, despatchDate: day(-8), lines: [{ productId: 'P1', qty: 2 }] }, { id: 'GN-2', salesOrderId: 'SO-1', lines: [{ productId: 'P1', qty: 2 }, { productId: 'P2', qty: 1 }] }],
  purchaseOrders: [{ id: 'PO-1', supplier: 'Sup', status: 'Sent', created: day(-10), due: day(-5), lines: [{ productId: 'P1', qty: 4, received: 2, receiptLineId: 'L1' }] }, { id: 'PO-2', supplier: 'Sup', status: 'Sent', created: day(-9), due: day(5), lines: [{ productId: 'P2', qty: 10, received: 0, receiptLineId: 'L2' }] }] };
let saves = 0; const toasts = [], created = [];
const ctx = { console, setTimeout: f => f(), setInterval: () => 0, clearTimeout, Date, Math, JSON, URL, Blob, saveAppData: () => saves++, toast: m => toasts.push(m), render: () => {},
  __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex' }), salesOrderTotals: o => ({ gross: o.gross, paid: 0 }), salesOrderLinePrice: (o, l) => l.unitPrice,
  purchaseOrderFinancials: po => ({ gross: po.lines.reduce((t, l) => t + l.qty * 12, 0), net: 0, paid: 0 }), purchaseOrderTotals: po => ({ gross: po.lines.reduce((t, l) => t + l.qty * 12, 0) }),
  PoolShedNotificationsCommand: { create: x => { created.push(x); return { ok: true }; } }, PoolShedStockCost: { unitCost: p => p.cost } };
ctx.window = ctx; ctx.document = undefined; vm.createContext(ctx);
for (const f of ['public/customer-credit.js', 'public/supplier-account.js', 'public/warehouse-plus.js', 'public/ops-plus.js']) vm.runInContext(read(f), ctx);
const W = ctx.PoolShedWarehousePlus, O = ctx.PoolShedOpsPlus;

// scanning: barcode, SKU any case, supplier's code; wrong item refused; no over-picking
const st = W.state.phone; st.note = 'GN-2';
W.scanPick('5012345678900'); assert.match(st.ok, /AA-1 1 of 2/);
W.scanPick('nope'); assert.match(st.err, /not on GN-2/);
W.scanPick('aa-1'); W.scanPick('5012345678900'); assert.match(st.err, /All 2 of AA-1 already scanned/);
W.scanPick('SUP-TABS'); assert.equal(st.ticks['GN-2|0'], true); assert.equal(st.ticks['GN-2|1'], true);
assert.deepEqual([...W.codesFor('P2')], ['AA-2', 'SUP-TABS']);
// receive by scanning: only lines due; counts go into the delivery panel
st.note = ''; st.po = 'PO-1'; W.scanReceive('AA-1'); W.scanReceive('AA-1'); W.scanReceive('AA-1'); assert.match(st.ok, /3 of 2 \(more than ordered\)/);
W.scanReceive('AA-2'); assert.match(st.err, /not due on PO-1/);
ctx.PoolShedReceive = { state: { open: '', rows: {} } }; W.bookScanned('PO-1');
assert.equal(ctx.PoolShedReceive.state.open, 'PO-1'); assert.deepEqual(JSON.parse(JSON.stringify(ctx.PoolShedReceive.state.rows)), { 'PO-1|L1': { arrived: 3, damaged: 0, wrong: false } });

// rules: off until switched on; once per record
assert.equal(O.runRules(), 0); assert.equal(created.length, 0, 'nothing runs while every rule is off');
data.settings.simpleRules.rules['po-late'] = { on: true }; data.settings.simpleRules.rules.waiting = { on: true, params: { days: 7 } }; data.settings.simpleRules.rules['over-limit'] = { on: true };
const n = O.runRules(); assert.equal(n, 2, JSON.stringify(created.map(c => c.title)));
assert.deepEqual(created.map(c => c.title).sort(), ['Club is over their credit limit', 'PO-1 from Sup is late'], 'SO-1 has shipped some items, so it is not flagged as waiting');
assert.equal(O.runRules(), 0, 'not again'); assert.match(O.label(O.RULES[2]), /over £5,000/);

// one supplier invoice across several POs
assert.deepEqual([...O.billablePos('Sup')].map(r => r.id).sort(), ['PO-1', 'PO-2']);
assert.ok(/data-op2-batch/.test(read('public/ops-plus.js')) && /The amounts do not add up/.test(read('public/ops-plus.js')));

// ageing
const debt = [...O.debtors()]; assert.equal(debt.length, 1); assert.equal(debt[0].b.d90 + debt[0].b.d60 + debt[0].b.d30 + debt[0].b.cur, 240);
assert.ok(/Debtors: customers who owe you/.test(O.ageingPage()) && /Creditors: suppliers you owe/.test(O.ageingPage()));

// KPIs: margin leaves out lines with no cost; shipping time from goods-out notes
const k = O.kpis(90);
assert.equal(k.orders, 2); assert.equal(k.noCost, 1, 'P2 has no cost'); assert.equal(k.net, 400); assert.equal(k.cost, 180);
assert.equal(k.shipped, 1); assert.equal(Math.round(k.avgShip), 2); assert.equal(k.poDue, 1, "only PO-1 has had a delivery"); assert.equal(k.poOnTime, 0, "it came after its expected date");
assert.ok(/with no cost left out/.test(O.kpiPage()));

// wiring
const idx = read('public/index.html'), jt = read('public/jump-to.js');
assert.ok(idx.includes('ops-plus.js?v=1.160.0') && read('public/service-worker.js').includes('./ops-plus.js?v=1.160.0') && read('scripts/css-modules.mjs').includes('system/92-ops-plus.css'));
assert.ok(/'kpis', 'Operations KPIs'/.test(jt) && /'ageing', 'Aged debtors and creditors'/.test(jt) && /'rules', 'Automation rules'/.test(jt));
assert.ok(/'pool-shed:app-visible'/.test(read('public/ops-plus.js')), 'rules wait for the app to load');
console.log('v1.108 scan and rules test passed');
