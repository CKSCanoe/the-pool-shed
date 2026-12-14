// v1.158 background music in a real browser (built app, sample data, no server; v1.164: Secluded River Pool, and a button
// that says what it does): the song plays by itself on the
// customer's proposal, quietly and on a loop, until they press the music button on the bar with the total; off is
// remembered; where a browser holds sound back it starts at the first tap; never when the quote has music off; and the
// button fits on a phone. Needs Chrome. Pass a folder as the first argument to save screenshots there.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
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
  browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(() => { const A = window.Audio; window.__songs = []; window.Audio = function(src){ const a = new A(src); window.__songs.push(a); return a; }; });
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




  const open = async (c, w) => { const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote))); const cp = await c.newPage(); await cp.setViewportSize({ width: w || 1440, height: 1000 }); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message)); await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' }); await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 }); await cp.waitForTimeout(1800); return cp; };
  const state = cp => cp.evaluate(() => { const a = (window.__songs || [])[0], b = document.querySelector('.pc-project-bar [data-song-toggle]'); return { n: (window.__songs || []).length, src: a ? a.src : '', loop: a ? a.loop : null, paused: a ? a.paused : null, t: a ? a.currentTime : 0, vol: a ? a.volume : 0, pressed: b ? b.getAttribute('aria-pressed') : null, label: b ? b.textContent : '', saved: localStorage.getItem('poolShedProposalMusic') }; });
  const file = await page.evaluate(async () => { const r = await fetch('/assets/audio/secluded-river-pool.mp3'); const b = await r.arrayBuffer(); const u = new Uint8Array(b); return { ok: r.ok, size: b.byteLength, frame: u[0] === 0xff && (u[1] & 0xe0) === 0xe0, tags: new TextDecoder('latin1').decode(u.slice(0, 4000)).includes('ID3') }; });
  check('The song is served, an MP3 with its tags removed', file.ok && file.size > 3e6 && file.frame && !file.tags, JSON.stringify(file));
  let cp = await open(ctx, 1440), s = await state(cp);
  check('Secluded River Pool plays by itself when the proposal opens', s.n === 1 && /assets\/audio\/secluded-river-pool\.mp3$/.test(s.src) && s.paused === false && s.t > .3, JSON.stringify(s));
  check('…on a loop, quietly', s.loop === true && s.vol > .05 && s.vol <= .36, s.vol);
  check('The bar with the total has a music button that says Turn music off', s.pressed === 'true' && /Turn music off/.test(s.label) && await cp.evaluate(() => !!document.querySelector('.pc-project-bar #pcSelectionSummary') && !!document.querySelector('.pc-project-bar [data-song-toggle] svg')), s.label);
  if (OUT) await cp.locator('.pc-project-bar').screenshot({ path: path.join(OUT, '2-music-on.png') });
  await cp.click('.pc-project-bar [data-song-toggle]'); await cp.waitForTimeout(1200); s = await state(cp);
  check('Pressing it turns the music off and the button then says Turn music on', s.paused === true && s.pressed === 'false' && /Turn music on/.test(s.label) && s.saved === 'off', JSON.stringify(s));
  if (OUT) await cp.locator('.pc-project-bar').screenshot({ path: path.join(OUT, '3-music-off.png') });
  // Choices re-draw the page: the button keeps its state
  await cp.evaluate(() => { const b = [...document.querySelectorAll('.pc-option .pc-select')].find(x => !/selected/i.test(x.textContent)); if (b) b.click(); }); await cp.waitForTimeout(600); s = await state(cp);
  check('Changing a choice keeps the music off', s.paused === true && s.pressed === 'false', JSON.stringify(s));
  const pv2 = cp.url(); await cp.close();
  cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message)); await cp.goto(pv2, { waitUntil: 'load' }); await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 }); await cp.waitForTimeout(1500); s = await state(cp);
  check('Off is remembered next time', (s.paused === true || s.n === 0) && s.pressed === 'false', JSON.stringify(s));
  await cp.click('.pc-project-bar [data-song-toggle]'); await cp.waitForTimeout(1200); s = await state(cp);
  check('Pressing it again plays it again', s.paused === false && s.pressed === 'true' && s.saved === null, JSON.stringify(s));
  await cp.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }); await cp.waitForTimeout(1500); s = await state(cp);
  check('It pauses while the page is hidden', s.paused === true, JSON.stringify(s));
  await cp.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }); await cp.waitForTimeout(800); s = await state(cp);
  check('…and carries on when they come back', s.paused === false, JSON.stringify(s));
  // v1.164 the painting's own piano has gone: the background music is the only music
  const lifeButtons = await cp.evaluate(() => [...document.querySelectorAll('#pcLayout [data-life-action]')].map(b => b.dataset.lifeAction).join(','));
  check('The painting has no piano button of its own any more', lifeButtons.length > 0 && !/music/.test(lifeButtons), lifeButtons);
  check('…and only one music button on the page', await cp.evaluate(() => document.querySelectorAll('[data-song-toggle]').length === 1 && !document.querySelector('[data-life-action="music"]')));
  check('No errors', !cp.__errs.length, cp.__errs.join(' | ')); await cp.close();
  // Phone: the speaker with a word
  const ph = await open(ctx, 390);
  const pb = await ph.evaluate(() => { const b = document.querySelector('.pc-project-bar [data-song-toggle]'), r = b && b.getBoundingClientRect(), sh = b && b.querySelector('.pc-music-short'); return b ? { w: Math.round(r.width), vis: r.width > 0 && r.right <= innerWidth, label: b.getAttribute('aria-label'), word: sh && getComputedStyle(sh).display !== 'none' ? sh.textContent : '', fs: sh ? parseFloat(getComputedStyle(sh).fontSize) : 0 } : null; });
  check('On a phone it shows the speaker with Mute, and fits', pb && pb.vis && pb.w <= 110 && pb.word === 'Mute' && pb.fs >= 12 && /Turn the music off/.test(pb.label), JSON.stringify(pb));
  if (OUT) await ph.locator('.pc-project-bar').screenshot({ path: path.join(OUT, '4-music-phone.png') });
  await ph.close();
  // Music turned off for the quote: no song at all
  await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); q.presentation = Object.assign({}, q.presentation, { song: 'off' }); E.touch(q); });
  const offPage = await open(ctx, 1440); s = await state(offPage);
  check('With background music off for the quote: no song and no button', s.n === 0 && s.pressed === null, JSON.stringify(s)); await offPage.close();
  await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); q.presentation.song = 'rolling-downs'; /* a quote saved before v1.164 still plays the song */ E.touch(q); });
  // Quote Studio has the choice
  await tab('Proposal');
  check('Quote details has the Background music choice', await page.evaluate(() => { const s = document.querySelector('#qsProposalForm [name="song"]'); return !!s && [...s.options].map(o => o.value).join() === 'secluded-river-pool,off' && /Secluded River Pool/.test(s.options[0].textContent); }));
  // A browser that holds sound back until the page is touched: it starts at the first tap
  const b2 = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=document-user-activation-required'] });
  const c2 = await b2.newContext({ viewport: { width: 1440, height: 1000 } }); await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await c2.addInitScript(() => { const A = window.Audio; window.__songs = []; window.Audio = function(src){ const a = new A(src); window.__songs.push(a); return a; }; });
  const pvKey = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pvKey);
  const g = await c2.newPage(); await g.goto(url + 'proposal.html', { waitUntil: 'load' }); await g.evaluate(([k, v]) => localStorage.setItem('poolShedQuotePreview:' + k, v), [pvKey, raw]);
  await g.goto(url + 'proposal.html?preview=' + pvKey, { waitUntil: 'load' }); await g.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 }); await g.waitForTimeout(1200);
  s = await state(g);
  check('Where sound is held back it waits, still showing on', s.paused === true && s.pressed === 'true', JSON.stringify(s));
  await g.mouse.click(700, 300); await g.waitForTimeout(1200); s = await state(g);
  check('…and starts at the first tap', s.paused === false && s.t > .2, JSON.stringify(s));
  await b2.close();
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.158 background music in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
