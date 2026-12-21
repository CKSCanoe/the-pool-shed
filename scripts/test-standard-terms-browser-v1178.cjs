// v1.178: a full contract saved through the real Quote Studio settings form (sample data, no server). About 60,000
// invented characters are typed into "Your standard terms" and saved; all of it is kept (the old limit was 20,000), a
// new quote's terms page gets all of it, and the customer page shows it as a document with clause headings. Needs Chrome.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const SHOTS = process.argv[2];

function sampleTerms() {
  const out = ['Sample Company – Sample Conditions', 'Version 1.0', '', 'These sample conditions are invented for testing.', '']; let n = 1;
  while (out.join('\n').length < 60000) { out.push(n + '. Sample Heading Number ' + n); for (let i = 1; i <= 6; i++) out.push(n + '.' + i + ' The sample party shall do sample thing ' + i + ' within 14 days of the sample date.'); out.push('(a) A sample list item;', '(b) Another sample list item.', ''); n++; }
  out.push('APPENDIX – SAMPLE PERIODS', 'Part A - Sample Part', '1. Sample item: 2 years.', 'Exclusions', '(a) Sample exclusion.');
  return { text: out.join('\n'), clauses: n - 1 };
}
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
  const { text: LONG, clauses } = sampleTerms();
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const app = await ctx.newPage(); const errors = []; app.on('pageerror', e => errors.push('app: ' + e.message));
    await app.goto(url, { waitUntil: 'load' });
    await app.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && window.PoolShedQuoteStudioWorkspace, null, { timeout: 20000 });
    await app.evaluate(() => { data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp(); data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool' }); active = 'quotes'; activeSubPage.quotes = 'Settings'; render(); });
    await app.waitForSelector('#qsSettingsForm textarea[name="standardTerms"]', { timeout: 10000 });
    // Type the whole contract into the settings box and save, as the owner would.
    await app.fill('#qsSettingsForm textarea[name="standardTerms"]', LONG);
    await app.click('#qsSettingsForm button[type="submit"]'); await app.waitForTimeout(600);
    const saved = await app.evaluate(() => window.PoolShedQuoteStudio.settings().standardTerms);
    assert.equal(saved.length, LONG.length, 'the whole contract is kept (' + saved.length + ' of ' + LONG.length + ')');
    assert.equal(saved, LONG);
    await app.evaluate(() => { activeSubPage.quotes = 'Settings'; render(); });
    await app.waitForSelector('#qsSettingsForm textarea[name="standardTerms"]');
    assert.equal((await app.inputValue('#qsSettingsForm textarea[name="standardTerms"]')).length, LONG.length, 'the settings box shows all of it again');
    // A new quote from a template gets all of it.
    await app.evaluate(() => { activeSubPage.quotes = 'Quotes'; window.PoolShedQuoteStudioWorkspace.newQuoteForCustomer('C-QA'); });
    await app.waitForSelector('#qsCreateForm', { timeout: 10000 });
    await app.selectOption('#qsCreateForm select[name="templateId"]', 'QTPL-STARTER-BAG-LINER');
    await app.fill('#qsCreateForm input[name="projectName"]', 'Sample relining with terms');
    await app.click('#qsCreateForm button[type="submit"]'); await app.waitForTimeout(800);
    const made = await app.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.listQuotes().find(x => x.projectName === 'Sample relining with terms');
      return { body: q.pages.find(p => p.type === 'terms').settings.body, warn: E.validate(q).warnings.filter(w => /^Terms:/.test(w)), preview: E.savePreview(q) }; });
    assert.equal(made.body, LONG.trim(), 'the new quote has the whole contract'); assert.deepEqual(made.warn, [], 'no placeholder warning');
    // The customer page reads it as a document.
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push('customer: ' + e.message));
    await page.goto(url + 'proposal.html?preview=' + made.preview, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    await page.waitForSelector('.pc-terms .pc-terms-body');
    const view = await page.evaluate(() => { const b = document.querySelector('.pc-terms-body'), h = b.querySelector('h3'), p = b.querySelector('p'), cs = e => getComputedStyle(e);
      return { heads: b.querySelectorAll('h3').length, first: h.textContent, hSize: parseFloat(cs(h).fontSize), hWeight: Number(cs(h).fontWeight), pSize: parseFloat(cs(p).fontSize), pre: cs(p).whiteSpace, text: b.innerText.length, editable: !!b.querySelector('[contenteditable]') }; });
    assert.equal(view.heads, clauses + 3, 'every clause heading, the appendix, its part and Exclusions are headings');
    assert.equal(view.first, '1. Sample Heading Number 1');
    assert.ok(view.hSize >= 15 && view.hWeight >= 700, 'headings stand out'); assert.ok(view.pSize >= 12, 'text at least 12px'); assert.equal(view.pre, 'pre-line', 'line breaks kept');
    assert.ok(view.text > LONG.length * 0.95, 'all the text is on the page'); assert.equal(view.editable, false);
    if (SHOTS) { await page.locator('.pc-terms').scrollIntoViewIfNeeded(); await page.screenshot({ path: SHOTS + '/v1178-terms.png' }); }
    assert.deepEqual(errors, []);
    console.log('PASS v1.178 standard terms in the browser: ' + LONG.length.toLocaleString('en-GB') + ' characters saved through settings, kept whole on a new quote, shown with ' + view.heads + ' headings');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
