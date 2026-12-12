// v1.156: piano music in the painting. Three original tunes played by a piano made in the browser (no sound files),
// chosen per quote in Quote Studio, and played only when the customer presses Play music under the painting. One
// painting plays at a time; it fades away off screen or when the page is hidden. Saved scenes keep working.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = f => fs.readFileSync(f, 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
const S = box.PoolShedPoolSketch, Lf = box.PoolShedPoolLife;
const src = read('public/quote-pool-life.js'), ws = read('public/quote-studio-workspace.js'), portalCss = read('public/quote-customer-portal.css');
const L = scene => S.draw({ layout: { shape: 'rectangle', length: 10, width: 5, scene }, choices: [], seed: 'Q-music', life: true }).life;

// Choices and saved scenes
assert.deepEqual(JSON.parse(JSON.stringify(Lf.music.map(x => x[0]))), ['', 'calm', 'summer', 'evening'], 'no music and three tunes');
assert.equal(Lf.scene({}).music, 'calm', 'saved quotes get the calm tune to offer');
assert.equal(Lf.scene({ scene: { music: '' } }).music, '', 'no music stays off');
assert.equal(Lf.scene({ scene: { music: 'summer' } }).music, 'summer', 'a chosen tune is kept');
assert.equal(Lf.scene({ scene: { music: '<b>' } }).music, 'calm', 'odd values fall back');
assert.equal(Lf.scene({ scene: { dog: 'beagle', people: 'family' } }).dog, 'beagle', 'other choices untouched');

// The painting carries its tune and the button appears only with one
const withTune = L({ music: 'evening' }), none = L({ music: '' });
assert.ok(/data-life-music="evening"/.test(withTune), 'tune named on the painting');
assert.ok(/data-life-action="music"[^>]*>Play music</.test(Lf.controls(withTune)), 'Play music button');
assert.ok(!/data-life-action="music"/.test(Lf.controls(none)), 'no button without music');
assert.ok(/data-life-action="play"/.test(Lf.controls(none)), 'other buttons unchanged');

// Never starts by itself: the sound system is only made from the button's click
const clickAt = src.indexOf("if (a === 'music')"), firstPiano = src.indexOf('piano();');
assert.ok(clickAt > 0 && firstPiano > clickAt, 'sound starts only from Play music');
assert.ok(!/autoplay/i.test(src) && !/new Audio\(|\.mp3|\.wav|\.ogg/.test(src), 'no sound files or autoplay');
assert.ok(/visibilitychange/.test(src) && /ctx\.suspend\(\)/.test(src), 'quiet when hidden or off screen');

// The tunes: every note in key, every bar full, written into a pretend sound system
const PIECES = vm.runInNewContext('(' + src.match(/var PIECES = (\{[\s\S]*?\n  \});/)[1] + ')');
const CH = { M: [0, 4, 7], m: [0, 3, 7], s: [0, 5, 7], d7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M9: [0, 4, 7, 14] };
for (const [k, p] of Object.entries(PIECES)) {
  const scale = p.minor ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11];
  [...p.bars, p.end].forEach((b, i) => {
    assert.ok(CH[b[2]], k + ' bar ' + (i + 1) + ' chord known');
    let fill = 0;
    b[3].split(' ').forEach(n => { const [m, at, l] = n.split('/').map(Number); fill = Math.max(fill, at + l); assert.ok(scale.includes(((m - p.key) % 12 + 12) % 12), k + ' bar ' + (i + 1) + ' note ' + m + ' in key'); assert.ok(m >= 60 && m <= 90, k + ' melody in a gentle range'); });
    assert.equal(fill, p.beats, k + ' bar ' + (i + 1) + ' is full');
  });
}
function fakeCtx() {
  const n = { notes: [], peakVel: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime(v) { n.peakVel = Math.max(n.peakVel, v); }, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), threshold: param(), ratio: param(), attack: param(), release: param() });
  return Object.assign(n, { sampleRate: 8000, destination: node(), createGain: node, createBiquadFilter: node, createDynamicsCompressor: node, createStereoPanner: node, createConvolver: node,
    createBuffer: (c, len) => ({ getChannelData: () => new Float32Array(len) }), createPeriodicWave: () => ({}),
    createOscillator: () => Object.assign(node(), { setPeriodicWave() {}, start(t) { n.notes.push(t); }, stop() {} }) });
}
for (const k of ['calm', 'summer', 'evening']) {
  const c = fakeCtx(), t = Lf.renderMusic(c, k, 60);
  assert.ok(t >= 60 && c.notes.length > 300, k + ' fills a minute (' + c.notes.length / 2 + ' notes)');
  assert.ok(c.peakVel <= .3, k + ' played softly');
}
assert.equal(Lf.renderMusic(fakeCtx(), 'nope', 10), 0, 'unknown tune plays nothing');

// Quote Studio choice and the customer page
assert.ok(/opt\('music',x\[0\],x\[1\],sc\.music===x\[0\]\)/.test(ws) && /working\|music\)\$/.test(ws), 'chosen per quote in Quote Studio');
assert.ok(/Piano music/.test(ws) && /never plays by itself/.test(ws), 'studio explains it waits for the customer');
assert.ok(/data-life-action="music"\]\[aria-pressed="true"\]/.test(portalCss), 'customer page shows when music is on');
assert.equal(Lf.version, '1.156.0');
console.log('PASS v1.156 piano music: 3 original tunes, Play music only when pressed, one painting at a time, quiet off screen; saved scenes unchanged');
