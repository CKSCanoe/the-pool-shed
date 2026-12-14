// v1.158: scaling the garden plan. Dragging an edge or corner resizes the garden with everything staying where it really
// is (a left or top edge shifts the measurements to match); scaling the whole design grows or shrinks the garden, where
// the pool sits and every item together; the pool and its paving keep their quoted size unless asked; limits hold; the
// paving width asked for comes back when the garden grows again; and the painting still draws.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const box = {};
vm.runInNewContext(read('public/quote-pool-sketch.js'), { globalThis: box, window: box });
const S = box.PoolShedPoolSketch, J = v => JSON.parse(JSON.stringify(v));
assert.equal(typeof S.resizeSite, 'function'); assert.equal(typeof S.scaleSite, 'function');
const base = () => ({ length: 10, width: 4, site: { w: 18, d: 13, px: 4, py: 3, surround: 1, north: 'left', boundary: { top: 'wall', right: 'fence', bottom: 'house', left: 'hedge' }, items: [
  { id: 'a', type: 'plantroom', x: 14.8, y: .5, w: 2.5, h: 1.8, label: 'Plant room' }, { id: 'b', type: 'patio', x: 1, y: 8.8, w: 6, h: 3.9, label: 'Patio' }, { id: 'g', type: 'gate', x: 17, y: 5, w: 1, h: 1, label: 'Gate' } ] } });

// Resize: right and bottom edges grow the garden, nothing moves
let r = J(S.resizeSite(base(), 'rb', 3, 2));
assert.equal(r.w, 21); assert.equal(r.d, 15); assert.equal(r.px, 4); assert.equal(r.py, 3);
assert.deepEqual(r.items.map(i => [i.x, i.y]), [[14.8, .5], [1, 8.8], [17, 5]]);
assert.equal(r.north, 'left'); assert.deepEqual(r.boundary, { top: 'wall', right: 'fence', bottom: 'house', left: 'hedge' }, 'boundaries and north kept');
// Left edge dragged out by 2 m: the garden is 2 m wider and every measurement from the left grows by 2 m
r = J(S.resizeSite(base(), 'l', -2, 0));
assert.equal(r.w, 20); assert.equal(r.px, 6); assert.deepEqual(r.items.map(i => i.x), [16.8, 3, 19]);
// Top edge pulled in by 1 m
r = J(S.resizeSite(base(), 't', 0, 1));
assert.equal(r.d, 12); assert.equal(r.py, 2); assert.equal(r.items[0].y, 0, 'the plant room stays inside the garden');
// Never smaller than the pool needs, never over 120 m
r = J(S.resizeSite(base(), 'r', -50, 0)); assert.ok(r.w >= 10.9 && r.px + 10 <= r.w, 'the pool still fits: ' + r.w);
r = J(S.resizeSite(base(), 'rb', 500, 500)); assert.equal(r.w, 120); assert.equal(r.d, 120);
assert.equal(S.resizeSite({ length: 10, width: 4 }, 'r', 1, 0), null, 'no garden, nothing to resize');

// Scale the whole design by 120%: garden, positions and items all grow; the pool keeps its quoted size, centred where it scaled to
let s = J(S.scaleSite(base(), 1.2));
assert.equal(s.site.w, 21.6); assert.equal(s.site.d, 15.6); assert.equal(s.k, 1.2); assert.equal(s.limited, false);
assert.equal(s.length, undefined, 'the pool size is left alone');
assert.equal(s.site.px, 5.8, 'pool centre 9 m from the left becomes 10.8 m'); assert.equal(s.site.py, 4);
assert.deepEqual(s.site.items.find(i => i.id === 'b'), { id: 'b', type: 'patio', x: 1.2, y: 10.6, w: 7.2, h: 4.7, label: 'Patio' });
assert.equal(s.site.surround, 1, 'paving width unchanged');
// Scale with the pool: the pool and its paving scale too
s = J(S.scaleSite({ ...base(), shape: 'hopper', shallowLength: 4, hopper: { deepEnd: 'right', from: 2, len: 1.6, wid: 1.4, off: 0 } }, 1.5, { pool: true }));
assert.equal(s.length, 15); assert.equal(s.width, 6); assert.equal(s.site.surround, 1.5); assert.equal(s.shallowLength, 6);
assert.deepEqual(s.hopper, { deepEnd: 'right', from: 3, len: 2.4, wid: 2.1, off: 0 });
// Scaling down stops where the pool would no longer fit, and says so
s = J(S.scaleSite(base(), .3)); assert.equal(s.limited, true); assert.ok(s.site.w >= 10.9 && s.site.d >= 4.9, JSON.stringify([s.site.w, s.site.d]));
// The paving asked for is kept, so growing the garden again gives it back
const tight = { length: 10, width: 4, site: s.site }; assert.equal(s.site.surround, 1);
assert.ok(S.site(tight, 10, 4).surround < .5, 'drawn narrower while the garden is tight');
const back = J(S.scaleSite(tight, 2)); assert.equal(S.site({ length: 10, width: 4, site: back.site }, 10, 4).surround, 1);
// Scaling is reversible within rounding
const twice = J(S.scaleSite({ length: 10, width: 4, site: J(S.scaleSite(base(), 1.25).site) }, .8));
assert.ok(Math.abs(twice.site.w - 18) < .15 && Math.abs(twice.site.items[1].x - 1) < .15, 'up then down comes back');
// The painting still draws a scaled garden
const svg = S.draw({ layout: { ...base(), site: J(S.scaleSite(base(), 1.4).site) }, quoteId: 'Q-T' });
assert.ok(/<svg/.test(String(svg && (svg.svg || svg))) , 'painting draws');

// Quote Studio: handles, zoom and the scale form are there; the pool scales only when asked and never on an accepted quote
const ws = read('public/quote-studio-workspace.js');
assert.ok(/data-qs-drag="site-size" data-qs-drag-id="'\+id\+'"/.test(ws) && /grip\('rb',st\.w,st\.d/.test(ws), 'edge and corner handles');
assert.ok(/d\.kind==='site-size'&&l\.site\)\{const S=siteSketch\(\),next=S&&S\.resizeSite&&S\.resizeSite\(l,d\.id,d\.dx,d\.dy\)/.test(ws), 'dragging resizes');
assert.ok(/id="qsSiteScaleForm"/.test(ws) && /name="scale_pool" value="1"/.test(ws) && /function applySiteScale\(qt,k,pool\)/.test(ws), 'scale form');
assert.ok(/if\(pool&&\['Accepted','Won'\]\.includes\(qt\.status\)\)return notify/.test(ws), 'accepted pool size locked');
assert.ok(/site-zoom-in/.test(ws) && /steps=\[50,75,100,125,150,200,250,300\]/.test(ws), 'zoom');
console.log('PASS v1.158 design scale: drag to resize the garden, scale the whole design (pool only when asked), limits kept, paving comes back, zoom');

// Background music: the song is in the app with its tags removed; it plays from the bar with the total until turned off;
// audio skips the offline cache; and each quote can switch it off.
const mp3 = fs.readFileSync(new URL('../public/assets/audio/secluded-river-pool.mp3', import.meta.url));
assert.ok(mp3.length > 3e6 && mp3[0] === 0xff && (mp3[1] & 0xe0) === 0xe0, 'an MP3 starting on an audio frame');
assert.ok(!mp3.subarray(0, 4096).toString('latin1').includes('ID3') && !/suno|aaronboyer/i.test(mp3.toString('latin1')), 'no tags or account names in the file');
const portal = read('public/quote-customer-portal.js'), sw = read('public/service-worker.js');
assert.ok(/const SONG_SRC='\.\/assets\/audio\/secluded-river-pool\.mp3'/.test(portal) && /song\.loop=true/.test(portal), 'the song, on a loop');
assert.ok(/'<\/strong><\/div>'\+songButton\(\)\+\(canInteract\(\)/.test(portal), 'the music button sits on the bar with the total');
assert.ok(/localStorage\.setItem\(SONG_KEY,'off'\)/.test(portal) && /function songArm\(\)/.test(portal) && /proposal\.presentation\?\.song!=='off'/.test(portal) && /!editMode/.test(portal), 'off remembered, starts at the first tap if held back, per-quote switch, never in the editor');
assert.ok(/try\{startSong\(\)\}catch\(_\)\{\}/.test(portal), 'music can never break the proposal');
assert.ok(/request\.destination === 'audio'/.test(sw), 'audio is not cached offline');
assert.ok(/selectField\('Background music','song'/.test(ws) && /qt\.presentation\.song=v\.song==='off'\?'off':'secluded-river-pool'/.test(ws), 'Quote details choice');
console.log('PASS v1.158 background music (v1.164: Secluded River Pool) on the bar with the total, until turned off; tags removed; per-quote switch');
