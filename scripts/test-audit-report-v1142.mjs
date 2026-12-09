// v1.142: pool audit report builder — mission summary, traffic-light ratings, photo edits (rotate, brightness, size, leave out).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('public/commercial-audits/src/report-studio.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('public/commercial-audits/src/report-evidence.js', 'utf8'), sandbox);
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
assert.deepEqual(plain(studio.normaliseSummary(null)), { visitType: '', purpose: '', location: '', findings: '', recommendations: '', overall: 'auto', overallReason: '' });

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

// Wiring.
assert.match(html, /<script src="\/commercial-audits\/src\/report-studio\.js"><\/script>/);
assert.match(worker, /'\.\/commercial-audits\/src\/report-studio\.js'/);
assert.match(html, /\['report','Report'\]/, 'Report tab in the audit navigation');
assert.match(html, /id="site-mission"/, 'mission section in the site survey');
assert.match(html, /await applyPhotoEdits\(await prepareReportMedia\(savedAudit\)\)/, 'PDF applies photo edits');
for (const text of ['Executive summary', 'Mission for this visit', 'About this location', 'Traffic-light scorecard', 'Key recommendations', 'OVERALL SITE RATING']) assert.ok(html.includes(text), text);
console.log('PASS v1.142 audit report builder: mission summary, traffic-light ratings, rating override, drafts, photo rotate/brighten/size/leave out');
