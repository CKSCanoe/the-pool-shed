// v1.158 in a real browser (built app, sample data, no server): on the Pool layout step the garden is resized by
// dragging its edges and corners, with everything staying where it really is; the whole design scales by a quick button,
// a percentage or a measured width, the pool only when asked; zoom and Undo work. Needs Chrome. Pass a folder as the
// first argument to save screenshots there.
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
  let l0 = await site();
  check('A garden plan is started', !!l0.site && l0.site.w > 0, l0.site && l0.site.w);
  const handles = await page.evaluate(() => [...document.querySelectorAll('[data-qs-drag="site-size"]')].map(g => g.dataset.qsDragId).sort().join(','));
  check('Every edge and corner has a handle', handles === 'b,l,lb,lt,r,rb,rt,t', handles);
  const drag = async (id, dx, dy) => { await page.evaluate(() => document.getElementById('qsSite').scrollIntoView({ block: 'center' })); await page.waitForTimeout(200); const b = await page.locator('[data-qs-drag="site-size"][data-qs-drag-id="' + id + '"] .qs-site-grip').boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(500); return site(); };
  const pxPerM = await page.evaluate(() => { const svg = document.querySelector('.qs-site-svg'); return svg.getScreenCTM().a; });
  let l1 = await drag('r', Math.round(pxPerM * 3), 0);
  check('Dragging the right edge makes the garden wider', Math.abs(l1.site.w - (l0.site.w + 3)) < .35 && l1.site.d === l0.site.d, l0.site.w + ' -> ' + l1.site.w);
  check('…and nothing in it moves', l1.site.px === l0.site.px && JSON.stringify(l1.site.items.map(i => [i.x, i.y])) === JSON.stringify(l0.site.items.map(i => [i.x, i.y])));
  let l2 = await drag('l', -Math.round(pxPerM * 2), 0);
  const grew = l2.site.w - l1.site.w;
  check('Dragging the left edge out shifts every measurement to match', grew > 1.6 && Math.abs((l2.site.px - l1.site.px) - grew) < .15 && Math.abs((l2.site.items[0].x - l1.site.items[0].x) - grew) < .15, grew.toFixed(2) + ' / ' + (l2.site.px - l1.site.px).toFixed(2));
  let l3 = await drag('rb', Math.round(pxPerM * 1), Math.round(pxPerM * 2));
  check('Dragging a corner changes both ways', l3.site.w > l2.site.w + .6 && l3.site.d > l2.site.d + 1.6, [l3.site.w, l3.site.d].join(' × '));
  // Quick +10%
  await page.evaluate(() => [...document.querySelectorAll('[data-qs-action="site-scale"]')].find(b => b.dataset.scale === '1.1').click()); await page.waitForTimeout(500);
  let l4 = await site();
  check('+10% scales the garden and everything in it', Math.abs(l4.site.w - l3.site.w * 1.1) < .15 && Math.abs(l4.site.items[1].w - l3.site.items[1].w * 1.1) < .15 && l4.length === l3.length, [l3.site.w, l4.site.w].join(' -> '));
  check('It says what happened', await page.evaluate(() => /Design scaled to 110%/.test(document.body.innerText)));
  // To a measured width
  await page.fill('#qsSiteScaleForm [name="scale_w"]', '30'); await page.evaluate(() => document.getElementById('qsSiteScaleForm').requestSubmit()); await page.waitForTimeout(500);
  let l5 = await site();
  check('Scaling to a measured width sets the garden to it, in proportion', l5.site.w === 30 && Math.abs(l5.site.d / l5.site.w - l4.site.d / l4.site.w) < .01 && l5.length === l4.length && l5.width === l4.width, JSON.stringify([l5.site.w, l5.site.d, l5.length]));
  // With the pool
  await page.fill('#qsSiteScaleForm [name="scale_pct"]', '120'); await page.check('#qsSiteScaleForm [name="scale_pool"]'); await page.evaluate(() => document.getElementById('qsSiteScaleForm').requestSubmit()); await page.waitForTimeout(500);
  let l6 = await site();
  check('Ticked, the pool and its paving scale too', Math.abs(l6.length - l5.length * 1.2) < .11 && Math.abs(l6.width - l5.width * 1.2) < .11 && Math.abs(l6.site.w - 36) < .11, JSON.stringify([l5.length, l6.length, l6.site.w]));
  if (OUT) await page.locator('#qsSite').screenshot({ path: path.join(OUT, '1-garden-plan.png') });
  // Undo
  await page.evaluate(() => document.querySelector('[data-qs-action="undo"]')?.click()); await page.waitForTimeout(500);
  let l7 = await site();
  check('Undo brings the last change back', l7.site.w === 30 && l7.length === l5.length, JSON.stringify([l7.site.w, l7.length]));
  // Zoom
  await page.evaluate(() => document.querySelector('[data-qs-action="site-zoom-in"]').click()); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-qs-action="site-zoom-in"]').click()); await page.waitForTimeout(300);
  let z = await page.evaluate(() => ({ label: document.querySelector('.qs-site-zoom span').textContent, w: document.querySelector('.qs-site-svg').getBoundingClientRect().width, box: document.querySelector('.qs-site-scroll').getBoundingClientRect().width }));
  check('Zoom makes the plan bigger, scrolling inside its box', z.label === '150%' && z.w > z.box * 1.4, JSON.stringify(z));
  await page.evaluate(() => document.querySelector('[data-qs-action="site-zoom-fit"]').click()); await page.waitForTimeout(300);
  check('Fit puts it back', await page.evaluate(() => document.querySelector('.qs-site-zoom span').textContent === '100%'));
  // The painting follows
  const painted = await page.evaluate(() => /30 m|30\.0 m/.test(document.querySelector('.qs-layout-workspace')?.innerText || '') || /Garden 30 m/.test(document.body.innerText));
  check('The plan shows the new garden size', painted);
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.158 design scale in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
