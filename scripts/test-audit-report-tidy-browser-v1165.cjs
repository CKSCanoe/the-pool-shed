// v1.165: in Chrome, with a sample audit (no real data, no server): a phone photo tagged "turn 90°" is printed upright,
// the logo's middle gaps are see-through while the letter holes stay, and the PDF uses the one set of light words and
// says when the inspector set the overall rating. Saves the PDF to qa-browser/audit-report-tidy/ (git-ignored).
// Run: node scripts/test-audit-report-tidy-browser-v1165.cjs  (needs Chrome)
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const ROOT = path.resolve('public'), ART = path.resolve('qa-browser/audit-report-tidy');
const CHROME = process.env.CHROME_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html' };

const HARNESS = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Audit harness</title>
<style>body{margin:0}iframe{width:100vw;height:100vh;border:0;display:block}</style></head><body><script>
// A landscape JPEG with an EXIF "rotate 90° clockwise" tag, as a phone saves a photo taken upright.
function phonePhoto() {
  const c = document.createElement('canvas'); c.width = 400; c.height = 200; const x = c.getContext('2d');
  x.fillStyle = '#2b6cb0'; x.fillRect(0, 0, 400, 200); x.fillStyle = '#fff'; x.fillRect(0, 0, 60, 200);
  const jpeg = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]);
  const exif = '\\xFF\\xE1\\x00\\x22Exif\\x00\\x00MM\\x00\\x2A\\x00\\x00\\x00\\x08\\x00\\x01\\x01\\x12\\x00\\x03\\x00\\x00\\x00\\x01\\x00\\x06\\x00\\x00\\x00\\x00\\x00\\x00';
  return 'data:image/jpeg;base64,' + btoa(jpeg.slice(0, 2) + exif + jpeg.slice(2));
}
window.phone = phonePhoto();
const audit = {
  id: 'audit-sample-tidy', customerId: 'C1', status: 'draft', createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z',
  metadata: { 'org-name': 'Sample Academy  ', 'site-name': 'Sample Academy  ', 'visit-date': '2026-12-01', inspector: 'Sample Inspector', 'facility-type': 'Hydrotherapy' },
  summary: { visitType: 'New client survey', purpose: 'Pool safety inspection of the plant and the running of the plant room.', location: 'Sample school', overall: 'amber',
    overallReason: 'The pool and plant are in good working order; storage, documents and records need improvement.',
    findings: 'Sample findings paragraph that is long enough to wrap across more than one line so the margin is exercised by the layout of the executive summary page in this test.',
    recommendations: 'Priority 1:\\n- Sample recommendation that is also long enough to wrap across more than one line so that the measured width is exercised after the summary.' },
  responses: {
    'nop-present': { status: 'red', note: 'No operating procedures on site.' },
    'eap-present': { status: 'red', note: 'No emergency plan on site.' },
    'staff-training': { status: 'amber', note: 'Training not recorded.' },
    'ph-level': { status: 'green', value: '7.3' },
    'bunding': { status: 'red', note: 'Open bags on the floor.', photos: [{ image: window.phone, caption: '' }] }
  },
  assets: [], upgrades: [], actions: { 'nop-present': { recommendation: 'Write operating procedures.', owner: 'School', dueDate: '2027-01-15' } },
  workflow: { completedAt: '2026-12-02T10:00:00Z', completedBy: 'sample', issuedAt: '', nextVisit: '', nextVisitNote: '' },
  signoff: { surveyor: { name: 'Sample Inspector', role: 'Inspector' }, client: { absent: true } },
  assetDraft: null, upgradeDraft: null
};
let rows = [audit];
window.__POOL_SHED_AUDIT_BRIDGE__ = {
  getAll: () => JSON.parse(JSON.stringify(rows)), save: async record => { rows = [record]; return record; },
  getCustomers: () => [{ id: 'C1', name: 'Sample Academy', code: 'SA' }], getUser: () => ({ id: 'U1', name: 'Sample Inspector' }),
  canRelink: () => false, canDelete: () => false, syncState: () => 'shared',
  verifyHandover: async () => ({ photos: 0, checkedAt: new Date().toISOString() }), prepareOffline: async () => true,
  openCustomerProfile: () => {}, delete: async () => true
};
const frame = document.createElement('iframe');
frame.src = '/commercial-audits/index.html?customer=C1&audit=audit-sample-tidy';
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
  let checks = 0;
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(origin + '/harness.html');
    const frame = await (await page.waitForSelector('iframe')).contentFrame();
    await frame.waitForSelector('nav.app-nav', { timeout: 30000 });

    // 1. An unedited phone photo is redrawn upright for the PDF: 400 × 200 stored, tagged "turn 90°", printed 200 × 400.
    const photo = await frame.evaluate(async () => {
      const phone = window.parent.phone;
      const copy = await applyPhotoEdits({ responses: { bunding: { photos: [{ image: phone, caption: '' }] } } });
      const out = copy.responses.bunding.photos[0].image;
      const img = new Image(); img.src = out; await img.decode();
      return { changed: out !== phone, jpeg: out.startsWith('data:image/jpeg'), w: img.naturalWidth, h: img.naturalHeight };
    });
    assert.ok(photo.changed && photo.jpeg, 'unedited photo is redrawn'); checks++;
    assert.deepEqual([photo.w, photo.h], [200, 400], 'phone photo printed upright'); checks++;

    // 2. Logo: the three middle gaps are see-through; a letter hole is still solid.
    const logo = await frame.evaluate(async () => {
      const img = new Image(); img.src = '/commercial-audits/assets/pool-bros-logo.png'; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const count = ([x0, y0, x1, y1], test) => { const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (test(d[i], d[i + 1], d[i + 2], d[i + 3])) n++; return n; };
      const clear = (r, gg, b, a) => a === 0, dark = (r, gg, b, a) => a > 200 && Math.max(r, gg, b) < 70;
      return { gaps: [[403, 210, 552, 328], [160, 214, 329, 310], [612, 258, 748, 351]].map(box => [count(box, clear), count(box, dark)]), hole: count([339, 94, 402, 153], dark) };
    });
    // Each gap was a solid black area of this many pixels; all of it is now see-through (the box also holds the letters' own outlines).
    [7008, 6417, 4667].forEach((area, i) => { assert.ok(logo.gaps[i][0] >= area * 0.95, `gap ${i + 1} is see-through (${logo.gaps[i][0]} of ${area})`); checks++; });
    assert.ok(logo.hole > 1500, 'letter holes kept'); checks++;

    // 3. The PDF: one set of words, the inspector's rating explained, every red check listed, no filler.
    await frame.click('nav.app-nav >> text=Report');
    await frame.waitForSelector('.report-view');
    const [download] = await Promise.all([page.waitForEvent('download'), frame.click('text=Download PDF report')]);
    const pdfPath = path.join(ART, 'report.pdf');
    await download.saveAs(pdfPath);
    const pdf = fs.readFileSync(pdfPath, 'latin1').replace(/\\([()])/g, '$1'); // jsPDF writes ( and ) as \( and \)
    for (const text of ['Set by the inspector', 'SET BY THE INSPECTOR', 'Red findings: priority actions (3)', 'Priority action', 'Planned improvement', 'Acceptable at visit',
      "inspector's judgement of the site as a whole", 'completed and signed off', 'Site review for Sample Academy. It records', 'by Sample Inspector']) {
      assert.ok(pdf.includes(text), 'PDF has: ' + text); checks++;
    }
    for (const text of ['Most serious area sets it', 'No reassessment evidence recorded', 'No caption recorded', 'Priority findings for manager review', 'draft for manager review', 'Sample Academy  ']) {
      assert.ok(!pdf.includes(text), 'PDF no longer has: ' + text); checks++;
    }
    const recsAt = pdf.indexOf('Key recommendations'), scoreAt = pdf.indexOf('Red findings: priority actions');
    assert.ok(recsAt > 0 && scoreAt > recsAt, 'recommendations come before the scorecard'); checks++;
    assert.deepEqual(errors, [], 'no page errors'); checks++;
    console.log(`PASS v1.165 audit report in Chrome: upright phone photo, see-through logo gaps, light words and inspector rating in the PDF (${checks} checks)`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
