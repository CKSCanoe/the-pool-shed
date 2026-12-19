// v1.177: Price every choice in the real built app (sample data, no server). A quote from the cover template opens on
// Pricing & payments with no "Margin is fine" before anything is priced; groups that need prices are open; typing a price
// and a cost and saving once changes only those, updates the totals and records it; Undo reverses it. Needs Chrome.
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
    let p = path.resolve(DIST, raw === '/' ? 'index.html' : raw === '/proposal' ? 'proposal.html' : raw.slice(1));
    if (!p.startsWith(DIST)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(p) && !path.extname(p)) p = path.join(DIST, 'index.html');
    try { res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream'); res.end(fs.readFileSync(p)); } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
(async () => {
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const app = await ctx.newPage(); const errors = []; app.on('pageerror', e => errors.push(e.message));
    await app.addInitScript(() => { window.__toasts = []; });
    await app.goto(url, { waitUntil: 'load' });
    await app.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && window.PoolShedQuoteStudioWorkspace, null, { timeout: 20000 });
    await app.evaluate(() => { data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp(); data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool' }); active = 'quotes'; render(); window.PoolShedQuoteStudioWorkspace.newQuoteForCustomer('C-QA'); });
    await app.waitForSelector('#qsCreateForm', { timeout: 10000 });
    await app.selectOption('#qsCreateForm select[name="templateId"]', 'QTPL-STARTER-BAG-LINER');
    await app.fill('#qsCreateForm input[name="projectName"]', 'Sample priced relining');
    await app.click('#qsCreateForm button[type="submit"]'); await app.waitForTimeout(600);
    await app.evaluate(() => [...document.querySelectorAll('[data-qs-tab]')].find(b => b.dataset.qsTab === 'Commercial' && b.offsetParent).click());
    await app.waitForSelector('#qsPriceAllForm');
    const before = await app.evaluate(() => ({ health: document.querySelector('.qs-commercial-health strong').textContent, fine: document.body.innerText.includes('Margin is fine'), open: [...document.querySelectorAll('#qsPriceAllForm details[open] summary b')].map(b => b.textContent), closed: [...document.querySelectorAll('#qsPriceAllForm details:not([open]) summary b')].map(b => b.textContent) }));
    assert.equal(before.health, 'No prices yet'); assert.equal(before.fine, false, 'no "Margin is fine" at £0');
    assert.ok(before.open.includes('Finishing touches'), 'a group needing prices is open'); assert.ok(before.closed.includes('Your liner design'), 'colour choices stay folded');
    // Price the included preparation work (a chosen item) and its cost, plus one optional extra.
    const ids = await app.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.listQuotes().find(x => x.projectName === 'Sample priced relining'); const prep = q.sections.find(s => s.title === 'Preparing your pool').options[0], extra = q.sections.find(s => s.title === 'Finishing touches').options[0]; return { q: q.id, prep: prep.id, extra: extra.id, extraPrice: extra.unitPrice }; });
    await app.evaluate(() => document.querySelectorAll('#qsPriceAllForm details').forEach(d => d.open = true));
    await app.fill('#qsPriceAllForm [name="p_' + ids.prep + '"]', '1200');
    await app.fill('#qsPriceAllForm [name="c_' + ids.prep + '"]', '700');
    await app.fill('#qsPriceAllForm [name="p_' + ids.extra + '"]', '350');
    await app.click('#qsPriceAllForm button[type="submit"]'); await app.waitForTimeout(500);
    const after = await app.evaluate(ids => { const E = window.PoolShedQuoteStudio, q = E.getQuote(ids.q), all = q.sections.flatMap(s => s.options); const prep = all.find(o => o.id === ids.prep), extra = all.find(o => o.id === ids.extra); return { prep: [prep.unitPrice, prep.costSnapshot], extra: extra.unitPrice, others: all.filter(o => o.id !== ids.prep && o.id !== ids.extra).every(o => !(o.unitPrice > 0)), net: E.totals(q).net, audit: (q.audit || q.auditTrail || []).some(a => a.action === 'prices_updated' || a.type === 'prices_updated' || a.event === 'prices_updated'), health: document.querySelector('.qs-commercial-health strong').textContent }; }, ids);
    assert.deepEqual(after.prep, [1200, 700]); assert.equal(after.extra, 350); assert.ok(after.others, 'nothing else changed');
    assert.equal(after.net, 1200, 'the chosen item counts; the optional extra is not chosen'); assert.ok(after.audit, 'saving prices is recorded');
    assert.notEqual(after.health, 'No prices yet');
    if (process.argv[2]) await app.locator('#qsPriceAllForm').screenshot({ path: process.argv[2] + '/v1177-price-every-choice.png' });
    // Undo reverses it.
    await app.evaluate(id => window.PoolShedQuoteStudio.undo(id), ids.q);
    const undone = await app.evaluate(ids => { const q = window.PoolShedQuoteStudio.getQuote(ids.q); return q.sections.flatMap(s => s.options).find(o => o.id === ids.prep).unitPrice; }, ids);
    assert.equal(undone, 0, 'Undo reverses the save');
    assert.deepEqual(errors, []);
    console.log('PASS v1.177 price every choice in the browser: honest margin wording, open groups that need prices, one save, totals and record updated');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
