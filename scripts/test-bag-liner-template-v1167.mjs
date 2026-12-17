// v1.167: the "Bag liner replacement" starter. A visual brochure for a new made-to-measure liner: preparation and
// installation as included packages, the liner style, then floor, walls and tile band chosen from real swatches and drawn
// together on a pool corner. Every price starts at nothing and is set by the team. The pictures ship with the app,
// sized for the web and stripped of camera data; the template holds no customer details.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync('public/quote-starter-templates.js', 'utf8');
const ctx = { window: {} }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const S = ctx.window.PoolShedQuoteStarters || ctx.PoolShedQuoteStarters;
const list = JSON.parse(JSON.stringify(S.list())); // plain copies, so deepEqual compares like with like
assert.equal(list.map(t => t.id).slice(0, 2).join(), 'QTPL-STARTER-POOL-BUILD,QTPL-STARTER-BAG-LINER', 'the pool build first, then the bag liner (v1.168 adds the site liner starters after)');
assert.ok(S.isStarter(list[1]) && list[1].builtIn === true, 'marked as built in');
const t = list[1], pool = list[0];
assert.equal(t.name, 'Bag liner replacement');

// Ids never clash between the starters, or inside one.
const ids = q => q.sections.flatMap(s => [s.id].concat(s.options.map(o => o.id))).concat(q.pages.map(p => p.id));
const a = ids(pool), b = ids(t);
assert.equal(new Set(b).size, b.length, 'bag liner ids are unique');
assert.ok(!b.some(x => a.includes(x)), 'no id shared with the pool build starter');
assert.ok(b.every(x => /BAGLINER/.test(x)), 'bag liner ids are marked as its own');
assert.ok(a.every(x => /-STARTER-\d{3}$/.test(x)), 'pool build ids unchanged');

// The package: what is included, the swatches, extras. Prices start at nothing. (v1.169: design first, so the style
// group is gone; the customer picks one design, then a border and different walls if they like.)
assert.deepEqual(t.sections.map(s => [s.title, s.rule, s.options.length]), [
  ['Preparing your pool', 'locked', 1], ['Your liner design', 'single', 21], ['Waterline border', 'single', 8], ['Walls', 'single', 26],
  ['Supply and installation', 'locked', 1], ['Finishing touches', 'multi', 3]]);
assert.ok(t.sections.every(s => s.options.every(o => o.unitPrice === 0 && o.vatRate === 20)), 'every price is the team’s to set');
assert.deepEqual(t.sections.map(s => s.liner || ''), ['', 'floor', 'band', 'wall', '', '']);
assert.deepEqual(t.sections.map(s => s.layout), ['cards', 'swatches', 'swatches', 'swatches', 'cards', 'cards']);
for (const s of t.sections.filter(s => s.layout === 'swatches')) {
  assert.equal(s.priceMode, 'included', s.title + ': colours are part of the spec, not a price');
  assert.equal(s.options.filter(o => o.selected).length, 1, s.title + ': one picked to start');
}
// Starting picks: a plain design, the most chosen border, walls to match.
assert.equal(t.sections[1].options.find(o => o.selected).liner, 'plain');
assert.equal(t.sections[2].options.find(o => o.selected).liner, 'band');
assert.equal(t.sections[3].options.find(o => o.selected).liner, 'match');
assert.ok(t.sections[3].options.some(o => o.liner === 'contemporary') && t.sections[2].options[0].liner === 'none');
assert.deepEqual(t.pages.map(p => p.type), ['welcome', 'letter', 'gallery', 'text', 'options', 'timeline', 'text', 'faqs', 'documents', 'terms', 'investment', 'acceptance']);
assert.ok(t.pages.every((p, i) => p.order === (i + 1) * 10));
const copy = JSON.stringify(t);
assert.match(copy, /10 year pro-rata guarantee/);
assert.match(copy, /crease-free finish, ask us about site lining/, 'the honest note about creases is kept');
assert.match(copy, /10°C or warmer/);

// Every picture the template uses ships with the app, sized for the web, with no camera data.
const DIR = 'public/assets/quote-library/bag-liner';
const used = new Set((copy.match(/\/assets\/quote-library\/bag-liner\/[a-z0-9-]+\.jpg/g) || []).map(u => u.split('/').pop()));
const files = fs.readdirSync(DIR);
assert.ok(used.size >= 33, 'pictures used: ' + used.size);
for (const f of used) assert.ok(files.includes(f), 'missing ' + f);
// v1.169 no longer uses the garden photos or the factory photo, but older quotes may still point at them, so they stay.
const KEPT = ['life-evening-garden-pool.jpg', 'life-family-garden-pool.jpg', 'life-oval-pool-patio.jpg', 'life-pool-ladder-lawn.jpg', 'photo-smooth-seam-welding.jpg'];
for (const f of files) assert.ok(used.has(f) || KEPT.includes(f), 'unused picture ' + f);
let total = 0;
for (const f of files) {
  const buf = fs.readFileSync(path.join(DIR, f)); total += buf.length;
  assert.ok(buf[0] === 0xff && buf[1] === 0xd8, f + ' is a JPEG');
  assert.ok(buf.length < (/^(life|photo)-/.test(f) ? 600e3 : 200e3), f + ' is small enough: ' + buf.length);
  assert.ok(!buf.includes('Exif') && !buf.includes('GPS') && !buf.includes('<x:xmpmeta'), f + ' has no camera or location data');
}
assert.ok(total < 6e6, 'the whole library stays light: ' + total);

// No customer details in the template.
assert.ok(!/@[a-z0-9-]+\.[a-z]/i.test(copy.replace(/sample@example\.invalid/g, '')), 'no email addresses');
assert.ok(!/£\s?\d/.test(copy), 'no prices');
assert.ok(!/\bPR-?\d{3,}|\bQ-?\d{4,}/.test(copy), 'no proposal numbers');

// The proposal: swatch tiles, the drawing, the checks, and the water toggle.
const portal = fs.readFileSync('public/quote-customer-portal.js', 'utf8');
assert.match(portal, /function optionCard\(section,o\)\{if\(section\.layout==='swatches'\)return swatchCard\(section,o\);/);
assert.match(portal, /'<\/span><\/div>'\+(linerWrap|\(section\.cover\?coverWrap:linerWrap\))\(section,'<div class="pc-options layout-'/); // v1.171 covers use their own wrapper
assert.match(portal, /function linerWrap\(section,html\)\{if\(!\['floor','wall','band'(,'steps')?\]\.includes\(section\.liner\)\)return html;/); // v1.168 adds steps
assert.match(portal, /const LINER_RULES=\{plain:\{floor:'plain',wall:'plain',band:'none'\}/);
assert.match(portal, /data-liner-water="1" aria-pressed="'\+linerWater\+'">With water/);
assert.match(portal, /aria-pressed="'\+selected\+'" aria-label="'\+esc\(section\.title\+': '\+o\.title(\+\(t\?' \('\+t\[1\]\+'\)':''\))?\)\+'"/); // v1.169 adds the price level
assert.ok(!/<image href="http/.test(portal), 'the drawing only uses the quote’s own pictures');
// Publishing passes on which part each group is, and each swatch's kind.
const engine = fs.readFileSync('public/quote-studio-engine.js', 'utf8');
assert.match(engine, /map\(s=>\(\{id:s\.id,liner:s\.liner\|\|'',/); // v1.168 adds when and slip after these
assert.match(engine, /map\(o=>\(\{id:o\.id,liner:o\.liner\|\|'',(slip:!!o\.slip,)?(tier:o\.tier\|\|'',look:o\.look\|\|'',photo:o\.photo\|\|'',)?kind:o\.kind,/); // v1.168 adds slip, v1.169 tier, look and photo
// Any section can be shown as swatches.
const studio = fs.readFileSync('public/quote-studio-workspace.js', 'utf8');
assert.match(studio, /\{value:'compact',label:'Compact upgrades'\},\{value:'swatches',label:'Colour swatches'\}\]/);
// Styling: tokens only, readable text, phones stacked.
const css = fs.readFileSync('public/quote-customer-portal.css', 'utf8');
const blk = css.slice(css.indexOf('/* v1.167 Liner designer'));
assert.ok(blk.length > 1000);
assert.ok(!/#[0-9a-f]{3,8}\b/i.test(blk), 'no hex colours');
assert.ok([...blk.matchAll(/font-size:\s*(\d+)px/g)].every(m => Number(m[1]) >= 12), 'text at least 12px');
assert.match(blk, /\.pc-options\.layout-swatches \{ grid-template-columns: repeat\(3, 1fr\) !important/, 'three a row on phones, over the older one-column rule');
// In the build gate.
assert.match(fs.readFileSync('scripts/build.sh', 'utf8'), /test-bag-liner-template-v1167\.mjs/);
console.log('PASS v1.167 bag liner starter: ' + t.sections.length + ' groups, ' + used.size + ' pictures, ' + Math.round(total / 1e3) + ' KB');
