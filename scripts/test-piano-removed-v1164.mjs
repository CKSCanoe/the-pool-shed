// v1.164 the painting's piano music (v1.156) has gone: the proposal's background music (v1.158) is the one tune. No
// piano code, tune picker or Play music button is left; the background music no longer steps aside for it; quotes saved
// with a tune chosen still draw exactly as before, just without the button; the painting's other buttons are unchanged.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');
const box = {}; const ctx = { globalThis: box, window: box }; vm.createContext(ctx);
vm.runInContext(read('public/quote-pool-life.js'), ctx); vm.runInContext(read('public/quote-pool-sketch.js'), ctx);
const S = box.PoolShedPoolSketch, Lf = box.PoolShedPoolLife;
const life = read('public/quote-pool-life.js'), ws = read('public/quote-studio-workspace.js'), portal = read('public/quote-customer-portal.js'), css = read('public/quote-customer-portal.css'), eng = read('public/quote-studio-engine.js');
assert.ok(!/AudioContext|createOscillator|PIECES|renderMusic|syncMusic|function piano\(/.test(life), 'no piano code left in the painting');
assert.ok(!('music' in Lf) && !('renderMusic' in Lf) && Lf.version === '1.175.0', 'nothing about the piano offered to other parts');
assert.ok(!('music' in Lf.scene({ scene: { music: 'summer' } })), 'scene settings no longer carry a tune');
const L = scene => S.draw({ layout: { shape: 'rectangle', length: 10, width: 5, scene }, choices: [], seed: 'Q-music', life: true }).life;
const saved = L({ music: 'summer', dog: 'beagle', people: 'family' }), plain = L({ dog: 'beagle', people: 'family' });
assert.equal(saved, plain, 'a quote saved with a tune draws exactly the same painting');
assert.ok(!/data-life-music/.test(saved), 'the painting names no tune');
const cl = Lf.controls(saved);
assert.ok(/data-life-action="play"/.test(cl) && /data-life-action="works"/.test(cl) && !/data-life-action="music"|Play music/.test(cl), 'Pause and How it works stay; no Play music');
assert.ok(!/Piano music|opt\('music'/.test(ws) && /working\)\$\/\.test\(k\)\)return/.test(ws), 'Quote Studio offers no tune');
assert.ok(!/piano/i.test(eng.match(/function eventDetail[^\n]*/)[0]) && !/painting’s piano/.test(ws), 'customer activity has no piano wording');
assert.ok(!/songYield|data-life-action="music"/.test(portal), 'the background music no longer steps aside for a piano');
assert.ok(/const SONG_SRC='\.\/assets\/audio\/secluded-river-pool\.mp3'/.test(portal) && /data-song-toggle/.test(portal), 'the background music is still there');
assert.ok(!/data-life-action="music"/.test(css), 'no piano button styles');
assert.ok(/<span class="pc-music-long">'\+\(on\?'Turn music off':'Turn music on'\)\+'<\/span><span class="pc-music-short">'\+\(on\?'Mute':'Unmute'\)/.test(portal), 'the music button says what pressing it does');
assert.ok(/M16 9\.5l5 5M21 9\.5l-5 5/.test(portal) && /M15\.5 9a4 4 0 0 1 0 6/.test(portal), 'a speaker with waves, or crossed out');
const mus = css.slice(css.indexOf('/* v1.164 The music button says'));
assert.ok(/:not\(\.is-on\) \{ color: var\(--color-shell-text-muted\); border-style: dashed; \}/.test(mus) && /\.pc-music-short \{ display: inline;[^}]*font-size: 12px; \}/.test(mus) && !/#[0-9a-fA-F]{3,6}\b/.test(mus), 'off looks off; phones show a word; tokens only');
const mp3 = fs.readFileSync('public/assets/audio/secluded-river-pool.mp3');
assert.ok(mp3.length > 4e6 && mp3[0] === 0xff && !/suno|aaronboyer|c2pa/i.test(mp3.toString('latin1')) && !fs.existsSync('public/assets/audio/rolling-downs.mp3'), 'the new song, tags removed; the old one gone');
assert.ok(/value:'secluded-river-pool',label:'Secluded River Pool/.test(ws), 'Quote details names the new song');
console.log('PASS v1.164 painting piano removed: background music is the one tune (Secluded River Pool) with a clear on/off button; saved quotes draw the same');
