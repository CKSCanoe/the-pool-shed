// v1.156 in a real browser (built app, sample data, no server): piano music chosen per quote in Quote Studio, a Play
// music button under the painting there and on the customer page, nothing playing until it is pressed, one painting at a
// time, quiet when scrolled away, and Stop music; How it works after a pause, the natural pool filters told step by step
// with cut-aways, and pool lights glowing the water at night inside the coping. Needs Chrome. Pass a folder as the first argument to save screenshots.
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
  await ctx.addInitScript(() => { const AC = window.AudioContext; window.__ctxs = []; window.AudioContext = function(){ const c = new AC(); window.__ctxs.push(c); return c; }; });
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
  const Q = () => page.evaluate(() => JSON.parse(JSON.stringify(window.PoolShedQuoteStudio.getQuote(window.__QA.quote))));
  const tab = async t => { await page.evaluate(t => { const b = [...document.querySelectorAll('[data-qs-tab]')].find(x => x.dataset.qsTab === t); if (b) b.click(); }, t); await page.waitForTimeout(500); };
  const click = async sel => { const ok = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel); await page.waitForTimeout(450); return ok; };

  const sound = p => p.evaluate(() => (window.__ctxs || []).map(c => c.state));
  const btn = (p, scope) => p.evaluate(s => { const b = document.querySelector(s + ' [data-life-action="music"]'); return b ? b.textContent + ':' + b.getAttribute('aria-pressed') : ''; }, scope);
  await tab('Pool Layout');
  await page.evaluate(() => document.querySelector('.qs-life').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300);
  check('Piano music is offered under Life in the painting', await page.evaluate(() => ['', 'calm', 'summer', 'evening'].every(v => document.querySelector('.qs-life [data-qs-scene="music"][data-qs-scene-value="' + v + '"]'))));
  check('Calm morning is chosen to start with', await page.evaluate(() => document.querySelector('.qs-life [data-qs-scene="music"][data-qs-scene-value="calm"]').getAttribute('aria-pressed') === 'true'));
  if (OUT) await page.locator('.qs-life').screenshot({ path: path.join(OUT, '1-music-choice.png') });
  await click('.qs-life [data-qs-scene="music"][data-qs-scene-value="summer"]');
  check('The choice is saved with the layout', (await Q()).poolLayout.scene.music === 'summer');
  check('The painting carries the tune', await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-life').getAttribute('data-life-music') === 'summer'));
  await page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  check('Play music sits under the preview', await btn(page, '#qsLayoutPainting') === 'Play music:false');
  check('Nothing plays until it is pressed', (await sound(page)).length === 0);
  await page.locator('#qsLayoutPainting [data-life-action="music"]').click(); await page.waitForTimeout(1500);
  check('Pressing it plays the piano', (await sound(page)).join() === 'running' && await btn(page, '#qsLayoutPainting') === 'Stop music:true', (await sound(page)).join());
  if (OUT) await page.locator('.qs-layout-painting').screenshot({ path: path.join(OUT, '2-studio-playing.png') });
  await click('.qs-life [data-qs-scene="music"][data-qs-scene-value="evening"]'); await page.waitForTimeout(600);
  check('Changing the tune while it plays carries on with the new one', (await sound(page)).join() === 'running' && await btn(page, '#qsLayoutPainting') === 'Stop music:true');
  await click('.qs-life [data-qs-scene="music"][data-qs-scene-value=""]'); await page.waitForTimeout(1800);
  check('No music removes the button and goes quiet', await btn(page, '#qsLayoutPainting') === '' && (await sound(page)).join() === 'suspended', (await sound(page)).join());
  await click('.qs-life [data-qs-scene="music"][data-qs-scene-value="calm"]'); await page.waitForTimeout(600);
  check('Choosing a tune again waits for Play music', await btn(page, '#qsLayoutPainting') === 'Play music:false' && (await sound(page)).join() === 'suspended', await btn(page, '#qsLayoutPainting'));
  // ===== How it works and the natural pool filters
  const paint = () => page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center', behavior: 'instant' })).then(() => page.waitForTimeout(400));
  const capsNow = () => page.evaluate(() => [...document.querySelectorAll('#qsLayoutPainting .life-caption')].filter(c => Number(getComputedStyle(c).opacity) > .5).map(c => [...c.querySelectorAll(':scope > text')].slice(1).map(t => t.textContent).join(' ')));
  await paint();
  await click('#qsLayoutPainting [data-life-action="play"]');
  check('The painting can be paused', await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-life').animationsPaused()));
  await click('#qsLayoutPainting [data-life-action="works"]'); await page.waitForTimeout(1200);
  const w1 = await page.evaluate(() => ({ paused: document.querySelector('#qsLayoutPainting svg.pc-life').animationsPaused(), mode: document.querySelector('#qsLayoutPainting svg.pc-life').getAttribute('data-life-mode'), play: document.querySelector('#qsLayoutPainting [data-life-action="play"]').textContent }));
  check('How it works plays from step 1 even after a pause', !w1.paused && w1.mode === 'works' && w1.play === 'Pause', JSON.stringify(w1));
  check('…and its first step is showing', (await capsNow()).length === 1, (await capsNow()).join(' | '));
  await click('#qsLayoutPainting [data-life-action="works"]');
  await click('[data-qs-kind="natural"]');
  check('Natural pools offer the swimming-pond filters', await page.evaluate(() => ['drumfilter', 'matfilter', 'uv', 'oxygenator', 'phosphate', 'sieve', 'pump'].every(t => document.querySelector('[data-qs-component="' + t + '"]'))));
  check('…named plainly', await page.evaluate(() => /layered mesh boards/.test(document.querySelector('[data-qs-component="matfilter"]').textContent) && /UV clarifier/.test(document.querySelector('[data-qs-component="uv"]').textContent)));
  for (const t of ['skimmer', 'pump', 'matfilter', 'uv']) await click('[data-qs-component="' + t + '"]');
  const types = (await Q()).poolLayout.components.map(c => c.type);
  check('Filters are added to the layout as options', ['matfilter', 'uv'].every(t => types.includes(t)), types.join(','));
  await paint(); await click('#qsLayoutPainting [data-life-action="works"]');
  const allCaps = await page.evaluate(() => [...document.querySelectorAll('#qsLayoutPainting .life-caption')].map(c => [...c.querySelectorAll(':scope > text')].slice(1).map(t => t.textContent).join(' ')));
  check('How it works tells the natural pool journey through the parts placed', allCaps.some(c => /mesh boards/.test(c)) && allCaps.some(c => /UV clarifier/.test(c)) && allCaps.findIndex(c => /mesh boards/.test(c)) < allCaps.findIndex(c => /UV clarifier/.test(c)), allCaps.join(' | '));
  check('Filters show a cut-away', await page.evaluate(() => document.querySelectorAll('#qsLayoutPainting .life-inset').length >= 2));
  if (OUT) { await page.evaluate(n => { const s = document.querySelector('#qsLayoutPainting svg.pc-life'), c = [...s.querySelectorAll('.life-caption')]; const i = c.findIndex(x => /mesh boards/.test(x.textContent)); s.pauseAnimations(); s.setCurrentTime((i + .5) / c.length * Math.max(20, Math.round(c.length * 4.5))); }); await page.waitForTimeout(300); await page.locator('.qs-layout-painting').screenshot({ path: path.join(OUT, '4-natural-how-it-works.png') }); await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-life').unpauseAnimations()); }
  await click('#qsLayoutPainting [data-life-action="works"]');
  // ===== Night: lights glow the water, inside the coping
  await click('[data-qs-component="light"]');
  await paint();
  const hasEve = await click('#qsLayoutPainting [data-life-action="evening"]');
  const night = await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-life'), d = s.querySelector('.life-dusk'), gl = s.querySelector('.life-pool-glow'); return { shown: d && d.getAttribute('display') === 'inline', clip: gl && gl.getAttribute('clip-path'), lamps: gl ? gl.querySelectorAll('circle').length : 0 }; });
  check('In the evening the lights glow the water, held inside the pool wall', hasEve && night.shown && /LPool/.test(night.clip || '') && night.lamps >= 1, JSON.stringify(night));
  if (OUT) await page.locator('.qs-layout-painting').screenshot({ path: path.join(OUT, '5-night-lights.png') });
  await click('#qsLayoutPainting [data-life-action="evening"]');
  await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); q.poolLayout.components = []; E.touch(q); });
  await click('[data-qs-kind="pool"]');
  // ===== Customer page
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const cp = await ctx.newPage(); const cperr = []; cp.on('pageerror', e => cperr.push(e.message));
  await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('#pcLayout .pc-life-stage[data-life-ready]'), null, { timeout: 20000 });
  // Bring the buttons into view as a person would, then press with the mouse
  const toButtons = () => cp.evaluate(() => document.querySelector('#pcLayout .pc-life-controls').scrollIntoView({ block: 'center', behavior: 'instant' })).then(() => cp.waitForTimeout(1200));
  const press = async () => { const bb = await cp.locator('#pcLayout [data-life-action="music"]').boundingBox(); await cp.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
  await toButtons();
  check('The customer sees Play music under their painting', await btn(cp, '#pcLayout') === 'Play music:false');
  check('Nothing plays when the page opens', (await sound(cp)).length === 0);
  await press(); await cp.waitForTimeout(1500);
  check('The customer can play it', (await sound(cp)).join() === 'running' && await btn(cp, '#pcLayout') === 'Stop music:true', (await sound(cp)).join());
  check('The pressed button stands out', await cp.evaluate(() => { const b = document.querySelector('#pcLayout [data-life-action="music"]'), c = getComputedStyle(b); return c.backgroundColor !== getComputedStyle(document.querySelector('#pcLayout [data-life-action="works"]')).backgroundColor; }));
  if (OUT) await cp.locator('#pcLayout .pc-life-wrap').screenshot({ path: path.join(OUT, '3-customer-playing.png') });
  await cp.evaluate(() => window.scrollTo(0, 0)); await cp.waitForTimeout(1800);
  check('It goes quiet when scrolled past', (await sound(cp)).join() === 'suspended', (await sound(cp)).join());
  await toButtons();
  check('…and plays again when back', (await sound(cp)).join() === 'running');
  const y0 = await cp.evaluate(() => scrollY); await press(); await cp.waitForTimeout(1800);
  const y1 = await cp.evaluate(() => scrollY); check('Pressing the button leaves the page where it is', Math.abs(y1 - y0) < 2, y0 + ' -> ' + y1);
  check('Stop music stops it', (await sound(cp)).join() === 'suspended' && await btn(cp, '#pcLayout') === 'Play music:false');
  check('No errors on the customer page', !cperr.length, cperr.join(' | '));
  await cp.close();
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.156 piano music, how it works and night lights in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
