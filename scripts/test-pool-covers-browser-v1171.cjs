// v1.171 Automatic pool covers, in a real browser (built app, sample data, no server). The "Automatic pool cover"
// starter and the New pool build both offer a Coverstar safety cover and a Roldeck slatted cover; choosing one shows
// only its colours, ways of fitting, finish and extras, and the 3D pool draws the cover as chosen, closed, half open
// or open. Choices that don't go together are pointed out. Every picture loads; Certikin is never named.
// Needs Chrome. Pass a folder as the first argument to save screenshots there.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.jpg': 'image/jpeg', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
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
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const results = [];
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 260) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudio && window.PoolShedQuoteStarters, null, { timeout: 20000 });
  const made = await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio, mk = (tpl, name) => { const q = E.fromTemplate(tpl, { customerId: 'C-QA', projectName: name, workflow: 'project' }); E.touch(q); return q; };
    const cover = mk('QTPL-STARTER-POOL-COVER', 'Sample cover'), build = mk('QTPL-STARTER-POOL-BUILD', 'Sample build');
    const type = cover.sections.find(s => s.cover === 'type'); type.options.forEach(o => o.unitPrice = o.cover === 'safety' ? 9000 : 7000);
    const fits = cover.sections.filter(s => s.cover === 'fit'); fits.forEach(s => s.options.forEach(o => { if (o.cover === 'fit:coping' || o.cover === 'fit:floor') o.unitPrice = 1500; }));
    E.touch(cover); const net = () => E.totals(E.getQuote(cover.id)).net, safety = net();
    type.options.forEach(o => o.selected = o.tier === 'cover-slatted'); const slatted = net(); type.options.forEach(o => o.selected = o.cover === 'safety'); E.touch(cover);
    window.__QA = { cover: cover.id, build: build.id };
    return { names: E.templates().filter(x => /STARTER/.test(x.id)).map(x => x.name), safety, slatted, buildCover: build.sections.filter(s => s.cover).length, buildType: build.sections.find(s => s.cover === 'type').options.map(o => o.title) };
  });
  check('Quote Studio offers the Automatic pool cover starter', made.names.includes('Automatic pool cover'), made.names.join(' | '));
  check('Quote Studio: only the chosen cover is priced', made.safety === 9000 + 1500 && made.slatted === 7000, made.safety + ' / ' + made.slatted);
  check('New pool build offers both covers and a floating cover', made.buildCover === 22 && made.buildType.join('|') === 'Floating insulated cover with roller|Coverstar automatic safety cover|Roldeck automatic slatted cover|Aquadeck automatic slatted cover|HeatForm automatic slatted cover', made.buildType.join(' | '));

  const open = async (key, width) => {
    const pv = await page.evaluate(k => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA[k])), key);
    const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pv);
    const proposal = JSON.parse(raw).proposal || JSON.parse(raw), bad = [];
    const cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message));
    if (width) await cp.setViewportSize({ width, height: 844 });
    cp.on('response', r => { if (/quote-library/.test(r.url()) && r.status() !== 200) bad.push(r.url()); });
    await cp.route(/\/api\/quote\?action=/, r => { const a = new URL(r.request().url()).searchParams.get('action'); if (a === 'public') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ proposal, publication: { id: 'PUB-QA', quoteId: 'Q-QA', version: 1, status: 'live', permissions: 'standard' }, customerState: { selections: {} }, extras: [] }) }); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await cp.goto(url + 'proposal.html?token=qa-link', { waitUntil: 'load' });
    await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 });
    await cp.waitForTimeout(400);
    return { cp, proposal, raw, bad };
  };
  const state = cp => cp.evaluate(() => {
    const pv = document.querySelector('[data-cover-preview]'), sc = pv && pv.querySelector('[data-p3-scene]'), f = k => sc ? sc.querySelectorAll('[data-p3="' + k + '"]').length : 0;
    return { picks: pv ? [...pv.querySelectorAll('.pc-liner-picks li')].map(li => li.querySelector('small').textContent + '=' + li.querySelector('b').textContent) : [], hints: pv ? [...pv.querySelectorAll('.pc-liner-hints p')].map(p => p.textContent) : [],
      previews: document.querySelectorAll('[data-cover-preview]').length, cover: f('cover'), edge: f('edge'), guide: f('guide'), roller: f('roller'), console: f('console'), lid: f('lid'), panel: f('panel'), solar: f('solar'), slot: f('slot'),
      coverBg: sc && sc.querySelector('[data-p3="cover"]') ? sc.querySelector('[data-p3="cover"]').style.backgroundColor : '', lidBg: sc && sc.querySelector('[data-p3="lid"]') ? sc.querySelector('[data-p3="lid"]').style.backgroundImage.slice(0, 80) : '',
      label: sc ? sc.getAttribute('aria-label') : '', headings: [...document.querySelectorAll('section h2')].map(h => h.textContent), state: [...document.querySelectorAll('[data-cover-state]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.coverState)[0] || '' };
  });
  const pick = async (cp, section, title) => { const s = cp.locator('section', { has: cp.locator('h2', { hasText: new RegExp('^' + section + '$') }) }).first(); const card = s.locator('[data-option-card]', { hasText: title }).first(); await card.locator('[data-select-option]').first().click(); await cp.waitForTimeout(250); };
  const shot = async (cp, name, sel) => { if (!OUT) return; const el = sel ? cp.locator(sel).first() : null; if (el) { await el.scrollIntoViewIfNeeded(); await cp.waitForTimeout(250); await el.screenshot({ path: path.join(OUT, name + '.png') }); } else await cp.screenshot({ path: path.join(OUT, name + '.png') }); };
  const secOf = title => 'section:has(h2:text-is("' + title + '"))';

  const c = await open('cover');
  let s = await state(c.cp);
  check('Coverstar first: its colours, fitting and lid show, Roldeck groups hidden', s.headings.includes('Your cover colour') && s.headings.includes('Over the roller') && !s.headings.includes('Your slat colour') && !s.headings.includes('Colour of the roller housing') && !s.headings.includes('Decking colour') && s.headings.includes('What is included: Coverstar') && !s.headings.includes('What is included: Roldeck'), s.headings.join(' | '));
  check('3D pool shows the cover half open with its leading edge and lid', s.cover === 1 && s.edge === 1 && s.lid === 1 && s.state === 'part' && s.previews === 3, JSON.stringify(s));
  check('The picks list the cover, colour, fitting and lid', s.picks.join('|') === 'Cover=Coverstar automatic safety cover|Colour=Charcoal|Fitted=Hidden under the coping|Over the roller=Aluminium lid', s.picks.join(' | '));
  check('Charcoal fabric is drawn in its colour', /85, 98, 102/.test(s.coverBg), s.coverBg);
  await shot(c.cp, '1-coverstar', secOf('Your cover colour'));
  await pick(c.cp, 'Your cover colour', 'Royal blue'); s = await state(c.cp);
  check('Changing colour redraws the cover', /50, 64, 126/.test(s.coverBg) && s.picks.includes('Colour=Royal blue'), s.coverBg);
  await c.cp.locator('[data-cover-state="closed"]').first().click(); await c.cp.waitForTimeout(200); s = await state(c.cp);
  check('Closed and open', s.state === 'closed' && s.cover === 1 && /closed/.test(s.label), s.label);
  await c.cp.locator('[data-cover-state="open"]').first().click(); await c.cp.waitForTimeout(200); s = await state(c.cp);
  check('Open: no cover over the water', s.state === 'open' && s.cover === 0, JSON.stringify(s));
  await c.cp.locator('[data-cover-state="part"]').first().click(); await c.cp.waitForTimeout(150);
  await pick(c.cp, 'Over the roller', 'Composite decking'); s = await state(c.cp);
  check('Composite decking shows its colours and is drawn on the lid', s.headings.includes('Decking colour') && /deck-brushed-basalt/.test(s.lidBg) && s.picks.includes('Over the roller=Composite decking: Brushed basalt'), s.lidBg);
  await pick(c.cp, 'Decking colour', 'Jarrah'); s = await state(c.cp);
  check('Decking colour changes the lid', /deck-jarrah/.test(s.lidBg), s.lidBg);
  await shot(c.cp, '2-coverstar-decking', secOf('Decking colour'));
  await pick(c.cp, 'How your cover is fitted', 'Roller on the paving'); s = await state(c.cp);
  check('Roller on the paving: roller, white housings and guides drawn; lid mismatch pointed out', s.roller === 2 && s.console === 4 && s.guide === 2 && s.lid === 0 && s.hints.some(h => /white housings rather than a pit lid/.test(h)), JSON.stringify(s));
  await pick(c.cp, 'Over the roller', 'White housings'); s = await state(c.cp);
  check('White housings with a roller on the paving: no note', !s.hints.length, s.hints.join(' | '));
  await shot(c.cp, '3-coverstar-deck-mount', secOf('How your cover is fitted'));

  // Roldeck
  await pick(c.cp, 'Pool cover', 'Roldeck'); s = await state(c.cp);
  check('Roldeck: slat colours, its fittings and housing colour show; Coverstar groups hidden', s.headings.includes('Your slat colour') && s.headings.includes('Colour of the roller housing') && !s.headings.includes('Your cover colour') && !s.headings.includes('Over the roller') && s.headings.includes('What is included: Roldeck'), s.headings.join(' | '));
  check('Easy Cover: roller on two consoles; safety note shown', s.roller === 2 && s.console === 4 && s.edge === 0 && s.hints.some(h => /not a safety cover/.test(h)) && s.picks.join('|') === 'Cover=Roldeck automatic slatted cover|Colour=White|Fitted=Easy Cover, freestanding|Housing colour=White and light blue', JSON.stringify(s));
  await pick(c.cp, 'Your slat colour', 'Clear blue'); s = await state(c.cp);
  check('Clear blue PVC with the Easy Cover is pointed out; see-through slats are see-through', s.hints.some(h => /Easy Cover comes with white, grey or cream/.test(h)) && /rgba\(143, 192, 234, 0\.42\)/.test(s.coverBg), s.coverBg + ' ' + s.hints.join(' | '));
  await pick(c.cp, 'Your slat colour', 'Ocean blue'); s = await state(c.cp);
  check('Polycarbonate slats suit the Easy Cover', !s.hints.some(h => /Easy Cover comes with/.test(h)));
  await pick(c.cp, 'Add to your cover', 'Safety straps'); s = await state(c.cp);
  check('Safety straps clear the safety note', !s.hints.some(h => /not a safety cover/.test(h)), s.hints.join(' | '));
  await shot(c.cp, '4-roldeck-easy-cover', secOf('Your slat colour'));
  await pick(c.cp, 'How your cover is fitted', 'Easy Cover Solar'); s = await state(c.cp);
  check('Easy Cover Solar draws the solar panel', s.solar === 1);
  await pick(c.cp, 'How your cover is fitted', 'under a bench'); s = await state(c.cp);
  check('Under a bench: the bench panels in the pool, no consoles', s.panel === 2 && s.console === 0 && s.roller === 0);
  await pick(c.cp, 'Colour of the roller housing', 'Light grey'); await pick(c.cp, 'How your cover is fitted', 'In a cave'); s = await state(c.cp);
  check('In a cave: one panel on the end wall, in the chosen colour', s.panel === 1 && s.picks.includes('Housing colour=Light grey'));
  await shot(c.cp, '5-roldeck-cave', secOf('How your cover is fitted'));
  await pick(c.cp, 'How your cover is fitted', 'beside the pool'); s = await state(c.cp);
  check('In a pit beside the pool: the slot at the waterline and a lid', s.slot === 1 && s.lid === 1);
  // v1.174 Aquadeck
  await pick(c.cp, 'Pool cover', 'Aquadeck'); s = await state(c.cp);
  check('Aquadeck: its colours, fittings and what is included; no Roldeck or HeatForm groups', s.headings.includes('What is included: Aquadeck') && !s.headings.includes('What is included: Roldeck') && !s.headings.includes('What is included: HeatForm') && !s.headings.includes('Colour of the roller housing') && !s.headings.includes('Colour of The Edge'), s.headings.join(' | '));
  check('Aquadeck on top mount: roller and housings on the paving; plain safety advice (no straps offered)', s.roller === 2 && s.console === 4 && s.hints.some(h => /Keep children and pets away from the pool when it is closed/.test(h)) && !s.hints.some(h => /add safety straps/.test(h)) && s.picks.join('|') === 'Cover=Aquadeck automatic slatted cover|Colour=White|Fitted=Above the pool, top mount|Housing colour=Standard', JSON.stringify(s));
  await pick(c.cp, 'Your slat colour', 'Cobalt blue'); s = await state(c.cp);
  check('Cobalt blue slats are drawn see-through blue', /rgba\(31, 58, 122, 0\.42\)/.test(s.coverBg), s.coverBg);
  await pick(c.cp, 'How your cover is fitted', 'The Edge'); s = await state(c.cp);
  check('The Edge shows its three colours', s.headings.includes('Colour of The Edge'), s.headings.join(' | '));
  await pick(c.cp, 'Colour of The Edge', 'Umber grey'); s = await state(c.cp);
  check('The Edge colour is drawn on its housings', s.picks.includes('Housing colour=Umber grey') && s.console === 4, s.picks.join(' | '));
  await shot(c.cp, '7-aquadeck-edge', secOf('How your cover is fitted'));
  await pick(c.cp, 'How your cover is fitted', 'In the wall'); s = await state(c.cp);
  check('In the wall: drawn as a panel on the end wall, no housings', s.panel === 1 && s.console === 0, JSON.stringify(s));
  // v1.174 HeatForm: HF Tidal and Wave as one maker
  await pick(c.cp, 'Pool cover', 'HeatForm'); s = await state(c.cp);
  check('HeatForm: its slats, Tidal and Wave fittings and what is included; no end stand colours with a Tidal', s.headings.includes('What is included: HeatForm') && !s.headings.includes('What is included: Aquadeck') && !s.headings.includes('Colour of the end stands') && s.picks.includes('Fitted=Tidal Simple'), s.headings.join(' | '));
  await pick(c.cp, 'How your cover is fitted', 'Tidal Bench'); s = await state(c.cp);
  check('Tidal Bench: the bench drawn in the pool', s.panel === 2 && s.console === 0);
  await pick(c.cp, 'How your cover is fitted', 'Wave Solar'); s = await state(c.cp);
  check('Wave Solar: roller on two end stands with the solar panel; end stand colours show', s.solar === 1 && s.console === 4 && s.roller === 2 && s.headings.includes('Colour of the end stands'), JSON.stringify(s));
  await pick(c.cp, 'Colour of the end stands', 'Sand'); await pick(c.cp, 'Your slat colour', 'Blue see-through'); s = await state(c.cp);
  check('End stands in sand, blue see-through slats', s.picks.includes('Housing colour=Sand') && /rgba\(47, 111, 158, 0\.42\)/.test(s.coverBg), s.picks.join(' | ') + ' ' + s.coverBg);
  await shot(c.cp, '8-heatform-wave', secOf('How your cover is fitted'));
  await pick(c.cp, 'Add to your cover', 'Lighting in both end stands'); await pick(c.cp, 'How your cover is fitted', 'Tidal Cave'); s = await state(c.cp);
  check('End stand lighting without the Wave is pointed out', s.hints.some(h => /goes with the Wave/.test(h)) && s.panel === 1, s.hints.join(' | '));
  const all = await c.cp.evaluate(() => [...document.images].filter(i => /quote-library\/covers/.test(i.src)).map(i => ({ src: i.src.split('/').pop(), ok: i.complete && i.naturalWidth > 0 })));
  await c.cp.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; } window.scrollTo(0, document.body.scrollHeight); await new Promise(r => setTimeout(r, 800)); });
  check('Every cover picture loads', !c.bad.length, c.bad.join(' '));
  check('Certikin is never named to the customer', !/certikin|fluidra/i.test(c.raw) && !/certikin|fluidra/i.test(await c.cp.evaluate(() => document.body.innerText)));
  check('No page errors', !c.cp.__errs.length, c.cp.__errs.join(' | '));
  await shot(c.cp, '0-cover-page');

  // Pool build: the floating cover shows no cover groups; a Coverstar shows them.
  const b = await open('build');
  s = await state(b.cp);
  check('Pool build with a floating cover: no cover groups or 3D cover', s.previews === 0 && !s.headings.includes('Your cover colour'), s.headings.join(' | '));
  await pick(b.cp, 'Pool cover', 'Coverstar'); s = await state(b.cp);
  check('Pool build with a Coverstar: its groups and the 3D cover appear', s.previews === 3 && s.headings.includes('Your cover colour'));
  check('Pool build: no page errors', !b.cp.__errs.length, b.cp.__errs.join(' | '));

  // Phone
  const m = await open('cover', 390); s = await state(m.cp);
  const fit = await m.cp.evaluate(() => { const st = document.querySelector('[data-cover-preview] .pc-liner-stage'), r = st.getBoundingClientRect(); return { w: Math.round(r.width), over: document.documentElement.scrollWidth > window.innerWidth + 1 }; });
  check('Phone: the cover preview fits and nothing scrolls sideways', s.previews === 3 && fit.w <= 390 && !fit.over, JSON.stringify(fit));
  await shot(m.cp, '6-phone', '[data-cover-preview]');

  const failed = results.filter(r => !r.ok);
  console.log(failed.length ? `FAIL ${failed.length} of ${results.length}` : `PASS v1.171 pool covers, in the browser: ${results.length} checks`);
  process.exitCode = failed.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { try { await browser?.close(); } catch {} server?.close(); });
