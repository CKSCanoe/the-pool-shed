// v1.147: un-invoice and delete in the real built app (sample data, no server). An invoice made on the order is
// reopened; a ledger invoice is cancelled with a full credit note; paid orders stay locked; deleting an order closes
// its warnings and removes its notifications and read marks. Run after npm run build (needs Chrome).
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };

function serve() {
  const server = http.createServer((req, res) => {
    const raw = decodeURIComponent(req.url.split('?')[0]);
    if (raw === '/config.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('window.POOL_SHED_CONFIG = {"supabaseUrl":"","supabasePublishableKey":"","secureWorkspaceWrites":false};'); }
    if (raw === '/service-worker.js') { res.statusCode = 404; return res.end(); }
    let p = path.resolve(DIST, raw === '/' ? 'index.html' : raw.slice(1));
    if (!p.startsWith(DIST)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(p) && !path.extname(p)) p = path.join(DIST, 'index.html');
    try { res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream'); res.end(fs.readFileSync(p)); } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

(async () => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('No build. Run npm run build first.');
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && typeof showApp === 'function' && window.PoolShedUninvoice, null, { timeout: 20000 });
    await page.evaluate(() => {
      data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
      if (!data.customers.length) data.customers.push({ id: 'C-T1', name: 'Sample Customer', email: 'sample@example.com' });
      const base = { customerId: data.customers[0].id }, line = { qty: 1, lineType: 'custom', productId: 'CUSTOM-T', description: 'Sample work', unitPrice: 100, specialPrice: 100, unitCost: 0, taxCode: '20% VAT', allocated: 0, picked: 0, packed: 0 };
      const mk = (id, extra) => Object.assign({ id, customerId: base.customerId, created: '2026-12-01', due: '2026-12-20', source: 'Manual', channel: 'Phone Order', lines: [Object.assign({}, line)], payments: [], notifications: [], tags: ['Manual'], status: 'Needs Review', xeroRef: 'Draft' }, extra);
      data.salesOrders.push(
        mk('SO-9901', { xeroRef: 'INV-9901', invoiceSource: 'Local', tags: ['Manual', 'Invoice Ready', 'Invoiced', 'Invoice complete - fulfilment outstanding'], invoiceEmailStatus: 'Not sent' }),
        mk('SO-9902', { xeroRef: 'INV-00077', invoiceSource: 'Ledger', status: 'Invoiced', statusBeforeInvoice: 'Ready To Pick', tags: ['Invoiced'] }),
        mk('SO-9903', { xeroRef: 'INV-9903', invoiceSource: 'Local', status: 'Invoiced', tags: ['Invoiced'], payments: [{ id: 'P1', amount: 50, date: '2026-12-02', method: 'Card' }] }),
        mk('SO-9904', { xeroRef: 'INV-00078', invoiceSource: 'Ledger', status: 'Invoiced', tags: ['Invoiced'] }));
      const note = (id, so) => ({ id, salesOrderId: so, customerId: base.customerId, trigger: 'Status changed', subject: 'Sample ' + so, body: 'Sample', channel: 'Email', status: 'Internal note', date: '2026-12-01 10:00' });
      data.notifications.push(note('N-9901', 'SO-9901'), note('N-9902', 'SO-9901'), note('N-9910', 'SO-9902'));
      data.notificationCommand = { readByUser: { u1: { 'N-9901': 'read', 'group:SO-9901:2026-12-01': 'read', 'salesorders:salesOrder:SO-9901:status-changed:x': 'read', 'group:SO-9902:2026-12-01': 'read' } }, archivedByUser: {}, mutedByUser: {} };
      data.actionAuthority = data.actionAuthority || {}; data.actionAuthority.actions = data.actionAuthority.actions || [];
      const act = (id, so, status) => ({ id, title: 'Sample warning', status, priority: 'high', source: { id: so, type: 'sales_order', module: 'salesorders', route: '#/sales-orders/' + so }, context: { salesOrderId: so }, history: [], createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' });
      data.actionAuthority.actions.push(act('ACT-T1', 'SO-9901', 'open'), act('ACT-T2', 'SO-9901', 'open'), act('ACT-T3', 'SO-9901', 'completed'), act('ACT-T4', 'SO-9902', 'open'));
      // The ledger, stubbed: SO-9902's invoice is unpaid, SO-9904's is part paid.
      window.__rpcCalls = [];
      const docs = [
        { id: 'D-77', doc_type: 'sales_invoice', doc_number: 'INV-00077', source_type: 'sales_order', source_id: 'SO-9902', gross: 120, open: 120 },
        { id: 'D-78', doc_type: 'sales_invoice', doc_number: 'INV-00078', source_type: 'sales_order', source_id: 'SO-9904', gross: 120, open: 20 }];
      window.__POOL_SHED_DB__ = () => ({ rpc: async (name, args) => { window.__rpcCalls.push({ name, args }); if (name === 'ps_sales_documents_list') return { data: docs }; if (name === 'ps_sales_credit_create') return { data: { id: 'C-1', doc_number: 'CRN-00005', gross: 120 } }; return { error: { message: 'unexpected ' + name } }; } });
      window.__prompts = []; window.__answers = [];
      window.prompt = m => { window.__prompts.push(m); return window.__answers.shift() ?? null; };
      window.confirm = () => true;
      window.__toasts = []; const t = window.toast; window.toast = m => { window.__toasts.push(String(m)); try { t(m); } catch (_) {} };
      render();
    });
    const lastToast = () => page.evaluate(() => window.__toasts[window.__toasts.length - 1] || '');

    // 1. An invoiced order cannot be deleted yet, and says how.
    assert.equal(await page.evaluate(() => deleteSelectedSalesOrders(['SO-9901'])), false);
    assert.match(await lastToast(), /Un-invoice it first/);

    // 2. The order page swaps Invoice for Un-invoice on an unpaid invoiced order, never on a paid one.
    const buttons = await page.evaluate(() => ['SO-9901', 'SO-9903', 'SO-9902'].map(id => { const h = salesOrderDetail(data.salesOrders.find(o => o.id === id)); return [id, /data-uninvoice-order="/.test(h), /data-open-invoice-confirm="/.test(h)]; }));
    assert.deepEqual(buttons, [['SO-9901', true, false], ['SO-9903', false, true], ['SO-9902', true, false]]);

    // 3. Un-invoice a local invoice by clicking the button on the real order page.
    await page.evaluate(() => { active = 'salesorders'; salesOrderView = 'detail'; selectedSalesOrderId = 'SO-9901'; window.__answers.push('Wrong price on the lining'); render(); });
    await page.locator('[data-uninvoice-order="SO-9901"]').first().click();
    await page.waitForFunction(() => data.salesOrders.find(o => o.id === 'SO-9901').xeroRef === 'Draft');
    const local = await page.evaluate(() => { const o = data.salesOrders.find(x => x.id === 'SO-9901'); return { tags: o.tags, status: o.status, hist: o.invoiceHistory, src: o.invoiceSource, prompt: window.__prompts[0], audit: data.auditLog.filter(a => a.product === 'SO-9901').map(a => a.action), note: data.notifications.some(n => n.salesOrderId === 'SO-9901' && /reopened for correction/.test(n.body + n.subject)) }; });
    assert.deepEqual(local.tags, ['Manual', 'Invoice Ready']);
    assert.equal(local.status, 'Needs Review'); assert.equal(local.src, undefined);
    assert.equal(local.hist[0].invoice, 'INV-9901'); assert.equal(local.hist[0].reason, 'Wrong price on the lining');
    assert.match(local.prompt, /keeps the number INV-9901/);
    assert.deepEqual(local.audit, ['Sales order un-invoiced']); assert.ok(local.note, 'reopen noted on the order');
    assert.match(await lastToast(), /SO-9901 un-invoiced/);
    assert.equal(await page.locator('[data-open-invoice-confirm="SO-9901"]').count() > 0, true, 'Invoice button is back');

    // 4. Now it deletes, and nothing is left pointing at it.
    assert.equal(await page.evaluate(() => deleteSelectedSalesOrders(['SO-9901'])), true);
    const gone = await page.evaluate(() => ({
      order: data.salesOrders.some(o => o.id === 'SO-9901'),
      notes: data.notifications.filter(n => n.salesOrderId === 'SO-9901').length,
      otherNotes: data.notifications.filter(n => n.salesOrderId === 'SO-9902').length,
      marks: Object.keys(data.notificationCommand.readByUser.u1),
      acts: data.actionAuthority.actions.filter(a => /^ACT-T/.test(a.id)).map(a => a.id + ':' + a.status),
      audit: data.auditLog.filter(a => a.product === 'SO-9901').map(a => a.action),
      leftovers: Object.entries(data).filter(([k, v]) => !['auditLog', 'actionAuthority', 'auditEvents'].includes(k) && JSON.stringify(v).includes('SO-9901')).map(([k]) => k) }));
    assert.equal(gone.order, false); assert.equal(gone.notes, 0); assert.equal(gone.otherNotes, 1);
    assert.deepEqual(gone.marks, ['group:SO-9902:2026-12-01']);
    assert.deepEqual(gone.acts, ['ACT-T1:cancelled', 'ACT-T2:cancelled', 'ACT-T3:completed', 'ACT-T4:open']);
    assert.deepEqual(gone.audit, ['Sales order un-invoiced', 'Sales order deleted']);
    assert.deepEqual(gone.leftovers, [], 'nothing else links to the deleted order');
    assert.match(await lastToast(), /2 warnings closed, 3 notifications removed/);

    // 5. A ledger invoice is cancelled with a full credit note and the order goes back to its earlier step.
    await page.evaluate(() => window.__answers.push('Missing delivery line'));
    assert.equal(await page.evaluate(() => window.PoolShedUninvoice.uninvoice('SO-9902')), true);
    const led = await page.evaluate(() => ({ o: data.salesOrders.find(x => x.id === 'SO-9902'), calls: window.__rpcCalls.filter(c => c.name === 'ps_sales_credit_create') }));
    assert.equal(led.calls.length, 1); assert.equal(led.calls[0].args.p.invoice_id, 'D-77'); assert.equal(led.calls[0].args.p.full, true);
    assert.match(led.calls[0].args.p.reason, /Missing delivery line/);
    assert.equal(led.o.status, 'Ready To Pick'); assert.equal(led.o.xeroRef, 'Draft'); assert.deepEqual(led.o.invoiceHistory[0].creditNotes, ['CRN-00005']);
    assert.match(await lastToast(), /INV-00077 cancelled by CRN-00005/);

    // 6. Paid stays locked: paid on the order, or paid in the ledger.
    assert.equal(await page.evaluate(() => window.PoolShedUninvoice.uninvoice('SO-9903')), false);
    assert.match(await lastToast(), /payment against it/);
    await page.evaluate(() => window.__answers.push('Price'));
    assert.equal(await page.evaluate(() => window.PoolShedUninvoice.uninvoice('SO-9904')), false);
    assert.match(await lastToast(), /INV-00078 has a payment against it/);
    assert.equal(await page.evaluate(() => data.salesOrders.find(o => o.id === 'SO-9904').xeroRef), 'INV-00078', 'untouched');
    // A blank reason is refused.
    await page.evaluate(() => { const o = data.salesOrders.find(x => x.id === 'SO-9902'); o.xeroRef = 'INV-9902'; o.invoiceSource = 'Local'; o.tags.push('Invoiced'); window.__answers.push('  '); });
    assert.equal(await page.evaluate(() => window.PoolShedUninvoice.uninvoice('SO-9902')), false);
    assert.match(await lastToast(), /Give a reason/);

    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS un-invoice and delete: local reopen, ledger credit note, paid stays locked, delete leaves nothing behind');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
