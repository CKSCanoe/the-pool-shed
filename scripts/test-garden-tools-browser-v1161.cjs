// v1.161 garden plan tools in a real browser (built app, sample data, no server): a measuring tape that reads metres and
// snaps to edges, guides that line things up while dragging (Alt to place freely), and "same size as" for items, with
// Undo. Needs Chrome. Pass a folder as the first argument to save screenshots there.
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
  const Q = () => page.evaluate(() => JSON.parse(JSON.stringify(window.PoolShedQuoteStudio.getQuote(window.__QA.quote))));
  const tab = async t => { await page.evaluate(t => { const b = [...document.querySelectorAll('[data-qs-tab]')].find(x => x.dataset.qsTab === t); if (b) b.click(); }, t); await page.waitForTimeout(500); };
  const click = async sel => { const ok = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel); await page.waitForTimeout(450); return ok; };




  const site = () => page.evaluate(() => JSON.parse(JSON.stringify(window.PoolShedQuoteStudio.getQuote(window.__QA.quote).poolLayout)));
  await tab('Pool Layout');
  await page.evaluate(() => document.querySelector('[data-qs-action="site-start"]').click()); await page.waitForTimeout(500);
  const l0 = await site(); const st0 = l0.site;
  check('A garden plan with items to work with', st0 && st0.items.length >= 2, st0 && st0.items.map(i => i.type + ' ' + i.w + 'x' + i.h).join(', '));
  await page.evaluate(() => document.getElementById('qsSite').scrollIntoView({ block: 'center' })); await page.waitForTimeout(250);
  // screen position of a garden point in metres
  const scr = (x, y) => page.evaluate(([x, y]) => { const svg = document.querySelector('.qs-site-svg'), m = svg.getScreenCTM(), p = svg.createSVGPoint(); p.x = x; p.y = y; const r = p.matrixTransform(m); return [r.x, r.y]; }, [x, y]);
  const dragM = async (a, b, opts) => { const A = await scr(a[0], a[1]), B = await scr(b[0], b[1]); if (opts && opts.alt) await page.keyboard.down('Alt'); if (opts && opts.shift) await page.keyboard.down('Shift'); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(A[0] + (B[0] - A[0]) * i / 8, A[1] + (B[1] - A[1]) * i / 8); if (opts && opts.during) await opts.during(); await page.mouse.up(); if (opts && opts.alt) await page.keyboard.up('Alt'); if (opts && opts.shift) await page.keyboard.up('Shift'); await page.waitForTimeout(450); };

  // 1. The measuring tape
  await click('[data-qs-action="site-measure"]');
  check('Measure turns on, with a tip', await page.evaluate(() => document.querySelector('.qs-site-svg').classList.contains('measuring') && /Drag across the plan to measure/.test(document.querySelector('.qs-site-zoom').textContent) && document.querySelector('[data-qs-action="site-measure"]').getAttribute('aria-pressed') === 'true'));
  const L = Number(l0.length), px = st0.px, py = st0.py, W = Number(l0.width);
  await dragM([px + .12, py + W / 2], [px + L - .1, py + W / 2 + .06]);
  let lab = await page.evaluate(() => { const t = document.querySelector('.qs-site-tape-label'); return t ? t.textContent : ''; });
  check('Dragging across the pool measures its length, snapping to its ends', lab === L.toFixed(2) + ' m', lab + ' (pool ' + L + ' m)');
  await dragM([1.03, 1.47], [4.6, 4.4], { shift: true });
  lab = await page.evaluate(() => { const t = document.querySelector('.qs-site-tape-label'); return t ? t.textContent : ''; });
  const tape = await page.evaluate(() => { const l = document.querySelector('.qs-site-tape-line'); return ['x1', 'y1', 'x2', 'y2'].map(k => Number(l.getAttribute(k))); });
  check('Holding Shift keeps the tape straight', Math.abs(tape[0] - tape[2]) < .001 || Math.abs(tape[1] - tape[3]) < .001, tape.join(','));
  check('A diagonal shows how far across and down', await (async () => { await dragM([1.03, 1.47], [4.6, 4.4], { alt: true }); return page.evaluate(() => /across · .* down/.test(document.querySelector('.qs-site-tape-sub')?.textContent || '')); })());
  const items0 = JSON.stringify((await site()).site.items);
  check('Measuring never moves anything', items0 === JSON.stringify(st0.items) && (await site()).site.px === px);
  if (OUT) await page.locator('#qsSite').screenshot({ path: path.join(OUT, '1-measure.png') });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check('Escape finishes measuring and the measurement stays to read', await page.evaluate(() => !document.querySelector('.qs-site-svg').classList.contains('measuring') && !!document.querySelector('.qs-site-tape') && !!document.querySelector('[data-qs-action="site-tape-clear"]')));
  await click('[data-qs-action="site-tape-clear"]');
  check('Clear measurement removes it', await page.evaluate(() => !document.querySelector('.qs-site-tape')));

  // 2. Guides: drag an item near the pool's left edge and it lines up exactly
  const it = st0.items[0], gx = px - it.x - .07, gy = 0; let sawGuide = false;
  const c = [it.x + it.w / 2, it.y + it.h / 2];
  await dragM(c, [c[0] + gx, c[1] + gy + .33], { during: async () => { sawGuide = await page.evaluate(() => !!document.querySelector('.qs-site-guides line')); } });
  let l1 = await site(), it1 = l1.site.items.find(x => x.id === it.id);
  check('While dragging, a guide line shows what it lines up with', sawGuide);
  check('Let go and it lines up exactly with the pool edge', Math.abs(it1.x - px) < .001, it1.x + ' vs pool ' + px);
  // Alt places it freely
  const c1 = [it1.x + it1.w / 2, it1.y + it1.h / 2];
  await dragM(c1, [c1[0] + .43, c1[1]], { alt: true });
  let l2 = await site(), it2 = l2.site.items.find(x => x.id === it.id);
  check('Holding Alt places it freely, to the nearest 10 cm', Math.abs(it2.x - (px + .4)) < .101 && Math.abs(it2.x - px) > .2, it2.x);
  // The pool snaps to items too
  const pc = [px + L / 2, py + W / 2];

  // 3. Same size as
  await page.evaluate(id => document.querySelector('[data-qs-site-select="' + id + '"]').click(), st0.items[1].id); await page.waitForTimeout(400);
  const target = st0.items[0];
  check('A selected item offers Same size as', await page.evaluate(() => !!document.querySelector('#qsSiteMatchForm [name="match"]')));
  await page.selectOption('#qsSiteMatchForm [name="match"]', target.id); await page.evaluate(() => document.getElementById('qsSiteMatchForm').requestSubmit()); await page.waitForTimeout(450);
  let l3 = await site(), m3 = l3.site.items.find(x => x.id === st0.items[1].id), t3 = l3.site.items.find(x => x.id === target.id);
  check('Match size makes it the same size as the one chosen', m3.w === t3.w && m3.h === t3.h, [m3.w, m3.h, t3.w, t3.h].join(','));
  check('…and says so', await page.evaluate(() => /the same as/.test(document.body.innerText)));
  await page.evaluate(() => document.querySelector('[data-qs-action="undo"]')?.click()); await page.waitForTimeout(450);
  let l4 = await site(), m4 = l4.site.items.find(x => x.id === st0.items[1].id);
  check('Undo puts its size back', m4.w === st0.items[1].w && m4.h === st0.items[1].h, [m4.w, m4.h].join(','));
  // Every one of a kind
  await page.evaluate(() => document.querySelector('[data-qs-site-add="bed"]').click()); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-qs-site-add="bed"]').click()); await page.waitForTimeout(400);
  let l5 = await site(); const beds = l5.site.items.filter(x => x.type === 'bed');
  const first = beds[0]; await page.evaluate(id => document.querySelector('[data-qs-site-select="' + id + '"]').click(), first.id); await page.waitForTimeout(300);
  await page.fill('#qsSiteItemForm [name="w"]', '3.4'); await page.evaluate(() => document.getElementById('qsSiteItemForm').requestSubmit()); await page.waitForTimeout(400);
  await page.check('#qsSiteMatchForm [name="all"]'); await page.evaluate(() => document.getElementById('qsSiteMatchForm').requestSubmit()); await page.waitForTimeout(450);
  let l6 = await site(); const beds6 = l6.site.items.filter(x => x.type === 'bed');
  check('Every bed can be made the same size as this one', beds6.length >= 2 && beds6.every(b => b.w === 3.4 && b.h === beds6[0].h), beds6.map(b => b.w + 'x' + b.h).join(' '));
  check('No page errors', !errs.length, errs.join(' | '));
  if (OUT) await page.locator('.qs-layout-canvas, #qsSite').first().screenshot({ path: path.join(OUT, '2-plan.png') });

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.161 garden plan tools in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
