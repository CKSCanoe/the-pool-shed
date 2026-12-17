// v1.168 site lining and "Bag liner or site lining", in a real browser (built app, sample data, no server). Site lining:
// the membrane range picks which swatches show (others behind a button), the drawing gains steps, a floor from another
// range and plain steps on a non-slip floor are pointed out. The choice starter shows only the chosen package and prices
// only that; switching swaps the package, the drawing and the total. Phones get the same, stacked.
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
  // Two quotes from the new starters, with sample prices only.
  const made = await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio, names = E.templates().filter(t => /STARTER/.test(t.id)).map(t => t.name);
    const price = q => q.sections.forEach(s => s.options.forEach((o, i) => {
      if (s.title === 'Preparing your pool') o.unitPrice = s.when === 'type-site' || q.projectName === 'Sample site' ? 700 : 400;
      if (s.liner === 'style') o.unitPrice = (s.when === 'type-site' || q.projectName === 'Sample site') ? 6000 + i * 500 : 2000 + i * 250;
      if (s.title === 'Installation') o.unitPrice = 1200;
      if (s.title === 'Finishing touches') o.unitPrice = 300; }));
    const site = E.fromTemplate('QTPL-STARTER-SITE-LINER', { customerId: 'C-QA', projectName: 'Sample site', workflow: 'project' }); price(site); E.touch(site);
    const both = E.fromTemplate('QTPL-STARTER-LINER-CHOICE', { customerId: 'C-QA', projectName: 'Sample choice', workflow: 'project' }); price(both); E.touch(both);
    window.__QA = { site: site.id, both: both.id };
    const t = id => E.totals(E.getQuote(id)).net, tb = E.getQuote(both.id), type = tb.sections.find(s => s.liner === 'type');
    const bagNet = t(both.id); type.options.forEach(o => o.selected = o.liner === 'type-site'); const siteNet = t(both.id); type.options.forEach(o => o.selected = o.liner === 'type-bag'); E.touch(tb);
    active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(both.id);
    return { names, siteNet: t(site.id), bagNet, siteNetBoth: siteNet };
  });
  check('Quote Studio offers all three liner starters', ['Bag liner replacement', 'Site lining', 'Bag liner or site lining'].every(n => made.names.includes(n)), made.names.join(' | '));
  check('Quote Studio prices only the chosen package', made.bagNet === 400 + 2250 + 1200 && made.siteNetBoth === 700 + 8000, made.bagNet + ' / ' + made.siteNetBoth);
  check('Site lining: fitting included, so the total is preparation and the membrane', made.siteNet === 700 + 8000, made.siteNet);
  await page.waitForTimeout(500);
  const whenUi = await page.evaluate(() => { const W = window.PoolShedQuoteStudioWorkspace; return !!W; });

  const open = async (key) => {
    const pv = await page.evaluate(k => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA[k])), key);
    const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pv);
    const proposal = JSON.parse(raw).proposal || JSON.parse(raw), sent = [], bad = [];
    const cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message));
    cp.on('response', r => { if (/quote-library/.test(r.url()) && r.status() !== 200) bad.push(r.url()); });
    await cp.route(/\/api\/quote\?action=/, r => { const a = new URL(r.request().url()).searchParams.get('action'); if (a === 'public') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ proposal, publication: { id: 'PUB-QA', quoteId: 'Q-QA', version: 1, status: 'live', permissions: 'standard' }, customerState: { selections: {} }, extras: [] }) }); if (a === 'choice') { try { sent.push(JSON.parse(r.request().postData() || '{}')); } catch (_) {} } return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await cp.goto(url + 'proposal.html?token=qa-link', { waitUntil: 'load' });
    await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 });
    return { cp, proposal, sent, bad };
  };
  const state = cp => cp.evaluate(() => {
    const pv = document.querySelector('[data-liner-preview]'), svg = pv && pv.querySelector('svg');
    const sec = t => [...document.querySelectorAll('section')].find(s => (s.querySelector('h2')?.textContent || '') === t);
    const vis = t => { const s = sec(t); return s ? [...s.querySelectorAll('.pc-swatch')].filter(x => getComputedStyle(x).display !== 'none').length : -1; };
    return { picks: pv ? [...pv.querySelectorAll('.pc-liner-picks li')].map(li => li.querySelector('small').textContent + '=' + li.querySelector('b').textContent) : [],
      hints: pv ? [...pv.querySelectorAll('.pc-liner-hints p')].map(p => p.textContent) : [], steps: !!(svg && svg.querySelector('.pc-liner-steps')),
      imgs: svg ? [...svg.querySelectorAll('pattern image')].map(i => i.getAttribute('href').split('/').pop()) : [],
      headings: [...document.querySelectorAll('section h2')].map(h => h.textContent), floorVisible: vis('Floor'), wallVisible: vis('Walls'),
      more: [...document.querySelectorAll('[data-liner-all]')].map(b => b.textContent), bar: document.querySelector('.pc-project-bar')?.innerText || '' };
  });
  const pick = (cp, part, title) => cp.evaluate(({ part, title }) => { const b = [...document.querySelectorAll('.pc-swatch-pick')].find(x => x.getAttribute('aria-label') === part + ': ' + title) || [...document.querySelectorAll('[data-option-card]')].find(c => c.querySelector('h3')?.textContent === title && c.closest('section').querySelector('h2')?.textContent === part)?.querySelector('.pc-select'); if (!b) return false; b.click(); return true; }, { part, title }).then(async ok => { await cp.waitForTimeout(350); return ok; });
  const shot = async (cp, heading, name, below) => { if (!OUT) return; await cp.evaluate(({ h, below }) => { const s = [...document.querySelectorAll('section')].find(s => (s.querySelector('h2')?.textContent || '') === h); if (s) { s.scrollIntoView({ block: 'start', behavior: 'instant' }); if (below) window.scrollBy(0, below); } }, { h: heading, below }); await cp.waitForTimeout(600); await cp.screenshot({ path: path.join(OUT, name) }); };

  // ---- Site lining
  const S = await open('site'); let cp = S.cp;
  let s = await state(cp);
  check('Site: the drawing starts on Aquasense Black Slate, walls to match, no border, steps to match', s.picks.join('|') === 'Style=CGT Aquasense natural stone|Floor=Black Slate|Walls=Same as the floor|Border=None|Steps=Same as the floor', s.picks.join('|'));
  check('Site: the drawing has steps, in the chosen finish', s.steps && s.imgs.filter(i => i === 'aquasense-black-slate.jpg').length >= 3, s.imgs.join());
  check('Site: Black Slate is anti-slip, so nothing to check', s.hints.length === 0, s.hints.join(' | '));
  check('Site: only the 16 Aquasense designs show for the floor, the rest behind a button', s.floorVisible === 16 && s.more.some(t => /Show designs from every range\s*50 more/.test(t)), s.floorVisible + ' ' + s.more.join(' | '));
  await shot(cp, 'Your membrane', '5-site-membrane.png'); await shot(cp, 'Floor', '6-site-floor.png');
  await cp.evaluate(() => document.querySelector('[data-liner-all]').click()); await cp.waitForTimeout(300); s = await state(cp);
  check('“Show designs from every range” shows all 66', s.floorVisible === 66 && s.more[0].startsWith('Show only CGT Aquasense'), s.floorVisible + ' ' + s.more[0]);
  check('Site: a floor from another range can still be chosen', await pick(cp, 'Floor', 'White'));
  s = await state(cp);
  check('…and is pointed out, with the price to be confirmed', s.hints.some(h => /White \(floor\) is from the Plain 2000 range, not “CGT Aquasense natural stone”\. Mixed ranges are possible/.test(h)), s.hints.join(' | '));
  check('…and plain steps on a floor that isn’t anti-slip are pointed out', s.hints.some(h => /White, is not an anti-slip finish/.test(h)));
  check('Site: choosing Relief anti-slip steps clears that', await pick(cp, 'Steps, seats and ledges', 'Relief Light Grey'));
  s = await state(cp);
  check('…and the steps change in the drawing', !s.hints.some(h => /anti-slip finish/.test(h)) && s.imgs.includes('relief-light-grey.jpg') && s.picks.includes('Steps=Relief Light Grey'), s.imgs.join() + ' ' + s.hints.join('|'));
  check('Site: changing the range to Plain 2000 clears the range note', await pick(cp, 'Your membrane', 'Renolit Plain 2000'));
  s = await state(cp);
  check('…nothing left to check, and the floor list follows the range', s.hints.length === 0 && s.floorVisible === 66, s.hints.join(' | ') + ' ' + s.floorVisible);
  await cp.evaluate(() => document.querySelectorAll('[data-liner-all]')[0].click()); await cp.waitForTimeout(300); s = await state(cp);
  check('…and back to only Plain 2000 colours', s.floorVisible === 8, s.floorVisible);
  await pick(cp, 'Waterline border', 'Persia Blue'); s = await state(cp);
  check('Site: a mosaic border shows at the waterline', s.imgs.includes('pattern-persia-blue.jpg') && s.picks.includes('Border=Persia Blue'), s.picks.join('|'));
  await shot(cp, 'Steps, seats and ledges', '7-site-steps.png');
  const inv = await cp.evaluate(() => document.querySelector('.pc-invest-lines')?.textContent || '');
  check('Site: “What is included” lists the membrane, colours and fitting', /Renolit Plain 2000/.test(inv) && /White/.test(inv) && /Relief Light Grey/.test(inv) && /Supplied, welded and finished/.test(inv), inv.slice(0, 300));
  // preparation 700 + Plain 2000 6000 = 6700 + VAT = 8040
  check('Site: the price is preparation and the membrane, fitting included', /8,040/.test(await cp.evaluate(() => document.querySelector('[data-track-section="investment"]')?.innerText || '')));
  check('Site: every picture loads', !S.bad.length, S.bad.join(' '));
  check('Site: no page errors', !cp.__errs.length, cp.__errs.join(' | '));
  await cp.close();

  // ---- Bag liner or site lining
  const B = await open('both'); cp = B.cp;
  s = await state(cp);
  check('Choice: starts on a bag liner, showing only the bag package', s.headings.includes('Your liner style') && !s.headings.includes('Your membrane') && s.headings.filter(h => h === 'Floor').length === 1 && s.headings.includes('Bag liner or site lining?'), s.headings.join(' | '));
  check('Choice: the bag drawing has no steps', !s.steps && s.picks[0] === 'Style=Plain with tile band');
  const t1 = await cp.evaluate(() => document.querySelector('[data-track-section="investment"]')?.innerText || '');
  // bag: 400 + 2250 + 1200 = 3850 + VAT = 4620
  check('Choice: priced as the bag package', /4,620/.test(t1), t1.slice(0, 200));
  check('Choice: the two cards say the price is below', await cp.evaluate(() => [...document.querySelectorAll('[data-option-card] .pc-option-price strong')].slice(0, 2).every(x => x.textContent === 'Priced below')));
  await shot(cp, 'Bag liner or site lining?', '8-choice.png');
  check('Choosing site lining works', await pick(cp, 'Bag liner or site lining?', 'Site lining'));
  s = await state(cp);
  check('…the site package replaces the bag package', s.headings.includes('Your membrane') && s.headings.includes('Steps, seats and ledges') && !s.headings.includes('Your liner style') && !s.headings.includes('Tile band'), s.headings.join(' | '));
  check('…the drawing switches to the site finish, with steps', s.steps && s.picks[0] === 'Style=CGT Aquasense natural stone', s.picks.join('|'));
  const t2 = await cp.evaluate(() => document.querySelector('[data-track-section="investment"]')?.innerText || '');
  // site: 700 + 8000 = 8700 + VAT = 10440
  check('…and the price is the site package only', /10,440/.test(t2) && !/4,620/.test(t2), t2.slice(0, 200));
  check('…the choice is saved', B.sent.some(x => x.selections && x.selections.length === 1 && B.proposal.sections.find(q => q.id === x.sectionId)?.liner === 'type'));
  const lines = await cp.evaluate(() => document.querySelector('.pc-invest-lines')?.textContent || '');
  check('…“What is included” has nothing from the bag package', !/Plain with tile band|Leak test, liner removal/.test(lines) && /Drain, strip and prepare/.test(lines), lines.slice(0, 300));
  await shot(cp, 'Your membrane', '9-choice-site.png');
  await pick(cp, 'Bag liner or site lining?', 'Bag liner'); s = await state(cp);
  check('Switching back brings the bag package and price back', s.headings.includes('Your liner style') && !s.headings.includes('Your membrane') && /4,620/.test(await cp.evaluate(() => document.querySelector('[data-track-section="investment"]')?.innerText || '')));
  await cp.setViewportSize({ width: 390, height: 844 }); await cp.waitForTimeout(300);
  check('On a phone nothing is too wide', await cp.evaluate(() => document.documentElement.scrollWidth <= 392));
  check('Choice: every picture loads', !B.bad.length, B.bad.join(' '));
  check('No page errors', !errs.length && !cp.__errs.length, errs.concat(cp.__errs).join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.168 site lining and the choice, in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
