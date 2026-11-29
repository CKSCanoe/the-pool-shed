// v1.103 purchasing: cheapest supplier on To order, morning draft POs from reorder points, supplier scorecard,
// paste PO lines from a spreadsheet or supplier quote.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const read = f => fs.readFileSync(f, 'utf8');
const pr = read('public/po-receive.js');
assert(/function cheapest\(r\)/.test(pr) && /data-to-switch="' \+ esc\(r\.key\) \+ '::'/.test(pr) && /lastIndexOf\('::'\)/.test(pr), 'cheaper supplier suggested; keys with | survive the switch');
assert(/function autoReorder\(force\)/.test(pr) && /autoReorder: \{ on: false/.test(pr) === false && /d\.settings\.autoReorder = d\.settings\.autoReorder \|\| \{ on: false/.test(pr), 'morning drafts are off until switched on');
assert(/only: 'reorder', quiet: true, skip: skip/.test(pr) && /pool-shed:app-visible/.test(pr), 'only reorder lines, skips products already on drafts, once a day');
assert(/data-po-paste-lines=/.test(read('public/purchase-workspace.js')) && read('public/index.html').includes('po-paste-lines.js'));

// cheapest(): isolate the helpers with a tiny context
const offers = [{ productId: 'A', supplier: 'Dear Ltd', cost: 10 }, { productId: 'A', supplier: 'Cheap Co', cost: 6, leadTimeDays: 4 }, { productId: 'B', supplier: 'Only', cost: 3 }];
const grab = n => { const i = pr.indexOf('function ' + n + '('); let d = 0, j = pr.indexOf('{', i); for (let k = j; k < pr.length; k++) { if (pr[k] === '{') d++; else if (pr[k] === '}' && --d === 0) return pr.slice(i, k + 1); } };
const c = vm.runInNewContext('(function(){ var num = v => Number(v) || 0; function D(){ return { supplierProducts: OFFERS }; } ' + grab('offersFor') + grab('offerFrom') + grab('cheapest') + ' return cheapest; })()', { OFFERS: offers });
assert.deepEqual(JSON.parse(JSON.stringify(c({ productId: 'A', supplier: 'Dear Ltd', cost: 10, qty: 5 }))), { supplier: 'Cheap Co', cost: 6, save: 20, lead: 4 });
assert.equal(c({ productId: 'A', supplier: 'Cheap Co', cost: 6, qty: 5 }), null, 'already the cheapest');
assert.equal(c({ productId: 'B', supplier: 'Only', cost: 3, qty: 1 }), null);

// scorecard and paste lines
const data = { suppliers: [{ name: 'Sup', leadTimeDays: 5 }], products: [{ id: 'P1', sku: 'AB-1', name: 'Tabs', cost: 9 }, { id: 'P2', sku: 'AB-2', name: 'Kit', cost: 4 }],
  supplierProducts: [{ productId: 'P2', supplier: 'Sup', supplierSku: 'SUP-2', cost: 3.5 }],
  purchaseOrders: [{ id: 'PO-1', supplier: 'Sup', status: 'Received', created: '2026-11-01', supplierEmailSentAt: '2026-11-02 09:00', due: '2026-11-10', lines: [] }, { id: 'PO-2', supplier: 'Sup', status: 'Received', created: '2026-11-05', due: '2026-11-08', lines: [] }, { id: 'PO-3', supplier: 'Sup', status: 'Draft - Review', lines: [{ productId: 'P1', qty: 1, received: 0 }] }],
  receiptEvents: [{ poId: 'PO-1', date: '2026-11-09T10:00', qty: 18 }, { poId: 'PO-2', date: '2026-11-12T10:00', qty: 2 }], warehouseQcEvents: [{ poId: 'PO-1', decision: 'Damaged', qty: 1 }] };
const ctx = { console, setTimeout, clearTimeout, document: undefined, supplierManagementPage: null, supplierProfilePage: null, supplierCataloguePage: null, selectedSupplierName: '', purchaseOrderView: '', activeSubPage: {}, active: '' };
ctx.window = ctx; ctx.__POOL_SHED_GET_DATA__ = () => data; vm.createContext(ctx);
for (const f of ['public/stock-import.js', 'public/supplier-account.js', 'public/suppliers.js', 'public/po-paste-lines.js']) vm.runInContext(read(f), ctx);
const sc = ctx.PoolShedSuppliers.scorecard(data.suppliers[0]);
assert.equal(sc.onTimePct, 50, 'PO-1 early, PO-2 late'); assert.equal(sc.damagePct, 5, '1 of 20 damaged'); assert.equal(sc.delivered, 2); assert.equal(sc.quotedLead, 5);
const po = data.purchaseOrders[2], pl = ctx.PoolShedPoPaste.plan(po, 'Supplier code\tQty\tCost\nSUP-2\t4\t\nAB-1\t2\t8.5\nAB-1\t1\t8.5\nNOPE\t3\t1\nAB-2\tx\t');
assert.deepEqual(pl.lines.map(l => l.p.id + ':' + l.qty + '@' + l.cost), ['P2:4@3.5', 'P1:3@8.5'], "supplier's own code and price; repeats added together");
assert.deepEqual(pl.missing, ['5: NOPE']); assert.equal(pl.bad.length, 1);
ctx.PoolShedPoPaste.apply(po, pl);
assert.deepEqual(po.lines.map(l => l.productId + ':' + l.qty), ['P1:4', 'P2:4'], 'existing line topped up, new line added');
console.log('v1.103 purchasing test passed');
