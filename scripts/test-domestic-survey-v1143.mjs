// v1.143: domestic site survey — measurements, calculations, units, access guidance, flags, quote hand-off and wiring.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const file of ['domestic-survey.js', 'report-studio.js']) vm.runInContext(fs.readFileSync(`public/commercial-audits/src/${file}`, 'utf8'), sandbox);
const S = sandbox.window.PoolDomesticSurvey;
const studio = sandbox.window.PoolReportStudio;
const plain = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol = 0.02, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b}, got ${a}`);
const pool = (p, extra = {}) => ({ pool: p, ...extra });

// Rectangle with a constant slope.
let c = S.calculate(pool({ shape: 'rectangle', profile: 'slope', length: '10', width: '5', shallowDepth: '1', deepDepth: '2' }));
assert.equal(c.area, 50); assert.equal(c.perimeter, 30); assert.equal(c.averageDepth, 1.5); assert.equal(c.volume, 75);
assert.equal(c.litres, 75000); assert.equal(c.gallons, 16498); assert.equal(c.flow, 12.5); assert.equal(c.filterArea, 0.42);
assert.equal(c.heatUpKwh, 1570, '75 m³ × 1.163 × 18 °C'); assert.equal(c.finishArea, 95.25); assert.deepEqual(plain(c.missing), []);
// Hopper: weighted depth along the length.
c = S.calculate(pool({ shape: 'rectangle', profile: 'hopper', length: '10', width: '5', shallowDepth: '1', deepDepth: '2', shallowLength: '4', slopeLength: '3' }));
assert.equal(c.averageDepth, 1.45); assert.equal(c.volume, 72.5);
// Flat floor uses one depth.
assert.equal(S.calculate(pool({ shape: 'rectangle', profile: 'flat', length: '8', width: '4', shallowDepth: '1.2' })).volume, 38.4);
// Shapes.
near(S.calculate(pool({ shape: 'oval', length: '8', width: '4', shallowDepth: '1' })).area, Math.PI * 8, 0.01, 'oval');
near(S.calculate(pool({ shape: 'roman', length: '10', width: '5', romanRadius: '1.5', shallowDepth: '1' })).area, 50 + Math.PI * 1.5 ** 2 / 2, 0.01, 'roman');
near(S.calculate(pool({ shape: 'roman', length: '10', width: '5', romanRadius: '1.5', shallowDepth: '1' })).perimeter, 30 - 3 + Math.PI * 1.5, 0.01, 'roman perimeter');
assert.equal(S.calculate(pool({ shape: 'kidney', length: '10', width: '5', widthB: '3', shallowDepth: '1' })).area, 36, '0.45 × (A + B) × L');
assert.equal(S.calculate(pool({ shape: 'lshape', length: '10', width: '5', length2: '3', width2: '2', shallowDepth: '1' })).area, 56);
assert.equal(S.calculate(pool({ shape: 'custom', areaOverride: '42', perimeterOverride: '27', shallowDepth: '1.4' })).volume, 58.8);
assert.deepEqual(plain(S.calculate(pool({ shape: 'custom', shallowDepth: '1' })).missing), ['surface area']);
assert.deepEqual(plain(S.calculate(pool({ shape: 'rectangle' })).missing), ['length', 'width', 'depth']);

// Feet: entered in feet, worked in metres; switching converts what was typed.
c = S.calculate({ units: 'ft', pool: { shape: 'rectangle', profile: 'flat', length: '32', width: '16', shallowDepth: '5' } });
near(c.area, 32 * 16 * 0.3048 ** 2, 0.01, 'ft area');
const toFt = S.convertUnits({ units: 'm', pool: { length: '10', width: '5', areaOverride: '50' } }, 'ft');
assert.equal(toFt.units, 'ft'); assert.equal(toFt.pool.length, '32.81'); assert.equal(toFt.pool.areaOverride, '538.2');
assert.equal(S.convertUnits(toFt, 'm').pool.length, '10');
assert.equal(S.length(10), '10.00 m (32′ 10″)');
assert.equal(S.length(10, 2, true), '10.00 m (32 ft 10 in)', 'PDF-safe feet and inches');
assert.equal(S.feetInches(0.3048), '1′');

// Access guidance from the narrowest point.
assert.deepEqual(['0.6', '0.8', '1.2', '1.8', '3'].map(w => S.machineFor(w).key), ['hand', 'micro', 'mini', 'midi', 'large']);
assert.equal(S.machineFor(''), null);

// Flags the office allows for when pricing.
const flagged = S.flags({ project: { type: 'new-build' }, site: { accessWidth: '0.8', overhead: 'yes', waterTable: 'yes', listed: 'yes', supply: 'single' }, brief: { goals: ['heating'] }, pool: { length: '10', width: '5', waterLoss: '12' }, condition: { finish: { rating: 'failed' } } });
const texts = flagged.map(f => f[1]).join(' | ');
for (const bit of ['Restricted access', 'Overhead cables', 'High water table', 'Listed building', 'Buried services have not been confirmed', 'Single-phase supply', 'Water loss of 12 mm', 'liner, tiles or finish']) assert.ok(texts.includes(bit), bit);
assert.deepEqual(plain(S.flags({})), []);

// Normalise keeps only known values; unknown ratings, goals and scope are dropped.
const n = S.normalise({ units: 'yards', project: { type: 'palace' }, pool: { shape: 'star', length: 12 }, brief: { goals: ['heating', 'rocket'] }, condition: { shell: { rating: 'awful', note: 'x' } }, scope: { items: { liner: { selected: true, note: 'Blue' }, pump: { selected: false } }, nextSteps: ['quote', 'party'] }, equipment: [null, { type: 'Pump', keep: 'sell' }] });
assert.equal(n.units, 'm'); assert.equal(n.project.type, ''); assert.equal(n.pool.shape, 'rectangle'); assert.equal(n.pool.length, '12');
assert.deepEqual(plain(n.brief.goals), ['heating']); assert.equal(n.condition.shell.rating, ''); assert.deepEqual(Object.keys(n.scope.items), ['liner']);
assert.deepEqual(plain(n.scope.nextSteps), ['quote']); assert.equal(n.equipment.length, 1); assert.equal(n.equipment[0].keep, '');

// Records, progress and photos.
const rec = S.createSurvey('s1', '2026-12-09T10:00:00Z');
assert.equal(rec.kind, 'domestic'); assert.ok(S.isDomestic(rec)); assert.ok(!S.isDomestic({ id: 'a' }));
assert.equal(S.progress(rec).done, 0);
rec.domestic = { project: { type: 'refurb', siteAddress: '1 Lane' }, pool: { length: '10', width: '5', shallowDepth: '1', photos: [{ image: 'p1' }] }, condition: { shell: { rating: 'good', photos: [{ image: 'p2' }] } }, sketches: [{ image: 'sk' }] };
assert.deepEqual(plain(S.progress(rec).steps.filter(s => s[2]).map(s => s[0])), ['project', 'pool', 'condition']);
assert.deepEqual(plain(S.photoGroups(rec).map(g => g.key)), ['pool', 'condition-shell', 'sketches']);

// Quote hand-off: Quote Studio layout keys, hopper shape, lines with details and custom lines.
const forQuote = { pool: { shape: 'rectangle', profile: 'hopper', length: '12', width: '6', shallowDepth: '1', deepDepth: '2.2', shallowLength: '5', slopeLength: '3' }, scope: { items: { liner: { selected: true, note: 'Blue 0.75 mm' }, 'heat-pump': { selected: true } }, custom: 'New steps\n\n  Paving repairs ' } };
const layout = S.quoteLayout(forQuote);
assert.equal(layout.shape, 'hopper'); assert.equal(layout.length, 12); assert.equal(layout.deepDepth, 2.2); assert.match(layout.notes, /^From site survey: 72 m² surface/);
assert.deepEqual(plain(S.scopeLines(forQuote)), [{ title: 'New liner', description: 'Blue 0.75 mm' }, { title: 'Heat pump', description: '' }, { title: 'New steps', description: '' }, { title: 'Paving repairs', description: '' }]);
assert.match(S.draftSummary({ metadata: { 'site-name': 'Test' }, domestic: forQuote }), /We recommend new liner, heat pump, new steps and paving repairs\./);

// Last visit compares like with like: a domestic survey never compares with a commercial audit.
const commercial = { id: 'c', customerId: 'C1', metadata: { 'visit-date': '2026-01-01' } };
const olderSurvey = { id: 'o', kind: 'domestic', customerId: 'C1', metadata: { 'visit-date': '2025-06-01' } };
assert.equal(studio.previousAudit({ id: 'n', kind: 'domestic', customerId: 'C1', metadata: { 'visit-date': '2026-12-01' } }, [commercial, olderSurvey]).id, 'o');
assert.equal(studio.previousAudit({ id: 'n', customerId: 'C1', metadata: { 'visit-date': '2026-12-01' } }, [commercial, olderSurvey]).id, 'c');

// Wiring.
const html = fs.readFileSync('public/commercial-audits/index.html', 'utf8');
const worker = fs.readFileSync('public/service-worker.js', 'utf8');
const legacy = fs.readFileSync('public/assets/js/01-legacy-01.js', 'utf8');
const pdf = fs.readFileSync('public/commercial-audits/src/domestic-survey-pdf.js', 'utf8');
for (const file of ['domestic-survey.js', 'domestic-survey-pdf.js']) { assert.ok(html.includes(`<script src="/commercial-audits/src/${file}"></script>`), file); assert.ok(worker.includes(`'./commercial-audits/src/${file}'`), `${file} cached offline`); }
assert.ok(html.includes('<script type="text/babel" src="/commercial-audits/src/domestic-survey-ui.jsx"></script>'));
assert.ok(html.indexOf('domestic-survey-ui.jsx') < html.indexOf('<script type="text/babel">\n'), 'survey screens load before the main audit script');
assert.ok(worker.includes("'./commercial-audits/src/domestic-survey-ui.jsx'"));
assert.match(fs.readFileSync('public/commercial-audits/src/audit-pages-ui.jsx', 'utf8'), /onNew\('domestic'\)/); assert.match(html, /openRecord\(newRecord\(kind, customer\)\)/); assert.match(html, /routeParams\.get\('kind'\) === 'domestic'/); assert.match(html, /walk\(copy\.domestic\)/);
assert.match(legacy, /createQuoteFromSurvey: async function\(record, plan\)/); assert.match(legacy, /openQuote: function\(quoteId\)/);
assert.match(legacy, /data-new-pool-survey=/); assert.match(legacy, /params\.set\('kind', 'domestic'\)/);
assert.match(legacy, /canAccessTab\('quotes'\)/, 'quote hand-off checks Quotes access');
assert.ok(!/project\.budget|internalNotes/.test(pdf), 'the client PDF never reads the budget or office notes');
assert.ok(!/[′″]/.test(pdf), 'no prime marks in the PDF (the font cannot print them)');
console.log('PASS v1.143 domestic site survey: shapes, profiles, volumes, feet and metres, access guidance, pricing flags, progress, quote hand-off, wiring');
