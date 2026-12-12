// v1.154 in a real browser (built app, sample data, no server): the hopper drawn where it really is. Type a liner maker's
// figures (a 24 x 12 ft pool: 5 ft to the deep floor, a 4 x 4 ft deep floor, 8 ft of shallow floor), drag the deep floor
// to move it and its corner to size it, turn the deep end to every wall, centre it, go back to the standard layout; the
// plan, the side section, the painting and the customer page always agree. Needs Chrome. Pass a folder for screenshots.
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
  const art = () => page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-sketch-watercolour'); return s ? { label: s.getAttribute('aria-label'), title: s.querySelector('.pc-sketch-title')?.textContent || '', w: Math.round(s.getBoundingClientRect().width), key: [...document.querySelectorAll('.qs-layout-painting-key li span')].map(x => x.textContent) } : null; });
  const shot = async name => { if (OUT) { await page.evaluate(() => document.querySelector('.qs-layout-painting')?.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.locator('.qs-layout-canvas').screenshot({ path: path.join(OUT, name + '.png') }); } };

  await tab('Pool Layout');
  const L = () => Q().then(q => q.poolLayout);
  const fill = async (name, value) => { await page.evaluate(([n, v]) => { const f = document.querySelector('#qsLayoutForm [name="' + n + '"]'); f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); }, [name, String(value)]); };
  const save = async () => { await page.evaluate(() => document.querySelector('#qsLayoutForm').requestSubmit()); await page.waitForTimeout(500); };
  const plan = () => page.evaluate(() => { const g = document.querySelector('[data-qs-drag="hopper"]'), h = document.querySelector('[data-qs-drag="hopper-size"]'); if (!g) return null; const b = g.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, hx: h.getBoundingClientRect().left + 8, hy: h.getBoundingClientRect().top + 8, section: document.querySelector('.qs-hopper-section')?.textContent || '', help: document.querySelector('.qs-hopper-tools .qs-help')?.textContent || '' }; });
  const paint = () => page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-sketch'); const t = [...s.querySelectorAll('.pc-sketch-dims text')].map(x => ({ t: x.textContent, x: +x.getAttribute('x'), y: +x.getAttribute('y') })); return { hopper: !!s.querySelector('.pc-sketch-hopper'), sh: t.find(x => /^shallow/.test(x.t)), dp: t.find(x => /^deep/.test(x.t)) }; });
  const near = (a, b, tol) => Math.abs(a - b) <= (tol || .02);

  await click('[data-qs-shape="hopper"]');
  let l = await L(), p = await plan();
  check('Hopper shape shows the deep floor on the plan, with a side section and turning buttons', l.shape === 'hopper' && p && /Side section through the deep floor/.test(p.section) && await page.evaluate(() => document.querySelectorAll('[data-qs-hopper]').length === 5));
  check('The saved shallow floor and slope lengths are kept (3 m and 3 m)', /3\.00 m · 9′ 10″/.test(p.section) && /shallow floor/.test(p.section), p.section.slice(0, 200));
  check('Painting has the hopper', (await paint()).hopper);

  // A liner maker's 24 x 12 ft hopper, deep end on the left
  await page.evaluate(() => { const s = document.querySelector('#qsLayoutForm [name="h_deepEnd"]'); s.value = 'left'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(500);
  check('Choosing the deep end turns it', (await L()).hopper.deepEnd === 'left');
  for (const [k, v] of [['length', 7.32], ['width', 3.66], ['shallowDepth', 1.17], ['deepDepth', 1.83], ['h_from', 1.52], ['h_len', 1.22], ['h_wid', 1.22], ['h_off', 0], ['shallowLength', 2.44]]) await fill(k, v);
  await page.waitForTimeout(400);
  let pt = await paint();
  check('The painting repaints as the figures are typed: deep on the left, shallow on the right', pt.dp.x < pt.sh.x, JSON.stringify(pt));
  await save();
  l = await L();
  check('Saved exactly as typed', l.hopper.deepEnd === 'left' && near(l.hopper.from, 1.52) && near(l.hopper.len, 1.22) && near(l.hopper.wid, 1.22) && near(l.hopper.off, 0) && near(l.shallowLength, 2.44), JSON.stringify(l.hopper) + ' ' + l.shallowLength);
  check('The long slope is worked out: 2.14 m (7 ft)', near(l.slopeLength, 2.14), l.slopeLength);
  p = await plan();
  check('Side section in metres and feet: 5 ft, 4 ft, 7 ft, 8 ft', /1\.52 m · 4′ 12″|1\.52 m · 5′/.test(p.section) && /1\.22 m · 4′/.test(p.section) && /2\.14 m · 7′/.test(p.section) && /2\.44 m · 8′/.test(p.section), p.section);
  if (OUT) { await page.evaluate(() => document.querySelector('.qs-pool-svg').scrollIntoView({ block: 'start' })); await page.waitForTimeout(250); await page.locator('.qs-layout-canvas').screenshot({ path: path.join(OUT, '1-hopper-plan-24x12.png'), clip: undefined }).catch(() => {}); }

  // Drag the deep floor towards the shallow end and up a little
  await page.evaluate(() => document.querySelector('.qs-pool-svg').scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
  p = await plan();
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 30, p.y - 10, { steps: 4 }); await page.mouse.move(p.x + 60, p.y - 20, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(500);
  l = await L();
  check('Dragging the deep floor moves it along and across', l.hopper.from > 1.9 && l.hopper.off < -.05 && near(l.hopper.len, 1.22), JSON.stringify(l.hopper));
  check('The long slope shortens to match', l.slopeLength < 2.0 && near(l.hopper.from + l.hopper.len + l.slopeLength + l.shallowLength, 7.32, .03), l.slopeLength);
  // Drag its corner to size it
  p = await plan();
  await page.mouse.move(p.hx, p.hy); await page.mouse.down(); await page.mouse.move(p.hx + 20, p.hy + 15, { steps: 4 }); await page.mouse.move(p.hx + 40, p.hy + 30, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(500);
  const before = l; l = await L();
  check('Dragging the corner makes the deep floor bigger', l.hopper.len > before.hopper.len + .2 && l.hopper.wid > before.hopper.wid + .2 && near(l.hopper.from, before.hopper.from), JSON.stringify(l.hopper));
  // Centre across
  await click('[data-qs-hopper="centre"]');
  check('Centre across', near((await L()).hopper.off, 0) && await page.evaluate(() => document.querySelector('[data-qs-hopper="centre"]').disabled));
  // Turn to every wall
  const seen = [];
  for (let i = 0; i < 4; i++) { await click('[data-qs-hopper="turn-right"]'); l = await L(); pt = await paint(); p = await plan(); seen.push(l.hopper.deepEnd + ':' + (l.hopper.deepEnd === 'left' ? pt.dp.x < pt.sh.x : l.hopper.deepEnd === 'right' ? pt.dp.x > pt.sh.x : l.hopper.deepEnd === 'top' ? pt.dp.y < pt.sh.y : pt.dp.y > pt.sh.y) + ':' + near(l.hopper.from + l.hopper.len + l.slopeLength + l.shallowLength, l.hopper.deepEnd === 'left' || l.hopper.deepEnd === 'right' ? 7.32 : 3.66, .03)); if (OUT && l.hopper.deepEnd === 'top') { await page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })); await page.waitForTimeout(250); await page.locator('#qsLayoutPainting .pc-life-stage').screenshot({ path: path.join(OUT, '3-painting-deep-end-top.png') }); } }
  check('Turning goes round every wall, the painting’s depths follow and the lengths still add up', seen.join(' ') === 'top:true:true right:true:true bottom:true:true left:true:true', seen.join(' '));
  check('After a full turn it is back as it was', near(l.hopper.len, (await L()).hopper.len) && l.hopper.deepEnd === 'left');
  await click('[data-qs-hopper="flip"]');
  check('Swap ends', (await L()).hopper.deepEnd === 'right' && (pt = await paint(), pt.dp.x > pt.sh.x));
  await click('[data-qs-hopper="turn-left"]');
  check('Turn anticlockwise', (await L()).hopper.deepEnd === 'top');
  await click('[data-qs-hopper="turn-left"]');
  check('…and again to the left', (await L()).hopper.deepEnd === 'left', (await L()).hopper.deepEnd);
  if (OUT) { await page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })); await page.waitForTimeout(250); await page.locator('#qsLayoutPainting .pc-life-stage').screenshot({ path: path.join(OUT, '2-painting-deep-end-left.png') }); await page.evaluate(() => document.querySelector('.qs-pool-svg').scrollIntoView({ block: 'start' })); await page.waitForTimeout(250); const a = await page.evaluate(() => { const s = document.querySelector('.qs-pool-svg').getBoundingClientRect(), t = document.querySelector('.qs-hopper-section').getBoundingClientRect(); return { x: s.left, y: s.top, width: s.width, height: t.bottom - s.top }; }); await page.screenshot({ path: path.join(OUT, '1-hopper-plan.png'), clip: a }); }

  // ===== The customer page shows it the same way
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const cp = await ctx.newPage(); const cperr = []; cp.on('pageerror', e => cperr.push(e.message));
  await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('#pcLayout svg.pc-sketch'), null, { timeout: 20000 });
  const cpt = await cp.evaluate(() => { const s = document.querySelector('#pcLayout svg.pc-sketch'); const t = [...s.querySelectorAll('.pc-sketch-dims text')].map(x => ({ t: x.textContent, x: +x.getAttribute('x') })); return { hopper: !!s.querySelector('.pc-sketch-hopper'), sh: t.find(x => /^shallow/.test(x.t)), dp: t.find(x => /^deep/.test(x.t)), same: s.outerHTML.length }; });
  const ed = await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-sketch').querySelector('.pc-sketch-hopper').outerHTML);
  const cu = await cp.evaluate(() => document.querySelector('#pcLayout svg.pc-sketch .pc-sketch-hopper').outerHTML);
  check('The customer sees the same hopper, deep end on the left', cpt.hopper && cpt.dp.x < cpt.sh.x && ed === cu, JSON.stringify(cpt));
  check('No errors on the customer page', !cperr.length, cperr.join(' | '));
  await cp.close();

  // ===== Standard layout, and other shapes are untouched
  await click('[data-qs-hopper="reset"]');
  l = await L();
  check('Standard layout clears the hopper settings', !l.hopper && await page.evaluate(() => document.querySelector('[data-qs-hopper="reset"]').disabled));
  await click('[data-qs-shape="rectangle"]');
  check('A rectangle has no hopper', !(await plan()) && !(await paint()).hopper && await page.evaluate(() => !document.querySelector('[name="h_deepEnd"]') && !document.querySelector('.qs-hopper-section')));
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.154 hopper in a real browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
