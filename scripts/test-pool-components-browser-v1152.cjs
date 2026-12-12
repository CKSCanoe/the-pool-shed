// v1.152 in a real browser (built app, sample data, no server): every pool component listed in groups with its own
// watercolour picture; adding parts puts the same drawing on the pool plan and in the painting; a placed part carries the
// matching choice; pool finishes colour the water; and natural pools: switching type, zones with the design checks,
// adding plants and quantities, natural parts, the customer page, and switching back keeps the planting. Needs Chrome.
// Pass a folder as the first argument to save screenshots there.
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
  // ===== Components
  const groups = await page.evaluate(() => [...document.querySelectorAll('.qs-layout-tools .qs-component-group-title')].map(e => e.textContent));
  check('Components are grouped', ['In the water', 'Getting in and seating', 'Water features and play', 'Covers and safety', 'Around the pool'].every(g => groups.includes(g)), groups.join(', '));
  const btns = await page.evaluate(() => [...document.querySelectorAll('[data-qs-component]')].map(b => ({ t: b.dataset.qsComponent, pic: !!b.querySelector('svg.pc-comp-picture'), text: b.textContent.trim() })));
  check('Every component is offered, each with its own picture', btns.length >= 26 && btns.every(b => b.pic && b.text), btns.length + ' buttons');
  check('Natural pool parts are not offered for an ordinary pool', !btns.some(b => b.t === 'gravelskimmer'));
  const longest = await page.evaluate(() => [...document.querySelectorAll('.qs-component-grid button, .qs-finish-grid button')].every(b => b.scrollWidth <= b.clientWidth + 1));
  check('No name is cut off in the side panel', longest);
  check('Names are not broken mid-word', await page.evaluate(() => [...document.querySelectorAll('.qs-component-grid button span')].every(sp => { const r = document.createRange(); r.selectNodeContents(sp); const lines = new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; const words = sp.textContent.trim().split(/\s+/).length; return lines <= words; })));
  for (const t of ['skimmer', 'ladder', 'light', 'light', 'drain', 'shower']) await click('[data-qs-component="' + t + '"]');
  let comps = (await L()).components;
  check('Adding parts places them', comps.length === 6, comps.map(c => c.type).join(','));
  check('Wall parts start on the pool wall, floor parts in the water, others on the paving', comps.find(c => c.type === 'ladder').y === 90 && comps.find(c => c.type === 'drain').y > 150 && comps.find(c => c.type === 'drain').y < 380 && comps.find(c => c.type === 'shower').y > 380);
  check('The plan shows each part’s drawing', await page.evaluate(() => [...document.querySelectorAll('.qs-pool-svg [data-qs-drag="comp"]')].length === 6 && !!document.querySelector('.qs-pool-svg [data-qs-drag="comp"] title')));
  const pa = await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg'); return { keys: [...s.querySelectorAll('[data-sketch-key]')].map(e => e.dataset.sketchKey), html: s.innerHTML }; });
  check('The painting draws each part', ['comp-skimmer', 'comp-ladder', 'comp-drain', 'comp-shower'].every(k => pa.keys.includes(k)), pa.keys.filter(k => /^comp|^lights/.test(k)).join(','));
  check('The placed lights carry the "White LED lights" choice', pa.keys.includes('lights-white') && pa.keys.includes('lights-white-x'));
  check('The ladder in the painting is the ladder on its button', pa.html.includes('M-7 -8 V22 M7 -8 V22') && await page.evaluate(() => document.querySelector('[data-qs-component="ladder"]').innerHTML.includes('M-7 -8 V22 M7 -8 V22')));
  check('Placed parts are listed by name', await page.evaluate(() => /Ladder/.test(document.querySelector('.qs-mini-list').textContent) && /Outdoor shower/.test(document.querySelector('.qs-mini-list').textContent)));
  if (OUT) { await page.locator('.qs-pool-svg').screenshot({ path: path.join(OUT, '1-plan-with-parts.png') }); }
  // ===== Finishes
  await click('[data-qs-finish="liner-sand"]');
  check('Choosing a finish saves it', (await L()).finish === 'liner-sand');
  check('The water takes the finish’s colour', await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg'); return s.innerHTML.includes('#43b0b4') && /SAND LINER/.test(s.textContent); }));
  await click('[data-qs-finish="tile-grey"]');
  check('Changing to tiles repaints the water', await page.evaluate(() => document.querySelector('#qsLayoutPainting svg').innerHTML.includes('#3a7b8e')));
  await click('[data-qs-finish=""]');
  check('"Match the quote’s choices" clears it', !('finish' in (await L())));
  await click('[data-qs-finish="tile-turquoise"]');
  if (OUT) { await page.locator('.qs-layout-tools').screenshot({ path: path.join(OUT, '2-components-and-finishes.png') }); await page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.locator('#qsLayoutPainting').screenshot({ path: path.join(OUT, '3-painting-parts-and-tiles.png') }); }
  // ===== Natural pool
  await click('[data-qs-kind="natural"]');
  let l = await L();
  check('Switching to a natural pool starts sensible zones and a starter planting', l.kind === 'natural' && l.natural.planted === 30 && l.natural.lily === 15 && l.natural.plants.length >= 8);
  check('The natural pool section appears', await page.evaluate(() => !!document.querySelector('.qs-natural #qsNaturalForm')));
  check('The turquoise mosaic finish gives way to black EPDM liner', !('finish' in l) && await page.evaluate(() => /BLACK EPDM LINER/.test(document.querySelector('#qsLayoutPainting svg').textContent)));
  check('Design checks are shown', await page.evaluate(() => document.querySelectorAll('.qs-natural-checks li').length >= 4 && /Aim for 25 to 40%/.test(document.querySelector('.qs-natural-checks').textContent)));
  check('It warns that the quote’s choices include chlorine', await page.evaluate(() => /does not use chlorine or salt/.test(document.querySelector('.qs-natural-checks').textContent)));
  check('Natural pool parts are now offered', await page.evaluate(() => !!document.querySelector('[data-qs-component="gravelskimmer"]') && !!document.querySelector('[data-qs-component="jetty"]')));
  const zones = await page.evaluate(() => [...document.querySelectorAll('.qs-plant-zone')].map(e => e.textContent));
  check('Plants are grouped by where they grow', zones.length === 5, zones.join(' | '));
  check('Every plant has its picture, Latin name and depth', await page.evaluate(() => [...document.querySelectorAll('.qs-plant-card')].every(c => c.querySelector('svg.pc-plant-picture') && c.querySelector('i') && c.querySelector('.qs-plant-chip'))));
  await click('[data-qs-plant="yellow-flag"]');
  check('Adding a plant', (await L()).natural.plants.some(p => p.id === 'yellow-flag'));
  check('…paints it and numbers it in the key', await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg'); return !!s.querySelector('[data-sketch-plant="yellow-flag"]') && [...document.querySelectorAll('.qs-layout-painting-key li')].some(li => /Yellow flag iris/.test(li.textContent)); }));
  await page.locator('[data-qs-plant-qty="yellow-flag"]').fill('24'); await page.locator('[data-qs-plant-qty="yellow-flag"]').dispatchEvent('change'); await page.waitForTimeout(500);
  check('A quantity can be set', (await L()).natural.plants.find(p => p.id === 'yellow-flag').qty === 24);
  await click('[data-qs-plant="frogbit"]');
  check('Removing a plant', !(await L()).natural.plants.some(p => p.id === 'frogbit'));
  await page.selectOption('#qsNaturalForm [name="natural_side"]', 'around');
  await page.locator('#qsNaturalForm [name="natural_planted"]').fill('20'); await page.waitForTimeout(450);
  check('Changing the zones repaints before saving', await page.evaluate(() => /Planted zone, 0 to 10 cm/.test(document.querySelector('.qs-layout-painting-key').textContent) && !document.getElementById('qsLayoutUnsaved').hidden));
  check('…and a planted zone under 25% is flagged', await page.evaluate(() => [...document.querySelectorAll('.qs-natural-checks li.warn')].length >= 1));
  await page.locator('#qsNaturalForm [name="natural_planted"]').fill('35');
  await page.evaluate(() => document.getElementById('qsNaturalForm').requestSubmit()); await page.waitForTimeout(500);
  l = await L();
  check('Saving keeps the zones', l.natural.side === 'around' && l.natural.planted === 35, JSON.stringify({ s: l.natural.side, p: l.natural.planted }));
  await page.selectOption('#qsNaturalForm [name="natural_side"]', 'left'); await page.evaluate(() => document.getElementById('qsNaturalForm').requestSubmit()); await page.waitForTimeout(500);
  await click('[data-qs-component="gravelskimmer"]'); await click('[data-qs-component="swimentry"]');
  check('Natural parts are painted', await page.evaluate(() => { const k = [...document.querySelectorAll('#qsLayoutPainting [data-sketch-key]')].map(e => e.dataset.sketchKey); return k.includes('comp-gravelskimmer') && k.includes('comp-swimentry'); }));
  check('The painting is titled "Your natural pool"', await page.evaluate(() => /Your natural pool/.test(document.querySelector('#qsLayoutPainting svg').textContent)));
  check('The plants to avoid are listed', await page.evaluate(() => document.querySelectorAll('.qs-plant-avoid li').length >= 15));
  if (OUT) { await page.locator('.qs-natural').screenshot({ path: path.join(OUT, '4-natural-pool-planting.png') }); await page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.locator('.qs-layout-painting').screenshot({ path: path.join(OUT, '5-natural-pool-painting.png') }); }
  // The customer page
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const cp = await ctx.newPage(); const cperr = []; cp.on('pageerror', e => cperr.push(e.message));
  await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('#pcLayout svg.pc-sketch'), null, { timeout: 20000 });
  check('The customer page paints the natural pool and its plants', await cp.evaluate(() => { const s = document.querySelector('#pcLayout svg.pc-sketch'); return /Your natural pool/.test(s.textContent) && !!s.querySelector('[data-sketch-plant="yellow-flag"]'); }));
  check('…with the plants in its key', await cp.evaluate(() => /Yellow flag iris/.test(document.getElementById('pcLayout').textContent)));
  check('No errors on the customer page', !cperr.length, cperr.join(' | '));
  if (OUT) { await cp.evaluate(() => { const e = document.getElementById('pcLayout'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); }); await cp.waitForTimeout(3600); await cp.locator('#pcLayout').screenshot({ path: path.join(OUT, '6-customer-page-natural.png') }); }
  await cp.close();
  // Back to a swimming pool: the planting is kept for later, and Undo works
  await click('[data-qs-kind="pool"]');
  l = await L();
  check('Switching back to a swimming pool keeps the planting for later', !l.kind && l.natural && l.natural.plants.some(p => p.id === 'yellow-flag'));
  check('…and the painting is an ordinary pool again', await page.evaluate(() => !/Your natural pool/.test(document.querySelector('#qsLayoutPainting svg').textContent) && !document.querySelector('.qs-natural')));
  await page.evaluate(() => { const b = document.querySelector('[data-qs-action="undo"]'); if (b) b.click(); else window.PoolShedQuoteStudio.undo(window.__QA.quote); }); await page.waitForTimeout(500);
  check('Undo goes back to the natural pool', (await L()).kind === 'natural');
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.152 pool components, finishes and natural pools: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
