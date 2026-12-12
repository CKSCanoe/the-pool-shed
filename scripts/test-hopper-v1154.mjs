// v1.154: the hopper is drawn where it really is, on the Quote Studio plan and in the customer's painting, from one
// shared model: which wall the deep end is at, the slope down to the deep floor, the deep floor's size and position, the
// long slope and the flat shallow floor. A liner maker's figures come out exactly; a survey's shallow floor and slope
// lengths are kept; it can be moved, sized and turned to any wall. Other shapes are untouched.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = f => fs.readFileSync(f, 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
const S = box.PoolShedPoolSketch;
const ws = read('public/quote-studio-workspace.js');
const near = (a, b, t = .011) => Math.abs(a - b) <= t;
const ft = x => x * .3048;
const plain = o => JSON.parse(JSON.stringify(o));

// ---- The model
assert.equal(S.hopper({ shape: 'rectangle' }), null, 'only for the hopper shape');
assert.equal(S.hopper({ shape: 'hopper', kind: 'natural' }), null, 'natural pools have no hopper');
assert.deepEqual(plain(S.deepEnds), ['right', 'bottom', 'left', 'top'], 'deep ends, clockwise');
// A liner maker's 24 x 12 ft hopper: 5 ft slope, 4 x 4 ft deep floor, 7 ft long slope, 8 ft shallow floor.
const pf = S.hopper({ shape: 'hopper', length: ft(24), width: ft(12), shallowLength: ft(8), slopeLength: ft(7), hopper: { deepEnd: 'left' } });
assert.ok(near(pf.from, ft(5)) && near(pf.len, ft(4)) && near(pf.wid, ft(4)) && near(pf.shallow, ft(8)) && near(pf.slope, ft(7)) && pf.off === 0 && pf.deepEnd === 'left', 'liner maker’s figures: ' + JSON.stringify(pf));
// A survey's figures are kept: 10 m pool, 4 m shallow floor, 3 m slope; the 3 m left over is the deep-end slope and floor.
const sv = S.hopper({ shape: 'hopper', length: 10, width: 5, shallowLength: 4, slopeLength: 3 });
assert.ok(sv.deepEnd === 'right' && near(sv.shallow, 4) && near(sv.slope, 3) && near(sv.from + sv.len, 3), 'survey figures kept: ' + JSON.stringify(sv));
// Typed figures win, and everything always adds up to the pool.
for (const [L, W, h, sh] of [[10, 4, { from: 2, len: 2, wid: 1.5, off: .5 }, 3], [6, 3, { from: 5, len: 5, wid: 9, off: 9 }, 5], [12, 6, { deepEnd: 'top', from: 1, len: 1, wid: 3 }, 2], [3, 2, {}, 9], [8, 4, { from: -1, len: 0, wid: 0 }, -2]]) {
  const x = S.hopper({ shape: 'hopper', length: L, width: W, shallowLength: sh, hopper: h });
  assert.ok(near(x.from + x.len + x.slope + x.shallow, x.along, .02), 'adds up: ' + JSON.stringify(x));
  assert.ok(x.from >= .3 && x.len >= .5 && x.slope >= .29 && x.shallow >= 0 && x.wid >= .5 && x.wid <= x.across - .49 && Math.abs(x.off) <= (x.across - x.wid) / 2, 'kept inside the pool: ' + JSON.stringify(x));
}
assert.ok(near(S.hopper({ shape: 'hopper', length: 10, width: 4, shallowLength: 3, hopper: { from: 2, len: 2, wid: 1.5, off: .5 } }).off, .5), 'off centre kept');
const tp = S.hopper({ shape: 'hopper', length: 12, width: 6, hopper: { deepEnd: 'top' } });
assert.ok(!tp.horiz && tp.along === 6 && tp.across === 12, 'turned to the top, the profile runs across the width');
// Points: the deep floor sits where the figures say.
const P = S.hopperPoints(pf, 0, 0, 732, 366);
assert.ok(near(P.floor[0][0], 152.4, 1.2) && near(P.floor[2][0], 274.3, 1.2) && near(P.floor[0][1], 122, 1.2) && near(P.floor[2][1], 244, 1.2), 'deep floor placed to scale');
assert.ok(near(P.brk[0][0], 732 - 243.8, 1.2) && P.deep[0][0] === 0, 'shallow floor starts 8 ft from the shallow wall');
const PR = S.hopperPoints(Object.assign({}, pf, { deepEnd: 'right' }), 0, 0, 732, 366), PB = S.hopperPoints(Object.assign({}, tp, { deepEnd: 'bottom' }), 0, 0, 1200, 600);
assert.ok(PR.centre[0] > 366 && P.centre[0] < 366 && PB.centre[1] > 300, 'each deep end puts the floor at its own end');

// ---- The painting
const draw = (h, ch = ['Corner steps', 'White LED lights'], extra = {}) => S.draw(Object.assign({ layout: Object.assign({ shape: 'hopper', length: 10, width: 4.5, shallowLength: 3, slopeLength: 3, hopper: h }, extra), choices: ch, seed: 'Q-hop', customer: 'Sample Garden', quoteId: 'Q-1' }));
const dims = svg => { const t = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(shallow|deep) ([^<]+)<\/text>/g)].map(m => ({ k: m[3], x: +m[1], y: +m[2] })); return { sh: t.find(x => x.k === 'shallow'), dp: t.find(x => x.k === 'deep') }; };
for (const de of S.deepEnds) {
  const d = draw({ deepEnd: de }), m = dims(d.svg);
  assert.ok(d.svg.includes('class="pc-sketch-hopper"') && d.svg.includes('class="pc-sketch-hopper-ink"') && !/NaN|undefined/.test(d.svg), de + ': hopper painted cleanly');
  assert.ok(de === 'right' ? m.dp.x > m.sh.x : de === 'left' ? m.dp.x < m.sh.x : de === 'top' ? m.dp.y < m.sh.y : m.dp.y > m.sh.y, de + ': depth labels at their own ends ' + JSON.stringify(m));
  for (const ch of [['Corner steps'], ['Full-width steps', 'Sun ledge']]) { const s2 = draw({ deepEnd: de }, ch); assert.ok(!/NaN|undefined/.test(s2.svg) && s2.legend.length >= ch.length, de + ' ' + ch.join('+') + ': painted'); }
}
// Corner steps go in the shallow corner, opposite the deep end.
const cornerX = de => { const d = S.draw({ layout: { shape: 'hopper', length: 10, width: 4.5, hopper: { deepEnd: de } }, choices: ['Corner steps'], seed: 's' }); const m = d.svg.match(/data-sketch-key="steps-corner"><circle cx="([\d.]+)" cy="([\d.]+)"/); return m ? [+m[1], +m[2]] : null; };
const cR = cornerX('right'), cL = cornerX('left'), cT = cornerX('top'), cB = cornerX('bottom');
assert.ok(cR && cL && cT && cB, 'corner steps found');
assert.ok(cL[0] > cR[0] + 300, 'deep end on the left: steps move to the right-hand shallow corner');
assert.ok(cB[1] < cT[1] - 100, 'deep end at the bottom: steps move to the top shallow corner');
// The diver walks to the edge beside the deep floor before diving in.
for (const de of ['left', 'right', 'top', 'bottom']) {
  const d = S.draw({ layout: { shape: 'hopper', length: 10, width: 4.5, hopper: { deepEnd: de }, scene: { people: 'man' } }, choices: [], seed: 'd', life: true });
  const fl = [...d.svg.match(/<g class="pc-sketch-hopper">(.*?)<\/g>/)[1].matchAll(/<path d="M([^"]+)Z"/g)].pop()[1].split('L').map(p => p.split(' ').map(Number));
  const fx = fl.reduce((a, p) => a + p[0], 0) / 4, fy = fl.reduce((a, p) => a + p[1], 0) / 4;
  const pid = d.life.match(/<g class="life-person"[^>]*><animateMotion[^>]*><mpath href="#([^"]+)"/)[1], pts = d.life.match(new RegExp('<path id="' + pid + '" d="M([^"]+)"'))[1].split('L').map(p => p.split(' ').map(Number));
  const by = pts.some(p => (de === 'left' || de === 'right') ? Math.abs(p[0] - fx) < 30 && p[1] > fy + 60 : Math.abs(p[1] - fy) < 30 && p[0] > fx + 120);
  assert.ok(by, de + ': the diver stands beside the deep floor');
}
// Other shapes are untouched by any of this; the footer never runs into itself.
const rect = S.draw({ layout: { shape: 'rectangle', length: 10, width: 4.5, hopper: { deepEnd: 'left' } }, choices: ['Corner steps'], seed: 'r' });
assert.ok(!rect.svg.includes('pc-sketch-hopper') && dims(rect.svg).dp.x > dims(rect.svg).sh.x, 'a rectangle keeps shallow on the left, no hopper');
const foot = svg => { const a = svg.match(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="end" font-family="Georgia,serif" font-size="12.5" letter-spacing="1.6">([^<]+)</), b = svg.match(/<text x="([\d.]+)" y="([\d.]+)" font-family="Georgia,serif" font-style="italic" font-size="12.5" fill-opacity=".75">([^<]+)</); return { mainY: +a[2], noteY: +b[2] }; };
const f1 = foot(S.draw({ layout: { shape: 'hopper', length: 10, width: 4.5, finish: 'tile-blue' }, choices: [], customer: 'A Longer Customer Name', quoteId: 'Q-2026-0001' }).svg);
assert.ok(f1.noteY < f1.mainY - 10, 'a long footer moves the small note up a line');
const f2 = foot(S.draw({ layout: { shape: 'rectangle', length: 10, width: 4.5 }, choices: [], customer: 'Sample', quoteId: 'Q-1' }).svg);
assert.equal(f2.noteY, f2.mainY, 'a short footer stays on one line');

// ---- Quote Studio
assert.ok(/function hopperPlan\(l\)/.test(ws) && /data-qs-drag="hopper"/.test(ws) && /data-qs-drag="hopper-size"/.test(ws), 'deep floor and its corner can be dragged');
assert.ok(/data-qs-hopper="turn-left"/.test(ws) && /data-qs-hopper="turn-right"/.test(ws) && /data-qs-hopper="flip"/.test(ws) && /data-qs-hopper="centre"/.test(ws) && /data-qs-hopper="reset"/.test(ws), 'turn, swap ends, centre and standard layout');
assert.ok(/function hopperSection\(l\)/.test(ws) && /function ftIn\(m\)/.test(ws), 'side section in metres and feet');
assert.ok(/'h_deepEnd'/.test(ws) && /'h_from'/.test(ws) && /'h_len'/.test(ws) && /'h_wid'/.test(ws) && /'h_off'/.test(ws), 'figures can be typed');
assert.ok(/kind==='hopper'\|\|d\.kind==='hopper-size'/.test(ws) && /layout_hopper_set/.test(ws), 'moves are saved and audited');
assert.ok(/field\('Length \(m\)','length',l\.length\|\|10,'number','min="1" step="any"'\)/.test(ws) && /field\('Deep depth \(m\)','deepDepth',l\.deepDepth\|\|1\.8,'number','min="0\.5" step="any"'\)/.test(ws), 'sizes such as 7.32 m (24 ft) can be saved');
const vmx = {}; vm.createContext(vmx); const ftIn = new Function('m', ws.match(/function ftIn\(m\)\{([^}]+)\}/)[1]);
assert.equal(ftIn(ft(7)), '7′'); assert.equal(ftIn(1.17), '3′ 10″');
const css = read('public/assets/css/system/59-quote-studio.css'), blk = css.slice(css.indexOf('/* v1.154'));
assert.ok(blk.length > 100 && !/#[0-9a-fA-F]{3,6}\b/.test(blk), 'styles use tokens');
console.log('PASS v1.154 hopper: one model for the plan and the painting; liner maker’s and survey figures; move, size and turn; other shapes untouched');
