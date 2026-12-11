// v1.146: the opening screen in the real built app: it leaves on its own (sign-in shows), holds briefly only on
// the first open of a session, and goes at once when the device asks for reduced motion.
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
    let p = path.resolve(DIST, raw === '/' ? 'index.html' : raw.slice(1));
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
    for (const motion of ['no-preference', 'reduce']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: motion });
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      const t0 = Date.now();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      if (motion !== 'reduce') assert.equal(await page.locator('#psBootScreen .ps-boot-words strong').innerText(), 'The Pool Shed'); // with reduced motion it may already be gone
      await page.waitForFunction(() => !document.getElementById('psBootScreen'), null, { timeout: 15000 });
      const first = Date.now() - t0;
      const state = await page.evaluate(() => ({ booting: document.documentElement.classList.contains('ps-booting'), login: !document.getElementById('loginScreen').classList.contains('hidden') }));
      assert.equal(state.booting, false); assert.equal(state.login, true, 'sign-in shows after the opening screen');
      if (motion === 'reduce') assert.ok(first < 1300, 'reduced motion: no hold (' + first + ' ms)');
      else assert.ok(first >= 1400, 'first open of the session plays the opening (' + first + ' ms)');
      const t1 = Date.now(); await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !document.getElementById('psBootScreen'), null, { timeout: 15000 });
      assert.ok(Date.now() - t1 < 1400, 'later opens do not hold (' + (Date.now() - t1) + ' ms)');
      assert.deepEqual(errors, [], 'no page errors');
      await ctx.close();
    }
    console.log('PASS opening screen: leaves on its own, brief hold only on the first open, none with reduced motion');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
