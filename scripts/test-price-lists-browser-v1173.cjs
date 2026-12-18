// v1.173 Supplier price lists in a real browser (built app, made-up workbook, no server): Products › Price Lists,
// upload the .xlsx, see what changes and what to check, apply with new products, change a discount letter, undo,
// fix broken m² names; a draft purchase order points out out-of-date costs; a per-m² product priced from the pool in
// the quote Design editor; hidden from roles that can't see supplier costs. Pass a folder to save screenshots.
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
  page.on('pageerror', e => errs.push(e.message));
  const check = (name, ok, detail) => { const r = { name, ok: !!ok, detail: detail === undefined ? '' : String(detail).slice(0, 260) }; results.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail.replace(/\s+/g, ' ') + ']' : '')); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async (name, sel) => { if (!OUT) return; await page.evaluate(() => { const b = document.getElementById('psBootScreen'); if (b) b.style.display = 'none'; }); if (sel) { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await wait(200); await el.screenshot({ path: path.join(OUT, name + '.png') }); } else await page.screenshot({ path: path.join(OUT, name + '.png') }); };
  const ok = async () => { await page.locator('.psd-ok').click(); await wait(350); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const { sampleMatrix } = await import(path.resolve('scripts/sample-price-matrix.mjs'));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof normalizeAppData === 'function' && window.PoolShedPriceLists && window.PoolShedPriceListsPage && window.PoolShedQuoteStudio, null, { timeout: 20000 });
  await page.evaluate(() => {
    data = normalizeAppData(JSON.parse(JSON.stringify(seed))); data.quotes = []; data.priceLists = []; isAuthenticated = true; showApp();
    data.customers.push({ id: 'C-QA', name: 'Sample Garden', email: 'sample@example.invalid' });
    const mk = (code, name, cost, rrp) => { const p = { id: 'P-' + code, sku: 'PB-CERT-' + code, supplierSku: code, name, category: 'Pool covers', supplier: 'Certikin', preferredSupplier: 'Certikin', cost, rrp, trade: 0, unit: 'Each', status: 'Live' }; data.products.push(p); data.supplierProducts = data.supplierProducts || []; data.supplierProducts.push({ id: 'SP-' + code, productId: p.id, supplier: 'Certikin', supplierSku: code, cost, available: true }); };
    mk('QAFC1', 'Per m¬2 Sample bubble 400', 4, 10); mk('QAFC2', 'Per m¬2 Sample bubble 500', 7, 18); mk('QATX6', 'Per m¬2 Sample foam 12mm', 13.6, 34); mk('QARL1', 'Sample reel', 250, 500); mk('LXXABABH30', '30 thou liner - per m¬2', 19, 48); mk('WDMG', 'Per m¬2 - Maple Cover - Rectangular', 8, 20);
    data.purchaseOrders.push({ id: 'PO-QA1', supplier: 'Certikin', status: 'Draft - Review', lines: [{ productId: 'P-QAFC2', qty: 19, unitCost: 7 }], createdAt: new Date().toISOString() });
    openSidebarSubGroup('products', 'Price Lists');
  });
  await wait(300);
  check('Products has a Price Lists page, after Imports', await page.evaluate(() => { const g = sidebarSubGroups('products'); return g.indexOf('Price Lists') === g.indexOf('Imports') + 1; }));
  check('The page asks for the .xlsx and offers to fix m¬2 names', await page.locator('[data-pl-file]').count() === 1 && /5 product names show “m¬2”/.test(await page.locator('.pl-tidy').innerText()));
  await shot('1-price-lists-empty', '.pl-page');
  await page.setInputFiles('[data-pl-file]', { name: 'Sample matrix 2026.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: sampleMatrix() });
  await page.waitForSelector('.pl-kpis', { timeout: 10000 }); await wait(300);
  const kp = await page.evaluate(() => [...document.querySelectorAll('.pl-kpi')].map(k => k.querySelector('small').textContent + '=' + k.querySelector('strong').textContent));
  check('Uploaded: changes, to check, not in the catalogue, up to date, all', kp.join('|') === 'Changes=6|To check=1|Not in the catalogue=6|Up to date=0|All=12', kp.join(' | '));
  check('Nothing changed yet', await page.evaluate(() => data.products.find(p => p.id === 'P-QAFC2').cost === 7 && data.priceLists[0].status === 'Draft'));
  const issues = await page.locator('.pl-issues').innerText();
  check('Things to know: the wrong ready-made sizes, roman ends, items with no code', /24 x 12 ft shows £108\.00 but 27 m² at £8\.00 is £216\.00/.test(issues) && /roman-end/.test(issues) && /2 items have no product code/.test(issues), issues);
  check('Discount letters shown and editable', (await page.locator('[data-pl-cat]').count()) === 4);
  const r2 = await page.locator('.pl-row', { hasText: 'QAFC2' }).innerText();
  check('A price change shows old and new RRP and cost, the margin and per m²', /£18\.00\s*£20\.00/.test(r2) && /£7\.00\s*£8\.00/.test(r2) && /60%/.test(r2) && /per m²/.test(r2), r2);
  check('The list’s title, status and file show at the top', /Certikin price list 2026\s*Draft\s*Uploaded .* by .*Sample matrix 2026\.xlsx/.test(await page.locator('.pl-status').innerText()) && await page.locator('.pl-status').isVisible() && await page.locator('[data-pl-back]').isVisible(), await page.locator('.pl-status').innerText());
  const fit = await page.evaluate(() => { const s = document.querySelector('#screen-products'), pg = document.querySelector('.pl-page'), back = document.querySelector('[data-pl-back]').getBoundingClientRect(); return { page: Math.round(pg.getBoundingClientRect().right), screen: Math.round(s.getBoundingClientRect().right), back: Math.round(back.right), vw: window.innerWidth }; });
  check('The page fits the screen; only the table scrolls sideways', fit.page <= fit.screen + 1 && fit.back <= fit.vw, JSON.stringify(fit));
  if (OUT) { await page.evaluate(() => { window.scrollTo(0, 0); const b = document.getElementById('psBootScreen'); if (b) b.style.display = 'none'; }); await page.screenshot({ path: path.join(OUT, '2a-price-list-top.png') }); }
  await shot('2-price-list-changes', '.pl-page');
  await page.click('[data-pl-filter="check"]'); await wait(200);
  const chk = await page.locator('.pl-row').innerText();
  check('To check: the lower RRP and the name that disagrees, not ticked', /QATX6/.test(chk) && /RRP -11\.76%: check with the supplier/.test(chk) && /Named 12mm here; the price list says 6mm/.test(chk) && !(await page.locator('[data-pl-tick="QATX6"]').isChecked()), chk);
  await shot('3-price-list-check', '.pl-items');
  await page.click('[data-pl-filter="new"]'); await wait(200);
  await page.check('[data-pl-addnew]'); await wait(200);
  check('Not in the catalogue: can be added', await page.locator('.pl-row').count() === 6 && /Also add the 6 ticked items/.test(await page.locator('.pl-apply').innerText()));
  await page.click('[data-pl-filter="changes"]'); await wait(200);
  check('Apply button counts the ticked rows', /Apply 11 changes/.test(await page.locator('[data-pl-apply]').innerText()), await page.locator('[data-pl-apply]').innerText());
  await page.click('[data-pl-apply]'); await wait(300);
  check('Apply asks first', /Apply 11 changes\?/.test(await page.locator('.psd-box').innerText()));
  await ok();
  const after = await page.evaluate(() => { const P = id => data.products.find(p => p.id === id); return { c: P('P-QAFC2').cost, r: P('P-QAFC2').rrp, per: P('P-QAFC2').pricedPer, o: data.supplierProducts.find(o => o.productId === 'P-QAFC2').cost, tx: P('P-QATX6').rrp, added: data.products.filter(p => p.priceListId && !/^P-(QA|LX|WD)/.test(p.id)).length, status: data.priceLists[0].status, name: P('P-QAFC1').name }; });
  check('Applied: cost, RRP, supplier price, per m², names; the unticked lower RRP kept; 6 added', after.c === 8 && after.r === 20 && after.per === 'm2' && after.o === 8 && after.tx === 34 && after.added === 6 && after.status === 'Applied' && after.name === 'Per m² Sample bubble 400', JSON.stringify(after));
  await page.click('[data-pl-filter="all"]'); await wait(200);
  await shot('4-price-list-applied', '.pl-page');

  // A draft purchase order now costs less than the current list.
  const poHtml = await page.evaluate(() => purchaseOrderDetailPage(data.purchaseOrders.find(p => p.id === 'PO-QA1')));
  check('Draft PO: points out the line at an old cost', /1 line costs a different amount from Certikin’s current price list/.test(poHtml) && /PB-CERT-QAFC2: £7\.00 here, £8\.00 now/.test(poHtml));
  await page.evaluate(h => { const d = document.createElement('div'); d.id = 'qa-po'; d.innerHTML = h; document.querySelector('#screen-products').prepend(d); }, poHtml.slice(poHtml.indexOf('<section class="pl-po-note"'), poHtml.indexOf('</section>', poHtml.indexOf('pl-po-note')) + 10));
  await shot('5-po-note', '#qa-po');
  await page.click('#qa-po [data-pl-po-use]'); await wait(300);
  check('Use the current prices updates the line', await page.evaluate(() => data.purchaseOrders[data.purchaseOrders.length - 1].lines[0].unitCost) === 8);

  // A discount letter changes.
  await page.evaluate(() => { openSidebarSubGroup('products', 'Price Lists'); PoolShedPriceListsPage.state.open = data.priceLists[0].id; PoolShedPriceListsPage.draw(); }); await wait(200);
  await page.fill('[data-pl-cat="N"]', '65'); await page.locator('[data-pl-cat="N"]').dispatchEvent('change'); await wait(300);
  check('Changing letter N works out its items again', await page.evaluate(() => data.priceLists[0].items.find(i => i.code === 'QAFC2').cost) === 7 && /Changes\s*5/.test(await page.locator('.pl-kpis').innerText()), await page.locator('.pl-kpis').innerText());

  // Quote: a per-m² product priced from the pool.
  await page.evaluate(() => { const E = window.PoolShedQuoteStudio, q = E.createQuote({ customerId: 'C-QA', projectName: 'Sample floating cover', workflow: 'project' }); q.poolLayout.length = 6.1; q.poolLayout.width = 3.05; const o = E.optionFromProduct(data.products.find(p => p.id === 'P-QAFC2')); o.selected = true; q.sections[0].options = [o]; E.touch(q); window.__qa = { q: q.id, g: q.sections[0].id, o: o.id }; active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(q.id); });
  await wait(600);
  const ids = await page.evaluate(() => window.__qa);
  await page.click(`[data-be-group="${ids.g}"]`).catch(() => {}); await wait(400);
  await page.click(`[data-be-choice="${ids.o}"] > summary`).catch(() => {}); await wait(300);
  const be = await page.evaluate(o => { const box = document.querySelector('[data-be-size="' + o + '"]'), sel = box && box.querySelector('select'); return { sel: sel ? sel.value : '', help: box ? (box.querySelector('[data-be-size-help]') || {}).textContent : '', qty: (document.querySelector('[data-be-choice="' + o + '"] [data-be-path$=".qty"]') || {}).value }; }, ids.o);
  check('Design editor: From the price list, 19 m² at the RRP with the cost', be.sel === 'list' && /This pool: 19 m² × £20\.00 per m² = £380\.00\. Cost £8\.00 per m²/.test(be.help) && be.qty === '19', JSON.stringify(be));
  await shot('6-quote-from-price-list', `[data-be-size="${ids.o}"]`);

  // Undo, then fix the names.
  await page.evaluate(() => { active = 'products'; openSidebarSubGroup('products', 'Price Lists'); PoolShedPriceListsPage.state.open = data.priceLists[0].id; PoolShedPriceListsPage.draw(); }); await wait(200);
  await page.click('[data-pl-undo]'); await wait(200); await ok();
  check('Undo puts products back', await page.evaluate(() => { const p = data.products.find(p => p.id === 'P-QAFC2'); return p.cost === 7 && p.rrp === 18 && !p.pricedPer && data.priceLists[0].status === 'Undone'; }));
  await page.click('[data-pl-back]'); await wait(200);
  await page.click('[data-pl-fixnames]'); await wait(200); await ok();
  check('Fix the names', await page.evaluate(() => !data.products.some(p => /¬/.test(p.name || ''))) && await page.locator('.pl-tidy').count() === 0);

  // Roles that can't see supplier costs.
  await page.evaluate(() => { window.__POOL_SHED_CAN_FINANCIAL__ = () => false; PoolShedPriceListsPage.draw(); });
  check('Hidden from roles that cannot see supplier costs', /Supplier costs are hidden for your role/.test(await page.locator('#screen-products').innerText()) && await page.evaluate(() => sidebarSubGroups('products').indexOf('Price Lists') < 0));
  check('No page errors', !errs.length, errs.join(' | '));
  const failed = results.filter(r => !r.ok);
  console.log(failed.length ? `FAIL ${failed.length} of ${results.length}` : `PASS v1.173 supplier price lists, in the browser: ${results.length} checks`);
  process.exitCode = failed.length ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { try { await browser?.close(); } catch {} server?.close(); });
