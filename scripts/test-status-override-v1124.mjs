// v1.124: statuses set by actions stay locked for everyone except Admins, who can set one by hand with a reason.
// The order then says who set it and why (instead of "before tracking"), and the timeline records it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(f, 'utf8');
const legacy = read('public/assets/js/01-legacy-01.js');
const block = legacy.match(/const SYSTEM_SALES_STATUSES[\s\S]*?\n      function salesStatusOptions[\s\S]*?\n      \}/)[0];

// 1. the menu: locked for others, open to Admins and labelled
const menu = role => vm.runInNewContext('(function(){ const data = { statuses: [{ name: "New Order" }, { name: "Invoice Ready" }, { name: "On Hold" }] }; const escapeHtml = s => String(s).replace(/</g, "&lt;"); '
  + block + ' return salesStatusOptions("New Order"); })()', { window: {}, currentUser: () => ({ name: 'Aaron', role }), isAdminUser: u => u.role === 'Admin' });
assert.match(menu('Sales'), /value="Invoice Ready" disabled>Invoice Ready \(set by actions\)/);
assert.match(menu('Admin'), /value="Invoice Ready">Invoice Ready \(Admin: set by hand\)/);
assert.match(menu('Admin'), /value="On Hold">On Hold</, 'ordinary statuses unchanged');
assert.match(read('public/settings-command-workspace.js'), /locked=x=>sys\(x\)&&!admin[^]*' \(Admin: set by hand\)'/, 'the order page status picker does the same');

// 2. the reason box: Cancel keeps the status, a reason is required, < and > are dropped
const made = [];
const fakeEl = () => { const h = {}; return { h, hidden: true, value: '', addEventListener: (t, f) => { h[t] = f; }, focus() {} }; };
const doc = { body: { appendChild() {} }, createElement() { const parts = { textarea: fakeEl(), '.ps-override-error': fakeEl(), '[data-override-cancel]': fakeEl(), form: fakeEl() };
  const box = Object.assign(fakeEl(), { parts, setAttribute() {}, showModal() { this.open = true; }, close() { this.open = false; }, remove() { this.removed = true; }, querySelector: s => parts[s] }); made.push(box); return box; } };
const ctx = vm.createContext({ window: {}, document: doc, currentUser: () => ({ role: 'Admin' }), isAdminUser: () => true, escapeHtml: s => String(s).replace(/</g, '&lt;'), Promise, String });
vm.runInContext(block + '; this.ask = askStatusOverrideReason;', ctx);
let p = ctx.ask({ id: 'SO-2064' }, 'Shipped', 'Invoice Ready'), box = made[0];
assert.match(box.innerHTML, /Set SO-2064 to Invoice Ready by hand\?[^]*moves from Shipped/);
box.parts.form.h.submit({ preventDefault() {} }); assert.equal(box.parts['.ps-override-error'].hidden, false, 'a reason is required');
box.parts.textarea.value = '  Delivered by our engineer <b>today</b> ';
box.parts.form.h.submit({ preventDefault() {} });
assert.equal(await p, 'Delivered by our engineer btoday/b'); assert.ok(box.removed);
p = ctx.ask({ id: 'SO-1' }, 'New Order', 'Shipped'); made[1].parts['[data-override-cancel]'].h.click(); assert.equal(await p, null, 'Cancel sets nothing');

// 3. the change handler: others are refused; Admins give a reason; recorded on the order and the timeline
assert.ok(/if \(!canOverrideSalesStatus\(\)\) return toast\('"' \+ chosen \+ '" is set by doing the work[^\n]*An Admin can set it by hand\.'\);/.test(legacy), 'others are refused and told an Admin can do it');
assert.match(legacy, /const reason = await askStatusOverrideReason\(order, previous, chosen\);\s*if \(!reason\) return;/);
assert.match(legacy, /byHand = \{ status: chosen, from: previous \|\| "", by: [^}]*reason: reason \}/);
assert.match(legacy, /if \(byHand\) \{ order\.statusByHand = byHand; addSalesOrderNotification\(order, "Status set by hand"/);
assert.match(legacy, /if \(isSystemSalesStatus\(nextStatus\)\) return toast/, 'bulk changes stay locked');

// 4. the order says who and why, only while that status stands
const goodsNotes = [];
const fctx = { console, Date, Math, Number, String, JSON, Object, Array, document: { addEventListener() {}, head: null }, money: v => '£' + Number(v).toFixed(2), isNonStockSalesLine: l => !!l.lineType,
  salesOrderTotals: () => ({ gross: 120, paid: 0, net: 100 }), salesOrderCostSummary: () => ({ sell: 100, margin: 35 }), __POOL_SHED_GET_DATA__: () => ({ goodsNotes, purchaseOrders: [], stock: [], salesOrders: [] }) };
fctx.window = fctx; vm.createContext(fctx); vm.runInContext('var salesOrderDetail = function(){ return ""; };', fctx); vm.runInContext(read('public/sales-order-flow.js'), fctx);
const F = fctx.PoolShedSalesFlow;
const o = { id: 'SO-2064', status: 'Invoice Ready', lines: [{ productId: 'P1', qty: 5, allocated: 0 }], payments: [], tags: [],
  statusByHand: { status: 'Invoice Ready', from: 'Ready To Ship', by: 'Aaron', at: '2026-12-02T17:00:00Z', reason: 'Delivered by our engineer' } };
let i = F.indicators(o);
assert.equal(i.shipping.state, 'hand'); assert.equal(i.shipping.sub, 'Set by hand by Aaron: Delivered by our engineer');
assert.equal((F.flow(o).current || {}).key, 'invoiced', 'next step is the invoice');
o.status = 'Invoiced'; o.statusByHand.status = 'Invoiced';
assert.equal(F.indicators(o).invoice.sub, 'Set by hand by Aaron: Delivered by our engineer (no invoice record)');
o.statusByHand.status = 'Invoice Ready'; assert.equal(F.indicators(o).invoice.sub, 'Marked by hand: no invoice record', 'an old reason is not shown for a later status');
assert.ok(read('public/assets/css/system/76-overhaul-flows.css').includes('dialog.ps-override'));
console.log('status override v1.124: ok');
