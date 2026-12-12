// v1.159 movement in the painting that flows. Plays every figure's animation frame by frame (the same maths a browser
// uses for SMIL: keyTimes, keySplines, keyPoints along the path) and checks that people and the dog follow smooth curves
// instead of snapping round corners, ease in and out of stops, turn on the spot rather than flipping, keep their swimming
// lengths, blend between poses, and jump in an arc. Also that every timing is well formed and scenes stay light.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const load = src => { const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx); vm.runInContext(src, ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx); return box.PoolShedPoolSketch; };
const S = load(read('public/quote-pool-life.js'));
const cubic = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
const spl = (ks, x) => { const [x1, y1, x2, y2] = ks; let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (cubic(x1, x2, m) < x) lo = m; else hi = m; } return cubic(y1, y2, (lo + hi) / 2); };
function play(attrs, fps = 30, life = '') {
  const g = k => { const v = (attrs.match(new RegExp(k + '="([^"]+)"')) || [])[1]; if (v || k !== 'path') return v; const id = (attrs.match(/<mpath href="#([^"]+)"/) || [])[1]; return (life.match(new RegExp('<path id="' + id + '" d="([^"]+)"')) || [])[1]; };
  const kt = g('keyTimes').split(';').map(Number), kp = g('keyPoints').split(';').map(Number), ks = (g('keySplines') || '').split(';').map(x => x.trim().split(/\s+/).map(Number)), D = parseFloat(g('dur')), spline = g('calcMode') === 'spline';
  const P = g('path').slice(1).split('L').map(p => p.split(' ').map(Number)), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[L.length - 1];
  const at = d => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; while (i < L.length - 1 && L[i] - L[i - 1] < 1e-9) i++; const f = (d - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) * 180 / Math.PI]; };
  const out = []; for (let f = 0; f <= D * fps; f++) { const x = f / fps / D; let j = 0; while (j < kt.length - 2 && kt[j + 1] <= x) j++; const u = Math.min(1, Math.max(0, (x - kt[j]) / ((kt[j + 1] - kt[j]) || 1))); const e = spline ? spl(ks[j], u) : u; out.push(at((kp[j] + (kp[j + 1] - kp[j]) * e) * T)); }
  return { frames: out, length: T, D };
}
const snaps = fr => { let n = 0, worst = 0; for (let k = 1; k < fr.length; k++) { const dist = Math.hypot(fr[k][0] - fr[k - 1][0], fr[k][1] - fr[k - 1][1]); let t = Math.abs(((fr[k][2] - fr[k - 1][2] + 540) % 360) - 180); if (dist > .05) { if (t > 25) n++; if (dist > 1 && t > worst) worst = t; } } return { n, worst }; };
const scene = (src, people, layout) => (src || S).draw({ layout: Object.assign({ shape: 'rectangle', length: 10, width: 4 }, layout || {}, { scene: { people, dog: 'golden', wildlife: true } }), choices: ['White LED lights', 'Corner steps'], seed: 'Q-1', life: true }).life;
const walkers = life => [...life.matchAll(/<g class="(life-(?:person|dog))"[^>]*>(<animateMotion[^>]*>(?:<mpath[^>]*>)?)/g)].map(m => ({ cls: m[1], ...play(m[2], 30, life) }));

// 1. Smooth: before v1.159 the family scene had 64 quick turns (over 25° between frames) and figures flipped right round;
// now a handful, none flipping while moving
for (const people of ['family', 'couple', 'older']) {
  const now = walkers(scene(null, people)), a = now.reduce((t, w) => t + snaps(w.frames).n, 0);
  assert.ok(a <= (people === 'family' ? 32 : 24), people + ': few quick turns (' + a + ')');
  for (const w of now) assert.ok(snaps(w.frames).worst <= 90, people + ' ' + w.cls + ': no figure flips round while moving (worst ' + Math.round(snaps(w.frames).worst) + '°)');
  for (const w of now.filter(x => x.cls === 'life-person')) assert.ok(snaps(w.frames).n <= 8, people + ': each person turns smoothly (' + snaps(w.frames).n + ' quick turns)');
}
// 2. Setting off and stopping ease: no figure goes from standing to full speed between two frames
for (const w of walkers(scene(null, 'family'))) { let worst = 0; for (let k = 2; k < w.frames.length; k++) { const v1 = Math.hypot(w.frames[k - 1][0] - w.frames[k - 2][0], w.frames[k - 1][1] - w.frames[k - 2][1]), v2 = Math.hypot(w.frames[k][0] - w.frames[k - 1][0], w.frames[k][1] - w.frames[k - 1][1]); if (v1 < 40 && v2 < 40) worst = Math.max(worst, Math.abs(v2 - v1)); } assert.ok(worst < 2.6, w.cls + ': speeds up and slows down gently (' + worst.toFixed(2) + ')'); }
// 3. Swimmers keep all their lengths (an out-and-back along one line is not simplified away)
{ const w = walkers(scene(null, 'couple')), xr = f => { const xs = f.frames.map(q => q[0]); return Math.max(...xs) - Math.min(...xs); }; assert.ok(xr(w[2]) > xr(w[0]) * .7, 'the swimmer still swims the length of the pool (' + Math.round(xr(w[2])) + ' of ' + Math.round(xr(w[0])) + ')'); }
// 4. Poses blend instead of cutting; the jump crouches, rises fast, hangs, then drops; timing well formed everywhere
const life = scene(null, 'family');
assert.ok(!/<g class="life-person"[^]*?calcMode="discrete"/.test(life.slice(life.indexOf('class="life-person"'), life.indexOf('class="life-person"') + 20000)), 'people’s poses blend, not cut');
assert.ok(/type="scale"[^>]*calcMode="spline" values="1;1;\.92;1\.48;\.84;1;1"[^>]*keySplines="0 0 1 1;\.4 0 \.6 1;\.12 \.62 \.32 1;\.62 0 \.86 \.36;0 0 1 1;0 0 1 1"/.test(life), 'the jump crouches, rises and drops like a real jump');
const shapes = [{}, { shape: 'kidney', length: 9, width: 4.5 }, { shape: 'oval', length: 8, width: 4 }, { natural: true, length: 6, width: 3 }, { setting: 'indoor', length: 12, width: 5 }, { length: 4, width: 2.5 }];
let biggest = 0;
for (const sh of shapes) for (const people of ['family', 'couple', 'older', 'woman', 'none']) {
  const d = scene(null, people, sh); biggest = Math.max(biggest, d.length);
  assert.ok(!/NaN|undefined|Infinity/.test(d), JSON.stringify(sh) + ' ' + people + ': clean numbers');
  for (const m of d.matchAll(/<animateMotion([^>]*)>/g)) { const g = k => (m[1].match(new RegExp(k + '="([^"]+)"')) || [])[1]; const kt = g('keyTimes').split(';').map(Number), kp = g('keyPoints').split(';').map(Number), ks = g('keySplines').split(';');
    assert.ok(kt.length === kp.length && ks.length === kt.length - 1 && kt[0] === 0 && kt[kt.length - 1] === 1 && kt.every((x, i) => !i || x > kt[i - 1]) && kp.every(x => x >= 0 && x <= 1), 'motion timing well formed'); }
  for (const m of d.matchAll(/<animate [^>]*attributeName="opacity"[^>]*\/>/g)) { const kt = (m[0].match(/keyTimes="([^"]+)"/) || [])[1], v = (m[0].match(/values="([^"]+)"/) || [])[1]; if (kt && v) { const k = kt.split(';').map(Number); assert.equal(k.length, v.split(';').length, 'blend keyTimes match values'); assert.ok(k[0] === 0 && k.every((x, i) => !i || x >= k[i - 1]), 'blend keyTimes in order'); } }
}
assert.ok(biggest < 200 * 1024, 'scenes stay light (' + Math.round(biggest / 1024) + ' KB)');
// 5. Source: the children start where their walk begins (no doubling back), birds sweep in wide curves
const src = read('public/quote-pool-life.js');
assert.ok(/o\.role === 'lengths' \|\| o\.role === 'kid' \|\| o\.role === 'gentle' && o\.late \? homeB : homeA/.test(src), 'children start at their own place');
assert.ok(/motion\(ch2, begin, 'auto', CORNER \* 5\)/.test(src), 'birds sweep in wide curves');
console.log('PASS v1.159 movement that flows: smooth curves, easing in and out of stops, turning on the spot, lengths kept, poses blend, a real jump');
