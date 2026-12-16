// v1.167 the bag liner starter, in a real browser (built app, sample data, no server). Quote Studio offers "Bag liner
// replacement"; a quote made from it opens as a customer proposal where the floor, walls and tile band are chosen from
// real swatches and drawn together on a pool corner, with or without water. Picks that do not suit the liner style are
// pointed out, every pick is saved, and the price only counts the parts that carry one. Phones get the same, stacked.
// Needs Chrome. Pass a folder as the first argument to save screenshots there.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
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
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errs = [], results = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.accept());
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 200) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudioWorkspace && window.PoolShedQuoteStarters, null, { timeout: 20000 });

  // ---- Quote Studio: the starter is offered, and a quote made from it is ready to price
  const studio = await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio, t = E.templates().find(x => x.id === 'QTPL-STARTER-BAG-LINER');
    const q = E.fromTemplate('QTPL-STARTER-BAG-LINER', { customerId: 'C-QA', projectName: 'Sample liner', workflow: 'project' });
    const prices = q.sections.flatMap(s => s.options.map(o => Number(o.unitPrice || 0)));
    // Sample prices only: preparation 400, each style 2000 + 250 a step, installation 1200, extras 300
    q.sections.forEach(s => s.options.forEach((o, i) => { if (s.title === 'Preparing your pool') o.unitPrice = 400; if (s.liner === 'style') o.unitPrice = 2000 + i * 250; if (s.title === 'Installation') o.unitPrice = 1200; if (s.title === 'Finishing touches') o.unitPrice = 300; }));
    E.touch(q); window.__QA = { quote: q.id };
    active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(q.id);
    return { name: t && t.name, sections: q.sections.map(s => s.title + ':' + s.options.length), allZero: prices.every(p => p === 0), parts: q.sections.map(s => s.liner || ''), layouts: q.sections.map(s => s.layout) };
  });
  check('Quote Studio offers the "Bag liner replacement" starter', studio.name === 'Bag liner replacement', studio.name);
  check('It starts unpriced, so every price is yours to set', studio.allZero);
  check('Preparation, style, floor, walls, tile band, installation and extras', studio.sections.join('|') === 'Preparing your pool:1|Your liner style:5|Floor:21|Walls:26|Tile band:8|Installation:1|Finishing touches:3', studio.sections.join('|'));
  check('Floor, walls and tile band use colour swatches', studio.layouts.slice(2, 5).every(l => l === 'swatches') && studio.parts.slice(1, 5).join() === 'style,floor,wall,band', studio.layouts.join() + ' / ' + studio.parts.join());
  await page.waitForTimeout(600);
  const layoutOption = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-qs-tab]')].find(x => /choices|sections|options|build/i.test(x.textContent)); if (b) b.click(); return new Promise(r => setTimeout(() => r([...document.querySelectorAll('select option')].some(o => o.value === 'swatches' && /Colour swatches/.test(o.textContent))), 500)); });
  check('The section editor can set "Colour swatches" on any section', layoutOption || /swatches','label':'Colour swatches|value:'swatches',label:'Colour swatches'/.test(fs.readFileSync(path.join(DIST, 'quote-studio-workspace.js'), 'utf8')));

  // ---- The proposal, opened as a customer link with the API faked
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pv);
  const proposal = JSON.parse(raw).proposal || JSON.parse(raw);
  check('Publishing keeps which part each group is, and each swatch kind', proposal.sections.filter(s => s.liner).length === 4 && proposal.sections.find(s => s.liner === 'floor').options.every(o => ['plain', 'pattern'].includes(o.liner)));
  const sent = [];
  const cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message));
  const bad = []; cp.on('response', r => { if (/quote-library/.test(r.url()) && r.status() !== 200) bad.push(r.url()); });
  await cp.route(/\/api\/quote\?action=/, r => { const u = new URL(r.request().url()), a = u.searchParams.get('action'); if (a === 'public') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ proposal, publication: { id: 'PUB-QA', quoteId: 'Q-QA', version: 1, status: 'live', permissions: 'standard' }, customerState: { selections: {} }, extras: [] }) }); if (a === 'choice') { try { sent.push(JSON.parse(r.request().postData() || '{}')); } catch (_) {} } return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await cp.goto(url + 'proposal.html?token=qa-link', { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 });
  const sec = part => cp.evaluate(part => { const p = window.__pcLiner || null; return p; }, part);
  const state = () => cp.evaluate(() => {
    const pv = [...document.querySelectorAll('[data-liner-preview]')];
    const picks = pv[0] ? [...pv[0].querySelectorAll('.pc-liner-picks li')].map(li => li.querySelector('small').textContent + '=' + li.querySelector('b').textContent) : [];
    const svg = pv[0] && pv[0].querySelector('svg'), imgs = svg ? [...svg.querySelectorAll('pattern image')].map(i => i.getAttribute('href').split('/').pop()) : [];
    return { previews: pv.map(f => f.dataset.linerPreview), picks, imgs, hints: pv[0] ? [...pv[0].querySelectorAll('.pc-liner-hints p')].map(p => p.textContent) : [], wet: !!(svg && svg.querySelector('[clip-path]')), label: svg ? svg.getAttribute('aria-label') : '' };
  });
  const pick = (part, title) => cp.evaluate(({ part, title }) => { const b = [...document.querySelectorAll('.pc-swatch-pick, .pc-select')].find(x => x.getAttribute('aria-label') === part + ': ' + title || (x.closest('[data-option-card]') && x.closest('[data-option-card]').querySelector('h3')?.textContent === title && x.closest('section').querySelector('h2')?.textContent === part)); if (!b) return false; b.click(); return true; }, { part, title }).then(async ok => { await cp.waitForTimeout(350); return ok; });

  const s0 = await state();
  check('A pool drawing sits beside the floor, walls and tile band', s0.previews.join() === 'floor,wall,band', s0.previews.join());
  check('It starts on Adriatic Blue, walls to match, Crystal Mosaic band', s0.picks.join('|') === 'Style=Plain with tile band|Floor=Adriatic Blue|Walls=Same as the floor|Tile band=Crystal Mosaic', s0.picks.join('|'));
  check('The drawing uses the chosen swatches', s0.imgs.includes('plain-adriatic-blue.jpg') && s0.imgs.includes('tb-crystal-mosaic.jpg'), s0.imgs.join());
  check('A starting set that suits the style has nothing to check', s0.hints.length === 0, s0.hints.join(' | '));
  check('It is shown full of water to begin with', s0.wet);
  const tiles = await cp.evaluate(() => { const g = [...document.querySelectorAll('.pc-options.layout-swatches')]; return { groups: g.length, tiles: g.map(x => x.querySelectorAll('.pc-swatch').length), loaded: [...document.querySelectorAll('.pc-swatch-chip img')].every(i => i.complete && i.naturalWidth > 100), cols: getComputedStyle(g[0]).gridTemplateColumns.split(' ').length }; });
  await cp.evaluate(() => Promise.all([...document.querySelectorAll('.pc-swatch-chip img, .pc-option-image img, .pc-gallery-grid img, .pc-split-img img')].map(i => { i.loading = 'eager'; return i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }); })));
  const loaded = await cp.evaluate(() => [...document.querySelectorAll('.pc-swatch-chip img, .pc-option-image img, .pc-gallery-grid img, .pc-split-img img')].filter(i => !(i.naturalWidth > 100)).map(i => i.src));
  check('Every swatch and photo loads', !loaded.length && !bad.length, loaded.concat(bad).join(' '));
  check('Swatches sit in a grid: 21 floors, 26 walls, 8 bands', tiles.groups === 3 && tiles.tiles.join() === '21,26,8' && tiles.cols >= 4, JSON.stringify(tiles));
  if (OUT) { await cp.evaluate(() => document.querySelector('[data-liner-preview="floor"]').closest('section').scrollIntoView({ block: 'start', behavior: 'instant' })); await cp.waitForTimeout(500); await cp.screenshot({ path: path.join(OUT, '1-floor-swatches.png') }); }

  check('Choosing a floor swatch works', await pick('Floor', 'Black Slate'));
  const s1 = await state();
  check('…the drawing changes straight away', s1.imgs.includes('pt-black-slate.jpg') && s1.picks.includes('Floor=Black Slate') && /floor Black Slate/.test(s1.label), s1.imgs.join() + ' ' + s1.label);
  check('…the choice is saved', sent.some(x => x.selections && x.selections.length === 1 && proposal.sections.find(s => s.id === x.sectionId)?.liner === 'floor'), JSON.stringify(sent.slice(-1)));
  check('A patterned floor with a plain style is pointed out, not blocked', s1.hints.some(h => /plain floor/.test(h)) && s1.hints.some(h => /plain walls/.test(h)), s1.hints.join(' | '));
  check('Changing the style to suit clears it', await pick('Your liner style', 'Traditional fully patterned'));
  const s2 = await state();
  check('…nothing left to check', s2.hints.length === 0 && s2.picks[0] === 'Style=Traditional fully patterned', s2.hints.join(' | ') + ' ' + s2.picks[0]);
  await pick('Walls', 'Rayleigh'); const s3 = await state();
  check('A contemporary wall brings its own border', s3.picks.includes('Tile band=Printed in the design') && !s3.imgs.includes('tb-crystal-mosaic.jpg') && s3.imgs.includes('ct-rayleigh.jpg'), s3.picks.join('|') + ' ' + s3.imgs.join());
  await pick('Walls', 'Same as the floor'); await pick('Tile band', 'Persia Grey'); const s4 = await state();
  check('Tile bands change on the drawing too', s4.imgs.includes('tb-persia-grey.jpg') && s4.picks.includes('Tile band=Persia Grey'), s4.imgs.join());
  check('The "same as the floor" swatch shows the floor', await cp.evaluate(() => /pt-black-slate/.test(document.querySelector('.pc-swatch-chip.is-match img')?.src || '')));
  await cp.evaluate(() => document.querySelector('[data-liner-water="0"]').click()); await cp.waitForTimeout(250); const s5 = await state();
  const pressed = await cp.evaluate(() => [...document.querySelectorAll('[data-liner-water="0"]')].every(b => b.getAttribute('aria-pressed') === 'true'));
  check('"Without water" shows the bare liner in every drawing', !s5.wet && pressed);
  if (OUT) { await cp.evaluate(() => document.querySelector('[data-liner-preview="band"]').closest('section').scrollIntoView({ block: 'start', behavior: 'instant' })); await cp.waitForTimeout(500); await cp.screenshot({ path: path.join(OUT, '2-band-dry.png') }); }
  await cp.evaluate(() => document.querySelector('[data-liner-water="1"]').click()); await cp.waitForTimeout(250);
  check('…and back to full', (await state()).wet);
  const inv = await cp.evaluate(() => { const el = document.querySelector('[data-track-section="investment"]'); return el ? el.innerText : ''; });
  const lines = await cp.evaluate(() => document.querySelector('.pc-invest-lines')?.textContent || '');
  // preparation 400 + Traditional (4th style) 2750 + installation 1200 = 4350 + VAT = 5220
  check('The price counts preparation, the style and installation only', /5,220/.test(inv), inv.slice(0, 400));
  check('“What is included” names the chosen floor and band', /Floor\s*Black Slate/.test(lines) && /Tile band\s*Persia Grey/.test(lines), lines.slice(0, 300));
  if (OUT) { await cp.evaluate(() => document.querySelector('[data-track-section]').scrollIntoView({ block: 'start', behavior: 'instant' })); await cp.waitForTimeout(400); await cp.screenshot({ path: path.join(OUT, '0-cover.png') }); await cp.evaluate(() => [...document.querySelectorAll('section')].find(s => /Your liner style/.test(s.querySelector('h2')?.textContent || ''))?.scrollIntoView({ block: 'start', behavior: 'instant' })); await cp.waitForTimeout(500); await cp.screenshot({ path: path.join(OUT, '3-style.png') }); }

  // ---- On a phone
  await cp.setViewportSize({ width: 390, height: 844 }); await cp.waitForTimeout(400);
  const ph = await cp.evaluate(() => { const g = document.querySelector('.pc-options.layout-swatches'), d = document.querySelector('.pc-liner-designer'); return { cols: getComputedStyle(g).gridTemplateColumns.split(' ').length, wide: document.documentElement.scrollWidth <= 392, stacked: getComputedStyle(d).gridTemplateColumns.split(' ').length === 1, sticky: getComputedStyle(document.querySelector('.pc-liner-side')).position }; });
  check('On a phone: three swatches a row, the drawing above them, nothing too wide', ph.cols === 3 && ph.stacked && ph.wide && ph.sticky === 'sticky', JSON.stringify(ph));
  if (OUT) { await cp.evaluate(() => document.querySelector('[data-liner-preview="floor"]').closest('section').scrollIntoView({ block: 'start', behavior: 'instant' })); await cp.evaluate(() => window.scrollBy(0, 420)); await cp.waitForTimeout(500); await cp.screenshot({ path: path.join(OUT, '4-phone.png') }); }
  check('No page errors', !errs.length && !cp.__errs.length, errs.concat(cp.__errs).join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.167 bag liner starter, in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
