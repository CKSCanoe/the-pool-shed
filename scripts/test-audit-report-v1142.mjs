// v1.142: pool audit report builder — mission summary, traffic-light ratings, photo edits (rotate, brightness, size, leave out).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('public/commercial-audits/src/report-studio.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('public/commercial-audits/src/report-evidence.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('public/commercial-audits/src/report-explain.js', 'utf8'), sandbox);
const explain = sandbox.window.PoolReportExplain;
const realChecklist = JSON.parse(fs.readFileSync('public/commercial-audits/src/data/checklist.json', 'utf8'));
const studio = sandbox.window.PoolReportStudio;
const evidence = sandbox.window.PoolReportEvidence;
const plain = value => JSON.parse(JSON.stringify(value));
const html = fs.readFileSync('public/commercial-audits/index.html', 'utf8');
const worker = fs.readFileSync('public/service-worker.js', 'utf8');

const checklist = { sections: [
  { id: 'site-metadata', title: 'Site', items: [{ id: 'site-name' }] },
  { id: 'docs', title: 'Documents', items: [{ id: 'a', label: 'NOP' }, { id: 'b', label: 'EAP' }] },
  { id: 'fire', title: 'Fire', items: [{ id: 'c', label: 'Exits' }] },
  { id: 'plant', title: 'Plant', items: [{ id: 'd', label: 'Pumps' }] }
] };
const audit = { id: 'x', metadata: { 'site-name': 'Test Pool' }, responses: { a: { status: 'green' }, b: { status: 'amber' }, c: { status: 'red' } }, actions: { c: { recommendation: 'Clear the exit', dueDate: '2026-12-05' } }, assets: [] };

// Ratings: each area takes its worst light; overall is worst overall; grey when nothing rated.
assert.deepEqual(plain(studio.sectionRatings(audit, checklist).map(s => s.light)), ['amber', 'red', 'none']);
assert.equal(studio.overall(audit, checklist).light, 'red');
assert.equal(studio.overall({ responses: {} }, checklist).light, 'none');
assert.equal(studio.overall({ responses: { a: { status: 'green' } } }, checklist).light, 'green');
const overridden = studio.overall({ ...audit, summary: { overall: 'amber', overallReason: 'Exit cleared on the day' } }, checklist);
assert.equal(overridden.light, 'amber'); assert.equal(overridden.auto, 'red'); assert.equal(overridden.overridden, true);
assert.equal(studio.normaliseSummary({ overall: 'purple' }).overall, 'auto', 'unknown ratings fall back to the findings');
assert.deepEqual(plain(studio.normaliseSummary(null)), { visitType: '', purpose: '', location: '', findings: '', recommendations: '', overall: 'auto', overallReason: '', sectionNotes: {} });
assert.deepEqual(plain(studio.normaliseSummary({ sectionNotes: { docs: 'Good', fire: '  ', bad: 3 } }).sectionNotes), { docs: 'Good' }, 'area comments keep text only');

// Drafts.
assert.equal(studio.draftFindings(audit, checklist), 'We rated 3 of 4 checks at Test Pool: 1 green, 1 amber and 1 red. Priority attention is needed in Fire. Improvements are recommended in Documents. 1 check was not inspected on this visit.');
assert.equal(studio.draftFindings({ responses: {} }, checklist), '');
assert.equal(studio.draftRecommendations(audit, checklist), '1. Priority: Clear the exit (by 05/12/2026)\n2. Planned: EAP');

// Photo edits never touch the original image.
const photo = { image: 'data:image/png;base64,AAA', caption: 'x' };
assert.equal(studio.rotate(photo, 'right').rotation, 90);
assert.equal(studio.rotate(photo, 'left').rotation, 270);
assert.equal(studio.rotate(studio.rotate(photo, 'left'), 'right').rotation, 0);
assert.equal(studio.rotate(photo, 'right').image, photo.image);
assert.equal(studio.isEdited(photo), false);
assert.equal(studio.isEdited({ ...photo, brightness: 1.2 }), true);
assert.equal(studio.brightness({ brightness: 9 }), 1, 'unknown brightness falls back to normal');
assert.deepEqual(plain(studio.previewStyle({ rotation: 90 })), { transform: 'rotate(90deg)', filter: 'none' });
assert.deepEqual(plain(studio.previewStyle({ rotation: 90, brightness: 1.2 }, 4 / 3)), { transform: 'rotate(90deg) scale(0.75)', filter: 'brightness(1.2)' });
const box = studio.reportBox({ rotation: 90 }, 360, 640);
assert.ok(box.width > box.height, 'a turned portrait photo is laid out landscape');
assert.ok(studio.reportBox({ size: 'large' }, 640, 360).width > studio.reportBox({}, 640, 360).width);
assert.ok(studio.reportBox({ size: 'large' }, 640, 360).width <= 180);

// Evidence: photos left out of the report are skipped and figure numbers stay continuous.
const ev = evidence.collect(checklist, { responses: { a: { photos: [{ image: 'p1', inReport: false }, { image: 'p2', rotation: 90, size: 'large' }] }, c: { image: 'p3' } } });
assert.deepEqual(plain(ev.map(p => [p.image, p.figure, p.rotation, p.size])), [['p2', 1, 90, 'large'], ['p3', 2, 0, 'standard']]);

// Previous visit: same customer, earlier date, latest first; other customers and later visits ignored.
const visits = [
  { id: 'old', customerId: 'c1', createdAt: '2025-01-01T09:00', metadata: { 'visit-date': '2025-01-01', 'facility-type': 'School', 'operating-hours': '7-21' }, summary: { location: '25 m pool' }, responses: { a: { status: 'red' }, b: { status: 'amber' }, c: { status: 'amber' }, d: { status: 'green' } },
    assets: [{ id: 'as1', name: 'Pump 1', type: 'Pump', serialNumber: 'S1', condition: 'Poor', note: 'Noisy', photos: [{ image: 'p' }], lastService: '2024-12-01', dateStates: { installDate: 'unknown' } }] },
  { id: 'mid', customerId: 'c1', createdAt: '2025-06-01T09:00', metadata: { 'visit-date': '2025-06-01' }, responses: { a: { status: 'red' }, b: { status: 'amber' }, c: { status: 'amber' }, d: { status: 'green' } }, assets: [] },
  { id: 'other', customerId: 'c2', createdAt: '2025-11-01T09:00', metadata: { 'visit-date': '2025-11-01' }, responses: {}, assets: [] },
  { id: 'later', customerId: 'c1', createdAt: '2027-01-01T09:00', metadata: { 'visit-date': '2027-01-01' }, responses: {}, assets: [] }
];
const current = { id: 'now', customerId: 'c1', createdAt: '2026-12-01T09:00', metadata: { 'visit-date': '2026-12-01' }, responses: { a: { status: 'green' }, b: { status: 'red' }, c: { status: 'amber' }, d: { status: 'amber' } }, assets: [] };
assert.equal(studio.previousAudit(current, visits).id, 'mid');
assert.equal(studio.previousAudit({ ...current, customerId: 'c9' }, visits), null);
assert.equal(studio.previousAudit({ id: 'n', metadata: { 'site-name': 'Lido', 'visit-date': '2026-01-01' } }, [{ id: 'p', metadata: { 'site-name': 'lido ', 'visit-date': '2025-01-01' } }]).id, 'p', 'without a customer, the same site name matches');
const cmp = studio.compareVisits(current, visits[1], checklist);
assert.deepEqual(plain(cmp.resolved.map(e => e.id)), ['a']);
assert.deepEqual(plain(cmp.worse.map(e => e.id)), ['b']);
assert.deepEqual(plain(cmp.stillOpen.map(e => e.id)), ['c']);
assert.deepEqual(plain(cmp.newIssues.map(e => e.id)), ['d']);
assert.deepEqual(plain(cmp.sections.map(s => [s.id, s.before, s.now, s.trend])), [['docs', 'red', 'red', 'same'], ['fire', 'amber', 'amber', 'same'], ['plant', 'green', 'amber', 'worse']]);
assert.equal(cmp.overallTrend, 'same');
assert.equal(studio.trend('red', 'green'), 'better');
assert.equal(studio.trend('none', 'amber'), 'new');
assert.equal(studio.compareVisits(current, null, checklist), null);

// Bring forward: fixed site facts, location and equipment only; findings, condition, notes and photos are not copied; nothing filled in is overwritten.
const fresh = { id: 'new', customerId: 'c1', metadata: { 'visit-date': '2026-12-01', 'operating-hours': '8-20' }, responses: {}, assets: [] };
assert.deepEqual(plain(studio.carryForwardPlan(fresh, visits[0])), { metadata: ['facility-type'], location: true, assets: 1 });
let n = 0;
const carried = studio.carryForward(fresh, visits[0], () => `id${++n}`);
assert.equal(carried.metadata['facility-type'], 'School');
assert.equal(carried.metadata['operating-hours'], '8-20', 'entered details are kept');
assert.equal(carried.summary.location, '25 m pool');
assert.deepEqual(plain(carried.responses), {}, 'findings are never copied');
assert.equal(carried.assets[0].id, 'id1');
assert.equal(carried.assets[0].serialNumber, 'S1');
assert.equal(carried.assets[0].lastService, '2024-12-01');
assert.equal(carried.assets[0].condition, 'Not assessed');
assert.equal(carried.assets[0].note, '');
assert.deepEqual(plain(carried.assets[0].photos), []);
assert.deepEqual(plain(carried.carriedFrom), { auditId: 'old', visitDate: '2025-01-01' });
assert.equal(visits[0].assets[0].condition, 'Poor', 'the earlier audit is unchanged');
assert.equal(studio.carryForwardPlan({ ...fresh, assets: [{ id: 'z' }] }, visits[0]).assets, 0, 'assets are not added to an audit that already has some');

// Explanations: every check and area has plain-English text; every light has a next step.
for (const section of realChecklist.sections.slice(1)) {
  assert.ok(explain.sections[section.id], `area explanation for ${section.id}`);
  for (const item of section.items) assert.ok(explain.items[item.id], `why it matters for ${item.id}`);
}
for (const key of ['red', 'amber', 'green', 'ni', 'na', 'none']) assert.ok(explain.light(key).next);
assert.ok(explain.glossary.length >= 15);
assert.ok(!/[\u2190-\u21ff]/.test(JSON.stringify(explain)), 'no arrows, which the PDF font cannot print');

// Wiring.
assert.match(html, /<script src="\/commercial-audits\/src\/report-studio\.js"><\/script>/);
assert.match(worker, /'\.\/commercial-audits\/src\/report-studio\.js'/);
assert.match(html, /<script src="\/commercial-audits\/src\/report-explain\.js"><\/script>/);
assert.match(worker, /'\.\/commercial-audits\/src\/report-explain\.js'/);
assert.match(html, /\['report','Report'\]/, 'Report tab in the audit navigation');
assert.match(html, /id="site-mission"/, 'mission section in the site survey');
assert.match(html, /await applyPhotoEdits\(await prepareReportMedia\(savedAudit\)\)/, 'PDF applies photo edits');
for (const text of ['How to read this report', 'What the traffic lights mean', 'Since your last visit', 'Check and why it matters', "Inspector's comment", 'Glossary of terms', 'Bring forward', 'What happens next', 'Executive summary', 'Mission for this visit', 'About this location', 'Traffic-light scorecard', 'Key recommendations', 'OVERALL SITE RATING']) assert.ok(html.includes(text), text);
console.log('PASS v1.142 audit report builder: mission summary, traffic-light ratings, rating override, drafts, photo rotate/brighten/size/leave out, last-visit comparison, bring forward, plain-English explanations');
