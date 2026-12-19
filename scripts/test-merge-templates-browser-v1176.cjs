// v1.176: one quote from several templates in the real built app (sample data, no server). Staff tick a second template on
// the new quote form; the quote is made from both; the customer page opens each part with its name and its choices, ticked
// as decided, each linking to its group, and a change of choice updates the header. One template: no part headers. Needs Chrome.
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
const SHOTS = process.argv[2];
(async () => {
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const app = await ctx.newPage(); const errors = []; app.on('pageerror', e => errors.push('app: ' + e.message));
    await app.goto(url, { waitUntil: 'load' });
    await app.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && window.PoolShedQuoteStudioWorkspace, null, { timeout: 20000 });
    await app.evaluate(() => { data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp(); data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool' }); active = 'quotes'; render(); window.PoolShedQuoteStudioWorkspace.newQuoteForCustomer('C-QA'); });
    await app.waitForSelector('#qsCreateForm', { timeout: 10000 });
    // The form: the picker lists the starter templates, with a real tick box beside each.
    const boxes = await app.locator('#qsCreateForm input[name="addTemplate"]').count();
    assert.ok(boxes >= 5, 'every starter can be added');
    const box = await app.locator('#qsCreateForm input[name="addTemplate"]').first().boundingBox();
    assert.ok(box.width <= 24 && box.height <= 24, 'tick boxes are tick-box sized');
    await app.selectOption('#qsCreateForm select[name="templateId"]', 'QTPL-STARTER-BAG-LINER');
    await app.fill('#qsCreateForm input[name="projectName"]', 'Sample relining and cover');
    await app.check('#qsCreateForm input[name="addTemplate"][value="QTPL-STARTER-POOL-COVER"]');
    if (SHOTS) await app.locator('#qsCreateForm .qs-template-mix').screenshot({ path: SHOTS + '/v1176-form.png' });
    await app.click('#qsCreateForm button[type="submit"]'); await app.waitForTimeout(800);
    const made = await app.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.listQuotes().find(x => x.projectName === 'Sample relining and cover');
      q.sections.forEach(s => s.options.forEach(o => { if (s.rule !== 'locked' && !s.pricedBelow) o.unitPrice = 500; })); E.touch(q);
      return { ids: q.templateIds, parts: [...new Set(q.sections.map(s => s.part))], preview: E.savePreview(E.getQuote(q.id)), single: E.savePreview(E.fromTemplates(['QTPL-STARTER-BAG-LINER'], { customerId: 'C-QA', projectName: 'Sample relining', workflow: 'project' })) }; });
    assert.deepEqual(made.ids, ['QTPL-STARTER-BAG-LINER', 'QTPL-STARTER-POOL-COVER']);
    assert.deepEqual(made.parts, ['Bag liner replacement', 'Automatic pool cover']);
    // The customer page
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push('customer: ' + e.message));
    await page.goto(url + 'proposal.html?preview=' + made.preview, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    await page.waitForSelector('.pc-part');
    const head = await page.evaluate(() => [...document.querySelectorAll('.pc-part')].map(p => ({ count: p.querySelector('.pc-part-count').textContent, name: p.querySelector('h2').textContent, steps: [...p.querySelectorAll('.pc-part-steps a')].map(a => ({ href: a.getAttribute('href'), done: a.parentElement.classList.contains('done') })) })));
    assert.equal(head.length, 2);
    assert.deepEqual(head.map(h => h.count), ['Part 1 of 2', 'Part 2 of 2']);
    assert.deepEqual(head.map(h => h.name), ['Bag liner replacement', 'Automatic pool cover']);
    for (const h of head) for (const s of h.steps) assert.ok(await page.locator(s.href).count() === 1, s.href + ' leads to its group');
    const hero = await page.locator('.pc-hero h1').first().textContent(); assert.match(hero, /Everything for your pool, in one proposal/);
    const colour = await page.evaluate(() => { const p = document.querySelector('.pc-part'), a = getComputedStyle(p).backgroundColor, b = getComputedStyle(p.querySelector('h2')).color; return [a, b]; });
    assert.notEqual(colour[0], colour[1], 'the part name reads against its background');
    if (SHOTS) { await page.locator('.pc-part').first().screenshot({ path: SHOTS + '/v1176-part1.png' }); }
    // The cards follow the customer's choices: clear an optional extra and pick one, and its card ticks.
    const optional = head[0].steps.find(s => !s.done);
    if (optional) {
      const id = optional.href.slice(1);
      await page.locator('#' + id + ' .pc-select').first().click(); await page.waitForTimeout(400);
      const nowDone = await page.evaluate(h => document.querySelector('.pc-part-steps a[href="' + h + '"]').parentElement.classList.contains('done'), optional.href);
      assert.ok(nowDone, 'choosing ticks its card');
    }
    // One template: the page is as before, with no part headers.
    await page.goto(url + 'proposal.html?preview=' + made.single, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    await page.waitForSelector('section[id^="pcSection-"]');
    assert.equal(await page.locator('.pc-part').count(), 0);
    // Phone width: the part header stacks and fits.
    await page.goto(url + 'proposal.html?preview=' + made.preview, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    const fits = await page.evaluate(() => { const p = document.querySelector('.pc-part'); return p.scrollWidth <= p.clientWidth + 1; });
    assert.ok(fits, 'no sideways scroll on a phone');
    assert.deepEqual(errors, []);
    console.log('PASS v1.176 merged templates in the browser: form, 2 parts with linked choice cards, single-template page unchanged, phone width');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
