// v1.157 Extras in a real browser (built app, sample data, server answers stood in): the customer asks for an extra at
// any time and sees every request and where it has got to; a quote ready opens from their own link and approved extras
// show beside the investment; the linked quote has a way back. In Quote Studio the Extras tab lists every request, shows
// whether all are answered, and Quote this extra starts a quote that carries the request (a project extra once the
// project exists). Needs Chrome. Pass a folder as the first argument to save screenshots there.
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



  const IDS = { a: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', b: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', c: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', d: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', child: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', child2: 'ffffffff-ffff-4fff-8fff-ffffffffffff' };
  // ---------- Quote Studio: the Extras tab ----------
  await page.evaluate(IDS => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote);
    q.extraRequests = E.extraRequestsFrom([
      { id: IDS.a, publicationId: '11111111-1111-4111-8111-111111111111', text: 'Two more lights at the deep end', at: '2026-12-10T09:00:00Z', status: 'requested' },
      { id: IDS.b, publicationId: '11111111-1111-4111-8111-111111111111', text: 'Outdoor shower by the pool', at: '2026-12-09T09:00:00Z', status: 'reviewing' },
      { id: IDS.c, publicationId: '11111111-1111-4111-8111-111111111111', text: 'Slide', at: '2026-12-08T09:00:00Z', status: 'not_possible', note: 'Not safe at this depth.' } ]); E.touch(q); }, IDS);
  await tab('Extras');
  let s = await page.evaluate(() => ({ tab: [...document.querySelectorAll('[data-qs-tab]')].find(b => b.dataset.qsTab === 'Extras')?.textContent || '', check: document.querySelector('.qs-extra-check')?.textContent || '', rows: document.querySelectorAll('.qs-extra-row').length, open: document.querySelectorAll('.qs-extra-row.is-open').length, quoteBtns: document.querySelectorAll('[data-qs-action="extra-quote"]').length, note: document.querySelector('.qs-extra-note')?.textContent || '' }));
  check('Quote Studio has an Extras tab showing how many are waiting', /Extras · 2 waiting/.test(s.tab), s.tab);
  check('It says plainly when requests still need an answer', /2 requests still need a price or an answer/.test(s.check), s.check);
  check('Every request is listed, with a way to answer the open ones', s.rows === 3 && s.open === 2 && s.quoteBtns === 2, JSON.stringify(s));
  check('A reason given to the customer is shown', /Not safe at this depth/.test(s.note), s.note);
  if (OUT) await page.locator('.qs-detail-body').screenshot({ path: path.join(OUT, '3-studio-extras.png') });
  // Being priced needs the server: offline it says so rather than pretending
  await page.evaluate(() => document.querySelector('[data-qs-action="extra-reviewing"]').click()); await page.waitForTimeout(500);
  check('Offline, a status change is refused with a clear message', await page.evaluate(() => /Connect to the internet/.test(document.body.innerText)));
  // Quote this extra (the proposal is not signed yet): a quote for the same customer that carries the request
  await page.evaluate(() => document.querySelector('[data-qs-action="extra-quote"]').click()); await page.waitForTimeout(500);
  s = await page.evaluate(() => ({ notice: document.querySelector('.qs-extra-answer')?.textContent || '', name: document.querySelector('#qsCreateForm [name="projectName"]')?.value || '', cust: document.querySelector('#qsCreateForm [name="customerId"]')?.value || '' }));
  check('Quote this extra starts a quote that names the request', /Two more lights/.test(s.notice) && /^Extra: Two more lights/.test(s.name) && s.cust === 'C-QA', JSON.stringify(s));
  await page.evaluate(() => document.querySelector('[data-qs-action="cancel-create"]').click()); await page.waitForTimeout(500);
  check('Cancel goes back to the Extras tab', await page.evaluate(() => document.querySelector('[data-qs-tab="Extras"]')?.getAttribute('aria-current') === 'page'));
  // Once the project exists, it becomes a linked project extra
  const made = await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); data.jobs = data.jobs || []; data.jobs.push({ id: 'JOB-QA', name: 'Sample family pool', customerId: 'C-QA', project: { quoteAccepted: true, variations: [], quoteLinks: [] } }); q.conversion = { projectId: 'JOB-QA' }; E.touch(q); return true; });
  await tab('Versions'); await tab('Extras');
  await page.evaluate(() => document.querySelector('[data-qs-action="extra-quote"]').click()); await page.waitForTimeout(500);
  s = await page.evaluate(() => ({ kicker: document.querySelector('.qs-command .kicker')?.textContent || '', project: document.querySelector('#qsCreateForm [name="projectId"]')?.value || '', type: document.querySelector('#qsCreateForm [name="projectQuoteType"]')?.value || '' }));
  check('With the project in place it is a linked project extra', /PROJECT EXTRA/.test(s.kicker) && s.project === 'JOB-QA' && s.type === 'extra', JSON.stringify(s));
  await page.evaluate(() => { const f = document.getElementById('qsCreateForm'); f.requestSubmit(); }); await page.waitForTimeout(600);
  const nq = await page.evaluate(() => { const E = window.PoolShedQuoteStudio, all = E.listQuotes ? E.listQuotes() : []; const q = all.find(x => x.extraLink && x.extraLink.requestId); return q ? { link: q.extraLink, project: q.projectLink, name: q.projectName } : null; });
  check('The new quote carries the request and the project link', nq && nq.link.requestId === IDS.a && nq.link.sourceQuoteId && nq.project && nq.project.projectId === 'JOB-QA' && /^Extra: /.test(nq.name), JSON.stringify(nq));
  check('No errors in Quote Studio', !errs.length, errs.join(' | '));

  // ---------- Customer page, staff preview: ask, see it listed, withdraw ----------
  const openPreview = async (w) => { const pv = await page.evaluate(() => window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(window.__QA.quote))); const cp = await ctx.newPage(); await cp.setViewportSize({ width: w || 1440, height: 1000 }); cp.__errs = []; cp.on('pageerror', e => cp.__errs.push(e.message)); cp.on('dialog', d => d.accept()); await cp.goto(url + 'proposal.html?preview=' + pv, { waitUntil: 'load' }); await cp.waitForFunction(() => !document.getElementById('pcOpening') && document.getElementById('pcExtras'), null, { timeout: 20000 }); await cp.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('pcExtras').scrollIntoView({ block: 'start' }); }); await cp.waitForTimeout(900); return cp; };
  let cp = await openPreview(1440);
  s = await cp.evaluate(() => ({ nav: [...document.querySelectorAll('.pc-menu a')].map(a => a.textContent), ideas: document.querySelectorAll('[data-extra-idea]').length, empty: !!document.querySelector('.pc-extra-empty'), label: document.querySelector('#pcExtras .pc-section-label')?.textContent }));
  // v1.166: named "Changes & extras" and placed before Investment
  check('The customer page has an Extras section and menu link', s.nav.includes('Changes & extras') && s.nav.indexOf('Changes & extras') < s.nav.indexOf('Investment') && /Changes & extras/.test(s.label), JSON.stringify(s.nav));
  check('Ideas come from the choices they have not picked', s.ideas >= 1 && s.empty, s.ideas);
  await cp.locator('[data-extra-idea]').first().click(); const idea = await cp.inputValue('#pcExtraText');
  await cp.fill('#pcExtraText', 'An outdoor shower by the steps'); await cp.click('.pc-extra-send'); await cp.waitForTimeout(500);
  s = await cp.evaluate(() => ({ cards: [...document.querySelectorAll('.pc-extra')].map(a => ({ t: a.querySelector('header b').textContent, p: a.querySelector('.pc-extra-pill').textContent, steps: a.querySelectorAll('.pc-extra-steps li.done').length })), head: document.querySelector('.pc-extra-list-head span')?.textContent || '' }));
  check('Tapping an idea fills it in', idea.length > 2, idea);
  check('Sending lists it at once as Received, step 1 of 4', s.cards.length === 1 && s.cards[0].p === 'Received' && s.cards[0].steps === 1 && /1 request · 1 in progress/.test(s.head), JSON.stringify(s));
  if (OUT) await cp.locator('#pcExtras').screenshot({ path: path.join(OUT, '1-customer-extras.png') });
  await cp.click('[data-extra-withdraw]'); await cp.waitForTimeout(400);
  check('A request not yet priced can be withdrawn', await cp.evaluate(() => document.querySelector('.pc-extra .pc-extra-pill')?.textContent === 'Withdrawn'));
  check('Text is readable (12px and up)', await cp.evaluate(() => Math.min(...[...document.querySelectorAll('#pcExtras *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize)))) >= 12);
  check('No errors on the customer page', !cp.__errs.length, cp.__errs.join(' | ')); await cp.close();
  const ph = await openPreview(390);
  check('On a phone the form and list stack, nothing off the side', await ph.evaluate(() => getComputedStyle(document.querySelector('.pc-extras-grid')).gridTemplateColumns.split(' ').length === 1 && document.documentElement.scrollWidth <= innerWidth + 1));
  await ph.close();

  // ---------- Customer page with its link (server answers stood in): every status, quote ready, approved, the way back ----------
  const proposalJson = await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.getQuote(window.__QA.quote); return E.customerSnapshot(q); });
  const extrasList = [
    { id: IDS.a, text: 'Two more lights at the deep end', at: '2026-12-10T09:00:00Z', status: 'quoted', note: '', quote: { publicationId: IDS.child, quoteId: 'Q-EXTRA-1', title: 'Extra: Two more lights', gross: 1440, version: 1 } },
    { id: IDS.b, text: 'Outdoor shower', at: '2026-12-05T09:00:00Z', status: 'approved', note: '', quote: { publicationId: IDS.child2, quoteId: 'Q-EXTRA-0', title: 'Extra: Outdoor shower', gross: 2400, version: 1 } },
    { id: IDS.c, text: 'Slide', at: '2026-12-04T09:00:00Z', status: 'not_possible', note: 'Not safe at this depth.' },
    { id: IDS.d, text: 'Heat pump upgrade', at: '2026-12-11T09:00:00Z', status: 'reviewing', note: '' } ];
  const posted = [];
  await ctx.route(/\/api\/quote\?/, async route => { const u = new URL(route.request().url()), a = u.searchParams.get('action'), ex = u.searchParams.get('extra');
    if (a === 'public' && ex === IDS.child) return route.fulfill({ json: { proposal: { ...proposalJson, quoteId: 'Q-EXTRA-1', projectName: 'Extra: Two more lights' }, publication: { id: IDS.child, quoteId: 'Q-EXTRA-1', version: 1, status: 'live', accepted: false, permissions: 'standard' }, customerState: { selections: {} }, extraOf: { requestId: IDS.a, text: 'Two more lights at the deep end', projectName: 'Sample family pool' } } });
    if (a === 'public') return route.fulfill({ json: { proposal: proposalJson, publication: { id: 'P1', quoteId: proposalJson.quoteId, version: 1, status: 'accepted', accepted: true, permissions: 'standard' }, customerState: { selections: {} }, payment: { required: false }, extras: extrasList } });
    if (a === 'extra-request') { const b = JSON.parse(route.request().postData() || '{}'); posted.push(b); extrasList.push({ id: '9999999' + posted.length + '-9999-4999-8999-999999999999', text: b.text, kind: b.kind, at: '2026-12-12T10:00:00Z', status: 'requested', note: '' }); return route.fulfill({ json: { extras: extrasList } }); }
    return route.fulfill({ json: { ok: true } }); });
  const lp = await ctx.newPage(); lp.__errs = []; lp.on('pageerror', e => lp.__errs.push(e.message)); await lp.setViewportSize({ width: 1440, height: 1000 });
  await lp.goto(url + 'proposal.html?token=test-token-abcdefghijklmnopqrstu', { waitUntil: 'load' }); await lp.waitForFunction(() => !document.getElementById('pcOpening') && document.getElementById('pcExtras'), null, { timeout: 20000 });
  await lp.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('pcExtras').scrollIntoView({ block: 'start' }); }); await lp.waitForTimeout(900);
  s = await lp.evaluate(() => ({ pills: [...document.querySelectorAll('.pc-extra .pc-extra-pill')].map(x => x.textContent), open: document.querySelector('.pc-extra-open')?.getAttribute('href') || '', note: document.querySelector('.pc-extra.is-not-possible .pc-extra-note')?.textContent || '', extrasLine: document.querySelector('.pc-invest-sums .is-extras')?.textContent || '', banner: [...document.querySelectorAll('.pc-accepted-banner a')].map(a => a.textContent), form: !!document.getElementById('pcExtraForm') }));
  check('After signing the customer can still ask', s.form && s.banner.includes('Ask for a change or extra'), JSON.stringify(s.banner));
  check('Each request shows where it has got to, newest first', JSON.stringify(s.pills) === JSON.stringify(['Being priced', 'Quote ready', 'Approved', 'Not possible']), JSON.stringify(s.pills));
  check('A quote ready opens from their own link', s.open.includes('token=test-token-abcdefghijklmnopqrstu') && s.open.includes('extra=' + IDS.child), s.open);
  check('A reason is shown when something is not possible', /Not safe at this depth/.test(s.note));
  check('Approved extras show beside the investment', /Plus approved extras\s*£2,400\.00/.test(s.extrasLine), s.extrasLine);
  if (OUT) await lp.locator('#pcExtras').screenshot({ path: path.join(OUT, '2-customer-extras-statuses.png') });
  await lp.fill('#pcExtraText', 'A second cover for winter'); await lp.click('.pc-extra-send'); await lp.waitForTimeout(600);
  check('Sending a request reaches the server and is listed', posted.length === 1 && posted[0].text === 'A second cover for winter' && await lp.evaluate(() => /A second cover for winter/.test(document.querySelector('.pc-extra-list').textContent)));
  // v1.166: the section sits just before the price breakdown; the customer can say it is a change, and switching keeps what they typed
  check('Changes and extras come just before the price breakdown', await lp.evaluate(() => { const x = document.getElementById('pcExtras'), inv = document.getElementById('pcInvestment'); return !!(x && inv && (x.compareDocumentPosition(inv) & Node.DOCUMENT_POSITION_FOLLOWING) && x.nextElementSibling === inv); }));
  check('An extra is sent as an extra by default', posted[0].kind === 'extra', JSON.stringify(posted[0]));
  await lp.fill('#pcExtraText', 'Move the steps to the shallow end'); await lp.click('[data-extra-kind="change"]'); await lp.waitForTimeout(200);
  s = await lp.evaluate(() => ({ text: document.getElementById('pcExtraText').value, pressed: document.querySelector('[data-extra-kind="change"]').getAttribute('aria-pressed'), label: document.querySelector('label[for="pcExtraText"]').textContent }));
  check('Choosing "A change" keeps the typed words and asks what to change', s.text === 'Move the steps to the shallow end' && s.pressed === 'true' && /change/.test(s.label), JSON.stringify(s));
  await lp.click('.pc-extra-send'); await lp.waitForTimeout(600);
  check('A change is sent as a change', posted.length === 2 && posted[1].kind === 'change' && posted[1].text === 'Move the steps to the shallow end', JSON.stringify(posted[1]));
  check('After sending, the choice goes back to an extra', await lp.evaluate(() => document.querySelector('[data-extra-kind="extra"]').getAttribute('aria-pressed') === 'true'));
  await lp.click('.pc-extra-open'); await lp.waitForFunction(() => document.querySelector('.pc-extra-banner'), null, { timeout: 20000 });
  s = await lp.evaluate(() => ({ banner: document.querySelector('.pc-extra-banner')?.textContent || '', back: document.querySelector('.pc-extra-banner a')?.getAttribute('href') || '', extras: !!document.getElementById('pcExtras'), search: location.search }));
  check('The linked quote says what it answers and has a way back', /You asked: “Two more lights at the deep end”/.test(s.banner) && /token=test-token-abcdefghijklmnopqrstu#pcExtras$/.test(s.back) && !/extra=/.test(s.back), JSON.stringify(s));
  check('…and does not offer extras of its own', !s.extras && s.search.includes('extra=' + IDS.child));
  check('No errors with the link', !lp.__errs.length, lp.__errs.join(' | ')); await lp.close();
  check('No page errors', !errs.length, errs.join(' | '));

  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.157 extras in the browser: ' + results.length + ' checks');
})().catch(async e => { console.error(e); process.exitCode = 1; try { if (browser) await browser.close(); } catch (_) {} try { if (server) server.close(); } catch (_) {} });
