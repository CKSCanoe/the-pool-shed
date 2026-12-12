// v1.160 finishing the movement: feet settle as people slow to a stop (the stride fades into standing over the last,
// slowest moments, and out again as they set off), the new pose comes in before the old one goes (never see-through),
// swimmers leave a wake that widens and fades behind them, sunlight shimmers on the water, the dog swings wider round
// beds without ever stepping on the water, and each route is written once and shared by the figure, shadow and wake.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
let cap = null; const realL = box.PoolShedPoolLife; box.PoolShedPoolLife = Object.assign({}, realL, { build: g => { cap = g; return realL.build(g); } });
const S = box.PoolShedPoolSketch;
const draw = (people, layout, seed) => S.draw({ layout: Object.assign({ shape: 'rectangle', length: 10, width: 4 }, layout || {}, { scene: { people, dog: 'golden', wildlife: true } }), choices: ['White LED lights', 'Corner steps'], seed: seed || 'Q-1', life: true }).life;
const pathOf = (life, cls) => { const id = life.match(new RegExp('<g class="' + cls + '"[^>]*><animateMotion[^>]*><mpath href="#([^"]+)"'))[1]; return life.match(new RegExp('<path id="' + id + '" d="M([^"]+)"'))[1].split('L').map(p => p.split(' ').map(Number)); };

const life = draw('family');
// 1. Routes written once and shared
const ids = [...life.matchAll(/<path id="([^"]+M\d+)" d="/g)].map(m => m[1]), refs = [...life.matchAll(/<mpath href="#([^"]+)"/g)].map(m => m[1]);
assert.ok(ids.length >= 5 && new Set(ids).size === ids.length, 'each route is defined once');
assert.ok(refs.every(r => ids.includes(r)) && refs.length > ids.length, 'figures, shadows and wakes share their routes');
assert.ok(!/<animateMotion[^>]*path="/.test(life), 'no route written out twice');
// 2. The wake: two widening, fading arcs behind every swimmer, only while swimming; none for the dog
const wakes = [...life.matchAll(/<g class="life-wake" opacity="([^"]+)"><animate attributeName="opacity"[^>]*values="([^"]+)"/g)];
assert.equal(wakes.length, 8, 'two wake arcs behind each of the four swimmers');
assert.ok(wakes.every(w => w[2].includes('0') && w[2].includes('1')), 'the wake shows only while they swim');
assert.equal((draw('none').match(/life-wake/g) || []).length, 0, 'no people, no wake');
// 3. Shimmer on the water, inside the pool
const sh = life.match(/<g class="life-shimmer" clip-path="url\(#([^)]+)\)">([\s\S]*?)<\/g><\/g>/);
assert.ok(sh && life.includes('<clipPath id="' + sh[1] + '">') && (sh[2].match(/<path /g) || []).length >= 4, 'sunlight shimmers on the water, kept inside the pool');
assert.ok(/<path d="[^"]+" fill="none" stroke="#ffffff"[^>]*opacity="0"><animate attributeName="opacity"/.test(sh[2]), 'each glint fades in and out');
assert.ok(/life-shimmer/.test(draw('couple', { setting: 'indoor', length: 12, width: 5 })) && /life-shimmer/.test(draw('couple', { natural: true, length: 6, width: 3 })), 'indoor and natural pools shimmer too');
// 4. Feet settle: walking to standing, the stride fades over the last, slowest moments; the new pose is in first
const p0 = life.indexOf('<g class="life-person"'), person = life.slice(p0, life.indexOf('<g class="life-', p0 + 10));
const layers = [...person.matchAll(/<g opacity="([^"]+)"><animate attributeName="opacity" dur="([^"]+)s"[^>]*values="([^"]+)" keyTimes="([^"]+)"/g)].map(m => ({ D: parseFloat(m[2]), v: m[3].split(';').map(Number), k: m[4].split(';').map(Number) }));
assert.ok(layers.length >= 3, 'each pose has its own layer');
const fades = l => { const out = []; for (let i = 1; i < l.v.length; i++) if (l.v[i] !== l.v[i - 1]) out.push({ dir: l.v[i] > l.v[i - 1] ? 'in' : 'out', s: (l.k[i] - l.k[i - 1]) * l.D, at: l.k[i - 1] * l.D }); return out; };
const all = layers.flatMap(fades);
// a hand-over: one pose fades in, then the other fades out straight after; settling ones take the best part of half a second
const hand = all.filter(f => f.dir === 'in').map(fi => { const fo = all.find(f => f.dir === 'out' && Math.abs(f.at - (fi.at + fi.s)) < .02); return fo ? fo.at + fo.s - fi.at : 0; });
assert.ok(hand.some(h => h > .38), 'stopping and setting off settle over the last, slowest moments (' + Math.max(...hand).toFixed(2) + ' s)');
assert.ok(hand.some(h => h > 0 && h < .25), 'other pose changes stay quick');
assert.ok(all.every(f => f.s < .5), 'no pose change drags on');
// at every moment the poses together are fully there: sample the sum of the layers' opacity
const val = (l, t) => { const x = ((t % l.D) + l.D) % l.D / l.D; let i = 0; while (i < l.k.length - 2 && l.k[i + 1] <= x) i++; const u = (x - l.k[i]) / ((l.k[i + 1] - l.k[i]) || 1); return l.v[i] + (l.v[i + 1] - l.v[i]) * Math.min(1, Math.max(0, u)); };
let thin = 1; for (let t = .2; t < layers[0].D - .2; t += .02) thin = Math.min(thin, layers.reduce((a, l) => a + val(l, t), 0));
assert.ok(thin >= .99, 'the figure never looks see-through between poses (lowest ' + thin.toFixed(2) + ')');
// 5. The dog never steps on the water, in any garden
const site = { w: 20, d: 14, px: 5, py: 4, surround: 2.5, items: [{ id: 't', type: 'tree', x: 2, y: 2, w: 2.5, h: 2.5 }, { id: 'b', type: 'bed', x: 9, y: 9.4, w: 4, h: 1.2 }] };
for (const sh2 of [{}, { shape: 'kidney', length: 9, width: 4.5 }, { site }, { shape: 'oval', length: 8, width: 4 }, { length: 4, width: 2.5 }]) for (const seed of ['a', 'Q-1', 'Q-7', 'Q-2026-0001']) {
  const l2 = draw('family', sh2, seed); assert.ok(pathOf(l2, 'life-dog').every(p => !cap.inPool(p[0], p[1])), JSON.stringify(sh2) + ' ' + seed + ': the dog keeps to dry land');
}
// 6. Still light
assert.ok(draw('family', {}, 'Q-wc').length < 200 * 1024 && draw('couple', {}, 'Q-wc').length < 140 * 1024, 'scenes stay light');
console.log('PASS v1.160 finishing the movement: feet settle, poses never see-through, a wake behind swimmers, shimmering water, shared routes');
