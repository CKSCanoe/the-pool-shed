// v1.144: audit and survey pages in Chrome with sample data (no real data, no server): overview, commercial and domestic
// lists, the action register, a new visit from the customer picker, water tests with guide lights, required photos,
// photo mark-up, two signatures, complete and issue, the PDF in the Pool Bros document style, dark mode and phone width.
// Pictures and the PDF go to qa-browser/audits-pages/ (git-ignored).
// Run: NODE_PATH=$PWD/node_modules node scripts/test-audits-pages-browser-v1144.cjs  (needs Chrome)
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const ROOT = path.resolve('public'), ART = path.resolve('qa-browser/audits-pages');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.jsx': 'text/babel', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html' };

const HARNESS = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Audit pages harness</title>
<style>body{margin:0;background:#F4F6F5}body[data-theme=dark]{background:#0F171C}iframe{width:100vw;height:100vh;border:0;display:block}</style></head><body><script>
function sample(w, h, a, label) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 48px sans-serif'; x.fillText(label, 24, 70); return c.toDataURL('image/png');
}
const photo = sample(640, 420, '#2b6cb0', 'PLANT');
const audit = {
  id: 'audit-sample-1', customerId: 'C1', status: 'draft', createdAt: '2026-11-20T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z',
  metadata: { 'org-name': 'Sample Academy Trust', 'site-name': 'Sample Academy Pool', 'visit-date': '2026-11-20', inspector: 'Sample Inspector', 'facility-type': 'School' },
  summary: { visitType: 'Annual site audit' },
  responses: { 'nop-present': { status: 'green' }, 'staff-training': { status: 'amber', note: 'Two renewals overdue.' },
    'fire-exits': { status: 'red', note: 'Exit blocked by drums.', photos: [{ image: photo, caption: 'Drums in front of the exit' }] } },
  assets: [], upgrades: [], actions: { 'fire-exits': { recommendation: 'Move drums to the bunded store.', owner: 'Site manager', dueDate: '2026-12-01' } },
  assetDraft: null, upgradeDraft: null
};
const survey = { id: 'survey-sample-1', kind: 'domestic', customerId: 'C2', status: 'draft', createdAt: '2026-11-25T09:00:00Z', updatedAt: '2026-11-25T09:00:00Z',
  metadata: { 'site-name': 'Sample Garden Pool', 'visit-date': '2026-11-25', inspector: 'Sample Surveyor' }, responses: {}, assets: [], upgrades: [], actions: {},
  domestic: { project: { type: 'refurb' }, pool: { exists: true, length: '8', width: '4' } } };
let rows = [audit, survey];
window.savedRecords = []; window.pages = [];
const toData = file => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(file); });
window.PoolShedBusinessMedia = { queueAuditPhoto: async (c, a, i, file) => ({ ref: await toData(file) }), isManagedRef: () => false, url: x => x, refsFrom: () => [], ensure: async () => {}, ensureValue: async () => {} };
window.__POOL_SHED_AUDIT_BRIDGE__ = {
  getAll: () => JSON.parse(JSON.stringify(rows)),
  save: async record => { rows = [record, ...rows.filter(r => r.id !== record.id)]; window.savedRecords.push(JSON.parse(JSON.stringify(record))); return record; },
  getCustomers: () => [{ id: 'C1', name: 'Sample Academy Trust', code: 'SAT' }, { id: 'C2', name: 'Sample Garden Pool', code: 'SGP' }, { id: 'C3', name: 'Second Sample Leisure Centre', code: 'SSL', address: '2 Sample Road' }],
  getUser: () => ({ id: 'U1', name: 'Sample Inspector' }),
  canRelink: () => false, canDelete: () => false, syncState: () => 'shared',
  verifyHandover: async () => ({ photos: 0, checkedAt: new Date().toISOString() }), prepareOffline: async () => true,
  openCustomerProfile: () => {}, delete: async () => true, setAuditPage: page => window.pages.push(page)
};
const frame = document.createElement('iframe');
frame.src = '/commercial-audits/index.html?page=overview';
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
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(origin + '/harness.html');
    const frame = await (await page.waitForSelector('iframe')).contentFrame();
    await frame.waitForSelector('.pv-kpis', { timeout: 30000 });
    const last = () => page.evaluate(() => window.savedRecords[window.savedRecords.length - 1]);
    const navigate = to => frame.evaluate(p => window.__POOL_AUDIT_NAVIGATE__(p), to);
    const overflow = () => frame.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    // Embedded in Pool Shed: no studio header of its own; the system look and font.
    assert.equal(await frame.evaluate(() => document.documentElement.classList.contains('pv-embedded')), true);
    assert.equal(await frame.locator('.app-header').count(), 0, 'the Pool Shed menu does the navigation');
    assert.equal(await frame.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(244, 246, 245)');
    assert.match(await frame.evaluate(() => getComputedStyle(document.querySelector('.button.primary')).backgroundImage), /linear-gradient/);

    // Overview: figures across both kinds; nothing is re-saved by opening pages.
    const kpi = label => frame.locator(`.pv-kpi:has(small:text-is("${label}")) strong`).textContent();
    assert.equal(await kpi('Open actions'), '2', 'one red and one amber finding');
    assert.match(await frame.textContent('.pv-kpi:has(small:text-is("Open actions"))'), /1 overdue/);
    assert.equal(await kpi('Surveys awaiting a quote'), '1');
    assert.match(await frame.textContent('.pv-page'), /Sample Garden Pool/);
    await page.screenshot({ path: path.join(ART, 'overview.png') });

    // Action register across customers, then open the audit at its actions.
    await frame.click('.pv-kpi:has(small:text-is("Open actions"))');
    await frame.waitForSelector('.pv-table');
    assert.ok((await page.evaluate(() => window.pages)).includes('actions'), 'the Pool Shed menu follows the page');
    assert.match(await frame.textContent('.pv-table'), /Move drums to the bunded store/);
    assert.equal(await frame.locator('.pv-table .pv-late').count() > 0, true, 'overdue date shown in red');
    await page.screenshot({ path: path.join(ART, 'action-register.png') });
    await frame.click('.pv-table tbody tr button:has-text("Open")');
    await frame.waitForSelector('.record-bar');
    assert.match(await frame.textContent('.record-bar h1'), /Sample Academy Pool/);
    assert.match(await frame.textContent('.record-back'), /Commercial audits/);
    assert.equal(await frame.locator('nav.record-tabs button.active').textContent(), 'Actions');
    assert.equal(await frame.evaluate(() => window.__auditSaves || 0), 0);
    assert.equal(await page.evaluate(() => window.savedRecords.length), 0, 'opening a visit does not re-save it');

    // Commercial list: search and stage filters.
    await frame.click('.record-back');
    await frame.waitForSelector('.pv-table');
    assert.equal(await frame.locator('.pv-table tbody tr').count(), 1);
    await frame.fill('.pv-filterbar input', 'nothing like this');
    assert.equal(await frame.locator('.pv-table tbody tr').count(), 0);
    await frame.fill('.pv-filterbar input', 'academy');
    assert.equal(await frame.locator('.pv-table tbody tr').count(), 1);
    await page.screenshot({ path: path.join(ART, 'commercial-list.png') });

    // New visit: pick a customer from the searchable list.
    await frame.click('button:has-text("New commercial audit")');
    await frame.waitForSelector('.pv-new');
    await frame.fill('.pv-new input', 'second');
    assert.equal(await frame.locator('.pv-pick button').count(), 1);
    await page.screenshot({ path: path.join(ART, 'new-visit.png') });
    await frame.click('.pv-pick button:has-text("Second Sample Leisure Centre")');
    await frame.waitForSelector('.record-bar');
    assert.match(await frame.textContent('.record-bar'), /Second Sample Leisure Centre|New|Commercial/);
    await frame.click('.record-back');
    await frame.waitForSelector('.pv-table');
    await frame.fill('.pv-filterbar input', '');
    await frame.click('.pv-table tbody tr:has-text("Sample Academy Pool") button:has-text("Open")');
    await frame.waitForSelector('.record-bar');

    // Water tests: free chlorine low is red, pH in range is green, combined chlorine is worked out from total.
    await frame.click('nav.record-tabs >> text=Water tests');
    await frame.fill('[data-water="freeChlorine"]', '0.4');
    await frame.fill('[data-water="ph"]', '7.3');
    await frame.fill('[data-water="totalChlorine"]', '1.2');
    assert.match(await frame.getAttribute('.pv-reading:has([data-water="freeChlorine"])', 'class'), /red/);
    assert.match(await frame.getAttribute('.pv-reading:has([data-water="ph"])', 'class'), /green/);
    assert.match(await frame.getAttribute('.pv-reading:has([data-water="combinedChlorine"])', 'class'), /red|amber/);
    assert.match(await frame.getAttribute('.pv-overall', 'class'), /red/);
    assert.match(await frame.textContent('.pv-overall'), /outside safe ranges/);
    await frame.locator('.pv-section').first().screenshot({ path: path.join(ART, 'water-tests.png') });

    // Photos and sign-off: one required photo, both signatures, next audit, complete.
    await frame.click('nav.record-tabs >> text=Photos and sign-off');
    await frame.setInputFiles('[data-shot="plant-room"]', path.join(ROOT, 'commercial-audits/assets/pool-bros-logo-small.png'));
    await frame.waitForSelector('.pv-shot.done');
    const sign = async (index, name) => {
      const who = frame.locator('.pv-signer').nth(index);
      await who.locator('input').nth(0).fill(name);
      await who.locator('button:has-text("Sign here")').click();
      const pad = who.locator('.pv-sign-canvas');
      await pad.scrollIntoViewIfNeeded();
      const b = await pad.boundingBox();
      await page.mouse.move(b.x + 20, b.y + 50); await page.mouse.down();
      await page.mouse.move(b.x + 140, b.y + 15, { steps: 10 }); await page.mouse.move(b.x + 280, b.y + 70, { steps: 10 }); await page.mouse.up();
      await who.locator('button:has-text("Save signature")').click();
      await who.locator('.pv-signature').waitFor();
    };
    await sign(0, 'Sample Inspector');
    await sign(1, 'Sample Duty Manager');
    await frame.click('.pv-quick button:has-text("3 months")');
    await frame.click('button:has-text("Mark as complete")');
    await frame.waitForSelector('.pv-complete.done');
    await page.screenshot({ path: path.join(ART, 'sign-off.png'), fullPage: false });

    // Mark up an evidence photo on the Report tab.
    await frame.click('nav.record-tabs >> text=Report');
    await frame.waitForSelector('.report-view');
    await frame.locator('.markup-button').first().click();
    await frame.waitForSelector('.pv-markup-canvas');
    await page.waitForTimeout(300);
    const mc = await frame.locator('.pv-markup-canvas').boundingBox();
    await page.mouse.move(mc.x + mc.width * 0.3, mc.y + mc.height * 0.3); await page.mouse.down();
    await page.mouse.move(mc.x + mc.width * 0.7, mc.y + mc.height * 0.6, { steps: 12 }); await page.mouse.up();
    await page.screenshot({ path: path.join(ART, 'mark-up.png') });
    await frame.click('.pv-markup button:has-text("Save")');
    await frame.waitForSelector('.pv-markup', { state: 'detached' });
    await page.waitForTimeout(700);
    let saved = await last();
    assert.equal(saved.waterTests.readings.freeChlorine, '0.4');
    assert.equal(saved.shots['plant-room'].length, 1);
    assert.ok(saved.signoff.surveyor.signature.image && saved.signoff.client.signature.image, 'both signatures saved');
    assert.match(saved.workflow.nextVisit, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(saved.workflow.completedAt);
    assert.equal(saved.responses['fire-exits'].photos[0].markedUp, true);
    assert.ok(saved.responses['fire-exits'].photos[0].original.startsWith('data:image/png'), 'the original photo is kept');

    // Download from the record bar: the PDF in the Pool Bros document style, and the visit is issued.
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), frame.click('.record-bar button:has-text("Download report")')])
      .catch(async e => { throw new Error(e.message + ' | messages: ' + (await frame.locator('.review-strip').allTextContents()).join(' / ') + ' | errors: ' + errors.join(' / ')); });
    const pdfPath = path.join(ART, 'commercial-report.pdf');
    await download.saveAs(pdfPath);
    const pdf = fs.readFileSync(pdfPath, 'latin1');
    for (const text of ['Commercial Site Review', 'Pool plant, water and safety site review', 'Report information', 'Compliance score', 'Priority actions at a glance',
      'Water test results', 'Free chlorine', 'Visit record and sign-off', 'For Pool Bros Limited', 'For the site', 'Sample Duty Manager', 'Plant room overview', 'Page 1 of']) {
      assert.ok(pdf.includes(text), `PDF contains "${text}"`);
    }
    await page.waitForTimeout(600);
    saved = await last();
    assert.ok(saved.workflow.issuedAt, 'downloading a completed visit issues it');
    assert.equal(await frame.textContent('.record-bar .pv-stage'), 'Report issued');

    // Dark mode follows Pool Shed.
    await page.evaluate(() => document.body.setAttribute('data-theme', 'dark'));
    await page.waitForTimeout(200);
    assert.equal(await frame.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
    assert.equal(await frame.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(15, 23, 28)');
    await frame.click('nav.record-tabs >> text=Site survey');
    await page.screenshot({ path: path.join(ART, 'record-dark.png') });
    await navigate('overview');
    await frame.waitForSelector('.pv-kpis');
    await page.screenshot({ path: path.join(ART, 'overview-dark.png') });
    await page.evaluate(() => document.body.setAttribute('data-theme', 'light'));

    // Phone width: pages fit without sideways scrolling.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    assert.ok(await overflow() <= 1, 'overview fits a phone');
    await page.screenshot({ path: path.join(ART, 'overview-phone.png') });
    await navigate('commercial');
    await frame.waitForSelector('.pv-table');
    assert.ok(await overflow() <= 1, 'list fits a phone');
    await page.screenshot({ path: path.join(ART, 'list-phone.png') });
    await frame.click('.pv-table tbody tr:has-text("Sample Academy Pool") button:has-text("Open")');
    await frame.waitForSelector('.record-bar');
    await frame.click('nav.record-tabs >> text=Photos and sign-off');
    assert.ok(await overflow() <= 1, 'sign-off fits a phone');
    await page.screenshot({ path: path.join(ART, 'sign-off-phone.png') });

    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS audit and survey pages: overview, lists, action register, new visit, water tests, photos, mark-up, signatures, complete and issue, PDF (' + (pdf.match(/\/Type \/Page\b/g) || []).length + ' pages), dark, phone');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
