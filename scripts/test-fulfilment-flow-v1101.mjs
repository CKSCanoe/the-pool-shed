// v1.101 sales and purchase fulfilment, Brightpearl-style: the twelve fixes from the end-to-end walk-through.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const read = f => fs.readFileSync(f, 'utf8');
const fnFrom = (src, name) => { const i = src.indexOf('function ' + name + '('); assert(i >= 0, name); let depth = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') depth++; else if (src[k] === '}' && --depth === 0) return src.slice(i, k + 1); } };

// 1. every PO line gets its own receipt ID; receiving matches the exact line, old product keys go to the next line still due
const wh = read('public/warehouse-workspace.js');
const ensure = vm.runInNewContext('(' + fnFrom(wh, 'whEnsureLineIds') + ')', {});
const po = { id: 'PO-9', lines: [{ productId: 'A', qty: 1 }, { productId: 'A', qty: 2, receiptLineId: 'RL-PO-9-2' }, { productId: 'B', qty: 1 }] };
ensure(po); assert.deepEqual(po.lines.map(l => l.receiptLineId), ['RL-PO-9-1', 'RL-PO-9-2', 'RL-PO-9-3'], 'unique, keeps existing');
assert(/item\.receiptLineId === row\.lineKey; \}\) \|\| \(po\.lines \|\| \[\]\)\.find\(function \(item\) \{ return item\.productId === row\.lineKey && whPending\(item\) > 0/.test(wh), 'exact line first, then a line still due');
assert(/global\.ensurePurchaseOrderLineIds\(po\)/.test(read('public/po-receive.js')), 'receive panel uses line IDs');

// 2. the order's next step follows reserved, noted, shipped and on-order stock
const goodsNotes = [], purchaseOrders = [];
const ctx = { console, setTimeout, window: null, document: undefined, salesOrderDetail: () => '<div class="so3-command-accent" aria-hidden="true"></div>', isNonStockSalesLine: l => !!l.lineType,
  salesOrderTotals: () => ({ gross: 100, paid: 0, net: 80 }), money: v => '£' + Number(v).toFixed(2) };
ctx.window = ctx; ctx.__POOL_SHED_GET_DATA__ = () => ({ goodsNotes, purchaseOrders, stock: [] });
vm.createContext(ctx); vm.runInContext(read('public/sales-order-flow.js'), ctx);
const order = { id: 'SO-1', status: 'Needs Review', lines: [{ productId: 'A', qty: 5, allocated: 5 }, { productId: 'B', qty: 3, allocated: 1 }] };
let html = ctx.salesOrderDetail(order);
assert.match(html, /Create goods-out note \(6 units\)/); assert.match(html, /2 units waiting for stock/);
purchaseOrders.push({ id: 'PO-7', status: 'Sent', lines: [{ productId: 'B', qty: 2, received: 0, salesOrderId: 'SO-1' }] });
assert.match(ctx.salesOrderDetail(order), /2 units waiting for stock \(2 on PO-7\)/);
goodsNotes.push({ id: 'GN-1', salesOrderId: 'SO-1', printed: true, picked: true, packed: false, lines: [{ qty: 6 }] });
assert.match(ctx.salesOrderDetail(order), /GN-1: Mark packed/);
order.lines = [{ productId: 'A', qty: 5, allocated: 0, shipped: 5 }, { productId: 'B', qty: 3, allocated: 0, shipped: 1 }]; goodsNotes[0].shipped = true;
html = ctx.salesOrderDetail(order); assert.doesNotMatch(html, /Allocate stock/, 'no longer falls back to Allocate after shipping'); assert.match(html, /2 units waiting for stock/);
order.lines[1].shipped = 3; assert.match(ctx.salesOrderDetail(order), /Invoice £100\.00/);
const sw = read('public/sales-workspace.js'); assert(/shippedQty >= required \? 'Shipped'/.test(sw), 'order card counts shipped stock');

// 3. one customer email prompt per goods-out note
assert(/q\.noteId === note\.id && !q\.result\) \{ finish\(q, 'Not sent: replaced by a later step'\)/.test(read('public/customer-emails.js')));

// 4. numbers are never reused
const legacy = read('public/assets/js/01-legacy-01.js');
const seq = vm.runInNewContext('(function(){ var data = { numberingHighWater: null }; ' + fnFrom(legacy, 'nextSequenceId') + ' return { data: data, next: nextSequenceId }; })()', {});
const list = [{ id: 'PO-1051' }, { id: 'PO-1079' }];
assert.equal(seq.next('PO', list, 1051), 'PO-1080'); list.push({ id: 'PO-1080' }); list.pop(); assert.equal(seq.next('PO', list, 1051), 'PO-1081', 'a deleted top number is not handed out again');
assert(/return nextSequenceId\("PO", data\.purchaseOrders, 1051\)/.test(legacy) && /return nextSequenceId\(prefix \|\| "SO", data\.salesOrders, 2036\)/.test(legacy));

// 5. statuses and payment on the order list
assert(/function soListShownStatus\(order, stock, progress\)/.test(legacy) && /<th>Payment<\/th>/.test(legacy) && /"Nothing to ship"/.test(legacy));
assert(/'Part Received': 'Waiting for stock'/.test(read('public/back-office-frame.js')));

// 6. customer first; 7. picking adds; 8. ship details and delivery note; 9. new PO opens
const os = read('public/order-start.js'); assert(/Who is the order for\?/.test(os) && /salesOrderDeleteBlockers/.test(os), 'customer first, empty orders tidied');
assert(/function so4PickAndAdd\(productId\)/.test(sw) && (sw.match(/so4PickAndAdd\(/g) || []).length >= 4);
const ft = read('public/fulfilment-tab.js'); assert(/name: 'date', label: 'Despatch date'/.test(ft) && /name: 'boxes'/.test(ft) && /name: 'weight'/.test(ft) && /function printDeliveryNote\(order, note\)/.test(ft));
assert(/activeSubPage\.purchase = 'Purchase Orders'; \} catch \(_\) \{\} if \(typeof render === 'function'\) \{ render\(\); return; \}/.test(read('public/po-receive.js')));

// 10. bulk fulfilment
const bf = read('public/bulk-fulfilment.js'); assert(/data-so-bulk-pick>Print pick lists/.test(bf) && /data-so-bulk-ship>Ship…/.test(bf) && /filter\(function\(n\)\{ return n\.packed; \}\)/.test(bf), 'only packed notes ship');

// 11. notifications grouped per order per day (warnings never grouped)
const ne = read('public/notifications-command-engine.js');
const group = vm.runInNewContext('(function(){ const text = v => String(v == null ? "" : v).trim(); ' + fnFrom(ne, 'groupByRecord') + ' return groupByRecord; })()', {});
const items = [1, 2, 3].map(i => ({ _source: 'notification', _raw: { salesOrderId: 'SO-1' }, severity: 'info', createdAt: '2026-11-29T10:0' + i, title: 'Step ' + i, message: '', sourceKey: 'k' + i }))
  .concat([{ _source: 'notification', _raw: { salesOrderId: 'SO-1' }, severity: 'warning', createdAt: '2026-11-29T11:00', title: 'Late', sourceKey: 'w' }]);
const g = group(items); assert.equal(g.length, 2); assert.equal(g[0].title, 'SO-1: 3 updates'); assert.equal(g[1].title, 'Late');

// 12. PO steps follow the account
const pf = read('public/purchase-order-flow.js');
assert(/label: 'Proforma invoice'/.test(pf) && /key: 'invoiced', label: 'Invoiced'/.test(pf) && /data-sp-proforma=/.test(pf) && /data-sp-bill=/.test(pf));
console.log('v1.101 fulfilment flow test passed');
