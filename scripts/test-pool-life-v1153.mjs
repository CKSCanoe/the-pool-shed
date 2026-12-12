// v1.153: coping and paving chosen by material, colour and pattern; indoor pools painted as a pool hall; and life in the
// painting: people, a dog, wildlife and each part working, on a layer laid exactly over the painting, with How it works
// and Evening. Saved quotes that use none of this paint exactly as before.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = f => fs.readFileSync(f, 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
const S = box.PoolShedPoolSketch, Lf = box.PoolShedPoolLife;
const ws = read('public/quote-studio-workspace.js'), portal = read('public/quote-customer-portal.js');
const clean = svg => !/NaN|undefined|Infinity/.test(svg);
const base = { shape: 'rectangle', length: 10, width: 5 };
const choices = ['White LED lights', 'Corner steps', 'Air source heat pump', 'Floating insulated cover with roller', 'Robot cleaner'];

// ---- Coping and paving
assert.ok(S.copingTypes.length >= 8 && S.pavingTypes.length >= 12, 'materials offered');
for (const t of S.copingTypes.concat(S.pavingTypes)) { assert.ok(t.colours.length && t.colours.every(c => S.surfaceColours[c]), t.id + ' colours exist'); }
for (const t of S.pavingTypes) for (const p of t.patterns) assert.ok(S.pavingPatterns[p], t.id + ' pattern ' + p);
for (const t of S.copingTypes) for (const c of t.colours) assert.ok(clean(S.surfacePicture('coping', t.id, c, '')) && S.surfacePicture('coping', t.id, c, '').includes(S.surfaceColours[c][1]), 'coping swatch ' + t.id + ' ' + c);
for (const t of S.pavingTypes) for (const p of t.patterns) assert.ok(clean(S.surfacePicture('paving', t.id, t.colours[0], p)), 'paving swatch ' + t.id + ' ' + p);
assert.equal(S.surround({}), null, 'nothing chosen');
assert.equal(S.surround({ surround: { coping: { type: 'marble' } } }), null, 'unknown material ignored');
const odd = S.surround({ surround: { coping: { type: 'brick', colour: 'pink' }, paving: { type: 'block', colour: 'gold', pattern: 'zigzag' } } });
assert.deepEqual([odd.coping.colour, odd.paving.colour, odd.paving.pattern], ['red', 'brindle', 'herringbone'], 'odd colours and patterns fall back to the usual one');
const sur = { coping: { type: 'porcelain', colour: 'anthracite' }, paving: { type: 'sandstone', colour: 'kandla', pattern: 'random' } };
const dS = S.draw({ layout: Object.assign({}, base, { surround: sur }), choices, seed: 'A' });
assert.ok(clean(dS.svg) && dS.svg.includes('#6b6a68') && dS.svg.includes('#c5c1b6'), 'coping and paving colours painted');
assert.ok(dS.legend.some(l => l.label === 'Coping: Porcelain bullnose, anthracite') && dS.legend.some(l => l.label === 'Paving: Indian sandstone, kandla grey, random sizes'), 'listed in the key');
assert.ok(/porcelain bullnose, anthracite coping/.test(dS.svg) && dS.surround.paving === 'Indian sandstone, kandla grey, random sizes', 'described for screen readers');
assert.ok(dS.svg.includes('class="pc-sketch-coping-joints"') && dS.svg.includes('PaveM'), 'coping joints, paving joints kept off the pool');
const block = S.draw({ layout: Object.assign({}, base, { surround: { paving: { type: 'block', colour: 'charcoal', pattern: 'herringbone' } } }), choices: [] });
assert.ok(/<pattern id="pcSk\d+Pave"/.test(block.svg) && block.svg.length < 600 * 1024, 'small units drawn as a light repeating pattern');
const lawn = S.draw({ layout: Object.assign({}, base, { surround: { paving: { type: 'lawn' } } }), choices: [] });
assert.ok(lawn.legend.some(l => l.label === 'Lawn to the coping'), 'lawn to the coping');
for (const t of S.pavingTypes) for (const p of t.patterns) { const d = S.draw({ layout: Object.assign({}, base, { shape: 'kidney', surround: { paving: { type: t.id, colour: t.colours[t.colours.length - 1], pattern: p }, coping: { type: S.copingTypes[S.pavingTypes.indexOf(t) % S.copingTypes.length].id } } }), choices: [] }); assert.ok(clean(d.svg) && d.svg.length < 700 * 1024, t.id + ' ' + p + ' paints cleanly (' + Math.round(d.svg.length / 1024) + ' KB)'); }

// ---- Indoor
const ind = S.draw({ layout: Object.assign({}, base, { setting: 'indoor' }), choices, seed: 'B' });
assert.ok(ind.indoor && /Your indoor pool/.test(ind.svg) && /indoor pool in a glazed pool hall/.test(ind.svg) && ind.svg.includes('pc-sketch-hall-roof'), 'indoor pool painted as a pool hall');
assert.ok(ind.svg.includes('#dcdad4') && !ind.legend.some(l => /^Floor/.test(l.label)), 'starts with light grey porcelain tiles, not listed until chosen');
const indF = S.draw({ layout: Object.assign({}, base, { setting: 'indoor', surround: { paving: { type: 'travertine', colour: 'walnut' } } }), choices: [] });
assert.ok(indF.legend.some(l => l.label === 'Floor: Travertine, walnut, random sizes'), 'an indoor floor is called a floor');
const natIn = S.draw({ layout: { kind: 'natural', setting: 'indoor', length: 12, width: 6 }, choices: [] });
assert.ok(!natIn.indoor && /Your natural pool/.test(natIn.svg), 'natural pools stay outdoor');

// ---- Saved quotes are unchanged
const plain = S.draw({ layout: base, choices, seed: 'C' }).svg;
assert.equal(S.draw({ layout: Object.assign({}, base, { scene: { people: 'family', dog: 'golden' } }), choices, seed: 'C' }).svg, plain, 'life choices never change the painting itself');
assert.ok(plain.includes('data-sketch-key="cleaner"><rect'), 'without the moving layer the robot cleaner is still painted');
assert.equal(S.draw({ layout: base, choices, seed: 'C' }).life, '', 'no moving layer unless asked for');

// ---- Life
assert.deepEqual(JSON.parse(JSON.stringify(Lf.scene({}))), { on: true, people: 'couple', skin: 'mixed', dog: '', wildlife: true, working: true, music: 'calm' }, 'defaults');
assert.deepEqual(JSON.parse(JSON.stringify(Lf.scene({ scene: { people: '<b>', skin: 'blue', dog: 'cat', on: 0, wildlife: false } }))), { on: true, people: 'couple', skin: 'mixed', dog: '', wildlife: false, working: true, music: 'calm' }, 'odd choices fall back safely');
const L = (layout, ch) => S.draw({ layout: Object.assign({}, base, layout), choices: ch || choices, seed: 'Q-life', life: true });
const d0 = L({});
assert.ok(d0.life.startsWith('<svg class="pc-life"') && d0.life.includes('viewBox="' + d0.svg.match(/viewBox="([^"]+)"/)[1] + '"'), 'the layer shares the painting’s viewBox');
assert.ok(clean(d0.life) && d0.life.length < 140 * 1024, 'clean and light (' + Math.round(d0.life.length / 1024) + ' KB)');
assert.ok(/aria-hidden="true"/.test(d0.life), 'decorative: hidden from screen readers');
assert.ok(!d0.svg.includes('data-sketch-key="cleaner"><rect') && d0.life.includes('class="life-cleaner"'), 'the robot cleaner moves instead');
const count = (svg, re) => (svg.match(re) || []).length;
for (const [p, n, kids] of [['none', 0, 0], ['woman', 1, 0], ['man', 1, 0], ['couple', 2, 0], ['two-women', 2, 0], ['two-men', 2, 0], ['family', 4, 2], ['older', 2, 0]]) {
  const d = L({ scene: { people: p } });
  assert.equal(count(d.life, /class="life-person"/g), n, p + ' people');
  assert.equal(count(d.life, /data-life-who="child"/g), kids, p + ' children');
}
assert.equal(count(L({ scene: { people: 'two-women' } }).life, /data-life-who="woman"/g), 2, 'two women');
assert.equal(count(L({ scene: { people: 'two-men' } }).life, /data-life-who="man"/g), 2, 'two men');
for (const k of Object.keys(Lf.skins)) assert.ok(L({ scene: { people: 'woman', skin: k } }).life.includes(Lf.skins[k][1]), 'skin tone ' + k);
for (const [dg] of Lf.dogs.filter(x => x[0])) assert.ok(L({ scene: { dog: dg } }).life.includes('data-life-dog="' + dg + '"'), 'dog ' + dg);
assert.ok(!L({}).life.includes('life-dog'), 'no dog unless chosen');
assert.ok(count(d0.life, /class="life-bird"/g) === 3 && d0.life.includes('life-butterfly') && d0.life.includes('life-robin'), 'garden wildlife outdoors');
assert.ok(!L({ scene: { wildlife: false } }).life.includes('life-bird'), 'wildlife can be switched off');
const dI = L({ setting: 'indoor' });
assert.ok(!dI.life.includes('life-bird') && !dI.life.includes('life-butterfly'), 'no wildlife indoors');
const nat = { kind: 'natural', length: 12, width: 6, natural: { side: 'left', planted: 32, lily: 15, plants: ['hardy-lily', 'white-lily', 'hornwort', 'meadowsweet', 'marsh-marigold'].map(id => ({ id })) } };
const dN = S.draw({ layout: nat, choices: [], seed: 'N', life: true });
assert.ok(clean(dN.life) && count(dN.life, /class="life-duck"/g) === 2 && count(dN.life, /class="life-dragonfly"/g) === 3 && dN.life.includes('life-frog') && dN.life.includes('life-kingfisher') && dN.life.includes('life-bee'), 'natural pool wildlife: ducks, dragonflies, a frog, a kingfisher, bees');
const dNtext = dN.life.replace(/<\/text><text[^>]*>/g, ' '); // long captions wrap onto two lines (v1.156)
assert.ok(/Water drifts gently from the swim zone into the planted gravel/.test(dNtext) && /no chlorine, no salt/.test(dNtext), 'how a natural pool cleans itself');
// Components working
const comps = L({ components: [{ type: 'skimmer', x: 560, y: 90 }, { type: 'return', x: 250, y: 380 }, { type: 'jet', x: 640, y: 200 }, { type: 'waterfall', x: 330, y: 90 }, { type: 'deckjet', x: 450, y: 90 }, { type: 'bubbler', x: 400, y: 250 }, { type: 'swimjet', x: 670, y: 235 }] }, ['Air source heat pump', 'Sand filter']);
for (const t of ['skimmer', 'return', 'jet', 'waterfall', 'deckjet', 'bubbler', 'swimjet', 'heatpump']) assert.ok(comps.life.includes('data-life-comp="' + t + '"'), t + ' shown working');
assert.ok(!L({ scene: { working: false }, components: [{ type: 'skimmer', x: 560, y: 90 }] }).life.includes('data-life-comp'), 'part animations can be switched off');
// How it works and Evening
const compsText = comps.life.replace(/<\/text><text[^>]*>/g, ' '); // v1.156: captions name the parts placed and wrap onto two lines
assert.ok(/class="life-works" display="none"/.test(comps.life) && /(Skimmers and the main drain draw the water out|The skimmer draws the water off the surface)/.test(compsText) && /The heat pump warms it/.test(compsText) && /Return inlets send it back clean and warm/.test(compsText), 'how it works, step by step');
assert.ok(/The cover rolls out/.test(d0.life), 'the cover is shown rolling out');
assert.ok(/data-life-evening="yes"/.test(d0.life) && /class="life-dusk" display="none"/.test(d0.life), 'evening is ready when there are lights');
assert.ok(/data-life-evening="no"/.test(S.draw({ layout: base, choices: [], seed: 'x', life: true }).life), 'no evening without lights');
assert.ok(!S.draw({ layout: Object.assign({}, base, { scene: { on: false } }), choices, life: true }).life, 'a still painting has no layer');
// Timing is well formed: keyTimes rise from 0 to 1 and match the keyPoints.
for (const d of [d0, dN, dI, comps, L({ scene: { people: 'family', dog: 'spaniel' } })]) for (const m of d.life.matchAll(/<animateMotion([^>]*)>/g)) { const kt = (m[1].match(/keyTimes="([^"]+)"/) || [])[1], kp = (m[1].match(/keyPoints="([^"]+)"/) || [])[1]; if (!kt) continue; const a = kt.split(';').map(Number), b = kp.split(';').map(Number); assert.equal(a.length, b.length, 'keyTimes match keyPoints'); assert.equal(a[0], 0); assert.equal(a[a.length - 1], 1); for (let i = 1; i < a.length; i++) assert.ok(a[i] > a[i - 1], 'keyTimes rise'); assert.ok(b.every(v => v >= 0 && v <= 1), 'keyPoints within the path'); }
for (const m of d0.life.matchAll(/<animate [^>]*keyTimes="([^"]+)"[^>]*values="([^"]+)"|<animate [^>]*values="([^"]+)"[^>]*keyTimes="([^"]+)"/g)) { const kt = (m[1] || m[4]).split(';').map(Number), vals = (m[2] || m[3]).split(';'); assert.equal(kt.length, vals.length, 'keyTimes match values'); for (let i = 1; i < kt.length; i++) assert.ok(kt[i] >= kt[i - 1], 'keyTimes in order'); }
// Controls
assert.equal(Lf.controls(''), '', 'no buttons without a layer');
assert.ok(/data-life-action="play"/.test(Lf.controls(d0.life)) && /data-life-action="works"/.test(Lf.controls(d0.life)) && /data-life-action="evening"/.test(Lf.controls(d0.life)), 'Pause, How it works, Evening');
const lifeSrc = read('public/quote-pool-life.js');
assert.ok(/prefers-reduced-motion: reduce/.test(lifeSrc) && /IntersectionObserver/.test(lifeSrc) && /pauseAnimations/.test(lifeSrc), 'still for reduced motion, paused off screen');

// ---- Quote Studio and the customer page
assert.ok(/function settingButtons\(l\)/.test(ws) && /data-qs-setting="'\+x\[0\]\+'"/.test(ws) && /Natural pools are outdoor/.test(ws), 'indoor or outdoor toggle');
assert.ok(/function surroundView\(qt,l\)/.test(ws) && /data-qs-surface-type/.test(ws) && /data-qs-surface-colour/.test(ws) && /data-qs-surface-pattern/.test(ws) && /data-qs-surface-clear/.test(ws), 'coping and paving choices');
assert.ok(/function lifeView\(qt,l\)/.test(ws) && /data-qs-scene="'\+key\+'"/.test(ws) && /\^\(on\|people\|skin\|dog\|wildlife\|working(\|music)?\)\$/.test(ws), 'life choices, only known keys saved');
assert.ok(/life:true\}\),Lf=global\.PoolShedPoolLife/.test(ws) && /data-life-id="editor-/.test(ws), 'Quote Studio painting comes to life');
assert.ok(/life:true\}\),Lf=window\.PoolShedPoolLife/.test(portal) && /data-life-id="customer"/.test(portal) && /Bring your pool to life/.test(portal), 'customer page painting comes to life');
for (const f of ['public/index.html', 'public/proposal.html']) assert.ok(read(f).indexOf('quote-pool-life.js') > 0 && read(f).indexOf('quote-pool-life.js') < read(f).indexOf('quote-pool-sketch.js'), f + ' loads the life layer');
assert.ok(/"\.\/quote-pool-life\.js\?v=/.test(read('public/service-worker.js')), 'works offline');
// ---- Styles: tokens only, text at least 12px
const css = read('public/assets/css/system/59-quote-studio.css'), blk = css.slice(css.indexOf('/* v1.153'));
const pcss = read('public/quote-customer-portal.css'), pblk = pcss.slice(pcss.indexOf('/* v1.153'));
for (const b of [blk, pblk]) { assert.ok(b.length > 200, 'styles present'); assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(b), 'no fixed colours'); for (const m of b.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 12, 'text at least 12px'); }
assert.ok(/\.pc-life-stage > svg\.pc-life \{ position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none/.test(pblk), 'the layer sits exactly over the painting and never blocks clicks');
console.log('PASS v1.153 life in the painting, indoor pools, coping and paving: people, dog, wildlife and parts working; saved quotes unchanged');

// ---- Nobody walks through a flower bed, tree or building
{
  let cap = null; const real = box.PoolShedPoolLife; box.PoolShedPoolLife = Object.assign({}, real, { build: g => { cap = g; return real.build(g); } });
  const site = { w: 20, d: 14, px: 5, py: 4, surround: 2.5, items: [{ id: 't', type: 'tree', x: 2, y: 2, w: 2.5, h: 2.5 }, { id: 'b', type: 'bed', x: 9, y: 9.4, w: 4, h: 1.2 }, { id: 's', type: 'shed', x: 16, y: 1, w: 2.5, h: 2 }] };
  for (const [name, layout] of [['default garden', { shape: 'rectangle', length: 10, width: 4 }], ['kidney', { shape: 'kidney', length: 9, width: 4.5 }], ['customer’s garden', { shape: 'rectangle', length: 10, width: 4, site }]]) for (const seed of ['Q-2026-0001', 'Q-7', 'abc']) {
    const d = S.draw({ layout: Object.assign({ scene: { people: 'family', dog: 'golden' } }, layout), choices: ['White LED lights', 'Corner steps'], seed, life: true });
    assert.ok(cap && cap.avoid.length >= 2, name + ': beds and garden items passed to the life layer');
    const walks = [...d.life.matchAll(/<g class="life-(?:dog|person)"[^>]*><animateMotion[^>]*><mpath href="#([^"]+)"/g)].map(m => d.life.match(new RegExp('<path id="' + m[1] + '" d="M([^"]+)"'))[1].split('L').map(p => p.split(' ').map(Number)));
    assert.ok(walks.length >= 5, name + ': routes found');
    for (const pts of walks) for (const [x, y] of pts) for (const o of cap.avoid) { const dx = (x - o.x) / o.rx, dy = (y - o.y) / o.ry; assert.ok(dx * dx + dy * dy >= 1, name + ' ' + seed + ': a route crosses a bed, tree or building at ' + x + ',' + y); }
  }
  box.PoolShedPoolLife = real;
}
console.log('PASS v1.153 routes keep off flower beds, trees and buildings');
