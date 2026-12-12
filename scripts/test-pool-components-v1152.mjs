// v1.152: every pool component with its own watercolour drawing (the same on its button, its marker on the pool plan
// and in the customer's painting); pool finishes (liners, tiles, renders) that set the colour of the water; and natural
// pools: zones with the design figures, plants grouped by where they grow, plants never to use, and natural pool parts.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = f => fs.readFileSync(f, 'utf8');
const box = {}; vm.runInNewContext(read('public/quote-pool-sketch.js'), { globalThis: box, window: box });
const S = box.PoolShedPoolSketch;
const ws = read('public/quote-studio-workspace.js');
const clean = svg => !/NaN|undefined|Infinity/.test(svg);

// ---- Components
const types = S.components.map(c => c.type);
for (const t of ['skimmer', 'return', 'drain', 'floorinlet', 'vacuum', 'light', 'jet', 'swimjet', 'bubbler', 'topup', 'overflow', 'steps', 'ladder', 'rail', 'bench', 'ledge', 'waterfall', 'deckjet', 'diveboard', 'slide', 'cover', 'roller', 'alarm', 'shower', 'balance', 'cleaner'])
  assert.ok(types.includes(t), 'component listed: ' + t);
for (const t of ['skimmer', 'return', 'light', 'steps', 'cover', 'drain', 'topup', 'jet']) assert.ok(types.includes(t), 'every type already used on saved quotes is kept: ' + t);
assert.equal(new Set(types).size, types.length, 'no component listed twice');
for (const c of S.components) {
  assert.ok(S.componentGroups[c.group], c.type + ' is in a group');
  assert.ok(['wall', 'floor', 'deck'].includes(c.kind) && c.m > 0, c.type + ' knows where it sits and its size');
  const pic = S.componentPicture(c.type);
  assert.ok(pic.startsWith('<svg class="pc-comp-picture"') && pic.length > 200 && clean(pic), c.type + ' has its own picture');
  assert.ok(S.componentMark(c.type).length > 40, c.type + ' has a plan marker');
}
assert.equal(S.componentPicture('spaceship'), '', 'unknown types draw nothing');
// The button picture and the plan marker use the very drawing the painting uses.
const layout = { shape: 'rectangle', length: 10, width: 5, components: S.components.map((c, i) => ({ id: 'c' + i, type: c.type, x: 150 + (i % 9) * 60, y: i < 9 ? 95 : i < 18 ? 235 : 375 })) };
const all = S.draw({ layout, choices: [], quoteId: 'Q1', customer: 'Sample' });
assert.ok(clean(all.svg), 'every component paints cleanly');
for (const c of S.components.filter(c => c.group !== 'natural')) assert.ok(all.legend.some(l => l.key === 'comp-' + c.type), 'painted and in the key: ' + c.type);
for (const [t, pen] of [['ladder', 'M-7 -8 V22 M7 -8 V22'], ['skimmer', 'M-10 0 V-3 H10 V0'], ['waterfall', 'M-12 0 V5 M-6 0 V6']]) assert.ok(S.componentMark(t).includes(pen) && S.componentPicture(t).includes(pen) && all.svg.includes(pen), 'the ' + t + ' in the painting is the ' + t + ' on its button and plan marker');
// Wall parts are turned to face the water: a skimmer on the bottom wall is rotated half a turn.
const bottom = S.draw({ layout: { shape: 'rectangle', length: 10, width: 5, components: [{ type: 'skimmer', x: 400, y: 380 }] }, choices: [] }).svg;
assert.ok(/data-sketch-key="comp-skimmer"[^>]*>|<g transform="translate\([\d.]+ [\d.]+\) rotate\((180|-180)\)/.test(bottom) && /rotate\((180|-180)\)/.test(bottom), 'a skimmer on the far wall faces the water');
// A placed part stands for the matching choice: two lights placed and "White LED lights" chosen gives one key entry
// named after the choice, drawn where they were placed (not at the default spots).
const lit = S.draw({ layout: { shape: 'rectangle', length: 10, width: 4, components: [{ type: 'light', x: 200, y: 95 }, { type: 'light', x: 500, y: 95 }] }, choices: ['White LED lights'] });
assert.equal(lit.legend.filter(l => /LED/.test(l.label)).length, 1, 'the choice is listed once');
assert.ok(lit.legend.some(l => l.key === 'lights-white' && l.label === 'White LED lights') && !lit.legend.some(l => l.key === 'comp-light'), 'placed lights carry the choice');
assert.ok(lit.svg.includes('data-sketch-key="lights-white-x"'), 'the second placed light is painted too');
const steps = S.draw({ layout: { shape: 'rectangle', length: 10, width: 4, components: [{ type: 'steps', x: 600, y: 95 }] }, choices: ['Corner steps'] });
assert.equal(steps.legend.filter(l => /steps/i.test(l.label)).length, 1, 'placed steps replace the default corner steps');
// Old saved quotes with the original eight types still paint, and the key still lists a part placed twice once.
const old = S.draw({ layout: { shape: 'rectangle', length: 10, width: 4, components: [{ type: 'skimmer', x: 300, y: 95 }, { type: 'skimmer', x: 400, y: 95 }, { type: 'jet', x: 640, y: 200 }, { type: 'nonsense', x: 1, y: 1 }] }, choices: [] });
assert.equal(old.legend.filter(l => l.key === 'comp-skimmer').length, 1);
assert.ok(old.svg.includes('data-sketch-key="comp-skimmer-x"') && clean(old.svg));
// Odd positions never break the painting.
for (const bad of [{ type: 'ladder', x: 'a', y: null }, { type: 'slide', x: 1e9, y: -1e9 }, { type: 'drain', x: -50, y: 9999 }, null]) assert.ok(clean(S.draw({ layout: { length: 8, width: 4, components: [bad] }, choices: [] }).svg), 'odd position: ' + JSON.stringify(bad));
// The editor: grouped list with pictures, plan markers with the drawing, new parts start where they belong.
assert.ok(/function componentPalette\(l\)/.test(ws) && /S\.componentPicture\(c\.type,\{size:30\}\)/.test(ws), 'each button shows its picture');
assert.ok(/S\.componentMark\(c\.type\)/.test(ws) && /data-qs-drag="comp"/.test(ws), 'the plan marker shows the drawing and can be dragged');
assert.ok(/def\.kind==='floor'\?\{x:260/.test(ws) && /y:90\}/.test(ws), 'wall parts start on the pool wall, floor parts in the water, the rest on the paving');
assert.ok(/'skimmer','SK'|skimmer:'SK'/.test(ws), 'the old letter markers remain as a fallback');
assert.ok(/componentLabel\(c\.type\)/.test(ws), 'placed parts are listed by name, not code');

// ---- Finishes
const fids = S.finishes.map(f => f.id);
for (const id of ['liner-blue', 'liner-sand', 'liner-grey', 'liner-black', 'liner-mosaic', 'tile-blue', 'tile-turquoise', 'tile-white', 'tile-grey', 'tile-black', 'render-white', 'render-blue', 'render-grey', 'liner-epdm']) assert.ok(fids.includes(id), 'finish: ' + id);
for (const f of S.finishes) { assert.ok(/^#[0-9a-f]{6}$/.test(f.water[0]) && /^#[0-9a-f]{6}$/.test(f.water[1]), f.id + ' has its water colours'); assert.ok(S.finishPicture(f.id).includes(f.water[1]), f.id + ' swatch uses its water colour'); }
const sand = S.draw({ layout: { length: 10, width: 4, finish: 'liner-sand' }, choices: ['Full mosaic tiles'] });
assert.ok(sand.svg.includes(S.finishes.find(f => f.id === 'liner-sand').water[1]) && sand.finishId === 'liner-sand' && sand.finish === 'liner', 'the chosen finish wins over the choices and colours the water');
assert.ok(/SAND LINER/.test(sand.svg) && /sand liner/.test(sand.svg), 'named under the painting and for screen readers');
const tiles = S.draw({ layout: { length: 10, width: 4, finish: 'tile-grey' }, choices: [] });
assert.ok(tiles.finish === 'mosaic' && /stroke-opacity="\.16"/.test(tiles.svg), 'tiles draw a tile grid');
const none = S.draw({ layout: { length: 10, width: 4 }, choices: ['Full mosaic tiles'] });
assert.ok(none.finish === 'mosaic' && none.finishId === '', 'without a chosen finish it follows the choices as before');
assert.ok(S.draw({ layout: { length: 10, width: 4, finish: 'nonsense' }, choices: [] }).finishId === '', 'an unknown finish is ignored');
assert.notEqual(S.draw({ layout: { length: 10, width: 4, finish: 'liner-sand' }, choices: [], seed: 'x' }).svg.match(/id="(pcSk\d+)Water"/)[1], S.draw({ layout: { length: 10, width: 4, finish: 'tile-blue' }, choices: [], seed: 'x' }).svg.match(/id="(pcSk\d+)Water"/)[1], 'two finishes on one page keep their own water');
assert.ok(/function finishPalette\(l\)/.test(ws) && /data-qs-finish=""/.test(ws) && /qt\.poolLayout\.finish=id/.test(ws) && /delete qt\.poolLayout\.finish/.test(ws), 'finish picker sets or clears the finish');

// ---- Natural pools
assert.equal(S.natural({ length: 10, width: 4 }), null, 'an ordinary pool has no natural zones');
const plants = S.naturalPlants, pids = plants.map(p => p.id);
assert.ok(plants.length >= 30 && new Set(pids).size === pids.length, 'a full plant list, each once');
for (const z of Object.keys(S.naturalZones)) assert.ok(plants.filter(p => p.zone === z).length >= 3, 'plants for zone: ' + z);
for (const p of plants) { assert.ok(p.name && p.latin && p.depth && p.note && p.habit, p.id + ' is described'); assert.ok(S.plantPicture(p.id).startsWith('<svg class="pc-plant-picture"') && clean(S.plantPicture(p.id)), p.id + ' has its own picture'); }
for (const [id, latin] of [['marsh-marigold', 'Caltha palustris'], ['forget-me-not', 'Myosotis scorpioides'], ['hornwort', 'Ceratophyllum demersum'], ['frogbit', 'Hydrocharis morsus-ranae'], ['yellow-flag', 'Iris pseudacorus'], ['meadowsweet', 'Filipendula ulmaria']]) assert.equal(plants.find(p => p.id === id).latin, latin, 'Latin name: ' + id);
assert.ok(plants.find(p => p.id === 'hornwort').native && !plants.find(p => p.id === 'pickerel-weed').native, 'UK native status is shown');
// Nothing on the avoid list is offered, and the avoid list includes the plants banned from sale in England in 2014.
const avoid = S.naturalAvoid.map(a => a.latin);
for (const l of ['Hydrocotyle ranunculoides', 'Myriophyllum aquaticum', 'Crassula helmsii', 'Azolla filiculoides', 'Ludwigia grandiflora', 'Typha', 'Phragmites australis']) assert.ok(avoid.includes(l), 'never used: ' + l);
for (const p of plants) assert.ok(!avoid.some(a => p.latin.startsWith(a)), p.id + ' is not on the avoid list');
const G = S.naturalGuide;
assert.deepEqual([G.marginalMin, G.lilyMin, G.swim[0], G.swim[1], G.lapDepth], [25, 10, 35, 65, 1.8], 'design figures from the helpsheet');
// Zones are kept within sensible limits.
const n1 = S.natural({ kind: 'natural', natural: { side: 'sideways', planted: 500, lily: 'x', plants: [{ id: 'hornwort', qty: 'lots' }, { id: 'typha' }, null] } });
assert.deepEqual([n1.side, n1.planted, n1.lily, n1.plants.length, n1.plants[0].qty], ['left', 70, 10, 1, null], 'odd zone values are held in range and unknown plants dropped');
// The painting
const nat = { kind: 'natural', shape: 'rectangle', length: 12, width: 6, deepDepth: 1.8, natural: { side: 'left', planted: 32, lily: 15, plants: ['marsh-marigold', 'forget-me-not', 'yellow-flag', 'water-mint', 'flowering-rush', 'pickerel-weed', 'hardy-lily', 'white-lily', 'hornwort', 'frogbit', 'meadowsweet', 'ragged-robin', 'purple-loosestrife'].map(id => ({ id })) }, components: [{ type: 'gravelskimmer', x: 600, y: 235 }] };
const np = S.draw({ layout: nat, choices: [], quoteId: 'Q1', customer: 'Sample' });
assert.ok(clean(np.svg), 'natural pool paints cleanly');
assert.ok(np.finishId === 'liner-epdm' && /Your natural pool/.test(np.svg) && /natural pool with a planted zone/.test(np.svg), 'black EPDM liner, titled and described as a natural pool');
assert.ok(np.legend.some(l => l.key === 'natural-planted' && /0 to 10 cm of water over gravel · 23 m²/.test(l.label)), 'planted zone with its area');
assert.ok(np.legend.some(l => l.key === 'natural-lily' && /40 to 80 cm/.test(l.label)) && np.legend.some(l => l.key === 'natural-swim' && /1\.8 m deep/.test(l.label)), 'lily and swim zones');
for (const p of nat.natural.plants) assert.ok(np.legend.some(l => l.key === 'plant-' + p.id), 'every chosen plant is painted and numbered: ' + p.id);
assert.ok(np.svg.includes('data-sketch-plant="meadowsweet"'), 'moist-edge plants are painted beside the pool');
// Corner steps open onto the swim zone, not through the planting.
const withSteps = S.draw({ layout: nat, choices: ['Corner steps'] });
const stepAt = withSteps.legend.find(l => l.key === 'steps-corner');
assert.ok(stepAt && withSteps.svg.match(/data-sketch-key="steps-corner"/), 'steps painted');
const stepsG = withSteps.svg.slice(withSteps.svg.indexOf('data-sketch-key="steps-corner"'));
const cxs = [...stepsG.slice(0, 900).matchAll(/<circle cx="([\d.]+)"/g)].map(m => Number(m[1]));
assert.ok(cxs.length && cxs[0] > 500 && S.draw({ layout: { length: 12, width: 6 }, choices: ['Corner steps'] }).svg.includes('<circle cx="320" cy="520"'), 'steps are past the planted end (x ' + cxs[0] + ')');
assert.ok(/natural pools are lined/i.test(ws) && /F\.group!=='liner'/.test(ws), 'a tiled finish is changed to a liner when the pool becomes natural');
for (const side of ['right', 'top', 'bottom', 'around']) { const d = S.draw({ layout: Object.assign({}, nat, { natural: Object.assign({}, nat.natural, { side }) }), choices: [] }); assert.ok(clean(d.svg) && d.legend.some(l => l.key === 'natural-planted'), 'planted side: ' + side); }
assert.ok(clean(S.draw({ layout: { kind: 'natural', length: 6, width: 3, shape: 'kidney', natural: { planted: 70, lily: 50 } }, choices: [] }).svg), 'a small kidney natural pool with big zones still paints');
assert.ok(np.svg.length < 700 * 1024, 'natural painting stays light (' + Math.round(np.svg.length / 1024) + ' KB)');
// Natural parts are only offered for natural pools.
assert.ok(S.components.filter(c => c.group === 'natural').length >= 8, 'natural pool parts');
assert.ok(/filter\(g=>g!=='natural'\|\|natural\)/.test(ws), 'natural parts are listed only for natural pools');
// The editor
assert.ok(/data-qs-kind="'\+x\[0\]\+'"/.test(ws) && /\['natural','Natural pool'\]/.test(ws), 'pool type switch');
assert.ok(/function naturalView\(qt,l\)/.test(ws) && /(?:'|\))\+siteView\(qt,l\)\+naturalView\(qt,l\)\+surroundView\(qt,l\)\+lifeView\(qt,l\)\+layoutPainting\(qt,l\)\+'/.test(ws), 'natural pool section sits above the painting');
assert.ok(/data-qs-plant="'\+esc\(p\.id\)\+'"/.test(ws) && /data-qs-plant-qty=/.test(ws), 'plants can be added and given a quantity');
assert.ok(/id="qsNaturalForm"/.test(ws) && /#qsNaturalForm'\)\)repaintLayoutFromForm/.test(ws), 'zones repaint as you type');
assert.ok(/The natural pool planting is kept if you switch back/.test(ws) && /else delete qt\.poolLayout\.kind/.test(ws), 'switching back keeps the planting');
assert.ok(/does not use chlorine or salt/.test(ws), 'warns when the choices include chlorine or salt');
assert.ok(/Plants we never use in a natural pool/.test(ws) && /Sources: Devon Pond Plants/.test(ws), 'shows the plants to avoid and the sources');

// ---- Styles: tokens only, text at least 12px
const css = read('public/assets/css/system/59-quote-studio.css');
const blk = css.slice(css.indexOf('/* v1.152 Every pool component'));
assert.ok(blk.includes('/* v1.152 Natural pools'), 'styles present');
assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(blk), 'no fixed colours in the new styles');
for (const m of blk.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 12, 'text at least 12px');
assert.ok(read('public/assets/css/app.css').includes('.qs-plant-card'), 'app styles rebuilt');
console.log('PASS v1.152 pool components, finishes and natural pools: drawings shared by buttons, plan and painting; finishes colour the water; natural zones, plants and parts');
