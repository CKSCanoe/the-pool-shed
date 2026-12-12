// v1.150: the customer's pool as a watercolour painting. Checks that the painting follows the quote's layout and the
// customer's current choices, that each feature is painted and listed in the key, that each quote's garden is its own and
// stays the same between visits, that names are escaped and nothing runs, that odd layouts never break the page, that it
// stays light enough to repaint on every choice, and that the customer page loads and uses it.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
assert.equal(pkg.version, '1.158.0');

const box = {};
vm.runInNewContext(read('public/quote-pool-sketch.js'), { globalThis: box, window: box });
const S = box.PoolShedPoolSketch;
assert.ok(S && typeof S.draw === 'function' && typeof S.interpret === 'function', 'the painting module loads on its own');
assert.equal(S.version, pkg.version);
assert.ok(Object.isFrozen(S));

// ---- reading the customer's choices
const I = S.interpret;
assert.equal(I(['Reinforced vinyl liner']).finish, 'liner');
assert.equal(I(['Full mosaic tiles']).finish, 'mosaic');
assert.equal(I(['Quartz aggregate finish']).finish, 'quartz');
assert.equal(I([]).finish, 'liner', 'no finish chosen paints a liner');
assert.equal(I(['Natural stone coping']).coping, 'stone');
assert.equal(I(['Porcelain coping and paving']).coping, 'porcelain');
assert.equal(I(['No heating']).picked.heat, undefined, '"No heating" paints no heater');
assert.equal(I(['Gas boiler']).picked.heat.key, 'heat-boiler');
assert.equal(I(['Air source heat pump']).picked.heat.key, 'heat-pump');
assert.equal(I(['Corner steps']).picked.steps.key, 'steps-corner');
assert.equal(I(['Full-width steps']).picked.steps.key, 'steps-full');
assert.equal(I(['Colour-changing LED lights']).picked.lights.key, 'lights-colour');
assert.equal(I(['Automatic cover in a hidden pit']).picked.cover.key, 'cover-pit');
assert.equal(I(['Automatic slatted cover']).picked.cover.key, 'cover-slatted');
assert.equal(I(['Gas boiler']).picked.heat.label, 'Gas boiler', 'the key uses the quote’s own wording');

// ---- painting
const layout = { shape: 'rectangle', length: 10, width: 4, shallowDepth: 1.1, deepDepth: 1.8, components: [] };
const standard = ['Block and render with liner', 'Reinforced vinyl liner', 'Corner steps', 'Sand filter with chlorine dosing', 'Air source heat pump', 'Floating insulated cover with roller', 'White LED lights', 'Natural stone coping'];
const premium = ['Reinforced concrete, tiled', 'Full mosaic tiles', 'Full-width steps', 'Sun ledge', 'Bench seat', 'UV with automatic pH and chlorine control', 'Inverter heat pump', 'Automatic cover in a hidden pit', 'Colour-changing LED lights', 'App-controlled pool automation', 'Porcelain coping and paving', 'Counter-current swim jet', 'Robotic pool cleaner', 'Pool alarm', 'Massage jets'];
const paint = (choices, o = {}) => S.draw(Object.assign({ layout, choices, seed: 'Q-2026-0001', customer: 'Sample Garden', quoteId: 'Q-2026-0001' }, o));

const a = paint(standard);
assert.match(a.svg, /^<svg class="pc-sketch pc-sketch-watercolour" viewBox="[-\d. ]+"/);
assert.ok(a.svg.endsWith('</svg>'));
assert.deepEqual([a.finish, a.coping], ['liner', 'stone']);
assert.ok(a.keys.includes('water-liner') && a.keys.includes('coping-stone'));
for (const k of ['steps-corner', 'filter-sand', 'heat-pump', 'cover-roller', 'lights-white']) assert.ok(a.keys.includes(k), 'standard choice painted: ' + k);
assert.deepEqual(a.legend.map(l => l.n), a.legend.map((_, i) => i + 1), 'the key is numbered 1, 2, 3 …');
for (const l of a.legend) {
  assert.ok(a.svg.includes('data-sketch-key="' + l.key + '"'), 'each key entry has its painted feature: ' + l.key);
  assert.ok(a.svg.includes('data-sketch-mark="' + l.n + '"'), 'each key number is marked on the painting: ' + l.n);
}
assert.ok(a.legend.some(l => l.label === 'Air source heat pump'));
assert.ok(a.svg.includes('data-sketch-key="water-liner"') && a.svg.includes('data-sketch-key="coping-stone"'));
assert.ok(a.svg.includes('Your pool') && a.svg.includes('DESIGNED FOR SAMPLE GARDEN') && a.svg.includes('Proposal Q-2026-0001'));
assert.ok(a.svg.includes('not to scale'), 'the painting says it is an impression');
assert.ok(/shallow 1\.1 m/.test(a.svg) && /deep 1\.8 m/.test(a.svg), 'depths are lettered on the painting');
assert.ok(/role="img" aria-label="Watercolour plan of Sample Garden’s rectangle pool, 10 m by 4 m, showing /.test(a.svg), 'screen readers hear what is painted');
for (const f of ['Wc', 'Paper', 'Mottle', 'Fade']) assert.ok(new RegExp('id="pcSk\\d+' + f + '"').test(a.svg), 'watercolour layer present: ' + f);

const b = paint(premium);
assert.deepEqual([b.finish, b.coping], ['mosaic', 'porcelain']);
for (const k of ['steps-full', 'sun-ledge', 'bench', 'massage', 'swim-jet', 'cleaner', 'lights-colour', 'cover-pit', 'alarm', 'filter-uv', 'automation']) assert.ok(b.keys.includes(k), 'premium choice painted: ' + k);
assert.ok(!b.keys.includes('steps-corner') && !b.keys.includes('lights-white'));

// One choice changed: only that part of the painting changes, and the garden stays put.
const c = paint(standard.map(t => t === 'Air source heat pump' ? 'Gas boiler' : t));
assert.ok(c.keys.includes('heat-boiler') && !c.keys.includes('heat-pump'));
assert.deepEqual(c.keys.filter(k => !k.startsWith('heat-')), a.keys.filter(k => !k.startsWith('heat-')), 'nothing else in the key changes');
const garden = svg => (svg.match(/<g class="pc-sketch-terrace"[\s\S]*?<\/g>/) || [''])[0];
assert.equal(garden(c.svg), garden(a.svg), 'the lawn, paving and coping are painted the same after a heating change');
const d = paint(standard.concat(['Sun ledge']));
assert.ok(d.keys.includes('sun-ledge') && d.legend.find(l => l.key === 'sun-ledge').label === 'Sun ledge');
const none = paint(standard.filter(t => !/heat|filter/i.test(t)).concat(['No heating']));
assert.ok(!none.keys.some(k => k.startsWith('heat-')), '"No heating" leaves the heater out');

// The same quote paints the same every time; another quote gets its own garden.
assert.equal(paint(standard).svg, a.svg, 'the same quote paints identically between visits');
assert.notEqual(paint(standard, { seed: 'Q-2026-0002' }).svg, a.svg, 'another quote gets its own garden');

// Every pool shape paints, with the shape named.
const shapes = { rectangle: 'Rectangle', roman: 'Roman end', oval: 'Oval', kidney: 'Kidney', lshape: 'L-shape', hopper: 'Rectangle with hopper', custom: 'Freeform' };
for (const [shape, name] of Object.entries(shapes)) {
  const r = S.draw({ layout: { shape, length: 9, width: 5, customPoints: [{ x: 130, y: 90 }, { x: 670, y: 120 }, { x: 600, y: 380 }, { x: 150, y: 360 }] }, choices: standard, seed: 'Q-' + shape, customer: 'Sample' });
  assert.ok(r.svg.startsWith('<svg') && r.svg.endsWith('</svg>'), shape + ' paints');
  assert.ok(r.svg.toUpperCase().includes(name.toUpperCase()), shape + ' is named on the painting');
  assert.ok(!/NaN|undefined|Infinity/.test(r.svg), shape + ' has no broken numbers');
}

// Odd or missing layout values never break the customer page.
for (const bad of [undefined, null, {}, { length: 'x', width: -3 }, { length: 0, width: 0 }, { length: 1e6, width: 0.01 }, { shape: 'custom', customPoints: [] }, { shape: 'custom', customPoints: [{ x: 'a' }, null, 5] }, { shape: 'kidney', components: [{ type: 'skimmer', x: 'NaN', y: 9 }, { type: 'nope', x: 1, y: 1 }, null] }]) {
  const r = S.draw({ layout: bad, choices: null });
  assert.ok(r.svg.startsWith('<svg') && !/NaN|undefined|Infinity/.test(r.svg), 'odd layout still paints: ' + JSON.stringify(bad));
}
assert.doesNotThrow(() => S.draw());
const comps = S.draw({ layout: Object.assign({}, layout, { components: [{ type: 'skimmer', x: 300, y: 95 }, { type: 'skimmer', x: 400, y: 95 }, { type: 'light', x: 400, y: 375 }] }), choices: [] });
assert.equal(comps.legend.filter(l => l.key === 'comp-skimmer').length, 1, 'a feature placed twice is listed once');
assert.ok(comps.svg.includes('data-sketch-key="comp-skimmer-x"'), 'and still painted twice');

// Names and wording are escaped; nothing in the painting can run or reach out.
const evil = S.draw({ layout, choices: ['Corner steps'], customer: '<script>alert(1)</script> & "Sons" <img onerror=x>', quoteId: '"><svg onload=alert(1)>' });
assert.ok(!/<(script|img)\b|<svg onload/i.test(evil.svg) && !/<[^>]*\son[a-z]+=/i.test(evil.svg), 'customer text cannot add elements or handlers');
assert.equal((evil.svg.match(/<svg\b/g) || []).length, 1, 'only the painting’s own svg element');
assert.ok(evil.svg.includes('&lt;SCRIPT&gt;') || evil.svg.includes('&lt;script&gt;'));
for (const r of [a, b, evil]) {
  assert.ok(!/<script|<foreignObject|javascript:/i.test(r.svg) && !/<[^>]*\son[a-z]+=/i.test(r.svg), 'no script, handlers or embedded HTML');
  assert.ok(!/(href|src)="(https?:)?\/\//i.test(r.svg), 'nothing is fetched from elsewhere');
}
assert.ok(S.draw({ layout, choices: [], customer: 'A'.repeat(200) }).svg.includes('…'), 'very long names are shortened');

// Light enough to repaint on every choice.
assert.ok(b.svg.length < 450 * 1024, 'the premium painting stays under 450 KB (' + Math.round(b.svg.length / 1024) + ' KB)');
const t0 = Date.now(); for (let i = 0; i < 5; i++) paint(premium, { seed: 'Q-' + i }); const each = (Date.now() - t0) / 5;
assert.ok(each < 400, 'painting takes well under half a second (' + each + ' ms)');

// ---- the customer page uses it
const html = read('public/proposal.html');
const at = f => html.indexOf('src="./' + f);
assert.ok(at('quote-pool-sketch.js?v=' + pkg.version) > 0, 'the customer page loads the painting');
assert.ok(at('quote-looks.js') < at('quote-pool-sketch.js') && at('quote-pool-sketch.js') < at('quote-customer-portal.js'), 'loaded before the page script');
assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'no inline script on the customer page');
assert.ok(/script-src 'self';/.test(read('vercel.json')), 'the security policy still allows only the site’s own scripts');
const sw = read('public/service-worker.js');
assert.ok(sw.includes('"./quote-pool-sketch.js?v=' + pkg.version + '"'), 'the painting is kept for offline viewing');
const portal = read('public/quote-customer-portal.js');
assert.ok(/function poolDrawing\(l\)\{const S=window\.PoolShedPoolSketch;if\(!S\)return poolSvg\(l\);try\{/.test(portal), 'falls back to the plain plan if the painting cannot load');
assert.ok(portal.includes('choices:chosenTitles()') && portal.includes('seed:proposal.quoteId'), 'painted from the current choices, seeded by the quote');
assert.ok(portal.includes('data-sketch-keys=') && portal.includes('class="pc-sketch-key"') && portal.includes('Drawing key'), 'the numbered key sits beside the painting');
assert.ok(portal.includes('Swipe across to see the whole garden.'));
const motion = read('public/quote-customer-motion.js');
assert.ok(/function sketchChanges\(\)/.test(motion) && /sketchChanges\(\);/.test(motion), 'newly chosen features are painted in');
assert.ok(/classList\.add\('pc-sketch-new'\)/.test(motion));
assert.ok(read('public/quote-studio-engine.js').includes('Drawn for you from your layout and the choices you have made.'));

// ---- the page styles
const css = read('public/quote-customer-portal.css');
const layer = css.slice(css.indexOf('/* v1.150 '));
assert.ok(layer.length > 200, 'the v1.150 style layer is there');
assert.equal((css.slice(css.indexOf('/* v1.74 Customer experience')).match(/#[0-9a-fA-F]{3,8}\b(?![-\w])/g) || []).filter(h => !/^#(pc|be)/.test(h)).length, 0, 'no hard-coded colours in the customer page layers');
for (const m of layer.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, 'text at least 12px: ' + m[0]);
assert.ok(/prefers-reduced-motion: no-preference\)\s*\{[\s\S]*pc-sketch-new/.test(layer), 'movement only for people who have not asked for less');
assert.ok(/\.pc-sketch-sheet \.pc-sketch \{ min-width: 640px; \}/.test(layer), 'on a phone the painting keeps a readable size and swipes');
assert.ok(/@media print[^\n]*pc-sketch \* \{ animation: none !important; opacity: 1 !important; \}/.test(layer), 'prints fully painted');
assert.ok(/:is\(\.pc-sketch-water, \.pc-sketch-terrace\)\.pc-sketch-new \{ animation: pcSketchWash/.test(layer), 'a new finish or paving washes in rather than popping');

console.log('PASS v1.150 watercolour pool: follows the layout and choices, numbered key, own garden per quote, escaped, light, used by the customer page');
