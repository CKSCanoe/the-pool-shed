// v1.106 orders: timeline, back-to-back, drop-ship, returns (RMA), payment before release (proforma / deposit).
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');
const data = {
  customers: [{ id: 'C1', name: 'Pool Club', addresses: { billing: { line1: '1 Way', city: 'Town', postcode: 'HG1 1AA' } } }],
  products: [{ id: 'P1', sku: 'AB-1', name: 'Pump', cost: 100, preferredSupplier: 'Sup' }, { id: 'P2', sku: 'AB-2', name: 'Filter', cost: 50, backToBack: true }],
  suppliers: [{ name: 'Sup' }], supplierProducts: [{ productId: 'P1', supplier: 'Sup', cost: 90, supplierSku: 'S-1' }],
  salesOrders: [{ id: 'SO-1', customerId: 'C1', status: 'Needs Review', created: '2026-11-01', shipTo: '9 Site Rd, Town', due: '2026-12-01', gross: 600, paid: 0,
    lines: [{ productId: 'P1', qty: 3, shipped: 0, allocated: 1, unitPrice: 150 }, { productId: 'P2', qty: 2, shipped: 2, allocated: 0, unitPrice: 75 }],
    payments: [{ date: '2026-11-02', amount: 100, type: 'Card', reference: 'R1' }], notifications: [] }],
  purchaseOrders: [], salesCredits: [], goodsNotes: [{ id: 'GN-1', salesOrderId: 'SO-1', created: '2026-11-03T10:00:00Z', shipped: true, shippedAt: '2026-11-04T09:00:00Z', courier: 'DPD', lines: [{ productId: 'P2', qty: 2 }] }],
  notifications: [{ id: 'N1', salesOrderId: 'SO-1', trigger: 'Status changed', subject: 'Sales order moved from New Order to Needs Review', date: '2026-11-01 12:30', channel: 'Email', status: 'Internal note' },
    { id: 'N2', salesOrderId: 'SO-2', subject: 'Other order', date: '2026-11-01' }],
  receiptEvents: [], movements: [{ date: '2026-11-03 10:05', type: 'Allocated', productId: 'P1', qty: 1, ref: 'SO-1' }], companySettings: { name: 'Test Co' } };
let saves = 0, toasts = [], notes = [];
const ctx = { console, setTimeout: f => f(), clearTimeout, Date, Math, JSON, saveAppData: () => saves++, toast: m => toasts.push(m), render: () => {},
  salesOrderTotals: o => ({ gross: o.gross, paid: (o.payments || []).reduce((t, p) => t + p.amount, 0), net: o.gross / 1.2 }), salesOrderLinePrice: (o, l) => l.unitPrice,
  isNonStockSalesLine: l => !!l.lineType, product: id => data.products.find(p => p.id === id), nextPurchaseOrderId: () => 'PO-' + (2000 + data.purchaseOrders.length), nextSalesCreditId: () => 'SC-000' + (data.salesCredits.length + 1),
  addSalesOrderNotification: (o, t, s) => notes.push(t + ': ' + s), __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex' }),
  fulfilSalesOrder: () => 'made', createSelectedLineGoodsNote: () => 'made', salesOrderDetail: o => '<div><section class="sof-bar"></section></div>', purchaseOrderDetailPage: po => '<div><section class="poa-strip"></section></div>', salesCreditDetailPage: c => '<div class="record-card"><div class="detail-actions"></div><div class="record-card-body"></div></div>' };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(read('public/customer-credit.js'), ctx);
vm.runInContext('global = this;', ctx);
const flowFacts = o => { let need = 0, shipped = 0, reserved = 0; o.lines.forEach(l => { need += l.qty; shipped += Math.min(l.qty, l.shipped || 0); reserved += Math.min(l.qty - (l.shipped || 0), l.allocated || 0); }); let onPo = 0; data.purchaseOrders.forEach(po => po.lines.forEach(l => { if (l.salesOrderId === o.id) onPo += l.qty - l.received; })); return { need, shipped, short: need - shipped - reserved, onPo }; };
ctx.PoolShedSalesFlow = { facts: flowFacts };
let made = [];
ctx.PoolShedReceive = { toOrderRows: () => data.salesOrders[0].lines.filter(l => l.qty - (l.shipped || 0) - (l.allocated || 0) > 0).map(l => ({ soId: 'SO-1', productId: l.productId, qty: l.qty - (l.shipped || 0) - (l.allocated || 0), supplier: l.productId === 'P1' ? 'Sup' : '' })),
  createFrom: (s, opts) => { made.push(opts); return ['PO-B2B']; } };
vm.runInContext(read('public/order-plus.js'), ctx);
const X = ctx.PoolShedOrdersPlus, o = data.salesOrders[0];

// timeline: this order only, newest first, kinds
const tl = X.timeline(o);
assert.ok(tl.every(e => e.title !== 'Other order'), 'other orders left out');
assert.deepEqual([...tl.map(e => e.kind)], ['shipping', 'stock', 'shipping', 'money', 'status', 'status'], JSON.stringify(tl.map(e => e.at + ' ' + e.title)));
assert.equal(tl[0].title, 'GN-1 shipped'); assert.equal(X.kindOf('Calc-Chlor Pods · 15 kg used from 4.8 kg pack'), 'notes'); assert.equal(X.kindOf('Sales order moved from Invoice Ready to Invoiced'), 'status');
assert.ok(/data-op-tl="money"/.test(X.timelineHtml(o)) && !/data-op-tl="notes"/.test(X.timelineHtml(o)), 'chips only for kinds present');

// payment before release
assert.equal(X.payState(o), null); assert.equal(ctx.fulfilSalesOrder('SO-1'), 'made');
o.payBeforeRelease = { mode: 'deposit', pct: 50 };
assert.deepEqual(JSON.parse(JSON.stringify(X.payState(o))).need, 300); assert.equal(X.held(o), true);
assert.equal(ctx.fulfilSalesOrder('SO-1'), undefined, 'goods-out blocked'); assert.match(toasts.at(-1), /deposit: £200\.00 still to pay/);
assert.equal(ctx.createSelectedLineGoodsNote(o, []), undefined); assert.equal(ctx.PoolShedCustomerCredit.ready(o), false, 'not ready to dispatch');
assert.match(X.proformaHtml(o), /Deposit due now \(50%\)[\s\S]*£200\.00/);
o.payments.push({ date: '2026-11-05', amount: 200 }); assert.equal(X.held(o), false); assert.equal(ctx.fulfilSalesOrder(o), 'made', 'released once paid');
assert.ok(/held\(order\)\) \{ out\.held = true;/.test(read('public/stock-flow.js')), 'goods do not ship with the invoice while held');

// back-to-back: only flagged products, once, only with a supplier
X.autoBuy(o); assert.equal(made.length, 0, 'P2 is flagged but fully shipped, P1 is not flagged');
data.products[0].backToBack = true; X.autoBuy(o); assert.equal(made.length, 1); assert.deepEqual(JSON.parse(JSON.stringify(made[0])), { order: 'SO-1', products: { P1: 1 }, quiet: true });
X.autoBuy(o); assert.equal(made.length, 1, 'not again for the same line');
assert.ok(/opts\.order \|\| r\.soId === opts\.order/.test(read('public/po-receive.js')) && /\|backToBack/.test(read('public/product-editor.js')));

// drop-ship: PO delivered closes both, no stock
assert.deepEqual(X.dropShipLines(o).map(x => x.left), [2], 'unreserved, unshipped stock lines');
const po = { id: 'PO-9', supplier: 'Sup', status: 'Sent', dropShip: true, salesOrderId: 'SO-1', lines: [{ productId: 'P1', qty: 2, received: 0, salesOrderId: 'SO-1' }] };
data.purchaseOrders.push(po); assert.ok(X.isDropShip(po));
assert.ok(/Supplier has delivered to the customer/.test(ctx.purchaseOrderDetailPage(po)));
X.dropShipDelivered(po);
assert.equal(po.status, 'Received'); assert.equal(po.lines[0].received, 2); assert.equal(po.lines[0].dropShipped, 2); assert.equal(o.lines[0].shipped, 2); assert.equal(o.dropShipments.length, 1);
assert.ok(!/addStock|addMovement/.test(read('public/order-plus.js')), 'drop-ship moves no warehouse stock');

// returns: up to what shipped, less what is already being returned
assert.deepEqual(X.returnable(o).map(x => x.l.productId + ':' + x.max), ['P1:2', 'P2:2']);
data.salesCredits.push({ id: 'SC-0001', originalSalesOrderId: 'SO-1', status: 'Awaiting Return', reason: 'Faulty', rma: true, lines: [{ productId: 'P2', qty: 2 }], created: '2026-11-06', customerId: 'C1' });
assert.deepEqual(X.returnable(o).map(x => x.l.productId + ':' + x.max), ['P1:2']);
assert.ok(/SC-0001[\s\S]*Faulty[\s\S]*inside the parcel/.test(X.returnsNoteHtml(data.salesCredits[0])));
assert.ok(/Print returns note/.test(ctx.salesCreditDetailPage(data.salesCredits[0])));
assert.ok(X.timeline(o).some(e => /Return SC-0001 booked/.test(e.title)));

// order page tools
const tools = X.toolsHtml(o); assert.ok(/Book a return/.test(tools) && /Deposit paid/.test(tools) && !/data-op-pay=/.test(tools), 'v1.115: payment buttons moved to the Activity & Payments tab');
assert.ok(/data-op-pay=/.test(X.payHtml(o)) && /Payment before goods go out/.test(X.payHtml(o)));
// v1.115: Timeline only on the More tab, payment box only on Activity & Payments
const page = tab => { ctx.salesOrderTab = tab; return ctx.salesOrderDetail(o); };
assert.ok(!/class="op-tl/.test(page('products')) && !/op-paybox/.test(page('products')), 'Items & Pricing: no Timeline, no payment box');
assert.ok(/class="op-tl/.test(page('custom')) && !/op-paybox/.test(page('custom')), 'More: the Timeline');
assert.ok(/op-paybox/.test(page('notes')) && !/class="op-tl/.test(page('notes')), 'Activity & Payments: the payment box');
assert.ok(/op-pay (met|wait)/.test(page('products')), 'the deposit warning still shows on every tab');
delete ctx.salesOrderTab;
const idx = read('public/index.html'); assert.ok(idx.includes('order-plus.js?v=1.158.0') && read('public/service-worker.js').includes('./order-plus.js?v=1.158.0') && read('scripts/css-modules.mjs').includes('system/90-orders-plus.css'));
console.log('v1.106 orders test passed');
