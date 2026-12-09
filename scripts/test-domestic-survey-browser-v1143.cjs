// v1.143: domestic site survey in Chrome with sample data (no real data, no server). Starts a survey from a customer,
// fills in the brief, measurements (metres and feet), condition, equipment, access, a sketch and the works, creates the
// quote and downloads the client PDF. Pictures and the PDF go to qa-browser/domestic-survey/ (git-ignored).
// Run: NODE_PATH=$PWD/node_modules node scripts/test-domestic-survey-browser-v1143.cjs  (needs Chrome)
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const ROOT = path.resolve('public'), ART = path.resolve('qa-browser/domestic-survey');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.jsx': 'text/babel', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html' };

const HARNESS = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Survey harness</title>
<style>body{margin:0}iframe{width:100vw;height:100vh;border:0;display:block}</style></head><body><script>
const earlierAudit = { id: 'commercial-1', kind: undefined, customerId: 'C1', status: 'draft', createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-01-01T09:00:00Z',
  metadata: { 'site-name': 'Sample Garden Pool', 'visit-date': '2026-01-01' }, responses: {}, assets: [], upgrades: [], actions: {} };
let rows = [earlierAudit];
window.savedRecords = []; window.quoteCalls = []; window.openedQuotes = [];
const toData = file => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(file); });
window.PoolShedBusinessMedia = { queueAuditPhoto: async (c, a, i, file) => ({ ref: await toData(file) }), isManagedRef: () => false, url: x => x, refsFrom: () => [], ensure: async () => {}, ensureValue: async () => {} };
window.__POOL_SHED_AUDIT_BRIDGE__ = {
  getAll: () => JSON.parse(JSON.stringify(rows)),
  save: async record => { rows = [record, ...rows.filter(r => r.id !== record.id)]; window.savedRecords.push(JSON.parse(JSON.stringify(record))); return record; },
  getCustomers: () => [{ id: 'C1', name: 'Sample Garden Pool', code: 'SGP', address: '1 Sample Lane, Exampletown, AB1 2CD' }],
  getUser: () => ({ id: 'U1', name: 'Sample Surveyor' }),
  canRelink: () => false, canDelete: () => false, syncState: () => 'shared',
  verifyHandover: async () => ({ photos: 0, checkedAt: new Date().toISOString() }), prepareOffline: async () => true,
  openCustomerProfile: () => {}, delete: async () => true,
  createQuoteFromSurvey: async (record, plan) => { window.quoteCalls.push({ id: record.id, plan }); return { id: 'QUO-1001', lines: plan.lines.length }; },
  openQuote: id => { window.openedQuotes.push(id); }
};
const frame = document.createElement('iframe');
frame.src = '/commercial-audits/index.html?customer=C1&new=sample&kind=domestic';
document.body.appendChild(frame);
</script></body></html>`;

function serve() {
  const server = http.createServer((req, res) => {
    const raw = decodeURIComponent(req.url.split('?')[0]);
    if (raw === '/harness.html') { res.setHeader('Content-Type', 'text/html'); return res.end(HARNESS); }
    const p = path.resolve(ROOT, raw.slice(1));
    if (!p.startsWith(ROOT + path.sep)) { res.statusCode = 403; return res.end(); }
    try { res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream'); res.end(fs.readFileSync(p)); } catch { res.statusCode = 404; res.end(); }
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

(async () => {
  if (!CHROME) throw new Error('Chrome not found. Set CHROME_EXECUTABLE.');
  fs.rmSync(ART, { recursive: true, force: true }); fs.mkdirSync(ART, { recursive: true });
  const server = await serve(), origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|Speech/.test(m.text())) errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(origin + '/harness.html');
    const frame = await (await page.waitForSelector('iframe')).contentFrame();
    await frame.waitForSelector('.ds-survey', { timeout: 30000 });
    const last = () => page.evaluate(() => window.savedRecords[window.savedRecords.length - 1]);

    // A new domestic survey starts from the customer with the address filled in.
    assert.match(await frame.textContent('.ds-hero'), /DOMESTIC SITE SURVEY/);
    assert.equal(await frame.inputValue('#ds-project input[placeholder^="Customer address"]'), '1 Sample Lane, Exampletown, AB1 2CD');
    // v1.144: the survey opens in its own record page with tabs and a way back to the list.
    assert.equal(await frame.locator('nav.record-tabs button').allTextContents().then(t => t.join('|')), 'Site survey|Water tests|Photos and sign-off|Report and quote');
    assert.match(await frame.textContent('.record-back'), /Domestic surveys/);
    await frame.click('#ds-project .ds-card:has-text("Pool refurbishment")');
    await frame.fill('#ds-project input[placeholder^="For example: £40k"]', 'SECRET-BUDGET-40K');
    await frame.click('#ds-brief .ds-chip:has-text("Lower running costs")');
    await frame.click('#ds-brief .ds-chip:has-text("Better heating")');
    await frame.fill('#ds-brief textarea', 'Tired liner and high heating bills; want it ready for May.');

    // Measurements in metres, then feet: figures follow.
    await frame.fill('[data-measure="length"]', '10');
    await frame.fill('[data-measure="width"]', '5');
    await frame.fill('[data-measure="shallowDepth"]', '1');
    await frame.fill('[data-measure="deepDepth"]', '2');
    assert.equal(await frame.textContent('[data-figure="Surface area"]'), '50 m²');
    assert.equal(await frame.textContent('[data-figure="Water volume"]'), '75 m³ · 75,000 litres · 16,498 gallons');
    assert.equal(await frame.textContent('[data-figure="Flow for a 6 hour turnover"]'), '12.5 m³/h');
    assert.match(await frame.textContent('.ds-diagram'), /10\.00 m \(32′ 10″\)/);
    await frame.click('.ds-units button:has-text("Feet")');
    assert.equal(await frame.inputValue('[data-measure="length"]'), '32.81');
    assert.match(await frame.textContent('[data-figure="Water volume"]'), /^74\.9\d m³/);
    await frame.click('.ds-units button:has-text("Metres")');
    assert.equal(await frame.inputValue('[data-measure="length"]'), '10');
    await frame.locator('#ds-pool').screenshot({ path: path.join(ART, 'pool-measurements.png') });

    // Condition and equipment.
    await frame.click('.ds-cond-row:has-text("Liner, tiles or finish") .ds-rate:has-text("Poor")');
    assert.equal(await frame.locator('.ds-cond-row.red').count(), 1);
    await frame.fill('.ds-cond-row:has-text("Liner, tiles or finish") textarea', 'Liner faded and wrinkled at the deep end.');
    await frame.click('text=+ Add equipment');
    const eq = frame.locator('.ds-eq').first();
    await eq.locator('input').nth(0).fill('Sample Pumps');
    await eq.locator('input').nth(1).fill('SP-100');
    await eq.locator('select').nth(1).selectOption('replace');
    await eq.locator('.ds-rate:has-text("Fair")').click();

    // Access: narrow route suggests a micro digger and raises a flag.
    await frame.fill('[data-measure="access-width"]', '0.9');
    assert.match(await frame.textContent('#ds-site'), /Micro digger/);
    await frame.selectOption('#ds-site label:has-text("Overhead cables") select', 'yes');
    assert.match(await frame.textContent('#ds-site .ds-flags'), /Overhead cables/);

    // Sketch: draw and save.
    const canvas = frame.locator('.ds-canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + 60, box.y + 60); await page.mouse.down();
    await page.mouse.move(box.x + 300, box.y + 90, { steps: 8 }); await page.mouse.move(box.x + 300, box.y + 260, { steps: 8 }); await page.mouse.up();
    await frame.click('text=Save sketch');
    await frame.waitForSelector('.ds-sketch-list figure');

    // Works and next steps.
    await frame.check('.ds-scope-row:has-text("New liner") input[type=checkbox]');
    await frame.fill('[aria-label="New liner detail"]', 'Blue 0.75 mm liner with new beading');
    await frame.check('.ds-scope-row:has-text("Heat pump") input[type=checkbox]');
    await frame.fill('#ds-scope textarea[placeholder="Anything not listed above"]', 'Replace step treads');
    await frame.click('#ds-scope .ds-chip:has-text("Prepare the quotation")');
    await frame.fill('#ds-scope textarea[aria-label="Office notes"]', 'OFFICE-ONLY-NOTE');
    await page.setViewportSize({ width: 1280, height: 5200 });
    await page.screenshot({ path: path.join(ART, 'survey-full.png') });
    await page.setViewportSize({ width: 1280, height: 900 });

    await page.waitForTimeout(600);
    let saved = await last();
    assert.equal(saved.kind, 'domestic');
    assert.equal(saved.domestic.project.type, 'refurb');
    assert.equal(saved.domestic.pool.length, '10');
    assert.equal(saved.domestic.condition.finish.rating, 'poor');
    assert.equal(saved.domestic.equipment[0].keep, 'replace');
    assert.equal(saved.domestic.sketches.length, 1);
    assert.deepEqual(Object.keys(saved.domestic.scope.items).sort(), ['heat-pump', 'liner']);

    // v1.144 water tests: guide lights for a domestic pool.
    await frame.click('nav.record-tabs >> text=Water tests');
    await frame.fill('[data-water="ph"]', '8.2');
    await frame.fill('[data-water="freeChlorine"]', '2');
    assert.match(await frame.getAttribute('.pv-reading:has([data-water="ph"])', 'class'), /red|amber/);
    assert.match(await frame.getAttribute('.pv-reading:has([data-water="freeChlorine"])', 'class'), /green/);
    // Required photos, signatures and completing the visit.
    await frame.click('nav.record-tabs >> text=Photos and sign-off');
    const png = fs.readFileSync(path.join(ROOT, 'commercial-audits/assets/pool-bros-logo-small.png'));
    await frame.setInputFiles('[data-shot="whole-pool"]', { name: 'pool.png', mimeType: 'image/png', buffer: png });
    await frame.waitForSelector('.pv-shot.done');
    const surveyor = frame.locator('.pv-signer').nth(0);
    await surveyor.locator('input').nth(0).fill('Sample Surveyor');
    assert.match(await frame.textContent('.pv-complete'), /Still needed: surveyor signature/);
    await surveyor.locator('button:has-text("Sign here")').click();
    const pad = surveyor.locator('.pv-sign-canvas');
    await pad.scrollIntoViewIfNeeded();
    const sb = await pad.boundingBox();
    await page.mouse.move(sb.x + 20, sb.y + 40); await page.mouse.down();
    await page.mouse.move(sb.x + 160, sb.y + 20, { steps: 10 }); await page.mouse.move(sb.x + 260, sb.y + 60, { steps: 10 }); await page.mouse.up();
    await surveyor.locator('button:has-text("Save signature")').click();
    await surveyor.locator('.pv-signature').waitFor();
    await frame.check('.pv-signer:nth-child(2) input[type=checkbox]');
    await frame.click('button:has-text("Mark as complete")');
    await frame.waitForSelector('.pv-complete.done');
    await frame.locator('#pv-signoff').screenshot({ path: path.join(ART, 'sign-off.png') });
    await page.waitForTimeout(600);
    saved = await last();
    assert.equal(saved.waterTests.readings.ph, '8.2');
    assert.equal(saved.shots['whole-pool'].length, 1);
    assert.equal(saved.signoff.surveyor.name, 'Sample Surveyor');
    assert.ok(saved.signoff.surveyor.signature && saved.signoff.surveyor.signature.image, 'surveyor signature saved as a photo');
    assert.equal(saved.signoff.client.absent, true);
    assert.ok(saved.workflow.completedAt, 'visit marked complete');

    // Report tab: summary draft, quote hand-off, PDF.
    await frame.click('nav.app-nav >> text=Report and quote');
    await frame.waitForSelector('.ds-report-figures');
    await frame.evaluate(() => window.scrollTo(0, 0));
    await frame.locator('button:has-text("Draft from survey")').evaluate(b => b.scrollIntoView({ block: 'center' }));
    await frame.click('button:has-text("Draft from survey")');
    assert.match(await frame.inputValue('.report-view textarea'), /We visited Sample Garden Pool to survey for a pool refurbishment\. Your priorities are: lower running costs and better heating\. Your pool is rectangular, with a surface area of 50 m², and holds about 75,000 litres\./);
    await frame.click('text=Create quote from this survey');
    await frame.waitForSelector('text=Open quote QUO-1001');
    const call = (await page.evaluate(() => window.quoteCalls))[0];
    assert.deepEqual(call.plan.lines.map(l => l.title), ['New liner', 'Heat pump', 'Replace step treads']);
    assert.equal(call.plan.lines[0].description, 'Blue 0.75 mm liner with new beading');
    assert.equal(call.plan.layout.shape, 'rectangle');
    assert.equal(call.plan.layout.length, 10);
    await frame.click('text=Open quote QUO-1001');
    assert.deepEqual(await page.evaluate(() => window.openedQuotes), ['QUO-1001']);
    await page.waitForTimeout(500);
    saved = await last();
    assert.equal(saved.domestic.quoteId, 'QUO-1001');
    await page.screenshot({ path: path.join(ART, 'report-tab.png') });

    const [download] = await Promise.all([page.waitForEvent('download'), frame.click('text=Download survey report (PDF)')]);
    const pdfPath = path.join(ART, 'survey.pdf');
    await download.saveAs(pdfPath);
    const pdf = fs.readFileSync(pdfPath, 'latin1');
    for (const text of ['Domestic Site Survey', 'Your project', 'Water test results', 'Whole pool from each end', 'Photo 1. ', 'For Pool Bros Limited', 'Customer not available on the day', 'Sample Surveyor', 'Page 1 of', 'Your pool', 'Condition of your pool', 'Site and access', 'Recommended works and next steps', 'Photographs and sketches', 'Survey record and sign-off',
      'New liner', 'Blue 0.75 mm liner with new beading', '32 ft 10 in', 'Micro digger', 'Overhead cables', 'Liner faded and wrinkled', 'Sample Pumps SP-100', 'Prepare the quotation']) {
      assert.ok(pdf.includes(text), `PDF contains "${text}"`);
    }
    for (const text of ['SECRET-BUDGET-40K', 'OFFICE-ONLY-NOTE']) assert.ok(!pdf.includes(text), `PDF never prints "${text}"`);

    // Downloading the report of a completed visit marks it issued.
    await page.waitForTimeout(600);
    saved = await last();
    assert.ok(saved.workflow.issuedAt, 'report marked issued');

    // v1.144 list pages: back to Domestic surveys, then the overview and the commercial list.
    await frame.click('.record-back');
    await frame.waitForSelector('.pv-table');
    assert.match(await frame.textContent('.pv-table'), /Sample Garden Pool/);
    assert.equal(await frame.locator('.pv-table .pv-stage.issued').count(), 1);
    await page.screenshot({ path: path.join(ART, 'domestic-list.png') });
    await frame.evaluate(() => window.__POOL_AUDIT_NAVIGATE__('overview'));
    await frame.waitForSelector('.pv-kpis');
    assert.match(await frame.textContent('.pv-page'), /Sample Garden Pool/);
    await page.screenshot({ path: path.join(ART, 'overview.png') });
    await frame.evaluate(() => window.__POOL_AUDIT_NAVIGATE__('commercial'));
    await frame.waitForSelector('.pv-table');
    assert.equal(await frame.locator('.pv-table tbody tr').count(), 1, 'only the commercial audit is in the commercial list');
    await frame.evaluate(() => window.__POOL_AUDIT_NAVIGATE__('domestic'));
    await frame.waitForSelector('.pv-table .pv-stage.issued');

    // Phone width: the survey fits without sideways scrolling.
    await frame.click('.pv-table tbody tr button:has-text("Open")');
    await frame.waitForSelector('.ds-survey');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const overflow = await frame.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `no sideways scroll at phone width (${overflow}px)`);
    await frame.locator('#ds-pool').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ART, 'survey-phone.png') });

    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS domestic site survey: project, brief, measurements (m and ft), condition, equipment, access, sketch, works, quote hand-off, PDF (' + (pdf.match(/\/Type \/Page\b/g) || []).length + ' pages)');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
