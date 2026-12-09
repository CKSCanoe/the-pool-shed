// v1.144: audits and site surveys get their own Pool Shed area and pages, the system look, water tests, required photos,
// sign-off, visit stages, a compliance score, the action register, and reports in the Pool Bros document style.
// Pure checks (no browser): visit-extras.js logic, report-kit.js layout calls, menu wiring, offline cache and colour tokens.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');
const sandbox = { window: {}, console };
vm.createContext(sandbox);
for (const f of ['visit-extras.js', 'report-kit.js']) vm.runInContext(read(`public/commercial-audits/src/${f}`), sandbox);
const X = sandbox.window.PoolVisitExtras, Kit = sandbox.window.PoolReportKit;

// ---------- Stages ----------
const blank = { id: 'a', metadata: {}, responses: {}, assets: [] };
assert.equal(X.stage(blank), 'draft');
assert.equal(X.stage({ ...blank, responses: { x: { status: 'green' } } }), 'in-progress');
assert.equal(X.stage({ ...blank, workflow: { completedAt: '2026-12-01T10:00:00Z' } }), 'complete');
assert.equal(X.stage({ ...blank, workflow: { completedAt: '2026-12-01T10:00:00Z', issuedAt: '2026-12-02T10:00:00Z' } }), 'issued');
assert.equal(X.stageLabel('issued'), 'Report issued');
assert.equal(X.stage({ id: 'd', kind: 'domestic', domestic: { pool: { length: '8' } } }), 'in-progress');
assert.equal(X.workflow({ workflow: { nextVisit: 'not a date' } }).nextVisit, '', 'bad dates are ignored');

// ---------- Water tests ----------
const water = readings => X.evaluateWater({ metadata: {}, waterTests: { readings } });
let w = water({ freeChlorine: '0.4', ph: '7.3', totalChlorine: '1.2' });
const row = (res, key) => res.rows.find(r => r.key === key);
assert.equal(w.type, 'commercial-pool');
assert.equal(row(w, 'freeChlorine').light, 'red', 'free chlorine under 0.5 is red');
assert.equal(row(w, 'ph').light, 'green', 'pH 7.3 is in the PWTAG range');
assert.equal(row(w, 'combinedChlorine').value, 0.8, 'combined chlorine worked out from total minus free');
assert.equal(row(w, 'combinedChlorine').derived, true);
assert.equal(row(w, 'combinedChlorine').light, 'amber');
assert.equal(w.overall, 'red');
assert.match(row(w, 'freeChlorine').why, /not be disinfected/);
assert.equal(row(water({ freeChlorine: '1', combinedChlorine: '1.2' }), 'combinedChlorine').light, 'red', 'combined over 1 mg/l is red');
assert.equal(row(water({ freeChlorine: '1.5', combinedChlorine: '0.2' }), 'combinedChlorine').light, 'green');
assert.equal(row(water({ ph: '7,5' }), 'ph').light, 'amber', 'decimal comma accepted');
assert.equal(row(X.evaluateWater({ waterTests: { readings: { tds: '1800' }, fillTds: '400' } }), 'tds').light, 'amber', 'TDS against fill water + 1,000');
assert.equal(row(X.evaluateWater({ waterTests: { readings: { tds: '4000', salt: '3500' } } }), 'tds').light, 'none', 'TDS not judged in salt pools');
const dom = X.evaluateWater({ kind: 'domestic', waterTests: { readings: { ph: '8.2', freeChlorine: '2' } } });
assert.equal(dom.type, 'domestic-pool');
assert.equal(row(dom, 'ph').light, 'red');
assert.equal(row(dom, 'freeChlorine').light, 'green');
assert.equal(water({}).overall, 'none');
assert.equal(water({}).entered.length, 0);

// ---------- Required photos and sign-off ----------
const sh = X.shots({ shots: { 'plant-room': [{ image: 'x' }], filters: 'bad' } });
assert.equal(sh.total, 7); assert.equal(sh.done, 1);
assert.equal(X.shots({ kind: 'domestic' }).rows[0].key, 'whole-pool');
assert.deepEqual(JSON.parse(JSON.stringify(X.readyToComplete(blank).missing)), ['inspector name', 'inspector signature', 'customer signature (or tick "customer not available")']);
const signed = { ...blank, signoff: { surveyor: { name: 'A', signature: { image: 's' } }, client: { absent: true } } };
assert.equal(X.readyToComplete(signed).ok, true);
assert.equal(X.signoff({ signoff: { arrivedAt: '9am' } }).arrivedAt, '', 'times must be HH:MM');

// ---------- Score ----------
assert.equal(X.score({ green: 2, amber: 2, red: 0 }), 75);
assert.equal(X.score({ green: 0, amber: 0, red: 0, ni: 30 }), null, 'unrated visits have no score');
assert.equal(X.scoreLight(90), 'green'); assert.equal(X.scoreLight(70), 'amber'); assert.equal(X.scoreLight(40), 'red');

// ---------- Lists ----------
const recs = [
  { id: 'c1', customerId: 'C1', metadata: { 'site-name': 'Alpha Pool', 'visit-date': '2026-12-03', inspector: 'Sam' }, responses: { r: { status: 'red' } }, assets: [], workflow: { nextVisit: '2026-12-20' } },
  { id: 'c2', customerId: 'C2', metadata: { 'site-name': 'Beta Baths', 'visit-date': '2026-11-03' }, responses: {}, assets: [], workflow: { completedAt: '2026-11-03T12:00:00Z' } },
  { id: 'd1', kind: 'domestic', customerId: 'C3', metadata: { 'site-name': 'Garden', 'visit-date': '2026-12-05' }, domestic: { project: { type: 'refurb' } } }
];
assert.deepEqual(JSON.parse(JSON.stringify(X.rowsFor(recs, 'commercial', {}).map(r => r.record.id))), ['c1', 'c2'], 'newest first, commercial only');
assert.deepEqual(JSON.parse(JSON.stringify(X.rowsFor(recs, 'domestic', {}).map(r => r.record.id))), ['d1']);
assert.equal(X.rowsFor(recs, 'commercial', { search: 'beta' }).length, 1);
assert.equal(X.rowsFor(recs, 'commercial', { stage: 'complete' })[0].record.id, 'c2');
assert.equal(X.rowsFor(recs, 'commercial', { stage: 'open' })[0].record.id, 'c1');
const model = { actions: r => r.id === 'c1' ? [{ itemId: 'r', severity: 'red', dueDate: '2026-12-04', followUp: 'Open' }, { itemId: 's', severity: 'amber', dueDate: '', followUp: 'Ready for review' }] : [],
  stats: r => r.id === 'c1' ? { green: 1, amber: 0, red: 1 } : { green: 0, amber: 0, red: 0 } };
const acts = X.actionRows(recs, model, {}, { now: '2026-12-09T09:00:00Z' });
assert.equal(acts.length, 1, 'open actions only by default');
assert.equal(acts[0].overdue, true);
assert.equal(X.actionRows(recs, model, {}, { filter: 'review', now: '2026-12-09T09:00:00Z' }).length, 1);
const o = X.overview(recs, model, {}, '2026-12-09T09:00:00Z');
assert.equal(o.commercialThisMonth, 1); assert.equal(o.domesticThisMonth, 1);
assert.equal(o.awaitingReport, 1); assert.equal(o.openActions, 1); assert.equal(o.overdueActions, 1);
assert.equal(o.awaitingQuote, 1); assert.equal(o.averageScore, 50);
assert.equal(o.due.length, 1); assert.equal(o.due[0].overdue, false);

// ---------- Report kit: the Pool Bros document style ----------
const calls = [];
let pages = 1, current = 1;
const doc = new Proxy({ lastAutoTable: { finalY: 100 } }, { get: (t, k) => {
  if (k in t) return t[k];
  if (k === 'getNumberOfPages') return () => pages;
  if (k === 'addPage') return () => { pages++; current = pages; };
  if (k === 'setPage') return p => { current = p; };
  if (k === 'splitTextToSize') return s => String(s).match(/.{1,90}(\s|$)|.{1,90}/g) || [''];
  if (k === 'autoTable') return opts => { calls.push(['autoTable', current, opts]); t.lastAutoTable = { finalY: (opts.startY || 0) + 20 }; };
  return (...args) => calls.push([k, current, ...args]);
} });
const kit = Kit.create(doc, { title: 'Commercial Site Review', client: 'Sample Trust', site: 'Sample Pool', ref: 'PB-SR-1', date: '01/12/2026', logo: 'data:image/png;base64,AAA', year: 2026 });
assert.equal(kit.firstHeader(), 56);
assert.ok(calls.some(c => c[0] === 'addImage' && c[3] === 'PNG'), 'full Pool Bros logo on page 1');
assert.ok(calls.some(c => c[0] === 'text' && c[2] === 'SAMPLE TRUST  |  SAMPLE POOL'), 'blue client line in capitals');
assert.equal(kit.title('Executive summary', 32, 1), 46);
assert.ok(calls.some(c => c[0] === 'text' && JSON.stringify(c[2]).includes('01  |  Executive summary')), 'numbered section title');
kit.info([['Site', 'Sample Pool'], ['Empty', '']], 60);
const info = calls.filter(c => c[0] === 'autoTable').pop()[2];
assert.deepEqual(JSON.parse(JSON.stringify(info.headStyles.fillColor)), [62, 125, 178], 'steel-blue table heading');
assert.equal(info.theme, 'striped');
assert.equal(info.body.length, 1, 'empty rows are left out');
assert.equal(info.margin.top, 22, 'tables continue below the running header');
doc.addPage(); doc.addPage();
kit.finish([1]);
const texts = calls.filter(c => c[0] === 'text').map(c => [c[1], JSON.stringify(c[2])]);
assert.ok(texts.some(([p, t]) => p === 3 && t.includes('Page 3 of 3')), 'Page x of y on every page');
assert.ok(texts.some(([p, t]) => p === 2 && t.includes('Pool Bros © 2026')), 'copyright footer');
assert.equal(calls.filter(c => c[0] === 'addImage' && c[1] === 1).length, 1, 'page 1 keeps its own large header only');
assert.equal(calls.filter(c => c[0] === 'addImage' && c[1] === 2).length, 1, 'later pages carry the small logo header');
assert.equal(Kit.LOGO_URL, '/commercial-audits/assets/pool-bros-logo.png');

// ---------- Wiring ----------
const html = read('public/commercial-audits/index.html');
const frame = read('public/back-office-frame.js');
const legacy = read('public/assets/js/01-legacy-01.js');
const worker = read('public/service-worker.js');
const skin = read('public/commercial-audits/src/system-skin.css');
const tokens = read('public/assets/css/system/00-color-tokens.css');
for (const f of ['visit-extras.js', 'report-kit.js']) assert.ok(html.includes(`<script src="/commercial-audits/src/${f}"></script>`), f);
assert.ok(html.indexOf('report-kit.js') < html.indexOf('domestic-survey-pdf.js'), 'report kit loads before the survey PDF');
assert.ok(html.includes('<link rel="stylesheet" href="/commercial-audits/src/system-skin.css">') && html.indexOf('system-skin.css') > html.indexOf('theme.css'), 'system look loads after the studio theme');
assert.ok(html.includes('<script type="text/babel" src="/commercial-audits/src/audit-pages-ui.jsx"></script>'));
for (const f of ['src/visit-extras.js', 'src/report-kit.js', 'src/audit-pages-ui.jsx', 'src/system-skin.css', 'assets/pool-bros-logo.png', 'assets/pool-bros-logo-small.png']) {
  assert.ok(worker.includes(`'./commercial-audits/${f}'`), `${f} cached offline`);
  assert.ok(fs.existsSync(`public/commercial-audits/${f}`), `${f} exists`);
}
const png = fs.readFileSync('public/commercial-audits/assets/pool-bros-logo.png');
assert.equal(png.readUInt32BE(16), 960); assert.equal(png.readUInt32BE(20), 584);
assert.equal(png[25], 6, 'logo is RGBA (transparent background, not black)');
assert.match(frame, /\{ id: 'audits', label: 'Audits & surveys', pages: \[\['audits', 'Overview', 'Overview'\], \['audits', 'Commercial Audits', 'Commercial audits'\], \['audits', 'Domestic Surveys', 'Domestic surveys'\], \['audits', 'Action Register', 'Action register'\]\] \}/);
assert.ok(!/id: 'home'[^\n]*tabs: \[[^\]]*'audits'/.test(frame), 'audits are no longer under Home');
assert.match(legacy, /audits: \["Overview", "Commercial Audits", "Domestic Surveys", "Action Register"\]/);
assert.match(legacy, /function poolAuditPageFor\(sub\)/);
assert.match(legacy, /setAuditPage: function\(page\)/);
assert.match(legacy, /__POOL_AUDIT_NAVIGATE__/, 'the menu moves the open studio without reloading it');
assert.match(html, /useEffect\(\(\) => \{ window\.__POOL_AUDIT_NAVIGATE__ = /);
assert.match(html, /if \(editRevision\.current === savedEditRevision\.current\) \{ setSavePhase\(/, 'opening a visit does not re-save it');
assert.match(html, /walk\(copy\.shots\)/, 'photo edits apply to the required photos');
assert.match(html, /kit\.finish\(\[1\]\)/, 'commercial report uses the document style');
assert.ok(!/199, 42, 52|246, 199, 67/.test(html), 'old red and gold report accents removed');
assert.match(read('public/commercial-audits/embedded.css'), /iframe\{[^}]*border:0/, 'the studio sits in the page without a box');
// The skin keeps the Pool Shed colours in step with the system tokens.
const tok = (css, name, dark) => { const part = dark ? css.slice(css.indexOf('[data-theme="dark"]')) : css.slice(0, css.indexOf('[data-theme="dark"]')); return (part.match(new RegExp(name + ':\\s*(#[0-9A-Fa-f]{6})')) || [])[1]; };
const skinTok = (name, dark) => { const part = dark ? skin.slice(skin.indexOf('html[data-theme="dark"]{')) : skin.slice(0, skin.indexOf('html[data-theme="dark"]{')); return (part.match(new RegExp(name + ':(#[0-9A-Fa-f]{6})')) || [])[1]; };
for (const [system, mine] of [['--color-surface-canvas', '--sys-canvas'], ['--color-text-primary', '--sys-text'], ['--color-text-secondary', '--sys-text-2'], ['--color-action-primary', '--sys-action'], ['--color-action-soft', '--sys-action-soft'], ['--color-action-ink', '--sys-action-ink']]) {
  for (const dark of [false, true]) assert.equal(skinTok(mine, dark)?.toUpperCase(), tok(tokens, system, dark)?.toUpperCase(), `${mine} matches ${system}${dark ? ' (dark)' : ''}`);
}
assert.ok(skin.includes('linear-gradient(135deg,var(--sys-action),var(--sys-grad-end))'), 'primary buttons carry the system gradient');
console.log('PASS v1.144 audits and site surveys: stages, water tests, photos, sign-off, score, lists, action register, report kit, menu area, offline cache, system colours');
