// v1.100 suppliers like customers, proforma and credit accounts monitored, PO money strip with the account built in.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const index = fs.readFileSync('public/index.html', 'utf8');
assert(index.indexOf('suppliers.js') > index.indexOf('supplier-command-workspace.js') && index.indexOf('supplier-account.js') < index.indexOf('suppliers.js'), 'loads after the old supplier workspace, engine first');
const sw = fs.readFileSync('public/service-worker.js', 'utf8'); assert(sw.includes('./supplier-account.js?v=') && sw.includes('./suppliers.js?v='));
assert(fs.readFileSync('scripts/css-modules.mjs', 'utf8').includes('system/85-suppliers.css'));
const pw = fs.readFileSync('public/purchase-workspace.js', 'utf8');
assert(/function poAccountStrip\(po,health,summary,financials\)/.test(pw) && /poAccountStrip\(po,health,summary,financials\) \+/.test(pw), 'PO money strip replaces the tiles');
assert(/po-command-title\.po-command-title \{ display: flex !important; \}/.test(fs.readFileSync('public/assets/css/system/85-suppliers.css', 'utf8')), 'PO title row shown like the SO');

const TODAY = new Date().toISOString().slice(0, 10), ago = n => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const line = (q, r, c) => ({ productId: 'P', qty: q, received: r, unitCost: c, taxCode: '20% VAT' });
const data = {
  suppliers: [{ name: 'Pro Ltd', accountType: 'Pro Forma', terms: 'Net 30' }, { name: 'Cred Co', accountType: 'Credit', terms: 'Net 30', creditLimit: 1000 }, { name: 'Old Sup', terms: 'Net 14' }],
  purchaseOrders: [
    { id: 'PO-1', supplier: 'Pro Ltd', status: 'Sent', created: ago(3), lines: [line(10, 0, 10)], payments: [] },                                  // £120 waiting for proforma
    { id: 'PO-2', supplier: 'Pro Ltd', status: 'Sent', created: ago(2), proformaRef: 'PF9', lines: [line(5, 0, 20)], payments: [] },               // £120 to pay
    { id: 'PO-3', supplier: 'Pro Ltd', status: 'Sent', created: ago(1), due: ago(1), lines: [line(1, 0, 100)], payments: [{ amount: 120 }] },       // paid, goods late
    { id: 'PO-4', supplier: 'Pro Ltd', status: 'Draft - Review', created: TODAY, lines: [line(1, 0, 50)], payments: [] },                          // not sent
    { id: 'PO-5', supplier: 'Cred Co', status: 'Sent', created: ago(60), supplierInvoiceRef: 'INV1', supplierInvoiceTotal: 600, supplierInvoiceDate: ago(45), lines: [line(5, 5, 100)], payments: [] }, // 15 days overdue
    { id: 'PO-6', supplier: 'Cred Co', status: 'Sent', created: ago(5), lines: [line(4, 2, 100)], payments: [] },                                  // 240 received not billed, 240 on order
    { id: 'PO-7', supplier: 'Cred Co', status: 'Cancelled', lines: [line(9, 0, 100)] }],
  movements: [{ type: 'Goods In', note: 'PO-6 · ref', date: ago(2) }], products: [{ id: 'P', name: 'Pump', sku: 'PMP' }], supplierProducts: [{ supplier: 'Cred Co', productId: 'P', supplierSku: 'CC-1', cost: 100 }]
};
const totals = po => (po.lines || []).reduce((t, l) => { const net = l.qty * l.unitCost; t.net += net; t.gross += net * 1.2; return t; }, { net: 0, gross: 0, paid: (po.payments || []).reduce((s, p) => s + p.amount, 0) });
const ctx = { console, data, setTimeout, clearTimeout, saved: 0, rendered: 0, document: undefined,
  purchaseOrderTotals: totals, purchaseOrderFinancials: po => { const t = totals(po); t.balance = t.gross - t.paid; return t; },
  PoolShedPoList: { stage: po => ({ key: po.status === 'Cancelled' ? 'cancelled' : /Sent/.test(po.status) ? ((po.lines || []).every(l => l.received >= l.qty) ? 'received' : (po.lines || []).some(l => l.received) ? 'part' : 'sent') : 'draft' }) },
  supplierManagementPage: null, supplierProfilePage: null, supplierCataloguePage: null, selectedSupplierName: '', purchaseOrderView: 'list', activeSubPage: {}, active: '' };
ctx.window = ctx; ctx.__POOL_SHED_GET_DATA__ = () => data; ctx.saveAppData = () => ctx.saved++; ctx.render = () => ctx.rendered++;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('public/supplier-account.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('public/suppliers.js', 'utf8'), ctx);
const A = ctx.PoolShedSupplierAccount, S = ctx.PoolShedSuppliers;

assert.equal(A.type(data.suppliers[0]), 'Proforma'); assert.equal(A.termsDays(data.suppliers[0]), 0, 'proforma is never "Net 30"'); assert.equal(A.termsLabel(data.suppliers[0]), 'Pay before release');
assert.equal(A.type(data.suppliers[2]), 'Credit'); assert.equal(A.termsDays(data.suppliers[2]), 14);

const pro = A.summary('Pro Ltd');
assert.deepEqual(pro.live.map(r => r.id + ':' + r.state).sort(), ['PO-1:awaiting-proforma', 'PO-2:to-pay', 'PO-3:paid-awaiting']);
assert.equal(pro.toPay, 120); assert.equal(pro.awaitingProforma, 120); assert.equal(pro.prepaid, 120, 'paid for goods not in yet');
assert.deepEqual(pro.notSent.map(r => r.id), ['PO-4'], 'drafts are not on the account');
assert.equal(pro.status.label, 'Payment needed'); assert(pro.attention.some(a => /PO-3: paid but goods are late/.test(a.text)));

const cr = A.summary('Cred Co');
assert.equal(cr.owed, 840, '600 billed + 240 received not billed'); assert.equal(cr.onOrder, 240); assert.equal(cr.used, 1080);
assert.equal(cr.available, -80); assert.equal(cr.status.label, 'Overdue'); assert.equal(cr.ageing.d30, 600);
assert(cr.attention[0].text.startsWith('Over the £1000.00 credit limit'));
assert(cr.attention.some(a => /PO-6: goods received, no supplier invoice/.test(a.text)));
const po6 = cr.live.find(r => r.id === 'PO-6'); assert.equal(po6.dueDate, A._addDays(data.movements[0].date, 30), 'due from the goods-in date plus terms');
assert(!cr.rows.some(r => r.id === 'PO-7'), 'cancelled ignored');

// sending a draft against a credit limit
data.purchaseOrders.push({ id: 'PO-8', supplier: 'Cred Co', status: 'Draft - Review', lines: [line(1, 0, 10)], payments: [] });
const imp = A.impact(data.purchaseOrders.at(-1)); assert.equal(imp.extra, 12); assert.equal(imp.overLimit, true);

// recording: proforma, payment rules, supplier invoice
assert.equal(A.recordProforma('PO-1', { ref: '' }).ok, false);
assert.equal(A.recordProforma('PO-1', { ref: 'PF10' }).ok, true); assert.equal(A.summary('Pro Ltd').live.find(r => r.id === 'PO-1').state, 'to-pay');
assert.equal(A.recordPayment('PO-1', { amount: 120 }).ok, false, 'proforma payment needs a reference');
assert.equal(A.recordPayment('PO-1', { amount: 120, reference: 'BACS 1', date: '2999-01-01' }).ok, false, 'no future dates');
assert.equal(A.recordPayment('PO-1', { amount: 120, reference: 'BACS 1' }).ok, true);
assert.equal(A.recordPayment('PO-1', { amount: 120, reference: 'BACS 1' }).ok, false, 'no duplicates');
assert.equal(A.summary('Pro Ltd').live.find(r => r.id === 'PO-1').state, 'paid-awaiting');
assert.equal(A.recordBill('PO-6', { ref: 'INV2', total: 480, date: TODAY }).ok, true);
assert.equal(data.purchaseOrders[5].supplierInvoiceDueDate, A._addDays(TODAY, 30));
assert(data.purchaseOrders[5].activity.length && data.purchaseOrders[0].activity.length, 'changes are logged on the PO');

// page and five-step setup
const html = S.page();
assert(/Suppliers<\/h2>/.test(html) && /data-sp-filter="Proforma"/.test(html), 'directory with filters'); assert(/class="sp-card active" data-sp-select="Cred Co"/.test(html), 'first supplier selected');
assert.match(html, /data-sc-new-po=/, 'New PO reuses the existing creator');
ctx.poolShedSuppliers.sel = 'Pro Ltd'; ctx.poolShedSuppliers.tab = 'account';
assert.match(S.page(), /Waiting for proforma[\s\S]*To pay[\s\S]*Paid, waiting for goods[\s\S]*Done/);
ctx.poolShedSuppliers.sel = 'Cred Co'; assert.match(S.page(), /Over 60 days/);
assert.equal(S.STEPS.length, 5);
ctx.poolShedSuppliers.form = { mode: 'new', step: 1, d: Object.assign(S.blank(), { name: 'cred co' }), original: '' };
S.saveForm(); assert.equal(data.suppliers.length, 3, 'duplicate names refused');
ctx.poolShedSuppliers.form = { mode: 'new', step: 1, d: Object.assign(S.blank(), { name: 'New Sup', ordersEmail: 'bad' }), original: '' };
S.saveForm(); assert.equal(data.suppliers.length, 3, 'bad email refused'); assert.equal(ctx.poolShedSuppliers.form.step, 2);
ctx.poolShedSuppliers.form.d.ordersEmail = 'orders@new.test'; ctx.poolShedSuppliers.form.d.kind = 'Proforma';
S.saveForm(); const ns = data.suppliers.at(-1);
assert.equal(ns.name, 'New Sup'); assert.equal(ns.accountType, 'Pro Forma'); assert.equal(ns.terms, 'Pro Forma'); assert.equal(ns.code, 'NEW-SUP');
// edit keeps existing fields, switches to credit, renames everywhere
data.suppliers[1].rating = 5;
ctx.poolShedSuppliers.form = { mode: 'edit', step: 4, d: Object.assign(S.fromSupplier(data.suppliers[1]), { name: 'Cred Co Ltd', termsDays: 45, creditLimit: 2000 }), original: 'Cred Co' };
S.saveForm();
assert.equal(data.suppliers[1].rating, 5, 'fields the form does not show are kept'); assert.equal(data.suppliers[1].terms, 'Net 45'); assert.equal(data.suppliers[1].creditLimit, 2000);
assert(data.purchaseOrders.filter(p => p.supplier === 'Cred Co Ltd').length === 4 && data.supplierProducts[0].supplier === 'Cred Co Ltd', 'rename follows');
// trades, categories, areas, jobs and smart search
vm.runInContext(fs.readFileSync('public/smart-search.js', 'utf8'), ctx);
const SS = ctx.PoolShedSmartSearch;
assert(SS.near('surgen', 'surgeon') && !SS.near('pump', 'pool'));
data.customers = [{ id: 'C1', name: 'Jo Smith', addresses: { delivery: { line1: '1 Oak Rd', city: 'Harrogate', postcode: 'HG1 2AB' } } }];
data.jobs = [{ id: 'J1', name: 'Garden pool', customerId: 'C1' }];
data.suppliers.push({ name: 'Oak Tree Care', categories: ['Tree surgeon'], areas: ['Leeds'], phone: '07700 900123', postcode: 'LS6 1AB' });
data.purchaseOrders.push({ id: 'PO-9', supplier: 'Oak Tree Care', status: 'Sent', jobId: 'J1', created: TODAY, lines: [line(1, 0, 300)], payments: [] });
const oak = data.suppliers.at(-1), jobs = S.jobsFor(oak);
assert.equal(jobs.length, 1); assert.equal(jobs[0].town, 'Harrogate'); assert.equal(jobs[0].district, 'HG1');
const find = q => SS.score(q, SS.prepare(S.searchFields(oak))) > 0;
assert(find('tree harrogate'), 'trade + town of a job they did'); assert(find('surgen leeds'), 'typo + area covered'); assert(find('ls61ab'), 'postcode without space');
assert(find('900123'), 'part of a phone'); assert(find('hg1'), 'job postcode area'); assert(!find('electrician'));
S.logJob(oak, { job: 'Hedge removal', town: 'York', postcode: 'yo1 7hh', rating: '5 – excellent' });
assert.deepEqual(S.areas(oak), ['Leeds', 'York'], 'logging a job adds its town to the areas'); assert.equal(oak.workLog[0].rating, 5); assert(find('york hedge'));
ctx.poolShedSuppliers.form = null; ctx.poolShedSuppliers.q = 'tree york'; ctx.poolShedSuppliers.cat = ''; ctx.poolShedSuppliers.filter = 'all';
const found = S.page(); assert.match(found, /data-sp-select="Oak Tree Care"/); assert.doesNotMatch(found, /data-sp-select="Pro Ltd"/); assert.match(found, /1 of \d+ suppliers · best matches first/);
ctx.poolShedSuppliers.q = ''; ctx.poolShedSuppliers.cat = '__trades'; assert.doesNotMatch(S.page(), /data-sp-select="Pro Ltd"/);
ctx.poolShedSuppliers.cat = '';
ctx.poolShedSuppliers.form = { mode: 'edit', step: 1, d: S.fromSupplier(oak), original: 'Oak Tree Care' };
assert.deepEqual(ctx.poolShedSuppliers.form.d.categories, ['Tree surgeon']); ctx.poolShedSuppliers.form.d.categories.push('Landscaping'); S.saveForm();
assert.deepEqual(oak.categories, ['Tree surgeon', 'Landscaping']); assert.equal(oak.workLog.length, 1, 'work history kept on edit');
// customer search: words in any order, every address, phones and postcodes without spaces
vm.runInContext(fs.readFileSync('public/customer-search.js', 'utf8'), ctx);
const cf = ctx.PoolShedCustomerSearch.fields({ name: 'Pool Bros.', firstName: 'Aaron', lastName: 'Boyer', phone: '01234 567890', addresses: { billing: { city: 'Leeds', postcode: 'LS1 4AP' } }, contacts: [{ name: 'Sam Site', email: 'sam@site.test' }] });
for (const q of ['boyer aaron', 'pool bros', 'ls14ap', '567890', 'leeds', 'sam site', 'boyre']) assert(SS.score(q, SS.prepare(cf)) > 0, q);
assert.equal(SS.score('smith', SS.prepare(cf)), 0);
assert(/crm-customer-card\[hidden\] \{ display: none !important; \}/.test(fs.readFileSync('public/assets/css/system/85-suppliers.css', 'utf8')), 'hidden customers really hide');
console.log('v1.100 suppliers test passed');
