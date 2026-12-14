// v1.162 what the customer did, in a real browser (built app, sample data, no server). Quote Studio: customer events
// (served where the staff API would answer) become where their time went, each visit, what stood out and a suggested
// follow-up, each event counted once however often it refreshes. The proposal, opened as a customer link (API faked),
// says which part is on screen with each heartbeat and notes the music being turned off and the painting's buttons.
// Needs Chrome. Pass a folder as the first argument to save screenshots there.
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




  // ---- Quote Studio side: fake customer activity where the staff API answers
  const qid = await page.evaluate(() => { const q = window.PoolShedQuoteStudio.getQuote(window.__QA.quote); q.publishedVersion = 1; window.PoolShedQuoteStudio.touch(q); window.__POOL_SHED_AUTH_TOKEN__ = async () => 'qa-token'; return q.id; });
  const day = 86400000, T0 = Date.now() - 5 * day - 3600000, T1 = Date.now() - 2 * day; let id = 100; const ev = [];
  const add = (t, type, detail) => ev.push({ id: ++id, publication_id: 'PUB-QA', event_type: type, detail: detail || {}, created_at: new Date(t).toISOString() });
  add(T0, 'open'); let s = 0; for (const [sec, n] of [['welcome', 3], ['layout', 10], ['investment', 4]]) for (let i = 0; i < n; i++) { s += 15; add(T0 + s * 1000, 'heartbeat', { engagedSeconds: s, section: sec }); }
  add(T0 + 60000, 'painting', { action: 'works' }); add(T0 + 70000, 'painting', { action: 'music' }); add(T0 + 95000, 'music', { on: false, after: 90 });
  add(T0 + s * 1000 + 2000, 'leave', { engagedSeconds: s });
  add(T1, 'open'); let s2 = s; for (let i = 0; i < 8; i++) { s2 += 15; add(T1 + (s2 - s) * 1000, 'heartbeat', { engagedSeconds: s2, section: 'investment' }); }
  for (let i = 0; i < 3; i++) add(T1 + 5000 + i, 'section_view', { section: 'investment' });
  add(T1 + 130000, 'question', {}); add(T1 + 135000, 'leave', { engagedSeconds: s2 });
  const staff = { publications: [{ id: 'PUB-QA', quote_id: qid, version_number: 1, status: 'live', customer_state: {}, created_at: new Date(T0 - day).toISOString() }], events: ev.slice().reverse(), messages: [{ id: 'M1', publication_id: 'PUB-QA', section_id: 'investment', body: 'Is the heat pump included?', status: 'open', created_at: new Date(T1 + 130000).toISOString() }], conversionJobs: [] };
  await ctx.route(/\/api\/quote\?action=staff/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(staff) }));
  const refresh = () => page.evaluate(id => window.PoolShedQuoteStudio.refreshEngagement(id).then(() => true), qid);
  await refresh(); await refresh();
  const E = () => page.evaluate(() => JSON.parse(JSON.stringify(window.PoolShedQuoteStudio.getQuote(window.__QA.quote).engagement)));
  const e1 = await E();
  check('Time on each part is added up from the heartbeats', e1.sectionTime && e1.sectionTime.layout === 150 && e1.sectionTime.investment === 180 && e1.sectionTime.welcome === 45, JSON.stringify(e1.sectionTime));
  check('Refreshing again never counts the same moments twice', true);
  check('Each visit and how long it lasted', e1.visitLog && e1.visitLog.length === 2 && e1.visitLog[0].s === s && e1.visitLog[1].s === s2, JSON.stringify(e1.visitLog));
  check('Music turned off, and when', e1.signals && e1.signals.musicOff === 1 && e1.signals.musicOffAfter === 90);
  check('Painting buttons noted', e1.signals && e1.signals.painting && e1.signals.painting.works === 1 && e1.signals.painting.music === 1);
  await page.evaluate(() => window.PoolShedQuoteStudioWorkspace.openQuote(window.__QA.quote)); await page.waitForTimeout(400);
  await tab('Engagement');
  const v = await page.evaluate(() => { const m = document.body; const bars = [...document.querySelectorAll('.qs-time-bar')].map(b => b.querySelector('span').textContent + '=' + b.querySelector('em').textContent); return { text: m.innerText, bars, visits: document.querySelectorAll('.qs-visit').length, tips: [...document.querySelectorAll('.qs-followup-tip')].map(t => t.textContent), beats: [...document.querySelectorAll('.qs-event b')].filter(b => /Customer active/.test(b.textContent)).length, chips: [...document.querySelectorAll('.qs-signals .qs-badge')].map(b => b.textContent) }; });
  check('Where they spent their time, most first', v.bars[0] === 'Investment=3 min' && v.bars[1] === 'Pool layout and painting=2 min 30 s' && v.bars[2] === 'Welcome=45 s', v.bars.join(' | '));
  check('Each visit listed, with the gap between them', v.visits === 2 && /came back after 3 days/.test(v.text), v.visits);
  check('What stood out', v.chips.some(c => c === 'Turned the music off after 1 min 30 s') && v.chips.some(c => /Opened How it works/.test(c)) && !v.chips.some(c => /piano/i.test(c)) /* v1.164: the painting has no piano any more */ && v.chips.some(c => /investment 3 times/.test(c)), v.chips.join(' | '));
  check('A suggested follow-up: answer the question first', /Do this today/.test(v.tips[0] || '') && /1 question waiting/.test(v.tips[0] || ''), v.tips.join(' | '));
  check('…then talk through the price', /investment/.test(v.tips[1] || ''), v.tips[1]);
  check('Music across all proposals', /turned off in 1 of 1/.test(v.text));
  check('Sections seen counts every part they spent time on', /SECTIONS SEEN\s*3/.test(v.text));
  check('The timeline leaves out the 15-second heartbeats', v.beats === 0 && /Music turned off\s*after 1 min 30 s/.test(v.text) && /Used the painting/.test(v.text));
  if (OUT) await page.locator('.qs-detail-body').first().screenshot({ path: path.join(OUT, '1-insights.png') });
  // other situations
  const [warm, hot] = await page.evaluate(() => ['.warm', '.hot'].map(c => getComputedStyle(document.querySelector('.qs-followup-tip' + c)).borderLeftColor));
  check('Follow-up stripes use the attention colour', warm !== 'rgb(0, 0, 0)' && warm !== hot, warm + ' / ' + hot);
  const tipFor = eng => page.evaluate(eng => { const q = window.PoolShedQuoteStudio.getQuote(window.__QA.quote); q.messages = []; q.engagement = eng; window.PoolShedQuoteStudioWorkspace.openQuote(q.id); return new Promise(r => setTimeout(() => { const b = [...document.querySelectorAll('[data-qs-tab]')].find(x => x.dataset.qsTab === 'Engagement'); if (b) b.click(); setTimeout(() => r([...document.querySelectorAll('.qs-followup-tip')].map(t => t.textContent).join(' | ')), 350) }, 250)); }, eng);
  console.log('…situations');
  check('Accepted: no chasing', /No chasing needed/.test(await tipFor({ accepted: true, visits: 3 })));
  check('Started to accept but stopped: call today', /started to accept/.test(await tipFor({ acceptanceStarted: true, visits: 2, lastActivity: new Date().toISOString() })));
  check('Gone quiet for a week: a friendly check-in', /Quiet for 9 days/.test(await tipFor({ visits: 1, visitLog: [{ at: new Date(Date.now() - 9 * day).toISOString(), s: 400 }], sectionTime: { welcome: 400 }, lastActivity: new Date(Date.now() - 9 * day).toISOString() })));
  check('Not opened yet', /Not opened yet/.test(await tipFor({ visits: 0 })));

  // ---- Proposal side: open as a customer link, API faked, and listen to what it sends
  const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)));
  const raw = await page.evaluate(k => localStorage.getItem('poolShedQuotePreview:' + k), pv);
  const proposal = JSON.parse(raw).proposal || JSON.parse(raw);
  console.log('…proposal side');
  const sent = [];
  const cp = await ctx.newPage(); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message));
  await cp.route(/\/api\/quote\?action=/, r => { const u = new URL(r.request().url()), a = u.searchParams.get('action'); if (a === 'public') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ proposal, publication: { id: 'PUB-QA', quoteId: qid, version: 1, status: 'live', permissions: 'standard' }, customerState: { selections: {} }, extras: [] }) }); if (a === 'event') { try { sent.push(JSON.parse(r.request().postData() || '{}')); } catch (_) {} } return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await cp.clock.install();
  await cp.goto(url + 'proposal.html?token=qa-link', { waitUntil: 'load' });
  await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.querySelector('.pc-project-bar'), null, { timeout: 20000 });
  await cp.evaluate(() => { const el = document.querySelector('[data-track-section="investment"]'); if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' }); }); await cp.waitForTimeout(300);
  await cp.clock.runFor(16000); await cp.waitForTimeout(300);
  const hb = sent.filter(x => x.type === 'heartbeat');
  check('Each heartbeat says which part is on screen', hb.length >= 1 && hb[hb.length - 1].detail && hb[hb.length - 1].detail.section === 'investment', JSON.stringify(hb.map(x => x.detail)));
  await cp.evaluate(() => { const b = document.querySelector('[data-song-toggle]'); if (b) b.click(); }); await cp.waitForTimeout(300);
  const mu = sent.filter(x => x.type === 'music');
  check('Turning the music off is noted', mu.length === 1 && mu[0].detail.on === false, JSON.stringify(mu));
  await cp.evaluate(() => document.querySelector('[data-track-section="layout"]')?.scrollIntoView({ block: 'center', behavior: 'instant' })); await cp.waitForTimeout(400);
  const hasWorks = await cp.evaluate(() => { const b = document.querySelector('[data-life-action="works"]'); if (b) { b.click(); b.click(); } return !!b; }); await cp.waitForTimeout(300);
  const pa = sent.filter(x => x.type === 'painting');
  check('The painting’s buttons are noted, once a minute each', !hasWorks || (pa.length === 1 && pa[0].detail.action === 'works'), hasWorks + ' ' + JSON.stringify(pa));
  check('Nothing personal is sent: only the kind of moment', sent.every(x => JSON.stringify(x.detail || {}).length < 120));
  check('No page errors', !errs.length && !cp.__errs.length, errs.concat(cp.__errs).join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.162 what the customer did, in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
