// v1.156: How it works follows the parts actually placed, one step at a time: each step's pipes appear as it is told,
// its parts are ringed, and filters show a cut-away of what happens inside. Natural pools gain the filtration parts used
// on swimming ponds (drum filter, biofilter of layered mesh boards, UV clarifier, oxygenator) as options only. Pool lights
// glow the water at night and never past the coping. Saved layouts keep working.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = f => fs.readFileSync(f, 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
const S = box.PoolShedPoolSketch, src = read('public/quote-pool-life.js');
const clean = svg => !/NaN|undefined|Infinity/.test(svg);
const text = life => life.replace(/<\/text><text[^>]*>/g, ' ');
const draw = (layout, choices) => S.draw({ layout, choices: choices || [], seed: 'Q-works', life: true }).life;
const works = life => life.slice(life.indexOf('<g class="life-works"'));
const captions = life => [...works(life).matchAll(/<g class="life-caption"[\s\S]*?(?=<g class="life-caption"|<circle class="life-mark"|<g class="life-step-pipes"|<\/g><\/svg>)/g)].map(m => text(m[0]).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
const nat = { kind: 'natural', length: 12, width: 6, natural: { side: 'left', planted: 32, lily: 15, plants: ['hardy-lily', 'hornwort'].map(id => ({ id })) } };
const comp = (type, x, y) => ({ id: type + x, type, x, y });

// New natural parts, as options in the natural group, drawn everywhere the same way
const cat = S.components.filter(c => c.group === 'natural').map(c => c.type);
for (const t of ['drumfilter', 'matfilter', 'uv', 'oxygenator', 'phosphate', 'sieve', 'pump', 'gravelskimmer', 'gravelpipes', 'airlift', 'flushvalve']) assert.ok(cat.includes(t), t + ' offered for natural pools');
for (const t of ['drumfilter', 'matfilter', 'uv', 'oxygenator']) { const pic = S.componentPicture(t, { size: 30 }); assert.ok(pic && clean(pic) && pic.length > 200, t + ' has a picture'); }
assert.ok(S.components.find(c => c.type === 'matfilter').label.includes('layered mesh boards'), 'biofilter named for its mesh boards');

// Nothing placed: the classic planted pool story
const plain = draw(nat), pc = captions(plain);
assert.ok(clean(plain) && pc[0].includes('Water drifts gently') && pc.some(c => c.includes('no chlorine, no salt')), 'planted pool story without equipment');

// A full swimming-pond kit: the journey runs in the real order, from the parts placed
const kit = Object.assign({}, nat, { components: [comp('skimmer', 560, 70), comp('drain', 560, 240), comp('drumfilter', 600, 440), comp('pump', 660, 440), comp('matfilter', 720, 440), comp('phosphate', 780, 440), comp('uv', 830, 440), comp('return', 760, 410), comp('oxygenator', 480, 260), comp('flushvalve', 200, 440)] });
const full = draw(kit), fc = captions(full);
assert.ok(clean(full), 'paints cleanly');
const order = ['skimmer draws leaves', 'bottom drain', 'drum filter', 'low-energy pump', 'mesh boards', 'phosphate filter', 'UV clarifier', 'flows back into the swim zone', 'oxygenator', 'flush valve', 'Lilies'];
let last = -1; order.forEach(k => { const i = fc.findIndex(c => c.includes(k)); assert.ok(i > last, k + ' told in order (' + i + ')'); last = i; });
assert.equal((works(full).match(/class="life-inset"/g) || []).length, 5, 'cut-aways for drum, mesh boards, phosphate, UV and oxygenator');
assert.ok(/Mesh boards, coarse to fine/.test(full) && /fine mesh drum/.test(full) && /UV light stops green water/.test(full), 'cut-aways labelled');
assert.ok((works(full).match(/class="life-mark"/g) || []).length >= 9, 'each step rings its parts');
assert.ok((works(full).match(/class="life-step-pipes"/g) || []).length >= 6, 'pipes appear step by step');
for (const t of ['drumfilter', 'uv', 'oxygenator']) assert.ok(full.includes('data-life-comp="' + t + '"'), t + ' shown working');

// Only what is placed is told
const small = draw(Object.assign({}, nat, { components: [comp('skimmer', 560, 70), comp('pump', 660, 440)] })), sc2 = captions(small);
assert.ok(sc2.some(c => c.includes('skimmer')) && sc2.some(c => c.includes('pump')) && !sc2.some(c => /phosphate|UV|drum|mesh boards/.test(c)), 'no parts that are not there');
// It follows the parts even with the part animations switched off
const off = draw(Object.assign({}, kit, { scene: { working: false } }));
assert.ok(captions(off).some(c => c.includes('mesh boards')) && !off.includes('data-life-comp'), 'journey follows the parts with animations off');

// Swimming pools: the intake names what is there
const pool = { shape: 'rectangle', length: 10, width: 5 };
const onlySk = captions(draw(Object.assign({}, pool, { components: [comp('skimmer', 300, 90)] })));
assert.ok(onlySk[0].includes('skimmer draws the water off the surface'), 'skimmer only');
const both = captions(draw(Object.assign({}, pool, { components: [comp('skimmer', 300, 90), comp('drain', 400, 240)] })));
assert.ok(both[0].includes('Skimmers and the main drain'), 'skimmer and drain');

// Every caption fits its box, and every animation timing is valid
for (const life of [plain, full, small]) {
  for (const m of life.matchAll(/<text [^>]*font-size="14"[^>]*>([^<]*)<\/text>/g)) assert.ok(m[1].length <= 56, 'caption line short enough: ' + m[1]);
  for (const m of life.matchAll(/<animate[^>]*keyTimes="([^"]+)"[^>]*>/g)) { const kt = m[1].split(';').map(Number), vals = (m[0].match(/values="([^"]+)"/) || [])[1]; assert.ok(kt.every((v, i) => v >= 0 && v <= 1 && (!i || v >= kt[i - 1])), 'keyTimes rise: ' + m[1]); if (vals) assert.equal(vals.split(';').length, kt.length, 'values match keyTimes'); }
  const ids = [...life.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, 'unique ids');
  for (const m of life.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), 'reference resolves: ' + m[1]);
}

// Pool lights at night: the glow is held inside the pool wall
const lit = draw(Object.assign({}, pool, { components: [comp('light', 300, 410), comp('light', 500, 410)] }));
const dusk = lit.slice(lit.indexOf('<g class="life-dusk"'), lit.indexOf('<g class="life-comps"'));
assert.ok(/<clipPath id="[^"]+LPool"><path d="M/.test(lit), 'pool outline clip');
assert.ok(/<g class="life-pool-glow" clip-path="url\(#[^"]+LPool\)"/.test(dusk), 'night glow clipped to the water');
const glow = dusk.slice(dusk.indexOf('life-pool-glow')), unclipped = glow.slice(glow.indexOf('</g>') + 4);
assert.ok((glow.match(/Glow\)/g) || []).length >= 2 && /fill="#3fc3ee"/.test(glow), 'each light glows the water, which lights up');
assert.ok(!/(Glow|Hue\d)\)/.test(unclipped), 'no pool light glow outside the water');
assert.ok(/<g clip-path="url\(#[^"]+LPool\)"><g class="life-comp" data-life-comp="light"/.test(lit), 'daytime shimmer kept in the water too');
assert.ok(draw(Object.assign({}, pool, { scene: { working: false }, components: [comp('light', 300, 410)] })).includes('life-pool-glow'), 'lights glow at night with animations off');
assert.ok(!draw(pool).includes('life-pool-glow'), 'no lights, no glow');

// Quote Studio advises on the filters for a natural pool
const ws = read('public/quote-studio-workspace.js');
assert.ok(/Small planted zone: add a biofilter \(layered mesh boards\) and a phosphate filter/.test(ws) && /UV clarifier: run it sparingly/.test(ws), 'studio advises on biofilter, phosphate and UV');
assert.ok(/chlorin\|\\bsalt\\b\|bromine/.test(ws), 'still warns about chlorine or salt on a natural pool');
// How it works always plays from step 1, even when the painting was paused
assert.ok(/if \(st\.mode === 'works'\) st\.paused = false;/.test(src), 'How it works plays when pressed');
console.log('PASS v1.156 how it works: follows the parts placed, step by step with cut-aways; natural pond filtration as options; lights glow the water inside the coping');
