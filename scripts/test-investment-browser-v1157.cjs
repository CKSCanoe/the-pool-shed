// v1.157 in a real browser (built app, sample data, no server): Your project investment in the brochure's own style:
// the cover's pool water behind a statement card, the total with its VAT, what is included, how the payments fall, the
// way on to signing, and it all follows the customer's choices; phone and print. Needs Chrome.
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


  const money = t => Number(String(t).replace(/[^0-9.]/g, ''));
  const openCustomer = async (w) => { const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote))); const cp = await ctx.newPage(); await cp.setViewportSize({ width: w || 1440, height: 1000 }); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message)); await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' }); await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.getElementById('pcInvestment'), null, { timeout: 20000 }); await cp.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('pcInvestment').scrollIntoView({ block: 'start' }); }); await cp.waitForTimeout(1200); return cp; };
  const read = cp => cp.evaluate(() => { const s = document.getElementById('pcInvestment'), q = x => s.querySelector(x), sums = [...s.querySelectorAll('.pc-invest-sums dd')].map(d => d.textContent); return {
    bg: !!q('.pc-invest-bg') && !!q('.pc-invest-water svg path'), label: getComputedStyle(q('.pc-section-label')).color, card: getComputedStyle(q('.pc-invest-card')).backgroundColor, cardRadius: getComputedStyle(q('.pc-invest-card')).borderRadius,
    gross: q('#pcGross').textContent, sums, lines: [...s.querySelectorAll('.pc-invest-lines li')].map(li => ({ t: li.querySelector('span').textContent, p: li.querySelector('b') ? li.querySelector('b').textContent : '' })),
    bar: [...s.querySelectorAll('.pc-plan-bar i')].map(i => i.getBoundingClientRect().width), stages: [...s.querySelectorAll('.pc-milestone')].map(m => ({ n: m.querySelector('.pc-step-n')?.textContent, b: m.querySelector('b').textContent, a: m.querySelector('strong').textContent })),
    sign: q('.pc-invest-sign')?.getAttribute('href'), ask: !!q('.pc-invest-ask[data-ask-general]'), smallest: Math.min(...[...s.querySelectorAll('*')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))),
    overflow: document.documentElement.scrollWidth > innerWidth + 1, cols: getComputedStyle(q('.pc-invest-card')).gridTemplateColumns.split(' ').length }; });
  const cp = await openCustomer(1440); let v = await read(cp);
  check('The section sits on the cover’s pool water', v.bg);
  check('Its label is teal like the rest of the proposal, not gold', await cp.evaluate(() => { const a = getComputedStyle(document.querySelector('#pcInvestment .pc-section-label')).color, b = getComputedStyle(document.querySelector('.pc-hero .pc-eyebrow')).color; return a === b; }), v.label);
  check('The figures sit on a white rounded card, like the option cards', /255, 255, 255/.test(v.card) && parseFloat(v.cardRadius) >= 14, v.card + ' ' + v.cardRadius);
  check('Before VAT plus VAT makes the total', Math.abs(money(v.sums[0]) + money(v.sums[1]) - money(v.sums[2])) < .01 && v.sums[2] === v.gross, v.sums.join(' + ') + ' = ' + v.gross);
  const priced = v.lines.filter(l => /£/.test(l.p)).reduce((a, l) => a + money(l.p), 0);
  check('What is included lists every choice, adding up to the price before VAT', v.lines.length >= 5 && Math.abs(priced - money(v.sums[0])) < .01, v.lines.length + ' lines, ' + priced);
  check('…with each section named once', await cp.evaluate(() => { const names = [...document.querySelectorAll('#pcInvestment .pc-invest-lines li small')].map(s => s.textContent); return names.every((n, i) => !i || n !== names[i - 1]); }));
  check('How you pay: numbered stages that add up to the total', v.stages.length >= 2 && v.stages.every((m, i) => m.n === String(i + 1)) && Math.abs(v.stages.reduce((a, m) => a + money(m.a), 0) - money(v.gross)) < .02, JSON.stringify(v.stages));
  check('…with a bar split in proportion', v.bar.length === v.stages.length && Math.abs(v.bar[0] / v.bar.reduce((a, b) => a + b, 0) - money(v.stages[0].a) / money(v.gross)) < .05, v.bar.map(Math.round).join('/'));
  check('A clear way on to signing, and to ask first', v.sign === '#acceptance' && v.ask);
  check('Text is readable (12px and up)', v.smallest >= 12, v.smallest);
  if (OUT) await cp.locator('#pcInvestment').screenshot({ path: path.join(OUT, '1-investment.png') });
  // It follows the customer's choices
  const before = v.gross;
  await cp.evaluate(() => { const b = [...document.querySelectorAll('.pc-option .pc-select')].find(x => !/selected/i.test(x.textContent)); b.scrollIntoView({ block: 'center' }); b.click(); });
  await cp.waitForTimeout(900); await cp.evaluate(() => document.getElementById('pcInvestment').scrollIntoView({ block: 'start' })); await cp.waitForTimeout(600); v = await read(cp);
  check('Changing a choice updates the total, VAT, lines and stages', v.gross !== before && v.sums[2] === v.gross && Math.abs(v.stages.reduce((a, m) => a + money(m.a), 0) - money(v.gross)) < .02, before + ' -> ' + v.gross);
  await cp.locator('#pcInvestment .pc-invest-ask').click(); await cp.waitForTimeout(500);
  check('Ask a question first opens the question box', await cp.evaluate(() => !!document.querySelector('#pcQuestionModal.show')));
  await cp.keyboard.press('Escape'); await cp.evaluate(() => document.querySelectorAll('.show').forEach(e => e.classList.remove('show')));
  await cp.locator('#pcInvestment .pc-invest-sign').click(); await cp.waitForTimeout(900);
  check('Review and sign goes on to signing', await cp.evaluate(() => /acceptance/.test(location.hash) && !!document.getElementById('pcAcceptanceHeading')));
  // Print: no water, a plain card
  await cp.goto(cp.url().replace(/#.*$/, ''), { waitUntil: 'load' }); await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.getElementById('pcInvestment'), null, { timeout: 20000 });
  await cp.emulateMedia({ media: 'print' });
  check('Printed, the water and buttons drop away', await cp.evaluate(() => getComputedStyle(document.querySelector('#pcInvestment .pc-invest-water')).display === 'none' && getComputedStyle(document.querySelector('#pcInvestment .pc-invest-next')).display === 'none'));
  check('No errors on the customer page', !cp.__errs.length, cp.__errs.join(' | '));
  await cp.close();
  // Phone
  const ph = await openCustomer(390); v = await read(ph);
  check('On a phone the card is one column and nothing runs off the side', v.cols === 1 && !v.overflow, v.cols + ' ' + v.overflow);
  if (OUT) await ph.locator('#pcInvestment').screenshot({ path: path.join(OUT, '2-investment-phone.png') });
  check('No errors on a phone', !ph.__errs.length, ph.__errs.join(' | ')); await ph.close();
  // A section that hides its prices: the list keeps the names, never the prices
  await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); q.sections[0].priceMode = 'hide'; E.touch(q); });
  const hp = await openCustomer(1440); v = await read(hp);
  check('When a section hides its prices, the list shows names only', v.lines.length >= 5 && v.lines.every(l => !l.p), JSON.stringify(v.lines.slice(0, 2)));
  check('…and the totals still add up', Math.abs(money(v.sums[0]) + money(v.sums[1]) - money(v.sums[2])) < .01);
  await hp.close();
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.157 project investment in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
