// v1.149: the quote editing side in the real built app (sample data, no server). Clicks every editing control the
// owner uses: the brochure editor (sections, words, hide and show, add, duplicate, remove, undo and redo, choice groups,
// choices, prices, catalogue, devices, save as template, preview, send, back) and the Quote steps (Proposal, Options &
// Packages, Pool layout, Pricing & payments, Versions, Back), checking that each one changes the quote as it should,
// that one Undo press reverses one change, that a saved work type is kept and that nothing throws. Needs Chrome.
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
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errs = []; const results = [];
  page.on('pageerror', e => errs.push(e.message));
  let promptAnswer = 'QA template'; const dialogs = [];
  page.on('dialog', d => { dialogs.push(d.type() + ':' + d.message().slice(0, 80)); d.type() === 'prompt' ? d.accept(promptAnswer) : d.accept(); });
  const popups = []; ctx.on('page', p => popups.push(p));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedQuoteStudioWorkspace && window.PoolShedQuoteStarters, null, { timeout: 20000 });
  await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool', email: 'sample@example.invalid', phone: '01234 567890' });
    if (!data.products.length) data.products.push({ id: 'P-QA', name: 'Sample heat pump 12kW', sku: 'SMP-HP12', rrp: 2400, cost: 1500, supplier: 'Sample Supplier' });
    const E = window.PoolShedQuoteStudio;
    const q = E.fromTemplate('QTPL-STARTER-POOL-BUILD', { customerId: 'C-QA', projectName: 'Sample family pool', workflow: 'project' });
    let p = 1500; q.sections.forEach(s => s.options.forEach(o => { if (s.rule !== 'locked') { o.unitPrice = p; o.costSnapshot = Math.round(p * .62); p += 700; } })); E.touch(q);
    window.__QA = { quote: q.id, base: JSON.stringify(data) };
    window.__toasts = []; const t = window.toast; window.toast = m => { window.__toasts.push(String(m)); try { t(m); } catch (_) {} };
    active = 'quotes'; activeSubPage.quotes = 'Quotes'; render();
  });
  await page.waitForFunction(() => !document.getElementById('psBootScreen'), null, { timeout: 15000 }).catch(() => {});
  const Q = () => page.evaluate(() => JSON.parse(JSON.stringify(window.PoolShedQuoteStudio.getQuote(window.__QA.quote))));
  const reset = async () => { await page.evaluate(() => { data = JSON.parse(window.__QA.base); window.__toasts = []; document.querySelectorAll('.qs-modal-backdrop').forEach(n => n.remove()); active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(window.__QA.quote); }); await page.waitForTimeout(500); };
  const click = async (sel, i = 0) => { const ok = await page.evaluate(([s, i]) => { const els = [...document.querySelectorAll(s)]; const e = els.filter(x => x.getBoundingClientRect().width > 0)[i] || els[i]; if (!e) return false; e.scrollIntoView({ block: 'center' }); if (typeof e.click === 'function') e.click(); else e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; }, [sel, i]); await page.waitForTimeout(350); return ok; };
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 200) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : '')); };
  const toasts = () => page.evaluate(() => window.__toasts.splice(0));
  const tab = async t => { await page.evaluate(t => { const b = [...document.querySelectorAll('[data-qs-tab]')].find(x => x.dataset.qsTab === t); if (b) b.click(); else { const ws = window.PoolShedQuoteStudioWorkspace; } }, t); await page.waitForTimeout(400); };
  const openSteps = async t => { await click('.be-root summary, .be-root details > summary'); await tab(t); };

  // ===== Brochure editor
  await reset();
  check('BE opens on brochure editor', await page.evaluate(() => !!document.querySelector('.be-root')));
  const pages = await page.evaluate(() => [...document.querySelectorAll('[data-be-select]')].map(e => ({ id: e.dataset.beSelect, group: e.dataset.beGroup || '', t: e.textContent.trim().slice(0, 30) })));
  check('BE lists sections', pages.length >= 14, pages.length);
  for (const p of pages) { await page.evaluate(p => { const e = [...document.querySelectorAll('[data-be-select]')].find(x => x.dataset.beSelect === p.id && (x.dataset.beGroup || '') === p.group); e && e.click(); }, p); await page.waitForTimeout(150); }
  check('BE selecting every section has no errors', !errs.length, errs.join('|'));
  // Edit the cover title
  await page.evaluate(p => { const e = [...document.querySelectorAll('[data-be-select]')].find(x => x.dataset.beSelect === p); e.click(); }, pages[0].id); await page.waitForTimeout(300);
  const titleField = await page.evaluate(() => { const i = document.querySelector('.be-root [data-be-path$=".title"], .be-root [data-be-path$="heroTitle"]'); return i ? i.dataset.bePath : ''; });
  if (titleField) { await page.fill('[data-be-path="' + titleField + '"]', 'QA cover title'); await page.locator('[data-be-path="' + titleField + '"]').blur(); await page.waitForTimeout(900); }
  check('BE editing the cover title saves', JSON.stringify(await Q()).includes('QA cover title'), titleField);
  const frameText = await page.evaluate(() => { const f = document.querySelector('.be-root iframe'); try { return f ? f.contentDocument.body.innerText : document.querySelector('.be-root').innerText; } catch (e) { return 'x' } });
  check('BE canvas shows the new title', /QA cover title/.test(frameText));
  // Hide and show a section
  const gal = (await Q()).pages.find(p => p.type === 'gallery');
  await click('[data-be-toggle="' + gal.id + '"]');
  const g1 = (await Q()).pages.find(p => p.id === gal.id).visible;
  await click('[data-be-toggle="' + gal.id + '"]');
  const g2 = (await Q()).pages.find(p => p.id === gal.id).visible;
  check('BE hide then show a section', g1 === false && g2 !== false, g1 + '/' + g2);
  // Add, duplicate, remove a section
  const n0 = (await Q()).pages.length;
  const addOpen = await click('[data-be-panel="add"]');
  const adds = await page.evaluate(() => [...document.querySelectorAll('[data-be-add]')].map(e => e.dataset.beAdd));
  check('BE add-section panel opens with section types', addOpen && adds.length > 3, adds.join(','));
  const ids0 = (await Q()).pages.map(p => p.id);
  await click('[data-be-add="text"]');
  const n1 = (await Q()).pages.length; check('BE adds a section', n1 === n0 + 1, n0 + '->' + n1);
  const newPage = (await Q()).pages.find(p => !ids0.includes(p.id));
  check('BE new section is selected in the inspector', await page.evaluate(id => !!document.querySelector('[data-be-duplicate="' + id + '"]'), newPage.id));
  await click('[data-be-duplicate="' + newPage.id + '"]');
  check('BE duplicates a section', (await Q()).pages.length === n1 + 1, (await Q()).pages.length);
  await page.evaluate(id => { const e = [...document.querySelectorAll('[data-be-select]')].find(x => x.dataset.beSelect === id); e && e.click(); }, newPage.id); await page.waitForTimeout(300);
  await click('[data-be-remove="' + newPage.id + '"]');
  check('BE removes a section (after asking)', (await Q()).pages.length === n1 && dialogs.some(d => /Remove the/.test(d)), (await Q()).pages.length);
  // Undo / redo in the header
  const undoBtn = await page.evaluate(() => { const b = [...document.querySelectorAll('.be-root button')].find(b => /undo/i.test(b.title + b.getAttribute('aria-label') + b.textContent) || b.dataset.qsAction === 'undo'); return b ? (b.dataset.qsAction || b.title) : ''; });
  await page.waitForTimeout(900);
  await click('[data-qs-action="undo"]');
  check('BE undo brings the removed section back', (await Q()).pages.length === n1 + 1, undoBtn + ' ' + (await Q()).pages.length);
  await click('[data-qs-action="redo"]');
  check('BE redo removes it again', (await Q()).pages.length === n1, (await Q()).pages.length);
  // Choice groups and options
  const sec0 = (await Q()).sections.length;
  await page.evaluate(() => { const e = [...document.querySelectorAll('[data-be-select]')].find(x => /Pool specification/.test(x.textContent) && !x.dataset.beGroup); e && e.click(); }); await page.waitForTimeout(400);
  await click('[data-be-group-add]'); check('BE adds a choice group', (await Q()).sections.length === sec0 + 1);
  const ng = (await Q()).sections.slice(-1)[0];
  await page.evaluate(g => { const e = [...document.querySelectorAll('[data-be-select]')].find(x => x.dataset.beGroup === g); e && e.click(); }, ng.id); await page.waitForTimeout(300);
  await click('[data-be-option-add="' + ng.id + '"]'); await click('[data-be-option-add="' + ng.id + '"]');
  let og = (await Q()).sections.find(s => s.id === ng.id);
  check('BE adds choices to a group', og.options.length >= 2, og.options.length);
  const firstOpt = og.options[0].id;
  await click('[data-be-option-move="' + ng.id + '"][data-be-dir="1"][data-be-option="' + firstOpt + '"]');
  og = (await Q()).sections.find(s => s.id === ng.id);
  check('BE moves a choice down', og.options[1] && og.options[1].id === firstOpt, og.options.map(o => o.id).join(','));
  // price field for an option
  const priceSel = await page.evaluate(id => { const e = document.querySelector('[data-be-path^="option.' + id + '"][data-be-path$="unitPrice"]'); return e ? e.dataset.bePath : ''; }, ng.id);
  if (priceSel) { await page.evaluate(sel => { const i = document.querySelector('[data-be-path="' + sel + '"]'); const d = i.closest('details'); if (d) d.open = true; i.value = '1234'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, priceSel); await page.waitForTimeout(600); }
  check('BE price box is reachable (not hidden)', await page.evaluate(sel => { const i = document.querySelector('[data-be-path="' + sel + '"]'); return !!i && i.getBoundingClientRect().width > 0; }, priceSel), priceSel);
  og = (await Q()).sections.find(s => s.id === ng.id);
  check('BE typing a price saves it', og.options.some(o => Number(o.unitPrice) === 1234), priceSel);
  await click('[data-be-option-remove="' + ng.id + '"]');
  check('BE removes a choice', (await Q()).sections.find(s => s.id === ng.id).options.length === og.options.length - 1);
  // catalogue
  const catBox = await page.evaluate(id => !!document.querySelector('[data-be-cat="' + id + '"]'), ng.id);
  if (catBox) { const pname = await page.evaluate(() => (data.products[0].name || data.products[0].sku).slice(0, 6)); await page.fill('[data-be-cat="' + ng.id + '"]', pname); await page.waitForTimeout(500); await click('[data-be-cat-add]'); }
  const withProduct = (await Q()).sections.find(s => s.id === ng.id).options.some(o => o.productId);
  check('BE adds a product from the catalogue', catBox && withProduct, catBox);
  await click('[data-be-group-remove="' + ng.id + '"]');
  check('BE removes a choice group', (await Q()).sections.length === sec0);
  // Devices
  for (const d of ['tablet', 'phone', 'desktop']) { await click('[data-be-device="' + d + '"]'); check('BE device ' + d, await page.evaluate(d => (document.querySelector('.be-frame-wrap') || {}).className.includes('device-' + d), d)); }
  // Save as template
  await click('.be-root details > summary'); await click('[data-be-save-template]');
  check('BE save as a template', await page.evaluate(() => window.PoolShedQuoteStudio.templates().some(t => t.name === 'QA template')), (await toasts()).join('|'));
  // The editor's own preview of the customer page shows no opening screen
  const frameOpening = await page.evaluate(() => { const f = document.getElementById('beFrame'); try { return !!f.contentDocument.getElementById('pcOpening'); } catch (_) { return 'no access'; } });
  check('BE editor preview has no opening screen', frameOpening === false, frameOpening);
  // Preview
  popups.length = 0; await click('.be-root [data-qs-action="preview"]'); await page.waitForTimeout(1500);
  const pv = popups[0]; let pvText = '';
  if (pv) { const pvErr = []; pv.on('pageerror', e => pvErr.push(e.message)); pv.on('console', m => { if (m.type() === 'error') pvErr.push(m.text()); }); try { await pv.waitForLoadState('load'); await pv.waitForFunction(() => !document.getElementById('pcOpening'), null, { timeout: 15000 }); pvText = await pv.evaluate(() => document.body.innerText.slice(0, 2000)); } catch (e) { pvText = 'ERR ' + e.message + ' | ' + pvErr.join(' ; ') + ' | ' + await pv.evaluate(() => document.documentElement.className + ' / ' + (document.getElementById('proposalApp')||{}).innerHTML?.slice(0,200)).catch(x => x.message); } await pv.close(); }
  check('BE preview opens the customer page', /QA cover title|Pool construction/.test(pvText), pvText.slice(0, 120));
  // Send to customer modal
  await click('.be-root [data-qs-action="publish"]');
  const modal = await page.evaluate(() => { const m = document.querySelector('.qs-modal'); return m ? m.innerText.slice(0, 3000) : ''; });
  check('BE send to customer opens the review', !!modal, modal.slice(0, 80));
  results.push({ name: 'INFO modal text', ok: true, detail: modal.replace(/\s+/g, ' ').slice(0, 600) });
  await click('[data-qs-action="close-send"]');
  check('BE closing the review', !(await page.evaluate(() => !!document.querySelector('.qs-modal-backdrop.show'))));
  // Back to quotes
  await click('.be-root [data-qs-action="quote-back"], .be-root [data-qs-action="back-list"]');
  check('BE back to the quotes list', await page.evaluate(() => !document.querySelector('.be-root') && /Quote Pipeline|Quotes/.test(document.querySelector('#screen-quotes').innerText)));

  // ===== Quote steps
  await reset();
  const stepBtns = await page.evaluate(() => [...document.querySelectorAll('.be-root [data-qs-tab]')].map(b => b.dataset.qsTab));
  check('QS quote steps menu lists the steps', stepBtns.length >= 5, stepBtns.join(','));
  await tab('Proposal');
  check('QS proposal opens', await page.evaluate(() => !!document.getElementById('qsProposalForm')));
  const pt0 = (await Q()).projectType;
  await page.fill('#qsProposalForm [name="heroTitle"]', 'QA hero');
  await page.evaluate(() => document.getElementById('qsProposalForm').requestSubmit());
  await page.waitForTimeout(400);
  const qq = await Q();
  check('QS save presentation keeps the work type', qq.projectType === pt0, pt0 + ' -> ' + qq.projectType);
  check('QS save presentation saves the title', JSON.stringify(qq).includes('QA hero'), (await toasts()).join('|'));
  const vis = (await Q()).pages.find(p => p.type === 'reviews');
  await page.evaluate(id => { const c = document.querySelector('[data-qs-page-visible="' + id + '"]'); c.click(); }, vis.id); await page.waitForTimeout(300);
  check('QS proposal journey hides a section', (await Q()).pages.find(p => p.id === vis.id).visible === false);
  // Options & packages
  await tab('Options & Packages');
  const s0 = (await Q()).sections.length;
  if (!(await page.evaluate(() => !!document.querySelector('[data-qs-action="add-section"]')))) { await click('[data-qs-action="toggle-builder-left"]'); await click('[data-qs-builder-panel="sections"]'); }
  check('QS section tools reachable from Library > Sections', await page.evaluate(() => !!document.querySelector('[data-qs-action="add-section"]')));
  await click('[data-qs-action="add-section"]'); check('QS add section', (await Q()).sections.length === s0 + 1);
  await click('[data-qs-action="duplicate-section"]'); check('QS duplicate section', (await Q()).sections.length === s0 + 2);
  await click('[data-qs-action="delete-section"]'); check('QS delete section', (await Q()).sections.length === s0 + 1, (await toasts()).join('|') + ' ' + dialogs.slice(-1));
  const selSec = await page.evaluate(() => document.querySelector('[data-qs-section-select]') && document.querySelector('[data-qs-section-select]').value);
  const o0 = (await Q()).sections.find(s => s.id === selSec).options.length;
  await click('[data-qs-action="add-custom"]'); check('QS bespoke option', (await Q()).sections.find(s => s.id === selSec).options.length === o0 + 1);
  await toasts(); await click('[data-qs-action="remove-option"]'); check('QS remove option', (await Q()).sections.find(s => s.id === selSec).options.length === o0, dialogs.slice(-1));
  check('QS removing a choice says how to bring it back', (await toasts()).some(t => /Choice removed\. Press Undo/.test(t)));
  await page.evaluate(() => { const s = document.querySelector('[data-qs-section-select]'); s.value = s.options[0].value; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(300);
  const sec = (await Q()).sections[0]; const notSel = sec.options.find(o => !o.selected);
  await click('[data-qs-select-option="' + notSel.id + '"]');
  check('QS selecting an option on the canvas', (await Q()).sections[0].options.find(o => o.id === notSel.id).selected === true);
  for (const p of ['sections', 'products', 'media', 'elements']) {
    await click('[data-qs-action="toggle-builder-left"]');
    const has = await page.evaluate(p => !!document.querySelector('[data-qs-builder-panel="' + p + '"]'), p);
    if (!has) { check('QS library ' + p + ' tab', false, 'no tab'); continue; }
    await click('[data-qs-builder-panel="' + p + '"]');
    check('QS library ' + p + ' opens', await page.evaluate(p => { const b = document.querySelector('[data-qs-builder-panel="' + p + '"]'); return b && (b.classList.contains('active') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true'); }, p));
  }
  for (const a of ['canvas-tablet', 'canvas-mobile', 'canvas-desktop', 'zoom-in', 'zoom-out', 'focus-canvas', 'focus-canvas', 'toggle-builder-right', 'toggle-builder-right']) { const ok = await click('[data-qs-action="' + a + '"]'); check('QS ' + a, ok && !errs.length); }
  // Pool layout
  await tab('Pool Layout');
  await click('[data-qs-shape="kidney"]'); check('QS pool shape', (await Q()).poolLayout.shape === 'kidney', (await Q()).poolLayout.shape);
  const c0 = ((await Q()).poolLayout.components || []).length;
  await click('[data-qs-component="light"]'); await click('[data-qs-component="steps"]');
  check('QS add layout components', (await Q()).poolLayout.components.length === c0 + 2);
  await click('[data-qs-layout-item]'); await click('[data-qs-action="remove-layout-item"]');
  check('QS remove a selected component', (await Q()).poolLayout.components.length === c0 + 1);
  await click('[data-qs-action="clear-layout"]'); check('QS clear components', (await Q()).poolLayout.components.length === 0, dialogs.slice(-1));
  await page.evaluate(() => { const f = [...document.querySelectorAll('form')].find(f => f.querySelector('[name="length"]')); f.querySelector('[name="length"]').value = '11.5'; f.requestSubmit(); }); await page.waitForTimeout(300);
  check('QS save pool layout', Number((await Q()).poolLayout.length) === 11.5, (await Q()).poolLayout.length);
  // Commercial
  await tab('Commercial');
  await page.evaluate(() => { const f = document.getElementById('qsCommercialForm'); f.querySelector('[name="targetMargin"]').value = '45'; f.requestSubmit(); }); await page.waitForTimeout(400);
  const cq = await Q();
  check('QS save commercial strategy', JSON.stringify(cq).includes('"targetMargin":45') || JSON.stringify(cq).includes('"targetMargin":"45"'), (await toasts()).join('|'));
  const net0 = await page.evaluate(() => window.PoolShedQuoteStudio.totals(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)).net);
  const hasApply = await click('[data-qs-action="apply-target-margin"]');
  const net1 = await page.evaluate(() => window.PoolShedQuoteStudio.totals(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)).net);
  check('QS apply target sell raises prices', hasApply && net1 > net0, net0 + '->' + net1);
  await click('[data-qs-action="undo"]');
  const net2 = await page.evaluate(() => window.PoolShedQuoteStudio.totals(window.PoolShedQuoteStudio.getQuote(window.__QA.quote)).net);
  check('QS undo reverses the price change', Math.abs(net2 - net0) < 0.01, net2);
  // Versions
  await tab('Versions');
  const nq0 = await page.evaluate(() => window.PoolShedQuoteStudio.quotes ? window.PoolShedQuoteStudio.quotes().length : (data.quoteStudio && data.quoteStudio.quotes || []).length);
  const hasRev = await page.evaluate(() => !!document.querySelector('[data-qs-action="create-revision"]'));
  check('QS no "Create revision" before anything is published', !hasRev);
  // Back
  await click('[data-qs-action="quote-back"]');
  check('QS back returns to the previous step', await page.evaluate(() => !!document.getElementById('qsCommercialForm')));
  await reset(); await click('.be-root [data-qs-action="remove-hero-image"], .be-root [data-be-toggle]');
  const before = (await Q()).pages.filter(p => p.visible === false).length;
  for (let k = 0; k < 3; k++) { const pid = (await Q()).pages.filter(p => p.visible !== false)[k + 2].id; await click('[data-be-toggle="' + pid + '"]'); }
  const hidden = (await Q()).pages.filter(p => p.visible === false).length;
  await click('[data-qs-action="undo"]'); const u1 = (await Q()).pages.filter(p => p.visible === false).length;
  check('BE each Undo press reverses exactly one change', u1 === hidden - 1, before + '/' + hidden + '/' + u1);
  check('No page errors overall', !errs.length, errs.join(' | '));
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(results, null, 1));
  await browser.close(); server.close();
  const failed = results.filter(r => !r.ok);
  assert.equal(failed.length, 0, failed.map(r => r.name + ' ' + r.detail).join('\n'));
  console.log('PASS v1.149 quote editor in a real browser: ' + results.length + ' checks across the brochure editor and every Quote step');
})().catch(e => { console.error(e); process.exitCode = 1; });
