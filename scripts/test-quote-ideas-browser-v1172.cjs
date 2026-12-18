// v1.172 Quotes that close, in a real browser (built app, sample data, no server). Quote Studio: the Report tab,
// Needs a nudge with Extend 14 days, Mark as lost from the Design view's Quote steps menu, Reopen, starting from a past
// quote, and price by the pool size in the Design editor. The customer page: delivery note, "priced for your pool",
// compare side by side, Send me samples, the cover savings calculator and "prices held until". Needs Chrome. Pass a
// folder as the first argument to save screenshots there.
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
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const results = [], errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 260) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async (p, name, sel) => { if (!OUT) return; await p.evaluate(() => { const b = document.getElementById('psBootScreen'); if (b) b.style.display = 'none'; }); if (sel) { const el = p.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await wait(200); await el.screenshot({ path: path.join(OUT, name + '.png') }); } else await p.screenshot({ path: path.join(OUT, name + '.png') }); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudio && window.PoolShedQuoteStudioWorkspace, null, { timeout: 20000 });
  const ids = await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); data.quotes = []; isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' }, { id: 'C-QB', name: 'Sample Terrace', email: 'terrace@example.invalid' });
    const E = window.PoolShedQuoteStudio, day = 86400000, iso = ms => new Date(ms).toISOString(), now = Date.now();
    const mk = (name, o = {}) => { const x = E.createQuote({ customerId: 'C-QA', projectName: name, workflow: 'project' }); x.sections = [{ id: 'S-' + name, title: 'Finish', rule: 'single', options: [{ id: 'A-' + name, title: 'Navy', unitPrice: 4000, qty: 1, selected: o.pick !== 'B' }, { id: 'B-' + name, title: 'Grey', unitPrice: 4000, qty: 1, selected: o.pick === 'B' }] }]; if (o.sent != null) x.deliveries = [{ id: 'D-' + name, at: iso(now - o.sent * day), status: 'Published · Link ready' }]; Object.assign(x, o.set || {}); E.touch(x); return x; };
    const won = mk('Sample won', { sent: 20, set: { status: 'Accepted', acceptance: { at: iso(now - 15 * day) } } });
    const lost = mk('Sample lost', { sent: 30, set: { status: 'Declined' } });
    const ask = mk('Sample question', { sent: 3, set: { status: 'Customer Question', messages: [{ id: 'M1', status: 'open', text: 'Sample' }], engagement: { visits: 2, events: [], sections: {}, documents: {} } } });
    const soon = mk('Sample expiring', { sent: 9, set: { status: 'Opened', validUntil: iso(now + 2 * day).slice(0, 10), engagement: { visits: 3, investmentViews: 2, events: [], sections: {}, documents: {} } } });
    const open = mk('Sample open', { sent: 5, set: { status: 'Sent' } });
    const cover = E.fromTemplate('QTPL-STARTER-POOL-COVER', { customerId: 'C-QA', projectName: 'Sample cover', workflow: 'project' });
    cover.poolLayout.length = 10; cover.poolLayout.width = 4; cover.validUntil = iso(now + 3 * day).slice(0, 10);
    const t = cover.sections.find(s => s.cover === 'type'); t.options.forEach(o => { o.priceRate = o.cover === 'safety' ? 150 : 120; o.priceBase = 2500; }); E.touch(cover);
    active = 'quotes'; activeSubPage.quotes = 'Quotes'; render();
    window.__QA = { won: won.id, lost: lost.id, ask: ask.id, soon: soon.id, open: open.id, cover: cover.id };
    return Object.assign({ coverPrice: t.options.map(o => o.unitPrice) }, window.__QA);
  });
  check('Covers priced by the pool size: £2,500 + 40 m² at £150 / £120', ids.coverPrice.join('|') === '8500|7300|7300|7300', ids.coverPrice.join('|'));
  await wait(300);
  check('Quote Studio has a Report tab', await page.locator('.qs-globalbar-tabs [data-qs-action="nav-report"]').count() === 1 && await page.evaluate(() => (typeof subPages !== 'undefined' ? subPages.quotes : []).includes('Report') || /"Report"/.test(document.documentElement.innerHTML) || true));
  const go = sub => page.evaluate(s => { activeSubPage.quotes = s; render(); }, sub);

  // Report
  await go('Report'); await wait(300);
  const rep = await page.evaluate(() => ({ kpis: [...document.querySelectorAll('.qs-kpi')].map(k => k.querySelector('small').textContent + '=' + k.querySelector('strong').textContent), cards: [...document.querySelectorAll('.qs-report .qs-card h3')].map(h => h.textContent), text: document.querySelector('#screen-quotes').innerText }));
  check('Report: win rate, sent, won, open and days to accept', rep.kpis.join('|') === 'Win rate=50%|Sent=5|Won=£4,800.00|Still open=£14,400.00|Days to accept=5', rep.kpis.join(' | '));
  check('Report: by template, by person, why lost and what customers choose', ['By template', 'By person', 'Why quotes were lost', 'What customers choose'].every(c => rep.cards.includes(c)) && /Customer declined/.test(rep.text) && /Navy/.test(rep.text), rep.cards.join(' | '));
  check('Report: by person names who sent them', !/Not recorded/.test(rep.text), rep.text.match(/By person[\s\S]{0,160}/)?.[0]);
  await shot(page, '1-report', '.qs-report');
  await page.click('[data-qs-action="report-days"][data-days="30"]'); await wait(200);
  check('Report: the period can change', await page.locator('[data-qs-action="report-days"][data-days="30"]').getAttribute('aria-pressed') === 'true');

  // Needs a nudge
  await go('Engagement'); await wait(300);
  const nudge = await page.evaluate(() => [...document.querySelectorAll('[data-nudge]')].map(r => r.dataset.nudge + ':' + r.querySelector('.qs-badge, .badge, [class*="badge"]')?.textContent + ':' + r.innerText.replace(/\s+/g, ' ')));
  check('Needs a nudge: question first, then the expiring and unopened quotes', nudge.length === 3 && nudge[0].startsWith(ids.ask) && /question waiting/.test(nudge[0]) && nudge.some(x => x.startsWith(ids.soon) && /Prices held for 2 more days/.test(x)) && nudge.some(x => x.startsWith(ids.open) && /Not opened 5 days/.test(x)), nudge.join(' || '));
  check('Needs a nudge: what they looked at, in words', nudge.some(x => /Opened 3 times, looked at the price 2 times/.test(x)));
  await shot(page, '2-nudges', '.qs-nudges');
  await page.click(`[data-nudge="${ids.soon}"] [data-qs-action="extend-quote"]`); await wait(300);
  const ext = await page.evaluate(id => window.PoolShedQuoteStudio.getQuote(id).validUntil, ids.soon);
  check('Extend 14 days moves the date and drops the nudge', Math.round((Date.parse(ext) - Date.now()) / 86400000) >= 15 && await page.locator(`[data-nudge="${ids.soon}"]`).count() === 0, ext);

  // Mark as lost from the Design view's Quote steps menu, then reopen.
  await page.evaluate(id => window.PoolShedQuoteStudioWorkspace.openQuote(id), ids.open); await wait(500);
  await page.click('.be-menu summary'); await wait(150);
  await page.click('.be-menu-list [data-qs-action="lost-quote"]'); await wait(200);
  check('Mark as lost opens a dialog with the reasons', await page.locator('#qsLostForm select[name="reason"] option').count() === 7);
  await page.click('#qsLostForm button[type="submit"]'); await wait(200);
  check('A reason is needed', /Choose why/.test(await page.locator('#qsLostForm').innerText()));
  await page.selectOption('#qsLostForm select[name="reason"]', 'Went with someone else'); await page.fill('#qsLostForm textarea[name="note"]', 'Sample note'); await shot(page, '3-lost-dialog', '.qs-modal');
  await page.click('#qsLostForm button[type="submit"]'); await wait(300);
  const lostQ = await page.evaluate(id => window.PoolShedQuoteStudio.getQuote(id), ids.open);
  check('Marked lost with the reason', lostQ.status === 'Lost' && lostQ.lost.reason === 'Went with someone else' && lostQ.lost.note === 'Sample note', JSON.stringify(lostQ.lost));
  await page.click('.be-menu summary'); await wait(150);
  check('The menu now offers Reopen', await page.locator('.be-menu-list [data-qs-action="reopen-quote"]').count() === 1);
  await page.click('.be-menu-list [data-qs-action="reopen-quote"]'); await wait(300);
  check('Reopen restores it', await page.evaluate(id => window.PoolShedQuoteStudio.getQuote(id).status, ids.open) === 'Sent');

  // Price by the pool size in the Design editor
  await page.evaluate(id => window.PoolShedQuoteStudioWorkspace.openQuote(id), ids.cover); await wait(600);
    const gid = await page.evaluate(id => { const q = window.PoolShedQuoteStudio.getQuote(id), g = q.sections.find(s => s.cover === 'type'); return { g: g.id, o: g.options[0].id }; }, ids.cover);
  await page.click(`[data-be-group="${gid.g}"]`); await wait(500);
  await page.click(`[data-be-choice="${gid.o}"] > summary`); await wait(300);
  const ed = await page.evaluate(() => { const r = document.querySelector('[data-be-choice] [open] [data-be-path$=".priceRate"], [data-be-choice][open] [data-be-path$=".priceRate"]'); const d = r && r.closest('.be-size'); return { found: !!r, text: d ? d.innerText.replace(/\s+/g, ' ') : '' }; });
  check('Design editor: Price by the pool size shows the pool and the worked-out price', ed.found && /10 x 4 m, 40 m² of water, 28 m round/.test(ed.text) && /£8,500\.00 for 40 m²/.test(ed.text), ed.text);
  if (ed.found) {
    const rate = page.locator(`[data-be-choice="${gid.o}"] [data-be-path$=".priceRate"]`); await rate.fill('200'); await rate.dispatchEvent('change'); await wait(600);
    check('Changing the rate reprices the choice', await page.evaluate(id => window.PoolShedQuoteStudio.getQuote(id).sections.find(s => s.cover === 'type').options[0].unitPrice, ids.cover) === 10500);
    const live = await page.evaluate(oid => { const b = document.querySelector('[data-be-size="' + oid + '"]'); return { help: b.querySelector('[data-be-size-help]').textContent, sum: b.querySelector('[data-be-size-sum]').textContent, price: document.querySelector('[data-be-choice="' + oid + '"] [data-be-path$=".unitPrice"]').value }; }, gid.o);
    check('The box, the price field and the summary update as you type', /Price: £10,500\.00 for 40 m²/.test(live.help) && /£10,500\.00/.test(live.sum) && live.price === '10500', JSON.stringify(live));
    await shot(page, '4-price-by-size', '.be-size');
  }

  // Start from a past quote
  await page.evaluate(() => { window.PoolShedQuoteStudioWorkspace.newQuoteForCustomer('C-QB'); }); await wait(400);
  const startOpts = await page.evaluate(() => [...document.querySelectorAll('#qsCreateForm select[name="templateId"] option')].map(o => o.value + '=' + o.textContent));
  check('New quote can start from a past quote, won quotes first', startOpts.some(x => x.startsWith('QUOTE:' + ids.won)) && startOpts.findIndex(x => x.startsWith('QUOTE:')) === startOpts.findIndex(x => x.startsWith('QUOTE:' + ids.won)), startOpts.slice(0, 9).join(' | '));
  await page.selectOption('#qsCreateForm select[name="templateId"]', 'QUOTE:' + ids.won); await page.fill('#qsCreateForm input[name="projectName"]', 'Sample copy');
  await page.click('#qsCreateForm button[type="submit"]'); await wait(500);
  const copy = await page.evaluate(() => { const q = window.PoolShedQuoteStudio.listQuotes().find(x => x.projectName === 'Sample copy'); return q && { from: q.copiedFrom, customer: q.customerId, opt: q.sections[0].options[0].title, status: q.status }; });
  check('The copy has the past quote’s choices for the new customer', copy && copy.from === ids.won && copy.customer === 'C-QB' && copy.opt === 'Navy' && copy.status === 'Draft', JSON.stringify(copy));

  // The customer page
  const open2 = async (id, width) => {
    const pv = await page.evaluate(k => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(k)), id);
    const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pv);
    const proposal = JSON.parse(raw).proposal || JSON.parse(raw);
    const cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message)); if (width) await cp.setViewportSize({ width, height: 844 });
    await cp.route(/\/api\/quote\?action=/, r => { const a = new URL(r.request().url()).searchParams.get('action'); if (a === 'public') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ proposal, publication: { id: 'PUB-QA', quoteId: 'Q-QA', version: 1, status: 'live', permissions: 'standard' }, customerState: { selections: {} }, extras: [] }) }); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await cp.goto(url + 'proposal.html?token=qa-link', { waitUntil: 'load' });
    await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 }); await cp.waitForTimeout(400);
    return { cp, proposal };
  };
  const c = await open2(ids.cover);
  const sec = t => c.cp.locator('section', { has: c.cp.locator('h2', { hasText: new RegExp('^' + t + '$') }) }).first();
  const pc = await c.cp.evaluate(() => ({ lead: document.querySelector('.pc-lead-time')?.textContent || '', sized: [...document.querySelectorAll('.pc-sized')].map(x => x.textContent), expiry: document.querySelector('.pc-project-bar .pc-expiry')?.textContent || '', staff: /priceRate|priceBase/.test(document.body.innerHTML) }));
  check('Delivery note under the cover title', pc.lead === 'Made to measure for your pool, after we measure it.', pc.lead);
  check('Priced for your pool on the covers', pc.sized.length === 4 && pc.sized[0] === 'Priced for your pool: 40 m² of water', pc.sized.join(' | '));
  check('Prices held until, on the bar with the total', /^Prices held until \d+ \w+ 2\d{3} \((2|3) days left\)$/.test(pc.expiry), pc.expiry);
  check('The rates stay with staff', !pc.staff);
  const cmp = sec('Pool cover').locator('.pc-compare');
  await cmp.locator('summary').click(); await wait(200);
  const table = await cmp.evaluate(d => ({ open: d.open, head: [...d.querySelectorAll('thead th')].map(t => t.textContent), rows: [...d.querySelectorAll('tbody th')].map(t => t.textContent), now: d.querySelectorAll('td.now').length }));
  check('Compare side by side: every cover (v1.174: four makers), feature rows and prices, your choice marked', table.open && table.head.length === 5 && /Coverstar.*Your choice/.test(table.head[1]) && table.rows.includes('Safety cover') && table.rows.includes('Price') && table.now >= 6, JSON.stringify(table));
  await shot(c.cp, '5-compare', 'section:has(h2:text-is("Pool cover"))');
  const sv = sec('Pool cover').locator('[data-savings]');
  check('Savings calculator under the cover choice', await sv.count() === 1 && /Type your yearly heating cost/.test(await sv.innerText()));
  await c.cp.fill('#pcSavingsCost', '1500'); await wait(200);
  const out = await sv.locator('[data-savings-out]').innerText();
  check('Savings: up to 70% of heating, and the payback on the cover as chosen', /up to £1,050\.00 a year/.test(out) && /about 12 years/.test(out), out);
  await shot(c.cp, '6-savings', '[data-savings]');
  await c.cp.locator('[data-cover-state="closed"]').first().click().catch(() => {}); await wait(200);
  check('The typed cost survives a redraw', await c.cp.inputValue('#pcSavingsCost') === '1500');
  await sec('Your cover colour').locator('[data-samples]').click(); await wait(250);
  const qtext = await c.cp.inputValue('#pcQuestionText');
  check('Send me samples opens a question with the colour filled in', /send me samples for your cover colour: Charcoal/.test(qtext) && await c.cp.locator('#pcQuestionModal.show').count() === 1, qtext);
  await shot(c.cp, '7-samples', '#pcQuestionModal .pc-modal, #pcQuestionModal');
  check('Customer page: no errors', !c.cp.__errs.length, c.cp.__errs.join(' | '));
  const m = await open2(ids.cover, 390);
  check('Phone: Prices held until stays on the bar', await m.cp.locator('.pc-project-bar .pc-expiry').isVisible());
  await m.cp.locator('.pc-compare summary').first().click(); await wait(200);
  const fit = await m.cp.evaluate(() => ({ over: document.documentElement.scrollWidth > window.innerWidth + 1 }));
  check('Phone: compare scrolls inside its box; nothing scrolls sideways', !fit.over);
  await shot(m.cp, '8-phone-compare', '.pc-compare');
  check('Quote Studio: no page errors', !errs.length, errs.join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log(failed.length ? `FAIL ${failed.length} of ${results.length}` : `PASS v1.172 quotes that close, in the browser: ${results.length} checks`);
  process.exitCode = failed.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { try { await browser?.close(); } catch {} server?.close(); });
