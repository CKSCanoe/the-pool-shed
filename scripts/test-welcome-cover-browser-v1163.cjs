// v1.163 the proposal's welcome cover sized to the screen, in a real browser (built app, sample data, no server): on a
// laptop it takes about half the screen, the project details are clear of the project bar and the next section shows;
// on a phone and a big screen it stays a sensible size, and the headline is never oversized. Needs Chrome.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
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
  page.on('dialog', d => d.accept());
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 200) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudioWorkspace && window.PoolShedQuoteStarters, null, { timeout: 20000 });
  await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio;
    const q = E.fromTemplate('QTPL-STARTER-POOL-BUILD', { customerId: 'C-QA', projectName: 'Sample family pool', workflow: 'project' });
    let p = 1500; q.sections.forEach(s => s.options.forEach(o => { if (s.rule !== 'locked') { o.unitPrice = p; p += 700; } }));
    q.poolLayout = Object.assign({}, q.poolLayout || {}, { shape: 'rectangle', length: 10, width: 4, components: [] });
    E.touch(q); window.__QA = { quote: q.id };
    active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(q.id);
  });
  await page.waitForFunction(() => !document.getElementById('psBootScreen'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const measure = async (w, h) => { const cp = await ctx.newPage(); await cp.setViewportSize({ width: w, height: h }); cp.on('pageerror', e => errs.push(e.message)); await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' }); await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 }); await cp.waitForTimeout(1200);
    const m = await cp.evaluate(() => { const hero = document.querySelector('.pc-hero').getBoundingClientRect(), meta = document.querySelector('.pc-hero-meta').getBoundingClientRect(), bar = document.querySelector('.pc-project-bar').getBoundingClientRect(), h1 = parseFloat(getComputedStyle(document.querySelector('.pc-hero h1')).fontSize), copy = document.querySelector('.pc-hero-copy').getBoundingClientRect(); return { hero: hero.height, bottom: hero.bottom, metaBottom: meta.bottom, barTop: bar.top, h1, copyTop: copy.top, heroTop: hero.top, vh: innerHeight }; });
    if (OUT) await cp.screenshot({ path: path.join(OUT, w + 'x' + h + '.png') }); await cp.close(); return m; };
  const lap = await measure(1366, 768);
  check('Laptop: the cover takes about half the screen, not all of it', lap.hero <= lap.vh * .56 && lap.hero >= 300, Math.round(lap.hero) + ' of ' + lap.vh);
  check('Laptop: the project details are clear of the project bar', lap.metaBottom < lap.barTop - 8, Math.round(lap.metaBottom) + ' vs bar ' + Math.round(lap.barTop));
  check('Laptop: the next section shows below the cover', lap.bottom < lap.barTop - 100, Math.round(lap.bottom));
  check('Laptop: the headline is a sensible size', lap.h1 >= 34 && lap.h1 <= 54, lap.h1);
  const big = await measure(1920, 1080);
  check('Big screen: still no taller than 520 px, headline at most 54 px', big.hero <= 521 && big.h1 <= 54, Math.round(big.hero) + ' / ' + big.h1);
  const phone = await measure(390, 844);
  check('Phone: the cover fits in half the screen, headline 32 px', phone.hero <= phone.vh * .5 && phone.h1 === 32, Math.round(phone.hero) + ' / ' + phone.h1);
  check('Phone: the project details are clear of the project bar', phone.metaBottom < phone.barTop - 8);
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.163 welcome cover sized to the screen, in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
