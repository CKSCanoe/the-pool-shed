// v1.153 in a real browser (built app, sample data, no server): indoor or outdoor; coping and paving chosen by material,
// colour and pattern; life in the painting (people, a dog, wildlife, each part working) moving over the painting and lined
// up with it; Pause, How it works and Evening; the customer page, reduced motion and pausing off screen. Needs Chrome.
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
  const life = () => page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-life'); if (!s) return null; const a = document.querySelector('#qsLayoutPainting svg.pc-sketch').getBoundingClientRect(), b = s.getBoundingClientRect(); return { people: s.querySelectorAll('.life-person').length, kids: s.querySelectorAll('[data-life-who="child"]').length, dog: (s.querySelector('.life-dog') || {}).getAttribute ? s.querySelector('.life-dog').getAttribute('data-life-dog') : '', birds: s.querySelectorAll('.life-bird').length, ducks: s.querySelectorAll('.life-duck').length, comps: s.querySelectorAll('.life-comp').length, t: s.getCurrentTime(), paused: s.animationsPaused(), aligned: Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1, works: s.querySelector('.life-works').getAttribute('display'), dusk: s.querySelector('.life-dusk').getAttribute('display'), vb: s.getAttribute('viewBox') === document.querySelector('#qsLayoutPainting svg.pc-sketch').getAttribute('viewBox') }; });
  // ===== Life in the painting (it pauses while off screen, so bring it into view)
  const view = () => page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })).then(() => page.waitForTimeout(250));
  await view();
  let lf = await life();
  check('The painting has a life layer over it, lined up exactly', lf && lf.aligned && lf.vb, JSON.stringify(lf));
  check('By default a couple are in the picture', lf.people === 2);
  const t1 = lf.t; await page.waitForTimeout(1200); lf = await life();
  check('It is moving', lf.t > t1 + .8 && !lf.paused, t1 + ' -> ' + lf.t);
  check('Life choices are offered', await page.evaluate(() => !!document.querySelector('.qs-life [data-qs-scene="people"][data-qs-scene-value="family"]') && document.querySelectorAll('.qs-life [data-qs-scene="skin"]').length === 7 && !!document.querySelector('.qs-life [data-qs-scene="dog"][data-qs-scene-value="golden"]')));
  await click('.qs-life [data-qs-scene="people"][data-qs-scene-value="family"]');
  await click('.qs-life [data-qs-scene="dog"][data-qs-scene-value="golden"]');
  await click('.qs-life [data-qs-scene="skin"][data-qs-scene-value="t5"]');
  let l = await L();
  check('Choices are saved with the layout', l.scene.people === 'family' && l.scene.dog === 'golden' && l.scene.skin === 't5', JSON.stringify(l.scene));
  lf = await life();
  check('A family with two children and a golden retriever', lf.people === 4 && lf.kids === 2 && lf.dog === 'golden', JSON.stringify(lf));
  check('Swallows fly over an outdoor pool', lf.birds >= 3);
  check('Repainting carries on where it was, not from the start', lf.t > 1.5, lf.t);
  // Placed parts work
  for (const t of ['skimmer', 'return', 'drain', 'cleaner']) await click('[data-qs-component="' + t + '"]');
  lf = await life();
  check('Placed parts are shown working', lf.comps >= 3 && await page.evaluate(() => !!document.querySelector('#qsLayoutPainting .life-cleaner')), JSON.stringify(lf));
  check('The moving robot cleaner replaces the still one', await page.evaluate(() => !document.querySelector('#qsLayoutPainting svg.pc-sketch [data-sketch-key="comp-cleaner"] rect')));
  // Buttons
  await view(); await click('#qsLayoutPainting [data-life-action="play"]');
  lf = await life(); const tp = lf.t; await page.waitForTimeout(700);
  check('Pause stops it', lf.paused && Math.abs((await life()).t - tp) < .05 && await page.evaluate(() => document.querySelector('#qsLayoutPainting [data-life-action="play"]').textContent === 'Play'));
  await click('#qsLayoutPainting [data-life-action="play"]'); await view();
  check('Play starts it again', !(await life()).paused);
  await click('#qsLayoutPainting [data-life-action="works"]');
  lf = await life();
  check('How it works shows the water’s journey and hides the people', lf.works === 'inline' && await page.evaluate(() => document.querySelector('#qsLayoutPainting .life-people').getAttribute('display') === 'none' && document.querySelectorAll('#qsLayoutPainting .life-caption').length >= 3));
  if (OUT) { await page.evaluate(() => document.querySelector('.qs-layout-painting').scrollIntoView({ block: 'center' })); await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-life'); s.pauseAnimations(); s.setCurrentTime(9); }); await page.waitForTimeout(300); await page.locator('#qsLayoutPainting .pc-life-wrap').screenshot({ path: path.join(OUT, '3-how-it-works.png') }); await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-life').unpauseAnimations()); }
  await click('#qsLayoutPainting [data-life-action="works"]');
  check('Back to the garden', (await life()).works === 'none');
  const hasEvening = await page.evaluate(() => !!document.querySelector('#qsLayoutPainting [data-life-action="evening"]'));
  check('Evening is offered when the pool has lights', hasEvening);
  if (hasEvening) { await click('#qsLayoutPainting [data-life-action="evening"]'); check('Evening dims the garden and lights the pool', (await life()).dusk === 'inline'); if (OUT) { await page.locator('#qsLayoutPainting .pc-life-wrap').screenshot({ path: path.join(OUT, '4-evening.png') }); } await click('#qsLayoutPainting [data-life-action="evening"]'); }
  // ===== Coping and paving
  check('Coping and paving are offered', await page.evaluate(() => document.querySelectorAll('.qs-surround [data-qs-surface="coping"][data-qs-surface-type]').length >= 8 && document.querySelectorAll('.qs-surround [data-qs-surface="paving"][data-qs-surface-type]').length >= 12));
  await click('.qs-surround [data-qs-surface="coping"][data-qs-surface-type="porcelain"]');
  await click('.qs-surround [data-qs-surface="coping"][data-qs-surface-colour="anthracite"]');
  await click('.qs-surround [data-qs-surface="paving"][data-qs-surface-type="block"]');
  await click('.qs-surround [data-qs-surface="paving"][data-qs-surface-pattern="basket"]');
  l = await L();
  check('Coping and paving are saved', l.surround.coping.type === 'porcelain' && l.surround.coping.colour === 'anthracite' && l.surround.paving.type === 'block' && l.surround.paving.pattern === 'basket', JSON.stringify(l.surround));
  check('The painting shows them and lists them', await page.evaluate(() => { const k = document.querySelector('.qs-layout-painting-key').textContent, s = document.querySelector('#qsLayoutPainting svg.pc-sketch'); return /Coping: Porcelain bullnose, anthracite/.test(k) && /Paving: Block paving, brindle, basket weave/.test(k) && s.innerHTML.includes('#6b6a68') && !!s.querySelector('pattern'); }));
  if (OUT) { await page.locator('.qs-surround').screenshot({ path: path.join(OUT, '2-coping-and-paving.png') }); }
  // ===== Indoor
  check('Setting toggle is offered', await page.evaluate(() => !!document.querySelector('[data-qs-setting="indoor"]') && !!document.querySelector('[data-qs-setting="outdoor"]')));
  await click('[data-qs-setting="indoor"]');
  l = await L();
  check('Indoor is saved', l.setting === 'indoor');
  check('The painting becomes a pool hall', await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-sketch'); return /Your indoor pool/.test(s.textContent) && !!s.querySelector('.pc-sketch-hall-roof') && /indoor pool in a glazed pool hall/.test(s.getAttribute('aria-label')); }));
  lf = await life();
  check('No birds indoors, the family and dog stay', lf.birds === 0 && lf.people === 4 && lf.dog === 'golden');
  check('Paving is called floor indoors', await page.evaluate(() => /Floor: Block paving/.test(document.querySelector('.qs-layout-painting-key').textContent) && /Coping and floor/.test(document.querySelector('.qs-surround b').textContent)));
  await click('.qs-surround [data-qs-surface-clear]');
  check('Match the quote’s choices clears coping and paving; indoors starts with porcelain tiles', !('surround' in (await L())) && await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-sketch').innerHTML.includes('#dcdad4')));
  if (OUT) { await page.evaluate(() => { const s = document.querySelector('#qsLayoutPainting svg.pc-life'); s.pauseAnimations(); s.setCurrentTime(6); }); await page.waitForTimeout(300); await page.locator('#qsLayoutPainting .pc-life-wrap').screenshot({ path: path.join(OUT, '5-indoor.png') }); await page.evaluate(() => document.querySelector('#qsLayoutPainting svg.pc-life').unpauseAnimations()); await page.locator('.qs-layout-tools').screenshot({ path: path.join(OUT, '1-setting-toggle.png') }); await page.locator('.qs-life').screenshot({ path: path.join(OUT, '6-life-choices.png') }); }
  // Natural pools are outdoor
  await click('[data-qs-kind="natural"]');
  l = await L();
  check('A natural pool is outdoor, and Indoor is unavailable', !l.setting && await page.evaluate(() => document.querySelector('[data-qs-setting="indoor"]').disabled));
  lf = await life();
  check('Ducks on the natural pool', lf.ducks === 2 && await page.evaluate(() => document.querySelectorAll('#qsLayoutPainting .life-dragonfly').length === 3 && !!document.querySelector('#qsLayoutPainting .life-kingfisher')));
  await click('.qs-life [data-qs-scene="wildlife"]');
  check('Wildlife can be switched off', (await L()).scene.wildlife === false && (await life()).ducks === 0);
  await click('.qs-life [data-qs-scene="wildlife"]');
  await click('[data-qs-kind="pool"]');
  // ===== Customer page
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const cp = await ctx.newPage(); const cperr = []; cp.on('pageerror', e => cperr.push(e.message));
  await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('#pcLayout svg.pc-life'), null, { timeout: 20000 });
  await cp.evaluate(() => { const e = document.getElementById('pcLayout'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); }); await cp.waitForTimeout(3600);
  const cl = await cp.evaluate(() => { const s = document.querySelector('#pcLayout svg.pc-life'), a = document.querySelector('#pcLayout svg.pc-sketch').getBoundingClientRect(), b = s.getBoundingClientRect(); return { people: s.querySelectorAll('.life-person').length, dog: !!s.querySelector('.life-dog'), paused: s.animationsPaused(), t: s.getCurrentTime(), aligned: Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1, buttons: [...document.querySelectorAll('#pcLayout [data-life-action]')].map(x => x.textContent) }; });
  check('The customer sees the family and the dog moving over their painting', cl.people === 4 && cl.dog && !cl.paused && cl.t > 1 && cl.aligned, JSON.stringify(cl));
  check('…with Pause, How it works and Evening', /^Pause\|How it works\|Evening(\|Play music)?$/.test(cl.buttons.join('|')), cl.buttons.join('|'));
  if (OUT) { await cp.locator('#pcLayout .pc-life-wrap').screenshot({ path: path.join(OUT, '7-customer-page.png') }); }
  await cp.evaluate(() => window.scrollTo(0, 0)); await cp.waitForTimeout(800);
  check('It pauses when scrolled out of view', await cp.evaluate(() => document.querySelector('#pcLayout svg.pc-life').animationsPaused()));
  check('No errors on the customer page', !cperr.length, cperr.join(' | '));
  await cp.close();
  // Reduced motion: starts still, shows people mid-moment, and can be played
  const rp = await ctx.newPage(); await rp.emulateMedia({ reducedMotion: 'reduce' }); const rerr = []; rp.on('pageerror', e => rerr.push(e.message));
  await rp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' });
  await rp.waitForFunction(() => document.querySelector('#pcLayout svg.pc-life') && document.querySelector('#pcLayout .pc-life-stage[data-life-ready]'), null, { timeout: 20000 }).catch(() => {});
  const rm = await rp.evaluate(() => { const s = document.querySelector('#pcLayout svg.pc-life'); return s ? { paused: s.animationsPaused(), label: document.querySelector('#pcLayout [data-life-action="play"]').textContent } : null; });
  check('With reduced motion it starts still, with a Play button', rm && rm.paused && rm.label === 'Play', JSON.stringify(rm));
  check('No errors with reduced motion', !rerr.length && !!rm, rerr.join(' | '));
  await rp.close();
  // A still painting has no moving layer
  await click('.qs-life [data-qs-scene="on"][data-qs-scene-value="false"]');
  check('Still painting turns the life off', !(await life()) && (await L()).scene.on === false && await page.evaluate(() => !document.querySelector('#qsLayoutPainting [data-life-action]')));
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.153 life in the painting, indoor or outdoor, coping and paving: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
