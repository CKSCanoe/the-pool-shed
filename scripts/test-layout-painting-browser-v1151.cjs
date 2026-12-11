// v1.151: the customer's watercolour painting and their garden to scale on the Pool layout step of Quote Studio (built
// app, sample data, no server). Checks the painting and its key, that typing a size repaints it at once without saving,
// that saving keeps it, that changing the shape, adding a feature or changing a choice repaints it; then draws the
// customer's garden: boundaries, house side, north, plant room and other items added, dragged with the mouse and sized
// exactly, the pool dragged into place, all followed by the painting and the customer page; pool features dragged; and
// that saving the quote as a template leaves the customer's garden out. Needs Chrome. Pass a folder to save screenshots.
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
  check('The Pool layout step opens', await page.evaluate(() => !!document.getElementById('qsLayoutForm')));
  let a = await art();
  check('The customer’s painting is shown under the plan', !!a && a.w >= 500, a && a.w + 'px');
  check('…titled "What the customer sees"', await page.evaluate(() => /What the customer sees/.test(document.querySelector('.qs-layout-painting')?.innerText || '')));
  check('…signed for the customer with the size', a && /DESIGNED FOR SAMPLE GARDEN/.test(a.title) && /10 M × 4 M/.test(a.title), a && a.title);
  check('…with a numbered key of the selected choices', a && a.key.length >= 3 && a.key.includes('Corner steps'), a && a.key.join(', '));
  check('Nothing says unsaved before typing', await page.evaluate(() => document.getElementById('qsLayoutUnsaved').hidden));
  await shot('1-pool-layout-step');

  // Typing a size repaints at once, before saving.
  await page.locator('#qsLayoutForm [name="length"]').fill('14');
  await page.locator('#qsLayoutForm [name="width"]').fill('6');
  await page.waitForTimeout(500);
  a = await art();
  check('Typing a new size repaints the painting straight away', a && /14 M × 6 M/.test(a.title), a && a.title);
  check('…and says it is not saved yet', await page.evaluate(() => !document.getElementById('qsLayoutUnsaved').hidden));
  check('…without changing the saved quote', Number((await Q()).poolLayout.length) === 10);
  await page.locator('#qsLayoutForm [name="deepDepth"]').fill('2.2'); await page.waitForTimeout(400);
  check('Depth changes are painted too', await page.evaluate(() => /deep 2\.2 m/.test(document.querySelector('#qsLayoutPainting svg').textContent)));
  await page.locator('#qsLayoutForm [name="length"]').fill(''); await page.waitForTimeout(400);
  a = await art();
  check('A box left empty while typing keeps the last good size', a && /10 M × 6 M/.test(a.title), a && a.title);
  await page.locator('#qsLayoutForm [name="length"]').fill('14'); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('qsLayoutForm').requestSubmit()); await page.waitForTimeout(600);
  a = await art();
  check('Save pool layout keeps the new size', Number((await Q()).poolLayout.length) === 14 && a && /14 M × 6 M/.test(a.title), a && a.title);
  check('…and the unsaved note goes', await page.evaluate(() => document.getElementById('qsLayoutUnsaved').hidden));

  // Shape and features repaint it.
  await click('[data-qs-shape="kidney"]');
  a = await art();
  check('Changing the shape repaints it', a && /KIDNEY/.test(a.title) && /kidney pool/.test(a.label), a && a.title);
  await click('[data-qs-component="skimmer"]');
  a = await art();
  check('Adding a feature to the plan paints it and adds it to the key', a && a.key.includes('Skimmer'), a && a.key.join(', '));
  await shot('2-after-size-shape-and-feature');

  // A different choice in Options & Packages shows on the painting when you come back.
  await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); q.sections.forEach(s => s.options.forEach(o => { if (/heat|boiler/i.test(s.title || '')) o.selected = /Gas boiler/.test(o.title); })); E.touch(q); });
  await tab('Proposal'); await tab('Pool Layout');
  a = await art();
  check('A changed choice shows on the painting', a && a.key.includes('Gas boiler'), a && a.key.join(', '));

  // ===== The customer's garden, to scale
  const L = () => Q().then(q => q.poolLayout);
  const dragBy = async (sel, dx, dy) => { await page.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel); await page.waitForTimeout(250); const b = await page.locator(sel).first().boundingBox(); if (!b) return false; const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(500); return true; };
  check('Offers to draw the customer\u2019s garden', await page.evaluate(() => !!document.querySelector('[data-qs-action="site-start"]')));
  await click('[data-qs-action="site-start"]');
  let site = (await L()).site;
  check('Draw the customer\u2019s garden starts a garden with a plant room and patio', site && site.items.some(i => i.type === 'plantroom') && site.items.some(i => i.type === 'patio') && site.boundary.bottom === 'house', JSON.stringify(site && site.boundary));
  check('The garden plan is shown to scale', await page.evaluate(() => !!document.querySelector('.qs-site-svg [data-qs-drag="site-pool"]')));
  check('The painting now shows the customer\u2019s garden', await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg'); return s && s.dataset.sketchSite === '1' && /drawn to scale from the site measurements/.test(s.textContent) && /House/.test(s.textContent); }));
  const addBtns = await page.evaluate(() => [...document.querySelectorAll('[data-qs-site-add]')].map(b => b.dataset.qsSiteAdd));
  check('Everything can be added: plant room, house, buildings, paving, planting, gate, access, notes', ['plantroom', 'house', 'garage', 'shed', 'patio', 'decking', 'path', 'bed', 'tree', 'hedge', 'pergola', 'hottub', 'gate', 'access', 'note'].every(t => addBtns.includes(t)), addBtns.join(','));
  await click('[data-qs-site-add="tree"]');
  site = (await L()).site; const tree = site.items.find(i => i.type === 'tree');
  check('Adding a tree places it and selects it', !!tree && await page.evaluate(() => !!document.getElementById('qsSiteItemForm')));
  const before = { x: tree.x, y: tree.y };
  await dragBy('[data-qs-site-item="' + tree.id + '"]', -120, -80);
  const moved = (await L()).site.items.find(i => i.id === tree.id);
  check('Dragging the tree moves it in the garden', moved.x < before.x - .5 && moved.y < before.y - .5, before.x + ',' + before.y + ' -> ' + moved.x + ',' + moved.y);
  check('…to the nearest 10 cm', Math.abs(moved.x * 10 - Math.round(moved.x * 10)) < 1e-9);
  // Exact size and name, typed
  await page.locator('#qsSiteItemForm [name="label"]').fill('Old oak');
  await page.locator('#qsSiteItemForm [name="w"]').fill('4.5'); await page.locator('#qsSiteItemForm [name="h"]').fill('4.5');
  await page.waitForTimeout(400);
  check('Typing a name repaints the painting straight away', await page.evaluate(() => /Old oak/.test(document.querySelector('#qsLayoutPainting svg').textContent)));
  await page.evaluate(() => document.getElementById('qsSiteItemForm').requestSubmit()); await page.waitForTimeout(500);
  const oak = (await L()).site.items.find(i => i.id === tree.id);
  check('Saving keeps the exact size and name', oak.w === 4.5 && oak.h === 4.5 && oak.label === 'Old oak', JSON.stringify(oak));
  // Plant room moved: the painting follows
  const pr = (await L()).site.items.find(i => i.type === 'plantroom');
  await page.evaluate(id => { document.querySelector('[data-qs-site-select="' + id + '"]').click(); }, pr.id); await page.waitForTimeout(400);
  await page.locator('#qsSiteItemForm [name="x"]').fill('0.5'); await page.locator('#qsSiteItemForm [name="y"]').fill('0.5');
  await page.evaluate(() => document.getElementById('qsSiteItemForm').requestSubmit()); await page.waitForTimeout(500);
  const pr2 = (await L()).site.items.find(i => i.type === 'plantroom');
  check('The plant room can be put exactly where it will be', pr2.x === .5 && pr2.y === .5, pr2.x + ',' + pr2.y);
  // The pool dragged into place
  const p0 = { x: (await L()).site.px };
  await dragBy('[data-qs-drag="site-pool"]', 90, 0);
  const p1 = (await L()).site.px;
  check('The pool can be dragged into place in the garden', p1 > p0.x, p0.x + ' -> ' + p1);
  // Dragged or typed past a boundary, the pool stops at it
  await dragBy('[data-qs-drag="site-pool"]', 2000, 0);
  let sp = (await L()).site, sn = await page.evaluate(() => { const l = window.PoolShedQuoteStudio.getQuote(window.__QA.quote).poolLayout; return window.PoolShedPoolSketch.site(l, Number(l.length), Number(l.width)); });
  check('Dragging the pool past the boundary stops it at the boundary', Math.abs(sp.px - Math.round(sn.pxMax * 10) / 10) < .06 && sp.px + 14 + sn.surround + .4 <= sn.w + .06, sp.px + ' of max ' + sn.pxMax);
  await page.locator('#qsSiteForm [name="site_px"]').fill('99');
  await page.evaluate(() => { window.__toasts = []; const t = window.toast; window.toast = m => { window.__toasts.push(String(m)); try { t(m); } catch (_) {} }; document.getElementById('qsSiteForm').requestSubmit(); }); await page.waitForTimeout(500);
  sp = (await L()).site;
  check('Typing a position past the boundary keeps the pool inside and says so', sp.px <= sn.pxMax + .05 && (await page.evaluate(() => (window.__toasts || []).join('|'))).includes('kept inside the boundaries'), sp.px);
  check('The painting keeps the pool inside the garden', await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg'); const pool = s.querySelector('.pc-sketch-water'); const b = pool.getBBox(); const lawn = s.querySelector('.pc-sketch-terrace path').getBBox(); return b.x + b.width <= lawn.x + lawn.width + 2; }));
  // Garden size, boundaries and north
  await page.locator('#qsSiteForm [name="site_w"]').fill('20');
  await page.selectOption('#qsSiteForm [name="site_left"]', 'hedge');
  await page.selectOption('#qsSiteForm [name="site_right"]', 'wall');
  await page.selectOption('#qsSiteForm [name="site_north"]', 'left');
  await page.waitForTimeout(400);
  check('Changing the garden repaints the painting before saving', await page.evaluate(() => /20 m ×/.test(document.querySelector('#qsLayoutPainting svg').textContent)));
  await page.evaluate(() => document.getElementById('qsSiteForm').requestSubmit()); await page.waitForTimeout(600);
  site = (await L()).site;
  check('Saving keeps the garden size, boundaries and north', site.w === 20 && site.boundary.left === 'hedge' && site.boundary.right === 'wall' && site.north === 'left', JSON.stringify({ w: site.w, b: site.boundary, n: site.north }));
  for (const t of ['gate', 'access', 'shed']) await click('[data-qs-site-add="' + t + '"]');
  await click('[data-qs-action="site-item-rotate"]');
  const shed = (await L()).site.items.find(i => i.type === 'shed');
  check('Turn 90° swaps width and depth', shed.w === 1.8 && shed.h === 2.4, shed.w + 'x' + shed.h);
  await click('[data-qs-action="site-item-copy"]');
  check('Duplicate adds a copy', (await L()).site.items.filter(i => i.type === 'shed').length === 2);
  await click('[data-qs-action="site-item-remove"]');
  check('Remove takes it away', (await L()).site.items.filter(i => i.type === 'shed').length === 1);
  const art2 = await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg'); return { site: s.dataset.sketchSite, text: s.textContent, label: s.getAttribute('aria-label') }; });
  check('The painting shows every item by name', ['Old oak', 'Gate', 'Access route', 'Shed', 'Plant room', 'Patio', 'House'].every(t => art2.text.includes(t) || art2.label.includes(t)), art2.label.slice(0, 160));
  check('…with a scale bar and north arrow', await page.evaluate(() => !!document.querySelector('#qsLayoutPainting .pc-sketch-scale') && /N/.test(document.querySelector('#qsLayoutPainting .pc-sketch-scale').textContent)));
  await shot('3-customer-garden');
  // Pool features drag too
  const comp = (await L()).components.find(c => c.type === 'skimmer');
  await dragBy('[data-qs-drag="comp"][data-qs-drag-id="' + comp.id + '"]', 60, 40);
  const comp2 = (await L()).components.find(c => c.id === comp.id);
  check('Pool features can be dragged into place on the pool plan', comp2.x > comp.x + 20 && comp2.y > comp.y + 10, comp.x + ',' + comp.y + ' -> ' + comp2.x + ',' + comp2.y);
  // Undo reverses a drag
  await page.evaluate(() => { const b = document.querySelector('[data-qs-action="undo"]'); if (b) b.click(); else window.PoolShedQuoteStudio.undo(window.__QA.quote); }); await page.waitForTimeout(500);
  const comp3 = ((await L()).components || []).find(c => c.id === comp.id);
  check('Undo puts a dragged feature back', comp3 && comp3.x === comp.x && comp3.y === comp.y, comp3 && comp3.x + ',' + comp3.y);
  // The customer page gets the garden
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const cp = await ctx.newPage(); const cperr = []; cp.on('pageerror', e => cperr.push(e.message));
  await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('#pcLayout svg.pc-sketch'), null, { timeout: 20000 });
  check('The customer page paints their garden', await cp.evaluate(() => { const s = document.querySelector('#pcLayout svg.pc-sketch'); return s.dataset.sketchSite === '1' && /Old oak/.test(s.textContent) && /drawn to scale/.test(s.textContent); }));
  check('No errors on the customer page', !cperr.length, cperr.join(' | '));
  if (OUT) { await cp.evaluate(() => { const e = document.getElementById('pcLayout'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); }); await cp.waitForTimeout(3600); await cp.locator('#pcLayout').screenshot({ path: path.join(OUT, '4-customer-page-garden.png') }); }
  await cp.close();
  // A template made from this quote never carries this customer's garden
  const tpl = await page.evaluate(() => { const E = window.PoolShedQuoteStudio; const t = E.saveTemplate(window.__QA.quote, 'QA garden template'); const row = (t && t.poolLayout) ? t : (data.quoteTemplates || [])[0]; return row && row.poolLayout ? ('site' in row.poolLayout ? 'kept' : 'left out') : 'none'; });
  check('Saving as a template leaves the customer\u2019s garden out', tpl === 'left out', tpl);
  // Remove the garden plan: back to the general painting, and Undo brings it back
  await click('[data-qs-action="site-clear"]');
  check('Remove garden plan goes back to the general painting', !(await L()).site && await page.evaluate(() => document.querySelector('#qsLayoutPainting svg').dataset.sketchSite !== '1'));
  await page.evaluate(() => { const b = document.querySelector('[data-qs-action="undo"]'); if (b) b.click(); else window.PoolShedQuoteStudio.undo(window.__QA.quote); }); await page.waitForTimeout(500);
  check('Undo brings the garden plan back', !!(await L()).site);

  // Narrower screens.
  await page.setViewportSize({ width: 1024, height: 900 }); await page.waitForTimeout(400);
  const fit = await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg').getBoundingClientRect(), c = document.querySelector('.qs-layout-canvas').getBoundingClientRect(); return s.right <= c.right + 1 && s.width > 300; });
  check('On a narrower screen the painting fits its column', fit);
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.151 painting on the Pool layout step: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
