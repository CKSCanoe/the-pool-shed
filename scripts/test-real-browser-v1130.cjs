// v1.130: opens the built app in a real browser (Chrome) and walks every area and every page in it, with sample data
// (nothing real, no server). Fails on: an error on the page, an error the app logs, a page that shows nothing, text such
// as "undefined", "NaN" or "[object Object]", or a page that runs off the side of a phone. Saves a picture of each page
// to qa-browser/ (git-ignored). Run: npm run test:real-browser   (needs Chrome; set CHROME_EXECUTABLE if not found)
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const ROOT = process.cwd(), DIST = path.join(ROOT, 'dist'), ART = path.join(ROOT, 'qa-browser');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html' };

function serve() {
  const server = http.createServer((req, res) => {
    const raw = decodeURIComponent(req.url.split('?')[0]);
    // no server and no real data: the app runs on its own sample data
    if (raw === '/config.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('window.POOL_SHED_CONFIG = {"supabaseUrl":"","supabasePublishableKey":"","secureWorkspaceWrites":false};'); }
    if (raw === '/service-worker.js') { res.statusCode = 404; return res.end(); }     // each run starts clean
    let rel = raw === '/' ? 'index.html' : raw.slice(1);
    let p = path.resolve(DIST, rel);
    if (!p.startsWith(DIST)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(p) && !path.extname(p)) p = path.join(DIST, 'index.html');
    try { res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream'); res.end(fs.readFileSync(p)); } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}
const slug = s => String(s || 'main').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

(async () => {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('No build. Run npm run build first.');
  if (!CHROME) throw new Error('Chrome not found. Set CHROME_EXECUTABLE.');
  fs.rmSync(ART, { recursive: true, force: true }); fs.mkdirSync(ART, { recursive: true });
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const failures = [], visited = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    let errors = [];
    page.on('pageerror', e => errors.push('crash: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_NAME_NOT_RESOLVED|cdn\.jsdelivr/i.test(m.text())) errors.push('logged: ' + m.text().slice(0, 300)); });
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());                     // nothing leaves this machine
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && typeof showApp === 'function' && typeof render === 'function', null, { timeout: 20000 });
    await page.evaluate(() => {
      data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
      const today = new Date().toISOString().slice(0, 10);
      data.customers.push({ id: 'C-QA', name: 'Sample Customer', email: 'sample@example.invalid', priceList: 'rrp' });
      data.products.push({ id: 'P-QA', sku: 'P-QA', name: 'Sample Product', category: 'Sample', supplier: 'Sample Supplier', cost: 10, rrp: 20 });
      data.suppliers = data.suppliers || []; data.suppliers.push({ id: 'SUP-QA', name: 'Sample Supplier' });
      data.salesOrders.push({ id: 'SO-QA', customerId: 'C-QA', status: 'New Order', date: today, created: today, lines: [{ sku: 'P-QA', productId: 'P-QA', name: 'Sample Product', qty: 2, price: 20, net: 40 }] });
      data.purchaseOrders.push({ id: 'PO-QA', supplier: 'Sample Supplier', status: 'Draft', lines: [{ sku: 'P-QA', name: 'Sample Product', qty: 5, cost: 10 }] });
      data.jobs.push({ id: 'J-QA', name: 'Sample Project', customerId: 'C-QA', status: 'Active' });
      render();
    });
    await page.waitForTimeout(400);
    errors = errors.filter(e => !/Supabase|supabase|sign-in|Sign-in/.test(e));               // no server here, by design
    const areas = await page.evaluate(() => tabs.map(t => ({ id: t.id, label: t.label, pages: (typeof sidebarSubGroups === 'function' ? sidebarSubGroups(t.id) : []) || [] })));
    async function check(area, sub, label, opts = {}) {
      errors = [];
      await page.evaluate(({ id, sub, theme }) => {
        document.body.setAttribute('data-theme', theme || 'light');
        active = id; if (sub) activeSubPage[id] = sub; render();
      }, { id: area.id, sub, theme: opts.theme });
      await page.waitForTimeout(opts.wait || 60);
      if (area.id === 'audits') await page.waitForFunction(() => { const f = document.querySelector('#screen-audits iframe'); return f && f.contentDocument && f.contentDocument.body && f.contentDocument.body.innerText.trim().length > 20; }, null, { timeout: 20000 }).catch(() => {});
      const info = await page.evaluate(() => {
        const s = document.getElementById('screen-' + active) || document.querySelector('.screen.active') || document.body;
        let text = (s.innerText || '').trim();
        const frame = s.querySelector('iframe');                                              // Pool Audits is its own page in a frame
        if (frame) { try { text += ' ' + ((frame.contentDocument && frame.contentDocument.body && frame.contentDocument.body.innerText) || '').trim(); } catch (_) {} }
        const bad = (text.match(/\bundefined\b|\bNaN\b|\[object Object\]|Infinity%?|£NaN/g) || []);
        const pending = window.PoolShedErrorReports ? window.PoolShedErrorReports.pending().map(r => r.kind + ': ' + r.message) : [];
        // the top bar (search, buttons, account) must sit inside the window
        const offTop = [...document.querySelectorAll('.topbar *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 3);
        return { chars: text.length, bad: [...new Set(bad)], docW: document.documentElement.scrollWidth, vw: innerWidth, pending, title: document.title, offTop };
      });
      const where = area.label + (sub ? ' › ' + sub : '') + (label ? ' (' + label + ')' : '');
      const problems = [];
      if (errors.length) problems.push(...errors.slice(0, 3));
      if (info.pending.length) problems.push(...info.pending.slice(0, 3).map(p => 'reported: ' + p));
      if (info.chars < 20) problems.push('page shows nothing');
      if (info.bad.length) problems.push('shows ' + info.bad.join(', '));
      if (info.offTop.length) problems.push('top bar runs off the screen: ' + info.offTop.join(', '));
      if (opts.phone && info.docW > info.vw + 2) problems.push('runs off the side of a phone (' + info.docW + ' > ' + info.vw + ')');
      if (problems.length) failures.push({ where, problems });
      visited.push(where);
      if (opts.shot !== false) await page.screenshot({ path: path.join(ART, slug(area.id + '-' + (sub || '') + (label ? '-' + label : '')) + '.png') });
      await page.evaluate(() => { try { localStorage.removeItem('poolshed:errorQueue'); } catch (_) {} });
    }
    // every area and every page in it, on a desktop
    for (const area of areas) {
      await check(area, '', '');
      for (const sub of area.pages) await check(area, sub, '');
    }
    // records open from the menu as people open them
    for (const [type, id] of [['sales-order', 'SO-QA'], ['purchase-order', 'PO-QA'], ['customer', 'C-QA'], ['product', 'P-QA']]) {
      errors = [];
      const r = await page.evaluate(([t, i]) => { try { return window.PoolShedRouter ? PoolShedRouter.open(PoolShedRouter.to(t, i)) : { ok: false, reason: 'no router' }; } catch (e) { return { ok: false, reason: e.message }; } }, [type, id]);
      await page.waitForTimeout(150);
      const text = await page.evaluate(() => (document.getElementById('screen-' + active) || document.body).innerText);
      const problems = [];
      if (!r || r.ok === false) problems.push('could not open: ' + (r && r.reason));
      if (!text.includes(id) && !/Sample/.test(text)) problems.push('record not shown');
      if (/\bundefined\b|\bNaN\b|\[object Object\]/.test(text)) problems.push('shows undefined/NaN');
      if (errors.length) problems.push(...errors.slice(0, 3));
      if (problems.length) failures.push({ where: 'Open ' + type + ' ' + id, problems });
      visited.push('Open ' + type);
      await page.screenshot({ path: path.join(ART, 'record-' + type + '.png') });
    }
    // every area in dark mode, and on a phone
    for (const area of areas) await check(area, '', 'dark', { theme: 'dark', shot: false });
    // the top bar on smaller laptops, with the longest save message
    for (const width of [1280, 1366]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => { const e = document.getElementById('offlineStatus'); if (e) e.textContent = 'Saved on this device · sync pending'; });
      await check(areas.find(a => a.id === 'salesorders') || areas[0], '', width + 'px', { shot: true });
      // v1.132: the sales order page fits a laptop (with the sidebar open): nothing squeezed, cut off or pushed off the card
      await page.evaluate(() => PoolShedRouter.open(PoolShedRouter.to('sales-order', 'SO-QA')));
      await page.waitForTimeout(250);
      const fit = await page.evaluate(() => {
        const q = s => document.querySelector('#screen-salesorders ' + s), w = e => e ? Math.round(e.getBoundingClientRect().width) : 0, bad = [];
        const change = [...document.querySelectorAll('#screen-salesorders .so-customer-search-field input')][0];
        if (w(change) < 160) bad.push('"Change customer" box only ' + w(change) + ' px');
        if (w(q('#salesOrderProductSearch')) < 300) bad.push('product search only ' + w(q('#salesOrderProductSearch')) + ' px');
        for (const d of document.querySelectorAll('#screen-salesorders .so3-order-details input[type=date], #screen-salesorders .so3-order-details select'))
          if (d.getBoundingClientRect().width && d.getBoundingClientRect().width < 135) bad.push('order details field only ' + w(d) + ' px');
        const t = q('.so2-lines-table'), box = t && (t.closest('.so2-table-scroll') || t.parentElement);
        if (t && t.scrollWidth > box.clientWidth + 1) bad.push('order lines ' + (t.scrollWidth - box.clientWidth) + ' px wider than the card');
        const rows = [...document.querySelectorAll('#screen-salesorders .so2-toolbar-actions > button')].filter(b => b.offsetWidth).map(b => b.getBoundingClientRect());
        if (rows.length && Math.max(...rows.map(r => r.top)) >= Math.min(...rows.map(r => r.bottom))) bad.push('order line buttons wrap onto two rows');
        for (const s of document.querySelectorAll('#screen-salesorders .so3-stage-grid span')) if (s.scrollWidth > s.clientWidth + 1) bad.push('stock counter "' + s.textContent.trim() + '" cut off');
        return bad;
      });
      visited.push('Sales order at ' + width + 'px');
      if (fit.length) failures.push({ where: 'Sales order at ' + width + ' px', problems: fit });
      await page.screenshot({ path: path.join(ART, 'record-sales-order-' + width + 'px.png'), fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const area of areas) await check(area, '', 'phone', { phone: true });
    await context.close();
  } finally { await browser.close(); server.close(); }
  const out = { browser: path.basename(CHROME), pagesChecked: visited.length, failures: failures.length, pictures: path.relative(ROOT, ART) };
  if (failures.length) {
    // v1.133: on GitHub each problem is also an annotation, which (unlike the log) can be read without signing in
    if (process.env.GITHUB_ACTIONS) for (const f of failures.slice(0, 10)) console.log('::error title=Real-browser walk::' + (f.where + ': ' + f.problems.join('; ')).replace(/[\r\n%]/g, ' '));
    console.error(JSON.stringify({ ...out, details: failures }, null, 2)); process.exit(1);
  }
  console.log('Real browser v1.130: ' + visited.length + ' pages and records opened in ' + out.browser + ', desktop, dark and phone; no errors, nothing empty, no undefined/NaN, nothing off the side.');
})().catch(e => { console.error(e.stack || e); process.exit(1); });
