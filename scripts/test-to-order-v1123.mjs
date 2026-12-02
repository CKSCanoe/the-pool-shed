// v1.123: To order is readable. Two parts, like Brightpearl's purchasing list: "To buy" holds only what is really bought,
// in one table with a header row per supplier; custom lines with no supplier (mostly work and services) wait in
// "Custom items to check", by order, until someone picks a supplier (kept on the order line) or marks them not bought in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(f, 'utf8');
const data = {
  purchaseOrders: [], goodsNotes: [], stock: [], purchaseReturns: [], supplierProducts: [], settings: {},
  suppliers: [{ name: 'Carro', ordersEmail: 'o@carro.test', leadTimeDays: 3 }, { name: 'Certikin' }],
  customers: [{ id: 'C1', name: 'Jo <b>Bloggs</b>' }],
  salesOrders: [
    { id: 'SO-1', customerId: 'C1', status: 'Needs Review', due: '2026-12-10', lines: [
      { productId: 'E', qty: 2, allocated: 0 },
      { productId: 'CU-1', lineType: 'custom', qty: 1, customProductName: 'Groundworks labour', unitCost: 0 },
      { productId: 'CU-2', lineType: 'custom', qty: 1, customProductName: 'Crane hire', unitCost: 0 },
      { productId: 'CU-3', lineType: 'custom', qty: 2, customProductName: 'Hot tub pump 3HP', unitCost: 160 }] },
    { id: 'SO-2', status: 'New Order', lines: [{ productId: 'CU-4', lineType: 'custom', qty: 1, customProductName: 'Excavation', supplier: 'Carro', unitCost: 0 }] }]
};
const products = { E: { name: 'Elbow 50mm', sku: 'ELB', supplier: 'Certikin', cost: 2 }, K: { name: 'Chlorine', sku: 'CHL' } };
const listeners = {};
const ctx = { console, data, setTimeout: () => 0, saveAppData() {}, render() {}, toast(m) { ctx.lastToast = m; }, currentUser: () => ({ name: 'Test' }), product: id => products[id] || null,
  customer: id => data.customers.find(c => c.id === id), money: v => '£' + Number(v).toFixed(2),
  purchaseOrderDetailPage: () => '', renderPurchase: () => 'base', selectedSubPage: () => 'To Order', activeSubPage: {}, purchaseOrderView: 'list',
  allocationRowsForSalesOrder: () => [], PoolShedStockFlow: { isStock: l => !!(l && l.productId && !l.lineType) },
  PoolShedProductHub: { replenishmentRows: () => [{ productId: 'K', product: { name: 'Chlorine', sku: 'CHL' }, supplier: 'Carro', projectedAvailable: 1, reorderPoint: 4, available: 1, inbound: 0, suggestedQty: 9, unitCost: 3 }], _resetCache() {} },
  nextPurchaseOrderId: () => 'PO-9',
  document: { addEventListener: (type, fn) => { listeners[type] = fn; }, getElementById: () => null } };
ctx.window = ctx; ctx.__POOL_SHED_GET_DATA__ = () => data;
vm.createContext(ctx); vm.runInContext(read('public/po-receive.js'), ctx);
const R = ctx.PoolShedReceive, st = R.state;
const el = (attrs, extra) => { const ds = {}; Object.keys(attrs).forEach(k => { ds[k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = attrs[k]; });
  const e = Object.assign({ dataset: ds, closest(sel) { return sel.split(',').some(s => Object.keys(attrs).some(a => s.includes('[' + a + ']'))) ? e : null; }, matches: () => false, hasAttribute: a => a in attrs }, extra || {}); return e; };
const click = attrs => listeners.click({ target: el(attrs), preventDefault() {}, stopImmediatePropagation() {} });
const change = (attrs, value) => listeners.change({ target: el(attrs, { value }) });

let page = R.toOrderPage();
const part = (html, name) => { const i = html.indexOf('<h3>' + name + '</h3>'); if (i < 0) return ''; const j = html.indexOf('<section', i); return html.slice(i, j < 0 ? undefined : j); };
let buy = part(page, 'To buy'), check = part(page, 'Custom items to check');
// 1. what is bought sits in To buy, one table, a header row per supplier
assert.equal((buy.match(/<table/g) || []).length, 1, 'one table for everything to buy');
assert.match(buy, /class="to-grp-head"[^]*<b>Carro<\/b>[^]*data-to-create="Carro"/);
assert.match(buy, /<b>Certikin<\/b>[^]*Elbow 50mm/);
assert.match(buy, /Excavation/, 'a custom item with a supplier is bought');
assert.match(buy, /Kept in stock: 1 left after orders, reorder at 4/, 'the reorder reason is in plain words');
assert.match(buy, /Customer order SO-1 · due 10 Dec/, 'the reason and due date sit under the item name');
assert.match(buy, /<span class="to-nocost">No cost yet<\/span>/, 'no £0.00 for lines without a cost');
assert.ok(!/to-why|to-s1|Choose a supplier/.test(page), 'the old chips and the big "choose a supplier" table are gone');
// 2. custom items without a supplier wait to be checked, by order, and never reach To buy
for (const n of ['Groundworks labour', 'Crane hire', 'Hot tub pump 3HP']) { assert.ok(check.includes(n), n); assert.ok(!buy.includes(n), n + ' not in To buy'); }
assert.match(check, /<b>SO-1<\/b><small>Jo &lt;b&gt;Bloggs&lt;\/b&gt; · due 10 Dec · 3 items<\/small>/, 'order header names the customer, safely');
assert.match(check, /data-to-skip-order="SO-1">None of these are bought in/);
assert.match(check, /data-to-buy="c\|SO-1\|CU-3"/);
assert.match(page, /data-to-view="check"[^]*<strong>3<\/strong>/, 'tile counts the items to check');
// 3. tiles filter, and clicking again shows everything
click({ 'data-to-view': 'check' }); page = R.toOrderPage();
assert.ok(!page.includes('<h3>To buy</h3>') && page.includes('<h3>Custom items to check</h3>'));
click({ 'data-to-view': 'reorder' }); page = R.toOrderPage();
assert.ok(page.includes('Chlorine') && !page.includes('Elbow 50mm') && !page.includes('<h3>Custom items to check</h3>'));
click({ 'data-to-view': 'reorder' }); assert.equal(st.view, 'all');
// 4. choosing a supplier is kept on the order line and moves it to To buy
change({ 'data-to-buy': 'c|SO-1|CU-3' }, 'Certikin');
assert.equal(data.salesOrders[0].lines[3].supplier, 'Certikin');
page = R.toOrderPage(); assert.match(part(page, 'To buy'), /<b>Certikin<\/b>[^]*Hot tub pump 3HP/);
// 5. one click clears the rest of an order; nothing else on it changes
click({ 'data-to-skip-order': 'SO-1' });
assert.deepEqual(data.salesOrders[0].lines.map(l => !!l.noPurchaseNeeded), [false, true, true, false]);
assert.match(ctx.lastToast, /2 custom items on SO-1 marked as not bought in/);
page = R.toOrderPage(); assert.ok(!page.includes('<h3>Custom items to check</h3>'), 'nothing left to check');
// 6. POs are still made only from To buy
R.createFrom('Certikin', { quiet: true });
const po = data.purchaseOrders.find(p => p.supplier === 'Certikin');
assert.equal(po.lines.map(l => l.productId + ':' + l.qty + ':' + l.salesOrderId).sort().join(' '), 'CU-3:2:SO-1 E:2:SO-1');
// 7. styles: one table with group rows, readable on a phone
const css = read('public/assets/css/system/80-purchase-orders.css');
assert.ok(css.includes('.to-table tr.to-grp-head th { position: static;') && css.includes('.to-tiles') && /@media \(max-width: 760px\)[^]*\.to-table td\.to-item/.test(css));
assert.ok(!/\.to-why|\.to-sup /.test(css), 'old styles removed');
console.log('to order v1.123: ok');
