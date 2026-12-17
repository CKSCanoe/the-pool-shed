// v1.170 Delete a quote, in a real browser (built app, sample data, no server). Delete from the quote list and from an
// open quote's header, with a reason; accepted quotes offer no delete; Deleted quotes lists them with restore and
// delete for good; the quote leaves the customer's page too; a sent quote can't be deleted offline.
// Needs Chrome. Pass a folder as the first argument to save screenshots there.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.jpg': 'image/jpeg', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
const OUT = process.argv[2] || '';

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
let server, browser;
(async () => {
  server = await serve(); const url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errs = [], results = [];
  page.on('pageerror', e => errs.push(e.message));
  let dialogs = 0; page.on('dialog', d => { dialogs++; d.accept(); });
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 240) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  const shot = async name => { if (OUT) await page.screenshot({ path: path.join(OUT, name + '.png') }); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudioWorkspace && window.PoolShedQuoteStudio, null, { timeout: 20000 });
  const ids = await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); data.quotes = []; isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio, mk = n => E.createQuote({ customerId: 'C-QA', projectName: n, workflow: 'quick' });
    const draft = mk('Sample draft by mistake'), keep = mk('Sample kept'), sent = mk('Sample sent'), acc = mk('Sample accepted');
    sent.deliveries.push({ id: 'DEL-QA', version: 1, publicationId: '11111111-1111-4111-8111-111111111111', status: 'Published · Link ready' }); sent.status = 'Sent';
    acc.acceptance = { at: '2026-12-01' }; acc.status = 'Accepted';
    active = 'quotes'; activeSubPage.quotes = 'Quotes'; render();
    return { draft: draft.id, keep: keep.id, sent: sent.id, acc: acc.id };
  });
  await wait(300);
  const rowDelete = id => page.locator(`[data-qs-action="delete-quote"][data-quote-id="${id}"]`);
  check('Each quote row has Delete; an accepted quote has none', await rowDelete(ids.draft).count() === 1 && await rowDelete(ids.sent).count() === 1 && await rowDelete(ids.acc).count() === 0);
  check('Deleted quotes button in the list toolbar', await page.locator('[data-qs-action="show-deleted"]').innerText() === 'Deleted quotes');

  // Delete a draft from the list, with a reason.
  await rowDelete(ids.draft).click(); await wait(200);
  const dlg = page.locator('.qs-delete-modal');
  check('Confirm dialog names the quote, customer and says 30 days', await dlg.count() === 1 && /Delete Q-\d{4}-\d{4}\?/.test(await dlg.locator('#qsDeleteTitle').innerText()) && /Sample Garden/.test(await dlg.innerText()) && /30 days/.test(await dlg.innerText()), await dlg.innerText().catch(() => ''));
  check('A draft gives no warning about a customer link', !/has been sent/.test(await dlg.innerText()));
  check('The reason box has focus', await page.evaluate(() => document.activeElement?.name === 'reason'));
  await shot('1-delete-dialog');
  await page.locator('#qsDeleteForm button[data-qs-action="close-delete"]').click(); await wait(150);
  check('Cancel closes it and keeps the quote', await dlg.count() === 0 && await page.evaluate(id => !!window.PoolShedQuoteStudio.getQuote(id), ids.draft));
  await rowDelete(ids.draft).click(); await wait(150);
  await page.fill('#qsDeleteForm textarea[name="reason"]', 'Made for the wrong customer');
  await page.click('#qsDeleteForm button[type="submit"]'); await wait(300);
  check('Deleted: off the list and off every page', await page.evaluate(id => !data.quotes.some(q => q.id === id) && !document.querySelector('#screen-quotes').innerText.includes(id), ids.draft));
  check('Toolbar counts it', await page.locator('[data-qs-action="show-deleted"]').innerText() === 'Deleted quotes (1)');

  // A sent quote while offline: refused inside the dialog, nothing deleted.
  await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); window.__POOL_SHED_AUTH_TOKEN__ = async () => 'sample-token'; });
  await rowDelete(ids.sent).click(); await wait(150);
  check('A sent quote warns the customer link will be switched off', /has been sent/.test(await dlg.innerText()) && /withdrawn/.test(await dlg.innerText()));
  await page.click('#qsDeleteForm button[type="submit"]'); await wait(300);
  check('Offline: refused in the dialog and kept', /Connect to the internet/.test(await dlg.innerText()) && await page.evaluate(id => !!window.PoolShedQuoteStudio.getQuote(id), ids.sent));
  await shot('2-sent-offline');
  await page.locator('#qsDeleteForm button[data-qs-action="close-delete"]').click(); await wait(150);

  // From an open quote: quotes open in the Design view, where Delete is last in the Quote steps menu; the classic tabs
  // have it in the header. An accepted quote's Delete is disabled with the reason.
  await page.evaluate(id => window.PoolShedQuoteStudioWorkspace.openQuote(id), ids.acc); await wait(400);
  const menuAcc = page.locator('.be-menu-list [data-qs-action="delete-quote"]');
  check('Accepted quote: Delete in the Design menu is disabled and says why', await menuAcc.count() === 1 && await menuAcc.isDisabled() && /accepted this quote/.test(await menuAcc.getAttribute('title')));
  await page.click('.be-menu summary'); await page.click('.be-menu-list [data-qs-tab="Options & Packages"]'); await wait(400);
  const headAcc = page.locator('.qs-commanddeck-actions [data-qs-action="delete-quote"]');
  check('Accepted quote: header Delete in the tabs is disabled too', await headAcc.count() === 1 && await headAcc.isDisabled());
  await page.evaluate(id => window.PoolShedQuoteStudioWorkspace.openQuote(id), ids.keep); await wait(400);
  await page.click('.be-menu summary'); await wait(150); await shot('3-design-menu');
  await page.click('.be-menu-list [data-qs-action="delete-quote"]'); await wait(200);
  check('Delete this quote… opens the same dialog over the Design view', await dlg.count() === 1);
  await page.click('#qsDeleteForm button[type="submit"]'); await wait(300);
  check('Deleting the open quote goes back to the list', await page.locator('.be-root').count() === 0 && await page.locator('[data-qs-action="show-deleted"]').innerText() === 'Deleted quotes (2)');
  await shot('4-list-after');

  // Deleted quotes: restore one, delete the other for good.
  await page.click('[data-qs-action="show-deleted"]'); await wait(200);
  const bin = await page.locator('#screen-quotes').innerText();
  check('Deleted quotes lists both, with the reason and who', bin.includes(ids.draft) && bin.includes(ids.keep) && bin.includes('Made for the wrong customer') && /Removed for good/i.test(bin), bin.slice(0, 200));
  await shot('5-deleted-quotes');
  await page.click(`[data-qs-action="restore-quote"][data-quote-id="${ids.keep}"]`); await wait(200);
  check('Restore puts it back', await page.evaluate(id => !!window.PoolShedQuoteStudio.getQuote(id), ids.keep) && !(await page.locator('#screen-quotes').innerText()).includes(ids.keep));
  await page.click(`[data-qs-action="purge-quote"][data-quote-id="${ids.draft}"]`); await wait(200);
  check('Delete for good asks first, then empties the list', dialogs === 1 && /No deleted quotes/.test(await page.locator('#screen-quotes').innerText()));
  await page.click('[data-qs-action="hide-deleted"]'); await wait(200);
  const n = await page.evaluate(() => window.PoolShedQuoteStudio.createQuote({ customerId: 'C-QA', projectName: 'Sample next', workflow: 'quick' }).id);
  check('The next quote gets a new number, never a deleted one', +n.slice(-4) === 5, n);
  check('No page errors', errs.length === 0, errs.join(' | '));

  const failed = results.filter(r => !r.ok);
  console.log(failed.length ? `FAIL ${failed.length} of ${results.length}` : `PASS v1.170 delete a quote, in the browser: ${results.length} checks`);
  process.exitCode = failed.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { try { await browser?.close(); } catch {} server?.close(); });
