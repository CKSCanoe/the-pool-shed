// v1.147: un-invoice a sales order to correct it until it is paid, and deleting an order leaves nothing pointing at it.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const mod = read('public/sales-uninvoice.js'), legacy = read('public/assets/js/01-legacy-01.js'), ledger = read('public/sales-invoicing-workspace.js');
assert.ok(read('public/index.html').includes('<script src="./sales-uninvoice.js?v=1.148.0" defer></script>'));
assert.ok(read('public/index.html').indexOf('sales-uninvoice.js') > read('public/index.html').indexOf('sales-order-flow.js'), 'loads after the order flow bar');
assert.ok(read('public/service-worker.js').includes('"./sales-uninvoice.js?v=1.148.0"'));
// Rules
assert.ok(mod.includes("rpc('ps_sales_credit_create', { w: W(), p: { invoice_id: inv.id, full: true,"), 'ledger invoices are cancelled with a full credit note');
assert.ok(mod.includes("has a payment against it. Refund or credit it in Accounting instead."), 'paid stays locked');
assert.ok(mod.includes("is part credited. Correct it in Accounting instead."));
assert.ok(mod.includes("Give a reason so the change is on record."));
assert.ok(mod.includes("order.xeroRef = 'Draft';") && mod.includes("'Sales order un-invoiced'"));
assert.ok(mod.includes("Only Admin or Accounts can un-invoice an order."));
assert.ok(legacy.includes('if (!["Invoiced", "Completed"].includes(order.status)) order.statusBeforeInvoice = order.status;'));
assert.ok(ledger.includes("if (['Invoiced', 'Completed'].indexOf(o.status) < 0) o.statusBeforeInvoice = o.status;"));
// Delete keeps its blockers and tidies up
assert.ok(legacy.includes('" Un-invoice it first (on the order), then delete it."'));
assert.ok(legacy.includes('const tidy = tidyAfterSalesOrderDelete(orders);'));
assert.ok(legacy.includes('authority.cancel(action.id, "Sales order deleted")'));
assert.ok(legacy.includes('["readByUser", "mutedByUser", "archivedByUser"].forEach'));
assert.ok(!/adminOverride|salesOrderInvoiceOnlyOverride/.test(legacy), 'no separate admin override');
// The order page button, in isolation
const win = { salesOrderDetail: o => '<div><button type="button" class="secondary so3-invoice sof-quiet" data-open-invoice-confirm="' + o.id + '">Invoice</button></div>', __POOL_SHED_GET_DATA__: () => ({ salesOrders: [], salesCredits: [] }), salesOrderTotals: o => ({ gross: 120, paid: (o.payments || []).reduce((t, p) => t + p.amount, 0) }) };
vm.runInNewContext(mod, { window: win, globalThis: win, console, Intl, RegExp, String, Array, Object, Promise, Number, Date, Error });
const U = win.PoolShedUninvoice;
assert.equal(U.isInvoiced({ xeroRef: 'INV-1' }), true); assert.equal(U.isInvoiced({ xeroRef: 'Draft', tags: [] }), false);
assert.match(win.salesOrderDetail({ id: 'SO-1', xeroRef: 'INV-1', payments: [] }), /data-uninvoice-order="SO-1"[^>]*>Un-invoice<\/button>/);
assert.ok(win.salesOrderDetail({ id: 'SO-2', xeroRef: 'INV-2', payments: [{ amount: 5 }] }).includes('data-open-invoice-confirm="SO-2"'), 'paid: no Un-invoice');
assert.ok(win.salesOrderDetail({ id: 'SO-3', xeroRef: 'Draft', tags: [] }).includes('>Invoice</button>'), 'not invoiced: Invoice stays');
console.log('v1.147 un-invoice ok');
