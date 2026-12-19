// v1.148: the quote experience in the real built app (sample data, no server). A quote made from the "New pool build"
// starter opens behind the branded opening screen, every choice works, totals update, the menu follows the page, the
// signing page shows, reduced motion stays still, and in Quote Studio Back to quotes and Refresh work. Needs Chrome.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const DIST = path.resolve('dist');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml' };

function serve() {
  const server = http.createServer((req, res) => {
    const raw = decodeURIComponent(req.url.split('?')[0]);
    if (raw === '/config.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('window.POOL_SHED_CONFIG = {"supabaseUrl":"","supabasePublishableKey":"","secureWorkspaceWrites":false};'); }
    if (raw === '/service-worker.js') { res.statusCode = 404; return res.end(); }
    let p = path.resolve(DIST, raw === '/' ? 'index.html' : raw === '/proposal' ? 'proposal.html' : raw.slice(1));
    if (!p.startsWith(DIST)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(p) && !path.extname(p)) p = path.join(DIST, 'index.html');
    try { res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream'); res.end(fs.readFileSync(p)); } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

(async () => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('No build. Run npm run build first.');
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const app = await ctx.newPage(); const errors = [];
    app.on('pageerror', e => errors.push('app: ' + e.message));
    await app.goto(url, { waitUntil: 'load' });
    await app.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && window.PoolShedQuoteStudio && window.PoolShedQuoteStarters, null, { timeout: 20000 });

    // Quote Studio: the starter is offered, can be copied, cannot be deleted; Back to quotes and Refresh work
    const studio = await app.evaluate(() => {
      data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
      data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool', email: 'sample@example.invalid', phone: '01234 567890' });
      window.__toasts = []; const t = window.toast; window.toast = m => { window.__toasts.push(String(m)); try { t(m); } catch (_) {} };
      active = 'quotes'; activeSubPage.quotes = 'Templates'; render();
      const card = document.querySelector('#screen-quotes .qs-template-card.is-starter');
      return { card: !!card, text: card ? card.innerText : '', del: card ? !!card.querySelector('[data-qs-action="delete-template"]') : null };
    });
    await app.waitForFunction(() => !document.getElementById('psBootScreen'), null, { timeout: 15000 });
    await app.waitForSelector('#screen-quotes .qs-template-card.is-starter', { state: 'visible', timeout: 10000 });
    assert.ok(studio.card, 'starter card shown');
    assert.match(studio.text, /New pool build/); assert.match(studio.text, /Make it yours/); assert.match(studio.text, /36 choice groups/); // v1.174: Aquadeck and HeatForm add ten cover groups; v1.175: water care upgrades and three heater choices
    assert.equal(studio.del, false, 'a starter cannot be deleted');
    await app.click('#screen-quotes .qs-template-card.is-starter [data-qs-action="duplicate-template"]');
    const copies = await app.evaluate(() => window.PoolShedQuoteStudio.templates().filter(t => /\(yours\)$/.test(t.name)).map(t => ({ builtIn: !!t.builtIn, sections: t.sections.length })));
    assert.equal(copies.length, 1, 'Make it yours makes one copy'); assert.equal(copies[0].builtIn, false); assert.equal(copies[0].sections, 36); // v1.171: 11 cover groups; v1.174: 10 more for Aquadeck and HeatForm, hidden until chosen; v1.175: 4 for real equipment
    await app.evaluate(() => document.querySelector('#screen-quotes [data-qs-action="back-list"]').click()); // the button sits behind the sidebar's Quotes link
    await app.waitForTimeout(200);
    assert.equal(await app.evaluate(() => activeSubPage.quotes), 'Quotes', 'Back to quotes leaves Templates');
    await app.click('#screen-quotes [data-qs-action="refresh"]');
    await app.waitForFunction(() => window.__toasts.some(m => /Quotes (are up to date|refreshed)/.test(m)), null, { timeout: 5000 });

    // A quote from the starter, priced with sample figures, previewed as the customer sees it
    const pv = await app.evaluate(() => {
      const E = window.PoolShedQuoteStudio, t = E.templates().find(x => x.id === 'QTPL-STARTER-POOL-BUILD');
      const q = E.fromTemplate(t.id, { customerId: 'C-QA', projectName: 'Sample family pool', workflow: 'project' });
      const before = E.validate(E.getQuote(q.id)).warnings.filter(w => /has no price yet/.test(w)).length;
      let p = 1000; q.sections.forEach(s => s.options.forEach(o => { if (s.rule !== 'locked') { o.unitPrice = p; p += 500; } }));
      E.touch(q);
      const after = E.validate(E.getQuote(q.id)).warnings.filter(w => /has no price yet/.test(w)).length;
      return { id: E.savePreview(E.getQuote(q.id)), before, after, errors: E.validate(E.getQuote(q.id)).errors.length };
    });
    assert.ok(pv.before > 0, 'unpriced choices are flagged'); assert.equal(pv.after, 0, 'flag clears once priced'); assert.equal(pv.errors, 0);
    const purl = url + 'proposal.html?preview=' + pv.id;
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('customer: ' + e.message));
    page.on('dialog', d => d.dismiss());
    const t0 = Date.now();
    await page.goto(purl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#pcOpening', { state: 'attached', timeout: 5000 });
    assert.match(await page.locator('#pcOpening').innerText(), /Your private proposal/);
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    const firstOpen = Date.now() - t0;
    assert.ok(firstOpen >= 1400, 'first open shows the opening screen (' + firstOpen + ' ms)');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('pc-opening')), false, 'page scrolls once open');
    const shown = await page.evaluate(() => ({
      logo: !!document.querySelector('.pc-brand-logo'), water: !!document.querySelector('.pc-hero-water svg'), words: document.querySelectorAll('.pc-hero h1 .pc-word').length,
      groups: document.querySelectorAll('section[id^="pcSection-"]').length, labels: [...new Set([...document.querySelectorAll('section[id^="pcSection-"] .pc-section-label, section[id^="pcSection-"] .pc-eyebrow')].map(e => e.textContent.replace(/^\d+\s*\/\s*/, '').trim()))],
      text: document.body.innerText, small: [...document.querySelectorAll('.pc-shell *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => (e.tagName + '.' + e.className + '<' + (e.parentElement.className || e.parentElement.tagName) + '<' + (e.parentElement.parentElement.className || '') + ' "' + e.textContent.trim().slice(0, 30) + '" ' + getComputedStyle(e).fontSize)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 40)
    }));
    assert.ok(shown.logo, 'Pool Bros logo in the header'); assert.ok(shown.water, 'pool water on the cover'); assert.ok(shown.words > 3, 'headline words animate');
    assert.equal(shown.groups, 13); // v1.175: water care upgrades, and the heat pump list (heat pump is the first pick; electric and gas lists stay hidden)
    assert.ok(!shown.labels.some(l => /^Your project$/i.test(l)), 'choice groups have their own labels: ' + shown.labels.join(', '));
    assert.ok(!/\bundefined\b|\bNaN\b|\[object Object\]/.test(shown.text), 'no broken text');
    assert.deepEqual(shown.small, [], 'no text under 12px');
    assert.match(shown.text, /Valid until \d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/, 'valid-until date written out');
    for (const heading of ['From your go-ahead to your first swim', 'What your price includes, and what it does not', 'Questions customers often ask', 'Your investment, clearly set out']) assert.ok(shown.text.includes(heading), heading);

    // Choosing: total changes and counts, the card is marked and pops
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    const gross = () => page.evaluate(() => document.getElementById('pcGross') ? document.getElementById('pcGross').textContent : document.querySelector('.pc-project-bar .total strong').textContent);
    const g1 = await gross();
    const sec = await page.evaluate(() => document.querySelectorAll('section[id^="pcSection-"]')[0].id);
    const unpicked = page.locator('#' + sec + ' .pc-option:not(.selected) [data-select-option]').first();
    await unpicked.scrollIntoViewIfNeeded(); await unpicked.click();
    await page.waitForFunction(() => document.querySelector('.pc-option.pc-pop.selected'), null, { timeout: 3000 });
    await page.waitForTimeout(1200);
    assert.notEqual(await gross(), g1, 'total follows the choice');
    assert.ok(!/NaN/.test(await gross()));

    // The menu follows the page
    const marks = [];
    for (const sel of ['#pcOverview', '#pcAbout', 'section[id^="pcSection-"]:nth-of-type(8)', '.pc-timeline', '#pcInvestment']) {
      await page.evaluate(s => { const e = document.querySelector(s); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 90); }, sel); await page.waitForTimeout(250);
      marks.push(await page.evaluate(() => (document.querySelector('.pc-menu a.active') || {}).textContent));
    }
    assert.deepEqual(marks, ['Overview', 'Vision', 'Choices', 'Choices', 'Investment']);

    // Signing page
    await page.goto(purl + '#acceptance', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    const accSmall = await page.evaluate(() => [...document.querySelectorAll('.pc-shell *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => (e.tagName + '.' + e.className + '<' + (e.parentElement.className || e.parentElement.tagName) + ' "' + e.textContent.trim().slice(0, 30) + '" ' + getComputedStyle(e).fontSize)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 40));
    assert.deepEqual(accSmall, [], 'no text under 12px on the signing page');
    const acc = await page.evaluate(() => document.body.innerText);
    assert.match(acc, /Review, sign and accept\./);
    const back = await page.evaluate(() => { const a = document.querySelector('.pc-accept-top .pc-back-link'), c = getComputedStyle(a); return { color: c.color, border: c.borderTopStyle }; });
    assert.equal(back.border, 'solid', 'Back to proposal is a clear button on the dark panel'); assert.match(acc, /Check these once and you are done\./); assert.ok(!/CRM/.test(acc));
    for (const id of ['pcSigner', 'pcCustomerEmail', 'pcSignatureCanvas', 'pcTerms', 'pcAccept']) assert.ok(await page.locator('#' + id).count(), id);

    // A second open in the same tab does not hold; reduced motion is still
    const t1 = Date.now(); await page.goto(purl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    assert.ok(Date.now() - t1 < firstOpen, 'later opens are quicker');
    const still = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await still.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    // the preview lives in this browser's storage: copy it across
    const stored = await app.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
    await still.addInitScript(s => { for (const [k, v] of Object.entries(s)) try { localStorage.setItem(k, v); } catch (_) {} }, stored);
    const m = await still.newPage(); m.on('pageerror', e => errors.push('reduced: ' + e.message));
    await m.goto(purl, { waitUntil: 'load' });
    await m.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 });
    const calm = await m.evaluate(() => ({ words: document.querySelectorAll('.pc-word').length, hidden: [...document.querySelectorAll('.pc-section-inner')].filter(e => getComputedStyle(e).opacity !== '1').length, groups: document.querySelectorAll('section[id^="pcSection-"]').length, barH: document.querySelector('.pc-project-bar').getBoundingClientRect().height }));
    assert.equal(calm.words, 0, 'no word animation'); assert.equal(calm.hidden, 0, 'nothing waits to fade in'); assert.equal(calm.groups, 13);
    assert.ok(calm.barH < 160, 'phone summary bar stays compact');
    await still.close();
    assert.deepEqual(errors, []);
    console.log('quote experience browser v1.148 ok · first open ' + firstOpen + ' ms');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
