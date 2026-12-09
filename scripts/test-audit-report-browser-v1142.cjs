// v1.142: opens the commercial audit studio in Chrome with a sample audit (no real data, no server), uses the Report tab
// (mission, overall rating, photo rotate/brighten/leave out, last-visit comparison, bring forward, area comments) and downloads the PDF. Saves pictures and the PDF to
// qa-browser/audit-report/ (git-ignored). Run: node scripts/test-audit-report-browser-v1142.cjs  (needs Chrome)
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const ROOT = path.resolve('public'), ART = path.resolve('qa-browser/audit-report');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html' };

const HARNESS = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Audit harness</title>
<style>body{margin:0}iframe{width:100vw;height:100vh;border:0;display:block}</style></head><body><script>
function sample(w, h, a, b, label) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; x.fillRect(0, 0, w, h / 3);
  x.fillStyle = '#fff'; x.font = 'bold 48px sans-serif'; x.fillText(label, 24, 70); return c.toDataURL('image/png');
}
const photoA = sample(640, 360, '#2b6cb0', '#1a365d', 'TOP');
const photoB = sample(360, 640, '#4a5568', '#2d3748', 'PUMP');
const audit = {
  id: 'audit-sample-1', customerId: 'C1', status: 'draft', createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z',
  metadata: { 'org-name': 'Sample Academy Trust', 'site-name': 'Sample Academy Pool', 'visit-date': '2026-12-01', inspector: 'Sample Inspector', 'facility-type': 'School' },
  summary: { visitType: 'Annual site audit', purpose: 'Annual review of pool safety, water treatment and plant condition before the spring term.', location: '25 m teaching pool used by pupils and two community clubs. Sand filters with automatic dosing.' },
  responses: {
    'nop-present': { status: 'green', note: 'Current NOP seen, dated September.' },
    'eap-present': { status: 'green' }, 'staff-training': { status: 'amber', note: 'Two lifeguard renewals overdue.' },
    'fire-exits': { status: 'red', note: 'Plant room exit blocked by chemical drums.', photos: [{ image: photoA, caption: 'Drums stored in front of the exit', rotation: 90 }] },
    'ph-level': { status: 'green', value: '7.4' }, 'free-chlorine': { status: 'amber', value: '0.8', note: 'Slightly low at 10:15.' },
    'bunding': { status: 'green', photos: [{ image: photoA, caption: 'Bunded acid store' }, { image: photoB, caption: 'Spare photo', inReport: false }] }
  },
  assets: [{ id: 'asset-1', name: 'Main circulation pump', type: 'Pump', location: 'Plant room', condition: 'Fair', photos: [{ image: photoB, caption: 'Pump nameplate' }] }],
  upgrades: [], actions: { 'fire-exits': { recommendation: 'Move drums to the bunded store and keep the exit clear.', owner: 'Site manager', dueDate: '2026-12-05' } },
  assetDraft: null, upgradeDraft: null
};
const earlier = {
  id: 'audit-sample-0', customerId: 'C1', status: 'draft', createdAt: '2026-06-01T09:00:00Z', updatedAt: '2026-06-01T09:00:00Z',
  metadata: { 'org-name': 'Sample Academy Trust', 'site-name': 'Sample Academy Pool', 'visit-date': '2026-06-01', inspector: 'Sample Inspector', 'facility-type': 'School', 'operating-hours': '07:00 to 21:00' },
  summary: { location: 'Earlier description' },
  responses: { 'nop-present': { status: 'red' }, 'staff-training': { status: 'amber' }, 'fire-exits': { status: 'amber' }, 'ph-level': { status: 'green' }, 'free-chlorine': { status: 'green' } },
  assets: [], upgrades: [], actions: {}, assetDraft: null, upgradeDraft: null
};
let rows = [audit, earlier];
window.savedRecords = [];
window.__POOL_SHED_AUDIT_BRIDGE__ = {
  getAll: () => JSON.parse(JSON.stringify(rows)),
  save: async record => { rows = [record, ...rows.filter(r => r.id !== record.id)]; window.savedRecords.push(record); return record; },
  getCustomers: () => [{ id: 'C1', name: 'Sample Academy Trust', code: 'SAT' }],
  getUser: () => ({ id: 'U1', name: 'Sample Inspector' }),
  canRelink: () => false, canDelete: () => false, syncState: () => 'shared',
  verifyHandover: async () => ({ photos: 0, checkedAt: new Date().toISOString() }), prepareOffline: async () => true,
  openCustomerProfile: () => {}, delete: async () => true
};
const frame = document.createElement('iframe');
frame.src = '/commercial-audits/index.html?customer=C1&audit=audit-sample-1';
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
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(origin + '/harness.html');
    const frame = await (await page.waitForSelector('iframe')).contentFrame();
    await frame.waitForSelector('#site-mission', { timeout: 30000 });

    // Survey: mission section sits under site details, inspection sections renumbered from 03.
    assert.match(await frame.textContent('#site-mission'), /Mission and site overview/);
    assert.equal(await frame.inputValue('#site-mission textarea >> nth=0'), 'Annual review of pool safety, water treatment and plant condition before the spring term.');
    assert.match(await frame.textContent('#section-mgmt-docs'), /03 · INSPECTION/);
    await frame.locator('#site-mission').screenshot({ path: path.join(ART, 'survey-mission.png') });

    // Last visit found: bring forward the missing site details only; the location already written is kept.
    assert.match(await frame.textContent('.carry-panel'), /Last visit on 01\/06\/2026 found/);
    assert.match(await frame.textContent('.carry-panel'), /Bring forward the site details\./);
    await frame.locator('.carry-panel').screenshot({ path: path.join(ART, 'last-visit-banner.png') });
    await frame.click('.carry-panel button:has-text("Bring forward")');
    assert.equal(await frame.locator('.carry-panel').count(), 0);
    assert.equal(await frame.inputValue('#metadata-operating-hours'), '07:00 to 21:00');
    assert.equal(await frame.inputValue('#site-mission textarea >> nth=1'), '25 m teaching pool used by pupils and two community clubs. Sand filters with automatic dosing.');

    // Survey photo tools rotate the preview and keep the original image.
    const firePhoto = frame.locator('#section-fire-safety .photo-frame img').first();
    assert.equal(await firePhoto.evaluate(img => img.style.transform), 'rotate(90deg)');
    await frame.locator('#section-fire-safety [aria-label="Rotate photo 1 right"]').click();
    assert.equal(await firePhoto.evaluate(img => img.style.transform), 'rotate(180deg)');
    await frame.locator('#section-fire-safety [aria-label="Rotate photo 1 left"]').click();
    assert.equal(await firePhoto.evaluate(img => img.style.transform), 'rotate(90deg)');

    // Report tab.
    await frame.click('nav.app-nav >> text=Report');
    await frame.waitForSelector('.report-view');
    assert.match(await frame.textContent('.rating-hero'), /Red · Priority action required/);
    const scorecard = await frame.textContent('.scorecard');
    assert.match(scorecard, /Fire & Emergency Precautions/);
    assert.equal(await frame.locator('.scorecard-row .light-dot.red').count(), 1);
    assert.match(await frame.textContent('.report-view'), /3 of 4 photos will be in the report/);
    // Light guide, comparison with the last visit and an area comment.
    assert.match(await frame.textContent('.light-guide'), /Red · Priority action/);
    assert.match(await frame.textContent('.since-card'), /01\/06\/2026/);
    assert.deepEqual(await frame.locator('.since-stat strong').allTextContents(), ['1', '2', '1']);
    assert.match(await frame.textContent('.scorecard'), /Worse/);
    await frame.fill('[aria-label="Inspector\'s comment on Fire & Emergency Precautions"]', 'Exit cleared while we were on site; keep the route free of deliveries.');
    const FINDINGS = '.report-view textarea[placeholder^="Left blank, the report writes"]';
    const RECS = '.report-view textarea[placeholder^="Left blank, the report lists"]';
    await frame.click('text=Draft from findings');
    const findings = await frame.inputValue(FINDINGS);
    assert.match(findings, /We rated 7 of \d+ checks at Sample Academy Pool: 4 green, 2 amber and 1 red\./);
    await frame.click('text=Draft from actions');
    assert.match(await frame.inputValue(RECS), /^1\. Priority: Move drums to the bunded store and keep the exit clear\. \(by 05\/12\/2026\)/);

    // Edit the asset photo: rotate right, brighter, large; leave the bunding photo out.
    const pumpCard = frame.locator('.rp-group', { hasText: 'Main circulation pump' }).locator('.rp-photo').first();
    await pumpCard.locator('[aria-label$="photo 1 right"]').click();
    await pumpCard.locator('select').nth(0).selectOption('1.2');
    await pumpCard.locator('select').nth(1).selectOption('large');
    assert.match(await pumpCard.locator('img').evaluate(img => img.style.filter), /brightness\(1\.2\)/);
    const bundCard = frame.locator('.rp-group', { hasText: 'Chemicals stored in appropriate bunds' }).locator('.rp-photo').first();
    await bundCard.locator('input[type=checkbox]').uncheck();
    assert.match(await frame.textContent('.report-view'), /2 of 4 photos will be in the report/);

    // Override the overall rating with a reason.
    await frame.selectOption('.rating-controls select', 'amber');
    await frame.fill('.rating-controls input', 'Exit cleared during the visit; one amber training item remains.');
    assert.match(await frame.textContent('.rating-hero'), /Amber · Improvements recommended/);
    await page.waitForTimeout(600);
    const saved = await page.evaluate(() => window.savedRecords[window.savedRecords.length - 1]);
    assert.equal(saved.summary.overall, 'amber');
    assert.equal(saved.summary.sectionNotes['fire-safety'], 'Exit cleared while we were on site; keep the route free of deliveries.');
    assert.equal(saved.metadata['operating-hours'], '07:00 to 21:00');
    assert.equal(saved.carriedFrom.auditId, 'audit-sample-0');
    assert.equal(saved.assets[0].photos[0].rotation, 90);
    assert.equal(saved.assets[0].photos[0].brightness, 1.2);
    assert.equal(saved.assets[0].photos[0].size, 'large');
    assert.equal(saved.responses.bunding.photos[0].inReport, false);
    assert.equal(saved.assets[0].photos[0].image.startsWith('data:image/png'), true, 'original photo is kept');
    await page.screenshot({ path: path.join(ART, 'report-tab.png'), fullPage: false });
    await page.setViewportSize({ width: 1280, height: 3400 });
    await frame.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(ART, 'report-tab-full.png') });
    await page.setViewportSize({ width: 1280, height: 900 });

    // The PDF applies the rotation: a 360x640 portrait photo turned 90° becomes landscape.
    const turned = await frame.evaluate(async () => {
      const src = document.querySelector('.rp-group:last-child img').src;
      const out = await processPhoto(src, { rotation: 90, brightness: 1.2 });
      const img = new Image(); img.src = out; await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    assert.deepEqual(turned, [640, 360]);

    const [download] = await Promise.all([page.waitForEvent('download'), frame.click('text=Download PDF report')]);
    const pdfPath = path.join(ART, 'report.pdf');
    await download.saveAs(pdfPath);
    const pdf = fs.readFileSync(pdfPath, 'latin1');
    for (const text of ['How to read this report', 'What the traffic lights mean', 'Contents', 'Since your last visit', 'Findings that changed or remain open', 'Check and why it matters', 'Wet floors are the most common', 'ABOUT THIS AREA', "INSPECTOR'S COMMENT", 'Exit cleared while we were on site', 'WHAT HAPPENS NEXT', 'Glossary of terms', 'Executive summary', 'Mission for this visit', 'About this location', 'Summary of findings', 'Traffic-light scorecard', 'Key recommendations', 'OVERALL SITE RATING', 'Improvements recommended', 'Exit cleared during the visit', 'Photographic appendix', 'Corrective action register']) {
      assert.ok(pdf.includes(text), `PDF contains "${text}"`);
    }
    assert.ok(!pdf.includes('Spare photo'), 'a photo left out of the report is not printed');
    // Phone width: the Report tab fits without sideways scrolling.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const overflow = await frame.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `no sideways scroll at phone width (${overflow}px)`);
    await frame.locator('.since-card').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ART, 'report-tab-phone.png') });
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS audit report builder: mission, traffic lights, rating override, photo rotate/brighten/size/leave out, PDF (' + (pdf.match(/\/Type \/Page\b/g) || []).length + ' pages)');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
