// v1.169 liner starters, design first, in a real browser (built app, sample data, no server). The customer picks one
// finish and sees it on a 3D pool (with or without water) or on a real pool lined in that look; look filters narrow
// the list; walls and steps stay tucked away until asked for; site finishes show their price level and only that
// level is priced; picks that need care are pointed out. No maker names reach the customer. Older quotes with a style
// or range step still work. Phones get the same, stacked. Replaces the v1.167 and v1.168 browser tests.
// Needs Chrome. Pass a folder as the first argument to save screenshots there.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.jpg': 'image/jpeg', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
const OUT = process.argv[2] || '';
// Maker names never reach the customer at all; range names never in anything they can read (some older picture file
// names carry a range word and are kept so older quotes still find them).
const MAKERS = /certikin|renolit|alkorplan|\bCGT\b/i, RANGES = /certikin|renolit|alkorplan|\bCGT\b|aquasense|aquadecor|\bvogue\b|\btouch\b|\brelief\b|persia|jellistone/i;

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
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 240) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudioWorkspace && window.PoolShedQuoteStarters, null, { timeout: 20000 });
  // Quotes from the three starters (and an older-style one), sample prices only.
  const made = await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio, LEVEL = { Standard: 6000, Premium: 8000, Luxury: 11000 };
    const price = q => q.sections.forEach(s => s.options.forEach(o => {
      if (s.title === 'Preparing your pool') o.unitPrice = s.when === 'type-site' || q.projectName !== 'Sample bag' && q.projectName !== 'Sample choice' ? 700 : 400;
      if (s.title === 'Supply and installation') o.unitPrice = 2250;
      const m = /^Supply and installation: (\w+)/.exec(s.title); if (m) o.unitPrice = LEVEL[m[1]];
      if (s.title === 'Finishing touches') o.unitPrice = 300; }));
    const mk = (tpl, name) => { const q = E.fromTemplate(tpl, { customerId: 'C-QA', projectName: name, workflow: 'project' }); price(q); E.touch(q); return q; };
    const bag = mk('QTPL-STARTER-BAG-LINER', 'Sample bag'), site = mk('QTPL-STARTER-SITE-LINER', 'Sample site'), both = mk('QTPL-STARTER-LINER-CHOICE', 'Sample choice');
    // An older-style quote: a range step before the floor, as v1.168 made them.
    const old = mk('QTPL-STARTER-SITE-LINER', 'Sample older');
    const fl = old.sections.find(s => s.liner === 'floor'); fl.options.forEach(o => { o.liner = o.look === 'plain' ? 'range:plain' : 'range:stone'; o.badge = o.look === 'plain' ? 'Plain' : 'Stone'; });
    old.sections.splice(1, 0, { id: 'SEC-OLD-STYLE', title: 'Your membrane', intro: '', eyebrow: 'Your membrane', rule: 'single', priceMode: 'included', layout: 'cards', visible: true, liner: 'style', style: { columns: 2 }, blocks: [],
      options: [{ id: 'OPT-OLD-1', title: 'Stone range', liner: 'range:stone', selected: true, visible: true, qty: 1, unitPrice: 0, vatRate: 20, benefits: [] }, { id: 'OPT-OLD-2', title: 'Plain range', liner: 'range:plain', selected: false, visible: true, qty: 1, unitPrice: 0, vatRate: 20, benefits: [] }] });
    E.touch(old);
    window.__QA = { bag: bag.id, site: site.id, both: both.id, old: old.id };
    const t = id => E.totals(E.getQuote(id)).net, tb = E.getQuote(both.id), type = tb.sections.find(s => s.liner === 'type');
    const bagNet = t(both.id); type.options.forEach(o => o.selected = o.liner === 'type-site'); const siteNetBoth = t(both.id); type.options.forEach(o => o.selected = o.liner === 'type-bag'); E.touch(tb);
    const ts = E.getQuote(site.id), fin = ts.sections.find(s => s.liner === 'floor'); const premium = t(site.id);
    fin.options.forEach(o => o.selected = o.title === 'White'); const standard = t(site.id); fin.options.forEach(o => o.selected = o.title === 'Dark slate'); const luxury = t(site.id); fin.options.forEach(o => o.selected = o.title === 'Black slate'); E.touch(ts);
    return { names: E.templates().filter(x => /STARTER/.test(x.id)).map(x => x.name), bagNet, siteNetBoth, premium, standard, luxury, bagOwn: t(bag.id) };
  });
  check('Quote Studio offers the three liner starters', ['Bag liner replacement', 'Site lining', 'Bag liner or site lining'].every(n => made.names.includes(n)), made.names.join(' | '));
  check('Quote Studio: site lining is priced by the chosen finish’s level', made.premium === 8700 && made.standard === 6700 && made.luxury === 11700, [made.standard, made.premium, made.luxury].join(' / '));
  check('Quote Studio: the choice starter prices only the chosen package', made.bagNet === 400 + 2250 && made.siteNetBoth === 700 + 8000 && made.bagOwn === 2650, made.bagNet + ' / ' + made.siteNetBoth);

  // Staff can record who to order from, and it stays off the customer's copy.
  const ordering = await page.evaluate(() => { active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(window.__QA.bag); return true; }).then(async () => {
    await page.waitForTimeout(400);
    return page.evaluate(async () => {
      document.querySelector('[data-qs-tab="Options & Packages"]')?.click(); await new Promise(r => setTimeout(r, 400));
      const q = window.PoolShedQuoteStudio.getQuote(window.__QA.bag), sec = q.sections.find(x => x.liner === 'floor'), opt = sec.options.find(o => o.title === 'Classic blue mosaic'), wait = () => new Promise(r => setTimeout(r, 400));
      const sel = document.getElementById('qsActiveSection'); if (sel) { sel.value = sec.id; sel.dispatchEvent(new Event('change', { bubbles: true })); await wait(); }
      const card = document.querySelector('[data-qs-option-card="' + opt.id + '"]') || document.querySelector('[data-qs-option="' + opt.id + '"]'); if (card) { card.click(); await wait(); }
      const f = document.getElementById('qsOptionForm'); return f ? { legend: [...f.querySelectorAll('legend')].map(l => l.textContent), sku: f.elements.supplierSku?.value || '', supplier: f.elements.supplier?.value || '', title: f.elements.title?.value || '' } : null;
    });
  });
  check('Quote Studio shows the staff-only ordering fields', ordering && ordering.legend.includes('Ordering (staff only)') && ordering.supplier === 'Certikin' && /Persia Blue Mosaic/.test(ordering.sku), JSON.stringify(ordering));

  const open = async (key, width) => {
    const pv = await page.evaluate(k => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA[k])), key);
    const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pv);
    const proposal = JSON.parse(raw).proposal || JSON.parse(raw), sent = [], bad = [];
    const cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message));
    if (width) await cp.setViewportSize({ width, height: 844 });
    cp.on('response', r => { if (/quote-library/.test(r.url()) && r.status() !== 200) bad.push(r.url()); });
    await cp.route(/\/api\/quote\?action=/, r => { const a = new URL(r.request().url()).searchParams.get('action'); if (a === 'public') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ proposal, publication: { id: 'PUB-QA', quoteId: 'Q-QA', version: 1, status: 'live', permissions: 'standard' }, customerState: { selections: {} }, extras: [] }) }); if (a === 'choice') { try { sent.push(JSON.parse(r.request().postData() || '{}')); } catch (_) {} } return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await cp.goto(url + 'proposal.html?token=qa-link', { waitUntil: 'load' });
    await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 });
    await cp.waitForTimeout(400);
    return { cp, proposal, raw, sent, bad };
  };
  const state = cp => cp.evaluate(() => {
    const pv = document.querySelector('[data-liner-preview]'), sc = pv && pv.querySelector('[data-p3-scene]');
    const sec = t => [...document.querySelectorAll('section')].find(s => (s.querySelector('h2')?.textContent || '') === t);
    const vis = t => { const s = sec(t); return s ? [...s.querySelectorAll('.pc-swatch')].filter(x => getComputedStyle(x).display !== 'none').length : -1; };
    const faces = k => sc ? sc.querySelectorAll('[data-p3="' + k + '"]').length : 0, v = k => sc ? (sc.style.getPropertyValue('--p3-' + k) || '') : '';
    return { picks: pv ? [...pv.querySelectorAll('.pc-liner-picks li')].map(li => li.querySelector('small').textContent + '=' + li.querySelector('b').textContent) : [],
      hints: pv ? [...pv.querySelectorAll('.pc-liner-hints p')].map(p => p.textContent) : [], scene: !!sc, wet: !!(sc && sc.hasAttribute('data-p3-wet')),
      floor: faces('floor'), walls: faces('wall'), bands: faces('band'), treads: faces('tread'), water: faces('water'),
      floorTex: v('floor').slice(0, 90), wallTex: v('wall').slice(0, 90), stepsKey: sc ? sc.dataset.p3Steps || '' : '', floorKey: sc ? sc.dataset.p3Floor || '' : '', bandTex: v('band'),
      photoBtn: !!(pv && pv.querySelector('[data-liner-view="photo"]')), headings: [...document.querySelectorAll('section h2')].map(h => h.textContent),
      vis: { finish: vis('Your finish'), design: vis('Your liner design'), walls: vis('Walls'), steps: vis('Steps, seats and ledges'), floor: vis('Floor') },
      more: [...document.querySelectorAll('[data-liner-all]')].map(b => b.textContent.replace(/\s+/g, ' ').trim()), tiers: sec('Your finish') ? sec('Your finish').querySelectorAll('.pc-swatch-tier').length : 0,
      invest: document.querySelector('[data-track-section="investment"]')?.innerText || '', text: document.body.innerText };
  });
  const pick = (cp, part, title) => cp.evaluate(({ part, title }) => { const b = [...document.querySelectorAll('.pc-swatch-pick')].find(x => (x.getAttribute('aria-label') || '').replace(/ \((Standard|Premium|Luxury)\)$/, '') === part + ': ' + title) || [...document.querySelectorAll('[data-option-card]')].find(c => c.querySelector('h3')?.textContent === title && c.closest('section').querySelector('h2')?.textContent === part)?.querySelector('.pc-select'); if (!b) return false; b.click(); return true; }, { part, title }).then(async ok => { await cp.waitForTimeout(350); return ok; });
  const click = async (cp, sel) => { const ok = await cp.evaluate(s => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel); await cp.waitForTimeout(350); return ok; };
  const shot = async (cp, heading, name, below) => { if (!OUT) return; await cp.evaluate(({ h, below }) => { const s = [...document.querySelectorAll('section')].find(s => (s.querySelector('h2')?.textContent || '') === h); if (s) { s.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, below || 0); } }, { h: heading, below }); await cp.waitForTimeout(900); await cp.screenshot({ path: path.join(OUT, name) }); };
  const settled = cp => cp.waitForFunction(() => { const s = document.querySelector('[data-p3-scene]'); return s && /^url\("data:image\/jpeg/.test(s.style.getPropertyValue('--p3-floor')); }, null, { timeout: 8000 }).then(() => true, () => false);

  // ---- Bag liner
  const B = await open('bag'); let cp = B.cp, s = await state(cp);
  check('Bag: the customer’s copy has no maker names', !MAKERS.test(B.raw), (B.raw.match(MAKERS) || [])[0]);
  check('Bag: design first, no style step', s.headings.indexOf('Your liner design') > -1 && !s.headings.includes('Your liner style') && s.headings.indexOf('Waterline border') > s.headings.indexOf('Your liner design'), s.headings.join(' | '));
  check('Bag: starts on Adriatic blue, light blue border, walls to match', s.picks.join('|') === 'Your finish=Adriatic blue|Waterline border=Light blue mosaic border|Walls=Same as your finish', s.picks.join('|'));
  check('Bag: a 3D pool with floor, four walls and the border, no steps', s.scene && s.wet && s.floor === 1 && s.walls === 4 && s.bands === 4 && s.treads === 0 && s.water === 1, JSON.stringify([s.floor, s.walls, s.bands, s.treads, s.water]));
  check('Bag: the finish is made seamless and laid on the pool', await settled(cp));
  s = await state(cp);
  check('…the floor and walls use the chosen finish', /plain-adriatic-blue\.jpg/.test(s.floorKey) && /^url\("data:image\/jpeg/.test(s.floorTex) && /^url\("data:image\/jpeg/.test(s.wallTex) && /tb-crystal-mosaic\.jpg/.test(s.bandTex));
  await shot(cp, 'Your liner design', '1-bag-design.png', 60);
  check('Bag: look filters narrow the designs', await click(cp, '[data-liner-look="mosaic"]'));
  s = await state(cp);
  check('…to the five mosaics, plus the chosen design', s.vis.design === 6, s.vis.design);
  check('Bag: choosing Classic blue mosaic', await pick(cp, 'Your liner design', 'Classic blue mosaic'));
  s = await state(cp);
  check('…changes the pool and the picks', /pt-persia-blue-mosaic\.jpg#m$/.test(s.floorKey) && s.picks[0] === 'Your finish=Classic blue mosaic', s.floorKey);
  await click(cp, '[data-liner-look=""]'); s = await state(cp);
  check('“All designs” shows all 21 again', s.vis.design === 21, s.vis.design);
  check('Bag: walls start tucked away behind one button', s.vis.walls === 1 && s.more.some(t => /^Choose different walls 25 designs$/.test(t)), s.vis.walls + ' ' + s.more.join(' | '));
  await shot(cp, 'Walls', '2-bag-walls.png', 60);
  await click(cp, '[data-liner-all]'); s = await state(cp);
  check('…and all 26 show when asked', s.vis.walls === 26, s.vis.walls);
  check('Bag: a feature wall can be chosen', await pick(cp, 'Walls', 'Blue lattice border wall'));
  s = await state(cp);
  check('…its printed border replaces the waterline border on the pool', s.bands === 0 && s.picks.includes('Waterline border=Printed in the design') && s.picks.includes('Walls=Blue lattice border wall'), s.picks.join('|'));
  await pick(cp, 'Walls', 'Same as your finish'); await pick(cp, 'Your liner design', 'Sand'); s = await state(cp);
  check('Bag: Sand has a real pool to look at', s.photoBtn);
  await click(cp, '[data-liner-view="photo"]');
  const photo = await cp.evaluate(() => new Promise(r => { const i = document.querySelector('.pc-liner-photo'); if (!i) return r(null); const done = () => r({ src: i.getAttribute('src'), w: i.naturalWidth, cap: document.querySelector('.pc-liner-photo-cap')?.textContent || '' }); if (i.complete) done(); else i.addEventListener('load', done, { once: true }); }));
  check('…and shows it', photo && /pool-plain-sand\.jpg$/.test(photo.src) && photo.w > 400 && /A real pool in this look: Sand/.test(photo.cap), JSON.stringify(photo));
  await shot(cp, 'Your liner design', '3-bag-real-pool.png', 60);
  await click(cp, '[data-liner-view="design"]'); await click(cp, '[data-liner-water="0"]'); s = await state(cp);
  check('Bag: “Without water” shows the empty pool', s.scene && !s.wet && s.water === 0);
  check('…and keeps the focus on the toggle', await cp.evaluate(() => document.activeElement?.getAttribute('data-liner-water') === '0'));
  await click(cp, '[data-liner-water="1"]');
  // preparation 400 + supply 2250 = 2650 + VAT = 3180
  check('Bag: priced as preparation plus supply and fitting', /3,180/.test(s.invest), s.invest.slice(0, 200));
  check('Bag: no maker or range names on the page', !RANGES.test(s.text), (s.text.match(RANGES) || [])[0]);
  check('Bag: every picture loads', !B.bad.length, B.bad.join(' '));
  check('Bag: no page errors', !cp.__errs.length, cp.__errs.join(' | '));
  await cp.close();

  // ---- Site lining
  const S = await open('site'); cp = S.cp; s = await state(cp);
  check('Site: the customer’s copy has no maker names', !MAKERS.test(S.raw), (S.raw.match(MAKERS) || [])[0]);
  check('Site: starts on Black slate, no border, walls and steps to match', s.picks.join('|') === 'Your finish=Black slate|Waterline border=None|Walls=Same as your finish|Steps and seats=Same as your finish', s.picks.join('|'));
  check('Site: every finish shows its price level', s.tiers === 66, s.tiers);
  check('Site: only the Premium supply group shows', s.headings.filter(h => /^Supply and installation/.test(h)).join() === 'Supply and installation: Premium finishes', s.headings.join(' | '));
  check('Site: the 3D pool has three steps', s.treads === 3 && s.floor === 1);
  check('Site: Black slate is anti-slip, so nothing to check', s.hints.length === 0, s.hints.join(' | '));
  // preparation 700 + Premium 8000 = 8700 + VAT = 10440
  check('Site: priced at the Premium level', /10,440/.test(s.invest), s.invest.slice(0, 160));
  await settled(cp); await shot(cp, 'Your finish', '4-site-finish.png', 60);
  check('Site: choosing White (Standard)', await pick(cp, 'Your finish', 'White'));
  s = await state(cp);
  check('…switches to the Standard supply group and price', s.headings.filter(h => /^Supply and installation/.test(h)).join() === 'Supply and installation: Standard finishes' && /8,040/.test(s.invest), s.invest.slice(0, 160));
  check('…and points out plain steps on a finish that isn’t anti-slip', s.hints.some(h => /White, is not an anti-slip finish\. For safety we recommend a textured anti-slip finish/.test(h)), s.hints.join(' | '));
  check('Site: steps start tucked away', s.vis.steps === 1 && s.more.some(t => /^Choose a different finish for the steps 8 designs$/.test(t)), s.more.join(' | '));
  await cp.evaluate(() => [...document.querySelectorAll('[data-liner-all]')].find(b => /steps/.test(b.textContent)).click()); await cp.waitForTimeout(300);
  check('Site: textured anti-slip steps can be chosen', await pick(cp, 'Steps, seats and ledges', 'Textured light grey'));
  s = await state(cp);
  check('…which clears the note and changes the steps on the pool', !s.hints.some(h => /anti-slip finish/.test(h)) && /relief-light-grey\.jpg$/.test(s.stepsKey) && s.picks.includes('Steps and seats=Textured light grey'), s.stepsKey + ' ' + s.hints.join('|'));
  await cp.evaluate(() => [...document.querySelectorAll('[data-liner-all]')].find(b => /walls/.test(b.textContent)).click()); await cp.waitForTimeout(300);
  check('Site: Luxury walls on a Standard finish can be chosen', await pick(cp, 'Walls', 'Dark slate'));
  s = await state(cp);
  check('…and are pointed out, with the price to be confirmed', s.hints.some(h => /Your walls, Dark slate, are a Luxury finish and the rest of your pool is Standard\. We can do this and will confirm the price\./.test(h)), s.hints.join(' | '));
  await pick(cp, 'Waterline border', 'Classic blue mosaic border'); s = await state(cp);
  check('Site: a mosaic border shows at the waterline', s.bands === 4 && /pattern-persia-blue\.jpg/.test(s.bandTex));
  await shot(cp, 'Steps, seats and ledges', '5-site-steps.png', 60);
  const inv = await cp.evaluate(() => document.querySelector('.pc-invest-lines')?.textContent || '');
  check('Site: “What is included” lists the finish, steps and fitting, without maker names', /White/.test(inv) && /Textured light grey/.test(inv) && /Supplied, welded and finished/.test(inv) && !RANGES.test(inv), inv.slice(0, 300));
  await pick(cp, 'Your finish', 'Dark slate'); s = await state(cp);
  check('Site: a Luxury finish is priced at the Luxury level', /14,040/.test(s.invest) && s.headings.filter(h => /^Supply and installation/.test(h)).join() === 'Supply and installation: Luxury finishes', s.invest.slice(0, 160));
  check('Site: no maker or range names on the page', !RANGES.test(s.text), (s.text.match(RANGES) || [])[0]);
  check('Site: every picture loads', !S.bad.length, S.bad.join(' '));
  check('Site: no page errors', !cp.__errs.length, cp.__errs.join(' | '));
  await cp.close();

  // ---- Bag liner or site lining
  const C = await open('both'); cp = C.cp; s = await state(cp);
  check('Choice: starts on a bag liner, showing only the bag package', s.headings.includes('Your liner design') && !s.headings.includes('Your finish') && s.headings.includes('Bag liner or site lining?'), s.headings.join(' | '));
  check('Choice: priced as the bag package', /3,180/.test(s.invest), s.invest.slice(0, 160));
  check('Choosing site lining works', await pick(cp, 'Bag liner or site lining?', 'Site lining'));
  s = await state(cp);
  check('…the site package replaces the bag package, at the Premium level', s.headings.includes('Your finish') && !s.headings.includes('Your liner design') && s.headings.filter(h => /^Supply and installation/.test(h)).join() === 'Supply and installation: Premium finishes' && /10,440/.test(s.invest), s.headings.join(' | '));
  check('…the pool switches to the site finish, with steps', s.treads === 3 && s.picks[0] === 'Your finish=Black slate', s.picks.join('|'));
  check('…the choice is saved', C.sent.some(x => x.selections && x.selections.length === 1 && C.proposal.sections.find(q => q.id === x.sectionId)?.liner === 'type'));
  await shot(cp, 'Bag liner or site lining?', '6-choice.png');
  await pick(cp, 'Bag liner or site lining?', 'Bag liner'); s = await state(cp);
  check('Switching back brings the bag package and price back', s.headings.includes('Your liner design') && !s.headings.includes('Your finish') && /3,180/.test(s.invest));
  check('Choice: no page errors', !cp.__errs.length, cp.__errs.join(' | '));
  await cp.close();

  // ---- An older quote, with a range step
  const O = await open('old'); cp = O.cp; s = await state(cp);
  check('Older quote: the range step and its swatch filter still work', s.picks[0] === 'Style=Stone range' && s.vis.finish === 58 && s.more.some(t => /Show designs from every range\s*8 more/.test(t)), s.picks.join('|') + ' ' + s.vis.finish + ' ' + s.more.join(' | '));
  await pick(cp, 'Your finish', 'Black slate'); await cp.evaluate(() => document.querySelector('[data-liner-all]').click()); await cp.waitForTimeout(300);
  await pick(cp, 'Your finish', 'White'); s = await state(cp);
  check('Older quote: a finish from another range is pointed out', s.hints.some(h => /White \(floor\) is from the Plain range, not “Stone range”/.test(h)), s.hints.join(' | '));
  check('Older quote: drawn on the 3D pool too', s.scene && s.floor === 1);
  check('Older quote: no page errors', !cp.__errs.length, cp.__errs.join(' | '));
  await cp.close();

  // ---- Phone
  const P = await open('site', 390); cp = P.cp;
  await cp.evaluate(() => { const s = [...document.querySelectorAll('section')].find(s => s.querySelector('h2')?.textContent === 'Your finish'); s.scrollIntoView({ block: 'start', behavior: 'instant' }); }); await settled(cp); await cp.waitForTimeout(600);
  const phone = await cp.evaluate(() => { const st = document.querySelector('.pc-liner-stage'), sc = document.querySelector('.pc-p3'); return { wide: document.documentElement.scrollWidth, height: st ? st.getBoundingClientRect().height : 0, stage: st ? Math.round(st.getBoundingClientRect().width) : 0, scene: sc ? Math.round(sc.getBoundingClientRect().width) : 0, k: sc ? Number(sc.style.getPropertyValue('--p3k')) : 0 }; });
  check('On a phone nothing is too wide, and the pool fits its frame', phone.wide <= 392 && phone.stage > 300 && phone.scene === phone.stage && Math.abs(phone.k - Math.min(phone.stage / 800, phone.height / 500)) < 0.01, JSON.stringify(phone));
  if (OUT) await cp.screenshot({ path: path.join(OUT, '7-phone.png') });
  check('Phone: no page errors', !cp.__errs.length, cp.__errs.join(' | '));
  check('No page errors in Quote Studio', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.169 liner design first, in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
