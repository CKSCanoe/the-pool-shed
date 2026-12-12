// v1.155: life in the painting redrawn in the painting's own watercolour style. People, dogs, birds, butterflies and
// pond life are drawn at their real size (small creatures a little larger than life, never larger than a person),
// people throw a soft shadow and move like people, splashes are foam, drops and broken rings rather than straight lines,
// and there are many more dog breeds, each with a picture on its button. Saved scenes keep working.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = f => fs.readFileSync(f, 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
const S = box.PoolShedPoolSketch, Lf = box.PoolShedPoolLife;
const ws = read('public/quote-studio-workspace.js'), src = read('public/quote-pool-life.js');
const clean = svg => !/NaN|undefined|Infinity/.test(svg);
const base = { shape: 'rectangle', length: 10, width: 5 };
const L = (scene, extra) => S.draw({ layout: Object.assign({}, base, extra || {}, { scene }), choices: ['White LED lights', 'Corner steps'], seed: 'Q-wc', life: true }).life;
const groups = (life, cls) => { const out = []; const re = new RegExp('<g class="' + cls + '"[^>]*>'); let s = life, m; while ((m = re.exec(s))) { let depth = 0, i = m.index; const tag = /<\/?g\b[^>]*>/g; tag.lastIndex = i; let t; while ((t = tag.exec(s))) { if (t[0][1] === '/') depth--; else if (!t[0].endsWith('/>')) depth++; if (depth === 0) { out.push(s.slice(i, tag.lastIndex)); s = s.slice(tag.lastIndex); break; } } if (depth) break; } return out; };
const scaleOf = g => Number((g.match(/scale\(([\d.]+)\)/) || [])[1]);

// ---- Dog breeds
const keys = Lf.dogs.map(d => d[0]);
for (const k of ['', 'golden', 'black', 'chocolate', 'cream', 'spaniel']) assert.ok(keys.includes(k), 'saved dog "' + k + '" still offered');
for (const k of ['beagle', 'corgi', 'dachshund', 'collie', 'frenchie', 'pug', 'cockapoo', 'dalmatian', 'jack', 'gsd']) assert.ok(keys.includes(k), k + ' offered');
assert.ok(keys.length >= 16, 'many breeds (' + keys.length + ')');
assert.equal(new Set(Lf.dogs.map(d => d[1])).size, Lf.dogs.length, 'every breed has its own name');
const dogLen = {};
for (const k of keys.filter(Boolean)) {
  const life = L({ people: 'none', dog: k });
  assert.ok(clean(life) && life.includes('data-life-dog="' + k + '"'), k + ' paints cleanly');
  const pic = Lf.dogPicture(k, 44);
  assert.ok(pic.startsWith('<svg class="pc-dog-picture"') && clean(pic) && !/<animate/.test(pic), k + ' has a still picture for its button');
  dogLen[k] = Number(src.match(new RegExp('\\b' + k + ": \\['[^']+', (\\d+)"))[1]);
}
assert.equal(Lf.dogPicture('cat'), '', 'no picture for an unknown dog');
assert.ok(dogLen.gsd > dogLen.beagle && dogLen.beagle > dogLen.jack && dogLen.golden > dogLen.corgi, 'breeds are their real sizes');
assert.ok(Lf.scene({ scene: { dog: 'beagle' } }).dog === 'beagle' && Lf.scene({ scene: { dog: 'wolf' } }).dog === '', 'new breeds are saved, odd ones ignored');
assert.ok(/Lf\.dogPicture\?Lf\.dogPicture\(x\[0\],44\):''/.test(ws), 'the editor shows each breed’s picture on its button');

// ---- Real sizes: a bird or butterfly is never bigger than a person
const life = L({ people: 'couple', dog: 'corgi' });
const person = groups(life, 'life-person')[0], kP = scaleOf(person.slice(person.indexOf('<g transform="scale(')));
const kBird = scaleOf(groups(life, 'life-bird')[0].replace(/^[\s\S]*?<g transform="scale\(/, '<g transform="scale(')), kFly = scaleOf(groups(life, 'life-butterfly')[0].replace(/^[\s\S]*?<g transform="scale\(/, '<g transform="scale(')), kDog = scaleOf(groups(life, 'life-dog')[0]);
const shoulders = 45 * kP, swallowSpan = 33 * kBird, butterflySpan = 6.2 * kFly, corgi = dogLen.corgi * kDog;
assert.ok(shoulders > 15 && shoulders < 45, 'a person is a sensible size (' + shoulders.toFixed(1) + ' px across the shoulders)');
assert.ok(swallowSpan < shoulders * 1.1 && swallowSpan > shoulders * .4, 'a swallow is about a person’s width, not twice it (' + swallowSpan.toFixed(1) + ' px)');
assert.ok(butterflySpan < shoulders * .45 && butterflySpan >= 9, 'a butterfly is small but still seen (' + butterflySpan.toFixed(1) + ' px)');
assert.ok(corgi > shoulders * .9 && corgi < shoulders * 2.2, 'a corgi is about as long as a person is wide (' + corgi.toFixed(1) + ' px)');
const nat = S.draw({ layout: { kind: 'natural', length: 12, width: 6, natural: { side: 'left', planted: 32, lily: 15, plants: [{ id: 'hardy-lily' }, { id: 'white-lily' }] }, scene: { people: 'woman' } }, choices: [], seed: 'Q-wcn', life: true }).life;
const kDuck = scaleOf(groups(nat, 'life-duck')[0].replace(/^[\s\S]*?<g transform="scale\(/, '<g transform="scale(')), kNatP = scaleOf(groups(nat, 'life-person')[0].replace(/^[\s\S]*?<g transform="scale\(/, '<g transform="scale('));
assert.ok(58 * kDuck < 45 * kNatP * 1.6 && 58 * kDuck > 45 * kNatP * .8, 'a mallard is drawn at a mallard’s size beside a swimmer');

// ---- Watercolour, not shapes
assert.ok(!/<line\b/.test(life) && !/<line\b/.test(nat), 'no straight-line strokes anywhere');
for (const sp of groups(L({ people: 'family' }), 'life-splash')) {
  assert.ok(!/<line\b/.test(sp) && !/stroke-linecap="butt"/.test(sp), 'splashes are not drawn as lines');
  assert.ok((sp.match(/ C?[\d.-]+ [\d.-]+C/g) || []).length > 10 || /C[\d.-]/.test(sp), 'splashes are soft hand-drawn curves');
  assert.ok(/stroke-dasharray/.test(sp) && /fill="#ffffff"/.test(sp) && /<ellipse/.test(sp), 'foam, broken rings and flicked drops');
}
assert.ok(/stroke-opacity="0?\.42" stroke-width="1\.1" stroke-linejoin="round"/.test(life), 'pigment pools darker at the edge of each wash');
assert.ok(/fill="#ffffff" fill-opacity="0?\.2/.test(life), 'paper-white glazes where the light falls');
assert.ok(/stroke-dasharray="22 4 9 3"/.test(life), 'a loose broken pen line');
assert.ok(/calcMode="spline" keySplines="\.45 0 \.55 1/.test(life), 'movement eases like a living thing');

// ---- People move like people
assert.equal(groups(life, 'life-cast').length, groups(life, 'life-person').length, 'each person throws a soft shadow');
assert.ok(/rotate="0"/.test(groups(life, 'life-cast')[0]) && /rotate\(50\)/.test(groups(life, 'life-cast')[0]), 'the shadow falls the same way as the painting’s shadows, whichever way they walk');
assert.ok(/<use href="#[^"]+P0b"\/>/.test(person) && /<use href="#[^"]+P0h"\/>/.test(person), 'the body and head are painted once and reused in every pose');
assert.ok((person.match(/attributeName="d"/g) || []).length >= 16, 'arms and legs swing and step');
assert.ok(/<g id="[^"]+P0b">/.test(life) && /<g id="[^"]+P0h">/.test(life), 'figures are kept in the layer’s defs');
const ids = [...life.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'every id in the layer is unique');
for (const u of life.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(u[1]), 'reused part #' + u[1] + ' exists');

// ---- Timings are valid everywhere (the browser ignores a bad animation)
for (const d of [life, nat, L({ people: 'family', dog: 'dalmatian' }), L({ people: 'older', dog: 'beagle' }, { setting: 'indoor' })]) {
  assert.ok(clean(d), 'clean');
  for (const m of d.matchAll(/<animate(?:Transform)? ([^>]*)\/>/g)) {
    const a = m[1], kt = (a.match(/keyTimes="([^"]+)"/) || [])[1], vals = (a.match(/values="([^"]+)"/) || [])[1], ks = (a.match(/keySplines="([^"]+)"/) || [])[1];
    if (!kt || !vals) continue;
    const k = kt.split(';').map(Number), v = vals.split(';');
    assert.equal(k.length, v.length, 'keyTimes match values');
    assert.ok(k[0] === 0 && (/calcMode="discrete"/.test(a) || k[k.length - 1] === 1) && k.every((x, i) => !i || x >= k[i - 1]), 'keyTimes run 0 to 1');
    if (ks) assert.equal(ks.split(';').length, k.length - 1, 'one easing per step');
  }
}
assert.ok(L({ people: 'couple' }).length < 140 * 1024, 'the usual scene stays light');
assert.ok(L({ people: 'family', dog: 'dalmatian' }).length < 200 * 1024, 'the busiest scene stays reasonable');

console.log('PASS v1.155 watercolour life: real sizes, soft shadows, lifelike movement, watercolour splashes, ' + (keys.length - 1) + ' dog breeds with pictures; saved scenes unchanged');
