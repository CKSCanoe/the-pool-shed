// v1.102 tables line up; Stock › Insights (states, days left, sell-through, ABC, dead stock); credit warning on orders,
// ready to dispatch, unpaid invoiced orders.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const read = f => fs.readFileSync(f, 'utf8');
const css74 = read('public/assets/css/system/74-overhaul-lists.css');
assert(/td\.ps-av-cell\{display:table-cell/.test(css74) && !/td\.ps-av-cell\{display:flex/.test(css74), 'avatar column is a real table cell');
assert(/td\.finance-row-actions\{display:table-cell!important/.test(css74), 'invoice actions column is a real table cell');
assert(/button\.ghost\.so-list-order-link\.so-list-order-link \{ border: 0 !important/.test(read('public/assets/css/system/86-fulfilment.css')), 'order names have no button outline');
assert(/\['products', 'Stock Insights', 'Insights'\]/.test(read('public/back-office-frame.js')));
const idx = read('public/index.html'); assert(idx.includes('stock-insights.js') && idx.includes('customer-credit.js'));

const now = Date.parse('2026-11-29T12:00:00Z'), ago = n => new Date(now - n * 864e5).toISOString().slice(0, 10);
const data = {
  products: [{ id: 'A', name: 'Tabs', sku: 'A', cost: 10, rrp: 20 }, { id: 'B', name: 'Pump', sku: 'B', cost: 100, rrp: 300 }, { id: 'C', name: 'Old net', sku: 'C', cost: 5, rrp: 9 }, { id: 'S', name: 'Labour', sku: 'S' }],
  stock: [{ productId: 'A', locationId: 'L-WH-A1', qty: 30, allocated: 5 }, { productId: 'B', locationId: 'L-WH-A1', qty: 2, allocated: 0 }, { productId: 'B', locationId: 'L-QUARANTINE', qty: 1 }, { productId: 'C', locationId: 'L-WH-A1', qty: 8, allocated: 0 }],
  purchaseOrders: [{ status: 'Sent', lines: [{ productId: 'A', qty: 50, received: 10 }] }, { status: 'Draft - Review', lines: [{ productId: 'B', qty: 9 }] }],
  salesOrders: [{ status: 'Invoiced', created: ago(10), lines: [{ productId: 'A', qty: 45, unitPrice: 20 }, { productId: 'B', qty: 1, unitPrice: 300 }] }, { status: 'Cancelled', created: ago(5), lines: [{ productId: 'A', qty: 99 }] }, { status: 'Invoiced', created: ago(400), lines: [{ productId: 'C', qty: 1 }] }]
};
const ctx = { console, setTimeout, clearTimeout, document: undefined, PoolShedProductHub: { isStocked: p => p.id !== 'S' } };
ctx.window = ctx; ctx.__POOL_SHED_GET_DATA__ = () => data; vm.createContext(ctx);
vm.runInContext(read('public/stock-insights.js'), ctx);
const I = ctx.PoolShedStockInsights, c = I.compute(now), by = Object.fromEntries(c.list.map(x => [x.p.id, x]));
assert.deepEqual([by.A.onHand, by.A.committed, by.A.available, by.A.incoming, by.B.unavailable], [30, 5, 25, 40, 1], 'stock states; drafts are not incoming; quarantine is unavailable');
assert.equal(by.A.sold90, 45, 'cancelled orders do not count'); assert.equal(by.A.daysLeft, 50, '25 available at 0.5 a day');
assert.equal(by.A.sellThrough, 60, '45 sold of 45 + 30');
assert.equal(by.B.abc, 'A'); assert.equal(by.A.abc, 'A'); assert.equal(by.C.abc, '—', 'no sales in 12 months');
assert.deepEqual(I.rowsFor('dead', c.list).map(x => x.p.id), ['C'], 'unsold for 180 days with stock'); assert.equal(by.C.stockValue, 40);
assert(!by.S, 'services are not stock');

// credit
const cdata = { customers: [{ id: 'C1', name: 'Trade Co', creditLimit: 1000, creditDays: 30 }, { id: 'C2', name: 'Cash Joe' }],
  salesOrders: [{ id: 'SO-1', customerId: 'C1', status: 'Invoiced', due: ago(45), g: 600, p: 0 }, { id: 'SO-2', customerId: 'C1', status: 'Needs Review', g: 500, p: 0, lines: [{ productId: 'A', qty: 2, allocated: 2 }] },
    { id: 'SO-3', customerId: 'C2', status: 'Needs Review', g: 50, p: 50, lines: [{ productId: 'A', qty: 1, allocated: 1 }] }, { id: 'SO-4', customerId: 'C2', status: 'Needs Review', g: 50, p: 0, lines: [{ productId: 'A', qty: 1, allocated: 1 }] }] };
const c2 = { console, setTimeout, clearTimeout, document: undefined, salesOrderTotals: o => ({ gross: o.g, paid: o.p }) };
c2.window = c2; c2.__POOL_SHED_GET_DATA__ = () => cdata; vm.createContext(c2); vm.runInContext(read('public/customer-credit.js'), c2);
const CC = c2.PoolShedCustomerCredit;
const chk = CC.check(cdata.salesOrders[1]); assert(chk.over && chk.overBy === 100, 'this order takes them £100 over'); assert.equal(chk.account.overdue, 600, 'past 30-day terms');
assert.match(CC.banner(cdata.salesOrders[1]), /£100\.00 over their £1,000\.00 credit limit/);
assert.equal(CC.check(cdata.salesOrders[2]), null, 'no warning when all is well');
assert.equal(CC.ready(cdata.salesOrders[1]), true, 'on account and reserved'); assert.equal(CC.ready(cdata.salesOrders[2]), true, 'paid and reserved');
assert.equal(CC.ready(cdata.salesOrders[3]), false, 'not paid and not on account');
assert.deepEqual(CC.unpaid().map(x => x.o.id), ['SO-1']);
assert(/PoolShedCustomerCredit\.ready\(order\)/.test(read('public/assets/js/01-legacy-01.js')), 'ready badge on the order list');
console.log('v1.102 insights and credit test passed');
