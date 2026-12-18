// v1.150: the watercolour pool on the real customer page (built app, sample data, no server). Opens a sample proposal,
// checks the painting and its numbered key, changes choices the way a customer does and checks that the painting and the
// key follow (new features painted in, removed ones gone), then checks the phone layout, reduced motion, the staff
// preview inside the editor, and that the page falls back to the plain plan if the painting cannot load. Needs Chrome.
// Pass a folder as the first argument to save screenshots there.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };
const OUT = process.argv[2] || '';
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'none'";

function serve() {
  const server = http.createServer((req, res) => {
    const raw = decodeURIComponent(req.url.split('?')[0]);
    if (raw === '/config.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('window.POOL_SHED_CONFIG = {"supabaseUrl":"","supabasePublishableKey":"","secureWorkspaceWrites":false};'); }
    if (raw === '/service-worker.js') { res.statusCode = 404; return res.end(); }
    let p = path.resolve(DIST, raw === '/' ? 'index.html' : raw === '/proposal' ? 'proposal.html' : raw.slice(1));
    if (!p.startsWith(DIST)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(p) && !path.extname(p)) p = path.join(DIST, 'index.html');
    // The customer page is served with the live security policy, so anything inline that the policy blocks shows up here.
    if (path.basename(p) === 'proposal.html') res.setHeader('Content-Security-Policy', CSP);
    try { res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream'); res.end(fs.readFileSync(p)); } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
let server, browser;
(async () => {
  server = await serve(); const url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const results = [];
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 200) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  // A sample quote from the starter template, published to a staff preview the customer page can open.
  const app = await ctx.newPage(); const appErrs = []; app.on('pageerror', e => appErrs.push(e.message));
  await app.goto(url, { waitUntil: 'load' });
  await app.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudio && window.PoolShedQuoteStarters, null, { timeout: 20000 });
  const pid = await app.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const E = window.PoolShedQuoteStudio;
    const q = E.fromTemplate('QTPL-STARTER-POOL-BUILD', { customerId: 'C-QA', projectName: 'Sample family pool', workflow: 'project' });
    let p = 1500; q.sections.forEach(s => s.options.forEach(o => { if (s.rule !== 'locked') { o.unitPrice = p; o.costSnapshot = Math.round(p * .62); p += 700; } }));
    q.layout = Object.assign({}, q.layout || {}, { shape: 'rectangle', length: 10, width: 4, shallowDepth: 1.1, deepDepth: 1.8 });
    E.touch(q); return E.savePreview(E.getQuote(q.id));
  });
  check('Sample proposal published to a staff preview', !!pid, pid);

  async function open(vp, opts = {}) {
    // One browser profile throughout, so every page can open the sample preview saved on this device.
    const pg = await ctx.newPage(); await pg.setViewportSize({ width: vp.w, height: vp.h });
    if (opts.reducedMotion) await pg.emulateMedia({ reducedMotion: 'reduce' });
    if (opts.noPainting) await pg.route(/quote-pool-sketch\.js/, r => r.abort());
    pg.__errs = []; pg.on('pageerror', e => pg.__errs.push(e.message));
    pg.on('console', m => { if (m.type() === 'error' && /Content Security Policy|Refused/i.test(m.text())) pg.__errs.push('CSP: ' + m.text()); });
    await pg.goto(url + 'proposal.html?preview=' + pid + (opts.query || ''), { waitUntil: 'load' });
    await pg.waitForFunction(() => !document.getElementById('pcOpening') && document.getElementById('pcLayout'), null, { timeout: 20000 });
    await pg.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    return pg;
  }
  const toLayout = async pg => { await pg.evaluate(() => { const e = document.getElementById('pcLayout'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); }); await pg.waitForTimeout(3600); };
  const shot = async (pg, name) => { if (OUT) await pg.locator('#pcLayout').screenshot({ path: path.join(OUT, name + '.png') }); };
  const keys = pg => pg.evaluate(() => (document.querySelector('.pc-sketch-wrap')?.dataset.sketchKeys || '').split(' ').filter(Boolean));
  const key = pg => pg.evaluate(() => [...document.querySelectorAll('.pc-sketch-key li')].map(li => ({ k: li.dataset.sketchKey, n: li.querySelector('i')?.textContent, t: li.querySelector('span')?.textContent })));
  const choose = async (pg, title) => { const ok = await pg.evaluate(t => { const o = [...document.querySelectorAll('.pc-option')].find(x => x.innerText.includes(t)); const b = o && o.querySelector('[data-select-option]'); if (!b) return false; b.click(); return true; }, title); await pg.waitForTimeout(500); return ok; };

  // ===== Desktop: the painting and its key
  const pg = await open({ w: 1440, h: 950 });
  await toLayout(pg); await shot(pg, '1-desktop-as-quoted');
  const first = await pg.evaluate(() => {
    const svg = document.querySelector('#pcLayout svg.pc-sketch'), r = svg && svg.getBoundingClientRect(), k = document.querySelector('.pc-sketch-key')?.getBoundingClientRect();
    return { water: svg?.classList.contains('pc-sketch-watercolour'), w: r && Math.round(r.width), keyRight: k && r && k.left >= r.right - 2, label: svg?.getAttribute('aria-label') || '', marks: document.querySelectorAll('#pcLayout [data-sketch-mark]').length, title: svg?.querySelector('.pc-sketch-title')?.textContent || '', layoutText: document.getElementById('pcLayout').innerText };
  });
  check('The pool is painted as a watercolour', first.water);
  check('The painting is shown large on desktop', first.w >= 800, first.w + 'px');
  check('The numbered key sits beside the painting', first.keyRight);
  check('Signed with the customer and the size', /Your pool/.test(first.title) && /DESIGNED FOR SAMPLE GARDEN/.test(first.title) && /10 M × 4 M/.test(first.title), first.title);
  check('Screen readers hear what is painted', /^Watercolour plan of Sample Garden’s rectangle pool, 10 m by 4 m, showing /.test(first.label), first.label.slice(0, 90));
  const k0 = await key(pg), s0 = await keys(pg);
  check('Every key entry is numbered in order and marked on the painting', k0.length >= 3 && k0.every((x, i) => x.n === String(i + 1)) && first.marks === k0.length, k0.length + ' entries, ' + first.marks + ' marks');
  check('The key lists the quote’s own chosen wording', k0.some(x => /Corner steps|Full-width steps/.test(x.t)) && k0.every(x => x.t && x.t.length > 2), k0.map(x => x.t).join(', '));
  check('The painting and key agree on what is shown', s0.filter(k => !/^(water|coping)-/.test(k)).join() === k0.map(x => x.k).join(), s0.join(' '));
  check('Intro wording', /Drawn for you from your layout and the choices you have made\.|The drawing and sizes/.test(first.layoutText));
  check('Painted in after it comes into view (staged reveal)', await pg.evaluate(() => getComputedStyle(document.querySelector('#pcLayout .pc-sketch-planting')).animationName).then(n => n === 'pcSketchWash' || n === 'none'));

  // ===== The customer changes choices
  const changes = ['Gas boiler', 'Colour-changing LED lights', 'Full mosaic tiles', 'Porcelain coping and paving', 'Roldeck automatic slatted cover', 'Sun ledge', 'Counter-current swim jet'];
  const t0 = Date.now(); let chosen = 0;
  for (const t of changes) if (await choose(pg, t)) chosen++;
  check('Customer changes seven choices', chosen === changes.length, chosen + '/' + changes.length);
  const s1 = await keys(pg), k1 = await key(pg);
  for (const [k, what] of [['heat-boiler', 'gas boiler'], ['lights-colour', 'colour-changing lights'], ['water-mosaic', 'mosaic water'], ['coping-porcelain', 'porcelain paving'], ['cover-slatted', 'Roldeck slatted cover'], ['sun-ledge', 'sun ledge'], ['swim-jet', 'swim jet']]) check('Painting now shows the ' + what, s1.includes(k), s1.join(' '));
  check('Replaced choices are gone from the painting (a “Light grey” slat colour is not lights)', !s1.includes('heat-pump') && !s1.includes('lights-white') && !s1.includes('water-liner') && !s1.includes('coping-stone'), s1.join(' '));
  check('The key follows the choices', k1.some(x => x.t === 'Gas boiler') && k1.some(x => x.t === 'Sun ledge') && !k1.some(x => x.t === 'White LED lights'), k1.map(x => x.t).join(', '));
  const fresh = await pg.evaluate(() => [...document.querySelectorAll('.pc-sketch-new')].map(e => e.dataset.sketchKey));
  check('Only the newly chosen feature is painted in', fresh.length > 0 && fresh.every(k => s1.includes(k)) && fresh.includes('swim-jet'), fresh.join(','));
  check('Its key entry is highlighted too', await pg.evaluate(() => !!document.querySelector('.pc-sketch-key li.pc-sketch-new')));
  check('A new paving washes in rather than popping', await pg.evaluate(() => { const t = document.querySelector('.pc-sketch-terrace'); return !t.classList.contains('pc-sketch-new') || getComputedStyle(t).animationName === 'pcSketchWash'; }));
  const same = await pg.evaluate(() => document.querySelector('.pc-sketch').dataset.sketchSeed);
  await choose(pg, 'Air source heat pump'); await choose(pg, 'Gas boiler');
  check('The garden stays the same while choices change', await pg.evaluate(() => document.querySelector('.pc-sketch').dataset.sketchSeed) === same);
  const ms = await pg.evaluate(async () => { const o = [...document.querySelectorAll('.pc-option')].find(x => x.innerText.includes('White LED lights')).querySelector('[data-select-option]'); const t = performance.now(); o.click(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); });
  check('Repainting after a choice is quick', ms < 1500, ms + ' ms');
  await choose(pg, 'Colour-changing LED lights');
  await toLayout(pg); await shot(pg, '2-desktop-after-changes');
  check('No page errors or blocked content on desktop', !pg.__errs.length, pg.__errs.join(' | '));
  check('Total time for the customer’s changes', Date.now() - t0 < 20000, (Date.now() - t0) + ' ms');
  await pg.close();

  // ===== Phone
  const ph = await open({ w: 390, h: 844 });
  await toLayout(ph); await shot(ph, '3-phone');
  const phone = await ph.evaluate(() => { const s = document.querySelector('.pc-sketch-sheet'), svg = s.querySelector('svg'); return { scroll: s.scrollWidth > s.clientWidth + 50, w: Math.round(svg.getBoundingClientRect().width), hint: getComputedStyle(document.querySelector('.pc-sketch-swipe')).display !== 'none', page: document.documentElement.scrollWidth <= window.innerWidth + 1, key: document.querySelectorAll('.pc-sketch-key li').length }; });
  check('On a phone the painting keeps a readable size', phone.w >= 640, phone.w + 'px');
  check('…and swipes across inside its own frame', phone.scroll && phone.page, JSON.stringify(phone));
  check('…with a hint to swipe', phone.hint);
  check('…and the key below it', phone.key >= 3);
  check('No page errors on a phone', !ph.__errs.length, ph.__errs.join(' | '));
  await ph.close();

  // ===== Reduced motion: shown at once, nothing moves
  const rm = await open({ w: 1280, h: 900 }, { reducedMotion: true });
  await toLayout(rm); await choose(rm, 'Sun ledge');
  const still = await rm.evaluate(() => [...document.querySelectorAll('#pcLayout .pc-sketch-feature, #pcLayout .pc-sketch-water, #pcLayout .pc-sketch-ink')].every(e => getComputedStyle(e).animationName === 'none' && getComputedStyle(e).opacity === '1'));
  check('With reduced motion the painting is shown at once and nothing moves', still);
  await rm.close();

  // ===== The staff preview inside the editor
  const ed = await open({ w: 1200, h: 900 }, { query: '&edit=1' });
  check('The painting shows in the editor’s preview', await ed.evaluate(() => !!document.querySelector('#pcLayout svg.pc-sketch-watercolour')));
  check('No page errors in the editor preview', !ed.__errs.length, ed.__errs.join(' | '));
  await ed.close();

  // ===== If the painting cannot load, the plain plan is shown instead
  const fb = await open({ w: 1280, h: 900 }, { noPainting: true });
  const plain = await fb.evaluate(() => ({ svg: !!document.querySelector('#pcLayout svg'), water: !!document.querySelector('.pc-sketch-watercolour') }));
  check('Without the painting the plain plan is shown', plain.svg && !plain.water, JSON.stringify(plain));
  check('…and the page still works', !fb.__errs.length && await fb.evaluate(() => !!document.querySelector('.pc-option [data-select-option]')), fb.__errs.join(' | '));
  await fb.close();

  check('No errors in the app while publishing the sample', !appErrs.length, appErrs.join(' | '));
  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.150 watercolour pool in a real browser: ' + results.length + ' checks on desktop, phone, reduced motion, the editor preview and the fallback');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
