// v1.125: a customer's CRM discount can be taken off one line, or the selected lines, from the line's ••• menu
// (labour on a product order, say), and put back. The order price and the ledger invoice both follow the line.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(f, 'utf8');
const sw = read('public/sales-workspace.js'), legacy = read('public/assets/js/01-legacy-01.js');

// the helpers, run on their own
const helpers = sw.match(/  function so2OrderDiscountRate[\s\S]*?window\.PoolShedLineDiscount = [^\n]*\n/)[0];
const notes = []; let saved = 0, rendered = 0, toastMsg = '';
const products = { P1: { name: 'Pump' }, LAB: { name: 'Labour' } };
const ctx = vm.createContext({ window: {}, Date, Number, String, Array, salesOrderCustomerDiscountRate: o => o.customerDiscountRate || 0,
  escapeHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), product: id => products[id], currentUser: () => ({ name: 'Sam' }),
  addSalesOrderNotification: (o, t, m) => notes.push(t + ': ' + m), saveAppData: () => { saved++; }, render: () => { rendered++; }, toast: m => { toastMsg = m; } });
vm.runInContext(helpers, ctx);
const L = ctx.window.PoolShedLineDiscount;
const order = () => ({ id: 'SO-7', status: 'New Order', xeroRef: 'Draft', customerDiscountRate: 10, lines: [{ productId: 'P1', qty: 1 }, { productId: 'LAB', lineType: 'custom', customProductName: 'Labour', qty: 4 }, { productId: 'DEL', lineType: 'shipping', qty: 1 }] });

// 1. the menu item: only when the customer has a discount, never on delivery, says which way it goes
let o = order();
assert.match(L.menuItem(o, o.lines[1]), /data-so-line-discount="SO-7\|LAB" data-discount="off">No CRM discount on this line</);
assert.equal(L.menuItem(o, o.lines[2]), '', 'delivery never has the discount anyway');
assert.equal(L.menuItem(Object.assign(order(), { customerDiscountRate: 0 }), o.lines[0]), '', 'no discount, no menu item');
o.lines[1].customerDiscountExempt = true;
assert.match(L.menuItem(o, o.lines[1]), /data-discount="on">Apply 10% CRM discount</);
assert.match(L.menuItem(Object.assign(order(), { xeroRef: 'INV-2101', invoiceSource: 'Ledger' }), o.lines[0]), /aria-disabled="true" title="The order is invoiced/);

// 2. taking it off one line, then putting it back: recorded, saved, shown
o = order();
assert.equal(L.set(o, [o.lines[1]], true), true);
assert.equal(o.lines[1].customerDiscountExempt, true); assert.equal(o.lines[0].customerDiscountExempt, undefined, 'other lines keep the discount');
assert.match(notes.at(-1), /^CRM discount removed from a line: No 10% CRM discount on: Labour \(by Sam\)$/);
assert.equal(toastMsg, 'Labour is now at full price.'); assert.equal(saved, 1); assert.equal(rendered, 1);
assert.equal(L.set(o, [o.lines[1]], false), true); assert.ok(!('customerDiscountExempt' in o.lines[1]), 'put back');
assert.match(notes.at(-1), /^CRM discount put back on a line: 10% CRM discount applied again to: Labour/);
// 3. selected lines at once; delivery is skipped; nothing to change says so
o = order(); L.set(o, o.lines, true);
assert.deepEqual(o.lines.map(l => l.customerDiscountExempt === true), [true, true, false]); assert.equal(toastMsg, '2 lines are now at full price.');
assert.equal(L.set(o, o.lines, true), false); assert.match(toastMsg, /already have no CRM discount/);
// 4. invoiced orders and customers without a discount are refused
o = Object.assign(order(), { status: 'Invoiced' }); assert.equal(L.set(o, [o.lines[0]], true), false); assert.match(toastMsg, /SO-7 is invoiced, so its prices are fixed/);
assert.ok(!o.lines[0].customerDiscountExempt);
o = Object.assign(order(), { customerDiscountRate: 0 }); assert.equal(L.set(o, [o.lines[0]], true), false); assert.match(toastMsg, /no CRM discount/);

// 5. the order price follows the line (the app) ...
const pricing = vm.createContext({ data: { customers: [] }, product: () => ({}), orderPriceList: () => 'rrp', customer: () => null, Number, String, Math });
vm.runInContext(['normaliseSalesOrderDiscountRate', 'salesOrderCustomerDiscountRate', 'salesOrderLineDiscountRate', 'salesOrderLineBasePrice', 'salesOrderLinePrice']
  .map(n => { const m = legacy.match(new RegExp('function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n      \\}')); assert.ok(m, n); return m[0]; }).join('\n') + '; this.price = salesOrderLinePrice;', pricing);
const po = { customerDiscountRate: 10, lines: [] };
assert.equal(pricing.price(po, { unitPrice: 100 }), 90);
assert.equal(pricing.price(po, { unitPrice: 100, customerDiscountExempt: true }), 100);
// ... and so does the ledger invoice, the finance screens and a copied order
assert.match(read('database/029-sales-invoicing.sql'), /coalesce\(\(l->>'customerDiscountExempt'\)::boolean, false\)/);
assert.match(read('public/finance-command-engine.js'), /line\.customerDiscountExempt\|\|line\.lineType==='shipping'\?0:discount/);
assert.ok(legacy.includes('"sourceSku","customerDiscountExempt"]'), 'copying an order keeps it');

// 6. wired into the line menu, the price note and the selected-lines toolbar
assert.ok(sw.includes("so2LineDiscountMenuItem(order, line) +\n            '<button type=\"button\" role=\"menuitem\" class=\"danger\" data-remove-sales-line"));
assert.ok(sw.includes("'net each · no CRM discount'"));
assert.ok(sw.includes('data-nodiscount-selected-sales-lines="') && sw.includes("so2SetLineDiscount(order,so2SelectedSalesOrderLines(order.id),true)"));
console.log('line discount v1.125: ok');
