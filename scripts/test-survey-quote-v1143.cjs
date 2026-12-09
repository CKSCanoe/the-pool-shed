// v1.143: the real built app (sample data, no server) turns a domestic site survey into a draft quote through the
// Quote Studio, opens it, and starts a domestic survey from the customer profile. Run after npm run build (needs Chrome).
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
  const errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_NAME_NOT_RESOLVED|supabase|Supabase|Speech|bad HTTP response code \(404\) was received when fetching the script/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && typeof showApp === 'function', null, { timeout: 20000 });
    await page.evaluate(() => {
      data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
      data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool', email: 'sample@example.invalid', addresses: { primary: { line1: '1 Sample Lane', city: 'Exampletown', postcode: 'AB1 2CD' } } });
      data.poolAudits = (data.poolAudits || []).concat([{ id: 'SV-QA', kind: 'domestic', customerId: 'C-QA', status: 'draft', createdAt: '2026-12-09T09:00:00Z', updatedAt: '2026-12-09T09:00:00Z',
        metadata: { 'site-name': 'Sample Garden Pool', 'visit-date': '2026-12-09' }, responses: {}, assets: [], upgrades: [], actions: {},
        domestic: { project: { type: 'refurb' }, pool: { shape: 'rectangle', profile: 'slope', length: '10', width: '5', shallowDepth: '1', deepDepth: '2' } } }]);
      render();
    });

    // Customer address reaches the survey.
    const customer = await page.evaluate(() => window.__POOL_SHED_AUDIT_BRIDGE__.getCustomers().find(c => c.id === 'C-QA'));
    assert.equal(customer.address, '1 Sample Lane, Exampletown, AB1 2CD');

    // Survey → draft quote with the layout and the works as lines to price.
    const plan = { layout: { shape: 'hopper', length: 10, width: 5, shallowDepth: 1, deepDepth: 2, shallowLength: 3, slopeLength: 3, notes: 'From site survey: 50 m² surface.' },
      lines: [{ title: 'New liner', description: 'Blue 0.75 mm' }, { title: 'Heat pump', description: '' }, { title: '', description: 'dropped' }] };
    const result = await page.evaluate(p => window.__POOL_SHED_AUDIT_BRIDGE__.createQuoteFromSurvey({ id: 'SV-QA', customerId: 'C-QA' }, p), plan);
    assert.equal(result.lines, 2);
    const quote = await page.evaluate(id => JSON.parse(JSON.stringify(data.quotes.find(q => q.id === id))), result.id);
    assert.equal(quote.customerId, 'C-QA');
    assert.equal(quote.status, 'Draft');
    assert.equal(quote.projectName, 'Sample Garden Pool · Pool Refurbishment');
    assert.equal(quote.poolLayout.shape, 'hopper');
    assert.equal(quote.poolLayout.length, 10);
    assert.equal(quote.sourceSurvey.auditId, 'SV-QA');
    assert.equal(quote.sections[0].title, 'Scope of works');
    assert.deepEqual(quote.sections[0].options.map(o => [o.title, o.description, o.unitPrice, o.selected]), [['New liner', 'Blue 0.75 mm', 0, true], ['Heat pump', '', 0, true]]);
    // A second request returns the same quote instead of making another once the survey has it.
    await page.evaluate(id => { data.poolAudits.find(a => a.id === 'SV-QA').domestic.quoteId = id; }, result.id);
    const again = await page.evaluate(() => window.__POOL_SHED_AUDIT_BRIDGE__.createQuoteFromSurvey({ id: 'SV-QA', customerId: 'C-QA' }, { lines: [] }));
    assert.equal(again.id, result.id); assert.equal(again.existing, true);
    // A commercial audit cannot make a quote.
    await assert.rejects(page.evaluate(() => { data.poolAudits.push({ id: 'AU-QA', customerId: 'C-QA', metadata: {} }); return window.__POOL_SHED_AUDIT_BRIDGE__.createQuoteFromSurvey({ id: 'AU-QA', customerId: 'C-QA' }, { lines: [] }); }), /Save the site survey/);

    // Open it in Quotes.
    await page.evaluate(id => window.__POOL_SHED_AUDIT_BRIDGE__.openQuote(id), result.id);
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => active), 'quotes');
    assert.match(await page.textContent('#screen-quotes'), /Sample Garden Pool · Pool Refurbishment/);
    await page.screenshot({ path: path.resolve('qa-browser/domestic-survey/quote-from-survey.png') }).catch(() => {});

    // Customer profile: both start buttons; the survey button opens the studio as a domestic survey.
    await page.evaluate(() => { selectedCrmCustomerId = 'C-QA'; activeSubPage.crm = 'All Customers'; active = 'crm'; render(); document.querySelector('#screen-crm [data-crm-profile-tab="audits"]')?.click(); });
    const panel = await page.textContent('[data-crm-profile-page="audits"]');
    assert.match(panel, /Pool audits and site surveys/);
    assert.match(panel, /Domestic site survey · Refurbishment · Quote /);
    await page.click('[data-new-pool-survey="C-QA"]');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => active), 'audits');
    assert.match(await page.getAttribute('iframe[data-commercial-audits]', 'src'), /customer=C-QA&audit=?&?.*new=.+&kind=domestic|customer=C-QA&new=.+&kind=domestic/);
    const frame = await (await page.waitForSelector('iframe[data-commercial-audits]')).contentFrame();
    await frame.waitForSelector('.ds-survey', { timeout: 30000 });
    assert.match(await frame.inputValue('#ds-project input[placeholder^="Customer address"]'), /1 Sample Lane/);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS survey to quote: real Quote Studio draft with layout and lines, no duplicates, opens in Quotes; customer profile starts a domestic survey');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
