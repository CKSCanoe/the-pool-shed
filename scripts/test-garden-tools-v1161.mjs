// v1.161 garden plan tools, checked without a browser: the snapping maths lines a box's edges or centre up with the
// nearest line in reach (and only within reach), the tape and guides are drawn from it, measuring never edits the quote,
// "same size as" is offered for selected items, and snapped positions are kept to the centimetre.
import fs from 'node:fs'; import assert from 'node:assert/strict'; import vm from 'node:vm';
const src = fs.readFileSync(new URL('../public/quote-studio-workspace.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../public/assets/css/system/59-quote-studio.css', import.meta.url), 'utf8');
// pull out the pure helpers and run them
const grab = name => { const i = src.indexOf('function ' + name + '('); assert.ok(i >= 0, name + ' exists'); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const box = {}; vm.createContext(box); vm.runInContext(grab('siteTargets') + grab('siteSnap'), box);
const st = { w: 18, d: 13, px: 4, py: 3, surround: 1.5, items: [{ id: 'a', x: 1, y: 1, w: 2, h: 2, label: 'Shed' }, { id: 'b', x: 10, y: 9, w: 3, h: 1, label: 'Bed' }] };
const T = box.siteTargets({ length: 10, width: 4 }, st, 'b');
assert.ok(T.xs.some(t => t[0] === 4 && t[1] === 'pool') && T.xs.some(t => t[0] === 2 && t[1] === 'Shed centre') && !T.xs.some(t => /Bed/.test(t[1])), 'targets: pool, paving, garden and other items, not the one moving');
let sn = box.siteSnap({ x: 10, y: 9, w: 3, h: 1 }, -5.93, 0, T, .1);
assert.ok(Math.abs(sn.dx + 6) < 1e-9 && sn.gx && sn.gx.at === 4, 'an edge within reach snaps onto the pool edge');
sn = box.siteSnap({ x: 10, y: 9, w: 3, h: 1 }, -5.7, 0, T, .1);
assert.ok(sn.dx === -5.7 && !sn.gx, 'out of reach, nothing snaps');
sn = box.siteSnap({ x: 10, y: 9, w: 3, h: 1 }, 0, -4.47, T, .1);
assert.ok(Math.abs(sn.dy + 4.5) < 1e-9 && sn.gy.at === 5 && /pool centre/.test(sn.gy.name), 'centre lines snap too (here the bed\u2019s centre meets the pool\u2019s centre line)');
// wiring
assert.ok(/button\(siteMeasure\?'Done measuring':'Measure','site-measure'/.test(src) && /a==='site-tape-clear'\)\{siteTape=null;renderNow\(\)\}/.test(src), 'Measure and Clear measurement');
assert.ok(/if\(siteMeasure&&g\.closest\('\.qs-site-svg'\)\)return;/.test(src), 'nothing is dragged while measuring');
assert.ok(/e\.altKey\?null:siteSnap\(d\.box,d\.dx,d\.dy,d\.T,10\/d\.a\)/.test(src), 'snapping reach is 10 screen pixels at any zoom, Alt places freely');
assert.ok(/rx=d\.snap&&d\.snap\.gx\?r2:r1/.test(src), 'snapped positions are kept to the centimetre');
assert.ok(/if\(e\.target\.id==='qsSiteForm'\|\|e\.target\.id==='qsSiteItemForm'\)\{/.test(src), 'Save garden and Save item still share their handler');
assert.ok(/id="qsSiteMatchForm"/.test(src) && /e\.target\.id==='qsSiteMatchForm'/.test(src) && /'site_item_matched'/.test(src), 'same size as, recorded in the audit trail');
assert.ok(!/siteTape[^;]{0,60}engine\.touch/.test(src) && !/poolLayout\.site\.tape/.test(src), 'a measurement is never saved into the quote');
assert.ok(/\.qs-site-guide\{/.test(css) && /\.qs-site-tape-line\{/.test(css) && /\.qs-site-svg\.measuring\{cursor:crosshair/.test(css) && !/v1\.161 Garden plan tools[\s\S]*#[0-9a-fA-F]{3,6}\b/.test(css), 'styled with tokens');
console.log('PASS v1.161 garden plan tools: measuring tape, guides that snap, same size as');
