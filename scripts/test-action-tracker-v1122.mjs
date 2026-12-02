// v1.122: orders move by actions, like Brightpearl. Four indicators (stock, shipping, invoice, payment) come only from
// what was done: allocations, goods-out notes printed/picked/packed/shipped, invoices and payments. The status menu
// can no longer choose the statuses those actions set. Older orders marked by hand keep their place and say so.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(f, 'utf8');
const goodsNotes = [];
const ctx = { console, Date, Math, Number, String, JSON, Object, Array, document: { addEventListener() {}, head: null },
  money: v => '£' + Number(v).toFixed(2), isNonStockSalesLine: l => !!l.lineType,
  salesOrderTotals: o => ({ gross: o._gross ?? 120, paid: (o.payments || []).reduce((t, p) => t + p.amount, 0), net: 100 }),
  salesOrderCostSummary: () => ({ sell: 100, margin: 35 }),
  __POOL_SHED_GET_DATA__: () => ({ goodsNotes, purchaseOrders: [], stock: [], salesOrders: [] }) };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext('var salesOrderDetail = function(o){ return "<div class=\\"so3-command-accent\\" aria-hidden=\\"true\\"></div>"; };', ctx);
vm.runInContext(read('public/sales-order-flow.js'), ctx);
const F = ctx.PoolShedSalesFlow;
const o = x => Object.assign({ id: 'SO-1', status: 'New Order', lines: [{ productId: 'P1', qty: 2, allocated: 0 }], payments: [], tags: [] }, x);
const ind = x => F.indicators(o(x));
const states = x => { const i = ind(x); return [i.stock.state, i.shipping.state, i.invoice.state, i.payment.state].join(' '); };

// 1. fresh order: nothing done
assert.equal(states({}), 'none none none none');
assert.equal(ind({}).stock.label, 'Not allocated');
// 2. allocated, then a goods-out note moving through its steps
assert.equal(ind({ lines: [{ productId: 'P1', qty: 2, allocated: 2 }] }).stock.label, 'All allocated');
goodsNotes.push({ id: 'GN-1', salesOrderId: 'SO-1', printed: true, printedAt: '2026-12-01T09:12:00', printedBy: 'Sam', picked: true, pickedAt: '2026-12-01T10:05:00', pickedBy: 'Sam', packed: true, packedAt: '2026-12-01T10:20:00', packedBy: 'Jo', shipped: false, lines: [{ productId: 'P1', qty: 2 }] });
const packed = o({ lines: [{ productId: 'P1', qty: 2, allocated: 2 }] });
assert.equal(F.indicators(packed).shipping.label, 'Packed, not shipped');
let html = ctx.salesOrderDetail(packed);
assert.match(html, /class="sof-ind"/); for (const k of ['Stock', 'Shipping', 'Invoice', 'Payment']) assert.ok(html.includes('<span class="sof-ind-k">' + k + '</span>'), k);
assert.match(html, /GN-1[^]*Printed<\/span><small>1 Dec 09:12 · Sam[^]*Packed<\/span><small>1 Dec 10:20 · Jo/, 'each step says when and who');
assert.match(html, /class="primary sof-next"[^>]*data-ft-ship="GN-1">GN-1: Ship…/, 'the next step runs the real action');
assert.ok(!/sof-rail/.test(html), 'the old single line of stages is gone');
// 3. the status menu cannot make it shipped: status alone moves nothing for a tracked order
goodsNotes.length = 0;
assert.equal(ind({ lines: [{ productId: 'P1', qty: 2, allocated: 2 }], status: 'Ready To Ship' }).shipping.state, 'none');
// 4. shipped by a goods-out note; drop-ship says who delivered
assert.equal(ind({ lines: [{ productId: 'P1', qty: 2, shipped: 2 }] }).shipping.label, 'Shipped');
assert.equal(ind({ lines: [{ productId: 'P1', qty: 2, shipped: 2 }], dropShipments: [{ poId: 'PO-1' }] }).shipping.sub, 'Delivered by the supplier');
// 5. invoices and payments come from the records
let i = ind({ lines: [{ productId: 'P1', qty: 2, shipped: 2 }], status: 'Invoiced', xeroRef: 'INV-2049', invoiceSource: 'Ledger', payments: [{ amount: 20 }] });
assert.equal(i.invoice.state, 'done'); assert.equal(i.invoice.sub, 'INV-2049'); assert.equal(i.payment.label, 'Part paid'); assert.equal(i.payment.sub, '£100.00 to pay');
assert.equal(ind({ lines: [{ productId: 'P1', qty: 2, shipped: 2 }], status: 'Invoiced', xeroRef: 'INV-1', invoiceSource: 'Local', payments: [{ amount: 120 }] }).payment.state, 'done');
// 6. older orders marked by hand before v1.122 keep their place and say so
i = ind({ status: 'Invoiced', xeroRef: 'Draft' });
assert.equal(i.invoice.state, 'hand'); assert.match(i.invoice.sub, /Marked by hand/); assert.equal(i.shipping.state, 'hand'); assert.match(i.shipping.sub, /Marked by hand/);
assert.equal((F.flow(o({ status: 'Invoiced', xeroRef: 'Draft' })).current || {}).key, 'paid', 'next step is still payment');
// 7. invoiced first with the goods still to go: shipping tells the truth and the next step is shipping
i = ind({ status: 'Invoiced', xeroRef: 'INV-7', invoiceSource: 'Local', tags: ['Invoice complete - fulfilment outstanding'] });
assert.equal(i.shipping.state, 'none'); assert.equal(i.invoice.state, 'done');
assert.ok(!F.flow(o({ status: 'Invoiced', xeroRef: 'INV-7', invoiceSource: 'Local', tags: ['Invoice complete - fulfilment outstanding'] })).delivered);
// 8. services and custom items only: nothing to ship, one action to say the work is done, then invoice
const svc = { lines: [{ productId: 'S', lineType: 'custom', qty: 1 }] };
assert.equal(states(svc), 'na na none none');
assert.match(ctx.salesOrderDetail(o(svc)), /data-sof-delivered="SO-1">Work done: ready to invoice/);
assert.match(ctx.salesOrderDetail(o(Object.assign({ status: 'Invoice Ready' }, svc))), /data-sof-invoice="SO-1"[^>]*>Invoice £120\.00/);
assert.match(read('public/sales-order-flow.js'), /__POOL_SHED_SET_ORDER_STATUS__\(dl\.dataset\.sofDelivered, 'Invoice Ready', 'Work done: nothing to ship, ready to invoice'\)/, 'the action records itself');
// 9. money summary keeps total, balance and margin
assert.match(ctx.salesOrderDetail(o({})), /Order total[^]*£120\.00[^]*Balance[^]*£120\.00[^]*Margin[^]*35%/);

// 10. the status menu: action statuses shown but not choosable, anywhere
const legacy = read('public/assets/js/01-legacy-01.js');
const sys = ['Part Stock', 'Ready To Pick', 'Picking', 'Ready To Ship', 'Part Shipped', 'Shipped', 'Invoice Ready', 'Invoiced', 'Completed'];
assert.ok(legacy.includes('const SYSTEM_SALES_STATUSES = ' + JSON.stringify(sys).replace(/,/g, ', ') + ';'));
const opts = vm.runInNewContext('(function(){ const data = { statuses: [{ name: "New Order" }, { name: "Shipped" }, { name: "On Hold" }, { name: "Invoiced", hidden: true }] }; const escapeHtml = s => s; '
  + legacy.match(/const SYSTEM_SALES_STATUSES[\s\S]*?\n      function salesStatusOptions[\s\S]*?\n      \}/)[0].replace('window.PoolShedSystemSalesStatuses = SYSTEM_SALES_STATUSES;', '') + ' return [salesStatusOptions("New Order"), salesStatusOptions("Shipped")]; })()', { window: {}, currentUser: () => ({ role: 'Sales' }), isAdminUser: u => u.role === 'Admin' });
assert.match(opts[0], /value="Shipped" disabled>Shipped \(set by actions\)/); assert.match(opts[0], /value="On Hold">On Hold</);
assert.match(opts[1], /value="Shipped" selected>Shipped</, 'the current status still shows');
assert.match(legacy, /if \(field\.dataset\.field === "status" && previous !== field\.value && isSystemSalesStatus\(field\.value\)\) \{\s*const chosen = field\.value;\s*field\.value = previous/, 'the status change refuses them');
assert.match(legacy, /statusNames\.filter\(function\(name\) \{ return !isSystemSalesStatus\(name\); \}\)/, 'bulk status does not offer them');
assert.match(legacy, /if \(isSystemSalesStatus\(nextStatus\)\) return toast/, 'bulk status refuses them');
assert.match(read('public/settings-command-workspace.js'), /kind==='sales'&&x\.name!==current&&\(global\.PoolShedSystemSalesStatuses\|\|\[\]\)\.includes\(x\.name\)/, 'the shared status picker greys them out');
assert.match(legacy, /note\.printedBy = printed \? \(currentUser\(\) \|\| \{\}\)\.name \|\| "" : "";/, 'who printed is kept');

// 11. Fulfilment tab cards and the orders list use the same facts
assert.match(read('public/fulfilment-tab.js'), /<small class="ft-when">/);
assert.match(legacy, /if \(ind\) fulfilmentLabel = ind\.shipping\.label;/);
for (const v of ['to_ship', 'packed', 'to_invoice', 'to_pay']) assert.ok(legacy.includes('<option value="' + v + '"'), v);
assert.ok(read('public/saved-views.js').includes('[data-so-list-stage]'), 'saved views remember the progress filter');
const kit = read('public/assets/css/system/68-pool-shed-kit.css'); assert.ok(kit.includes('.sof-ind li.done') && !kit.includes('.sof-rail'));
console.log('action tracker v1.122: ok');
