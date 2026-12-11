// v1.145: in the real built app (sample data, no server), the brochure editor sets a gradient per choice, per group and for
// the whole quote, takes a YouTube link and an uploaded clip (storage stood in for), and the customer page shows them.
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
  const errors = [], shots = process.env.SHOTS || '';
  const CLIP_ID = '0b7c2a8e-3f4d-4b1a-9c2e-1f2a3b4c5d6e', SIGNED = 'https://example.supabase.co/storage/v1/object/sign/quote-media/pool-bros-main/Q/' + CLIP_ID + '.mp4?token=t';
  try {
    const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const calls = [];
    // storage and the Quote API stood in for: start, the direct upload, finish (later routes are tried first)
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await context.route(/\/api\/quote\?action=clip-start/, async r => { calls.push('start:' + r.request().postData()); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clip: { id: CLIP_ID, storagePath: 'pool-bros-main/Q/' + CLIP_ID + '.mp4', mimeType: 'video/mp4', fileName: 'pump.mp4', uploadUrl: 'https://example.supabase.co/storage/v1/object/upload/sign/quote-media/x.mp4?token=up' } }) }); });
    await context.route(/upload\/sign\/quote-media/, async r => { calls.push('put:' + r.request().method() + ':' + r.request().headers()['content-type']); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"x"}' }); });
    await context.route(/\/api\/quote\?action=clip-finish/, async r => { calls.push('finish'); await r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ media: { id: CLIP_ID, ref: 'quote-media:' + CLIP_ID, previewUrl: SIGNED, storagePath: 'x', name: 'pump.mp4', type: 'video/mp4', size: 2048 } }) }); });
    await context.route(/object\/sign\/quote-media/, r => r.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(0) }));
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof normalizeAppData === 'function' && typeof seed !== 'undefined' && typeof showApp === 'function' && window.PoolShedQuoteLooks, null, { timeout: 20000 });
    const ids = await page.evaluate(() => {
      data = normalizeAppData(JSON.parse(JSON.stringify(seed))); isAuthenticated = true; showApp();
      window.__POOL_SHED_AUTH_TOKEN__ = async () => 'test-token';
      data.customers.push({ id: 'C-QA', name: 'Sample Garden Pool', email: 'sample@example.invalid' });
      const E = window.PoolShedQuoteStudio, q = E.createQuote({ customerId: 'C-QA', projectName: 'Sample heat pump', projectType: 'Plant Upgrade', workflow: 'project' }), g = q.sections[0];
      g.title = 'Choose your heat pump'; g.rule = 'single';
      E.addCustomOption(q.id, g.id, { title: 'Standard 12 kW', description: 'Quiet, efficient', unitPrice: 3200, selected: true });
      E.addCustomOption(q.id, g.id, { title: 'Inverter 15 kW', description: 'Faster heat-up', unitPrice: 4100 });
      render(); return { quote: q.id, group: g.id, options: E.getQuote(q.id).sections[0].options.map(o => o.id) };
    });
    await page.evaluate(id => { active = 'quotes'; activeSubPage.quotes = 'Quotes'; render(); window.PoolShedQuoteStudioWorkspace.openQuote(id); }, ids.quote);
    await page.waitForSelector('.be-root', { timeout: 20000 });
    await page.locator('.be-row', { hasText: 'Your Choices' }).first().click();
    const group = page.locator('[data-be-group-box="' + ids.group + '"]');
    await group.waitFor();
    if (!(await group.getAttribute('open') !== null)) await group.locator('summary').first().click();
    const opt = (n, sel) => group.locator('[data-be-choice="' + ids.options[n] + '"]' + (sel || ''));
    const quote = () => page.evaluate(id => JSON.parse(JSON.stringify(window.PoolShedQuoteStudio.getQuote(id))), ids.quote);

    // group background: Aurora
    await group.locator('.be-swatches').first().locator('label[title="Aurora"]').first().click();
    await page.waitForFunction(id => window.PoolShedQuoteStudio.getQuote(id).sections[0].gradient === 'aurora', ids.quote);
    // first card: Lagoon (a deep one, so white text)
    const box = page.locator('[data-be-group-box="' + ids.group + '"]');
    await box.locator('[data-be-choice="' + ids.options[0] + '"] > summary').click();
    await box.locator('[data-be-choice="' + ids.options[0] + '"] label[title="Lagoon"]').click();
    await page.waitForFunction(id => window.PoolShedQuoteStudio.getQuote(id).sections[0].options[0].gradient === 'lagoon', ids.quote);
    assert.ok(await box.locator('[data-be-choice="' + ids.options[0] + '"] label.be-swatch.on[title="Lagoon"]').count(), 'chosen swatch is marked');
    // a bad link is refused, a YouTube link is kept
    const link = box.locator('[data-be-choice="' + ids.options[0] + '"] input[data-be-path$=".clip"]');
    await link.fill('https://example.com/video'); await link.dispatchEvent('change');
    assert.equal((await quote()).sections[0].options[0].clip || '', '', 'not a YouTube or Vimeo link');
    await page.waitForFunction(() => /not a YouTube or Vimeo clip/.test(document.body.innerText), null, { timeout: 5000 });
    await box.locator('[data-be-choice="' + ids.options[0] + '"] input[data-be-path$=".clip"]').fill('https://youtu.be/dQw4w9WgXcQ');
    await box.locator('[data-be-choice="' + ids.options[0] + '"] input[data-be-path$=".clip"]').dispatchEvent('change');
    await page.waitForFunction(id => window.PoolShedQuoteStudio.getQuote(id).sections[0].options[0].clip === 'https://youtu.be/dQw4w9WgXcQ', ids.quote);
    // second card: Sunset and an uploaded clip
    await box.locator('[data-be-choice="' + ids.options[1] + '"] > summary').click();
    await box.locator('[data-be-choice="' + ids.options[1] + '"] label[title="Sunset"]').click();
    await box.locator('[data-be-choice="' + ids.options[1] + '"] input[data-be-clip-upload]').setInputFiles({ name: 'pump.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2048, 1) });
    await page.waitForFunction(id => (window.PoolShedQuoteStudio.getQuote(id).sections[0].options[1].clip || '').startsWith('quote-media:'), ids.quote, { timeout: 15000 });
    assert.deepEqual(calls.map(c => c.split(':').slice(0, 2).join(':')), ['start:{"quoteId"', 'put:PUT', 'finish'], 'start, upload straight to storage, then check');
    assert.ok(calls[1].endsWith('video/mp4'));
    assert.ok(await box.locator('[data-be-choice="' + ids.options[1] + '"] .be-clip-tag').count(), 'editor shows the uploaded clip');
    // quote-wide default under Theme
    await page.locator('[data-be-panel="theme"]').click({ position: { x: 190, y: 20 } }); // right-hand side: the Azzy button covers the left
    await page.locator('label.be-swatch[title="Soft wash"] input[data-be-path="theme.gradient"]').locator('..').click();
    await page.waitForFunction(id => (window.PoolShedQuoteStudio.getQuote(id).presentation.theme || {}).gradient === 'wash', ids.quote);
    if (shots) await page.screenshot({ path: shots + '/editor.png' });

    // what the customer sees (the staff preview of the customer page)
    const pv = await page.evaluate(id => window.PoolShedQuoteStudio.savePreview ? window.PoolShedQuoteStudio.savePreview(window.PoolShedQuoteStudio.getQuote(id)) : null, ids.quote);
    assert.ok(pv, 'preview saved');
    const cust = await context.newPage();
    cust.on('pageerror', e => errors.push('customer: ' + e.message));
    await cust.goto(url + 'proposal.html?preview=' + encodeURIComponent(pv), { waitUntil: 'load' });
    await cust.waitForSelector('[data-option-card]', { timeout: 15000 });
    const view = await cust.evaluate(([a, b]) => {
      const sec = document.querySelector('[data-option-card]').closest('.pc-section'), c1 = document.querySelector('[data-option-card="' + a + '"]'), c2 = document.querySelector('[data-option-card="' + b + '"]');
      return { secCls: sec.className, secBg: sec.style.background, c1: c1.className, c1Bg: getComputedStyle(c1).backgroundImage, c1Ink: getComputedStyle(c1.querySelector('h3')).color, c1Play: !!c1.querySelector('[data-clip-open="youtube"]'),
        c2: c2.className, c2Video: (c2.querySelector('video[data-clip-loop]') || {}).getAttribute ? c2.querySelector('video[data-clip-loop]').getAttribute('src') : '', c2Muted: (c2.querySelector('video') || {}).muted };
    }, ids.options);
    assert.match(view.secCls, /pc-grad ink-dark/, 'group shows Aurora');
    assert.match(view.secBg, /radial-gradient/);
    assert.match(view.c1, /pc-grad ink-light/, 'card shows Lagoon');
    assert.match(view.c1Bg, /linear-gradient/);
    assert.equal(view.c1Ink, 'rgb(255, 255, 255)', 'white text on the deep gradient');
    assert.ok(view.c1Play, 'YouTube clip has a play button');
    assert.match(view.c2, /pc-grad ink-dark/, 'card shows Sunset');
    assert.equal(view.c2Video, SIGNED, 'uploaded clip plays from storage');
    assert.equal(view.c2Muted, true, 'and silently');
    await cust.click('[data-option-card="' + ids.options[0] + '"] [data-clip-open]');
    const frameSrc = await cust.getAttribute('#pcClipModal.show iframe', 'src');
    assert.ok(frameSrc.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1'), 'plays in the privacy-enhanced YouTube player');
    assert.equal(await cust.getAttribute('#pcClipModal iframe', 'referrerpolicy'), 'strict-origin-when-cross-origin');
    if (shots) await cust.screenshot({ path: shots + '/customer-player.png' });
    await cust.keyboard.press('Escape');
    assert.equal(await cust.locator('#pcClipModal.show').count(), 0, 'Escape closes the player');
    // selecting a card still works (the play button does not select)
    assert.ok(await cust.locator('[data-option-card="' + ids.options[0] + '"].selected').count(), 'first card starts selected');
    if (shots) { await cust.locator('[data-option-card]').first().scrollIntoViewIfNeeded(); await cust.evaluate(() => window.scrollBy(0, -260)); await cust.screenshot({ path: shots + '/customer.png' }); await cust.setViewportSize({ width: 390, height: 844 }); await cust.locator('[data-option-card]').first().scrollIntoViewIfNeeded(); await cust.screenshot({ path: shots + '/customer-phone.png' }); }
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS quote looks: gradient per group, per card and per quote; YouTube link and uploaded clip; customer page shows them and plays the clip');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
