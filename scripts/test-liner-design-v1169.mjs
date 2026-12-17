// v1.169: liner starters, design first. The customer picks one finish for the pool (swatch, 3D pool and, where there
// is one, a photo of a real pool in that look), then an optional waterline border, different walls and steps. Customers
// see plain descriptive names only: no maker or range names anywhere they can read. Staff keep the maker and its design
// name in the option's supplier fields, which flow onto the order but never into the customer's copy. Site lining is
// priced per price level and only the level of the chosen finish is shown and accepted. Pictures ship with the app,
// web-sized with no camera data and no logos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { hiddenSectionIds } from '../server/quote.js';

const ctx = { window: {} }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync('public/quote-starter-templates.js', 'utf8'), ctx);
const list = JSON.parse(JSON.stringify((ctx.window.PoolShedQuoteStarters || ctx.PoolShedQuoteStarters).list()));
const [, bag, site, both] = list;
const liners = [bag, site, both];

// 1. Design first: no style or range step; a finish group, then border, walls (and steps for site lining).
for (const t of liners) {
  assert.ok(!t.sections.some(s => s.liner === 'style'), t.name + ': no style or range step');
  const parts = t.sections.filter(s => s.liner && s.liner !== 'type' && !s.when?.includes('type-site')).map(s => s.liner);
  assert.deepEqual(parts.slice(0, 3), ['floor', 'band', 'wall'], t.name + ': finish, then border, then walls');
}
assert.equal(bag.sections[1].title, 'Your liner design'); assert.equal(site.sections[1].title, 'Your finish');

// 2. Customers see no maker or range names: titles, words, badges, pages, the cover, and picture addresses.
const MAKERS = /certikin|renolit|alkorplan|\bCGT\b|elbtal|canadian general|linerlock|aquasense|aquadecor|\bvogue\b|\btouch\b|\brelief\b|\bsignature\b|plain 2000|pattern 3000|persia|bysance|jellistone|fidji|riviera|calacatta|chandra|dhyana|prana|ceramics|etna|atenea/i;
const customerSide = t => JSON.stringify({ name: t.name, description: t.description, presentation: t.presentation, pages: t.pages,
  sections: t.sections.map(s => ({ title: s.title, eyebrow: s.eyebrow, intro: s.intro, options: s.options.map(o => [o.title, o.subtitle, o.description, o.badge, o.benefits]) })) });
for (const t of liners) {
  const words = customerSide(t), hit = words.match(MAKERS);
  assert.ok(!hit, t.name + ': maker or range name in customer text: ' + (hit && words.slice(Math.max(0, hit.index - 60), hit.index + 40)));
  const urls = JSON.stringify(t).match(/\/assets\/quote-library\/[^"]+/g) || [];
  assert.ok(urls.every(u => !/certikin|renolit|alkorplan|cgt/i.test(u)), t.name + ': no maker in picture addresses');
}

// 3. Staff codes: every finish, border and feature wall names its maker and design, for ordering from any supplier.
for (const t of liners) for (const s of t.sections.filter(s => ['floor', 'band', 'wall', 'steps'].includes(s.liner))) {
  for (const o of s.options.filter(o => !['match', 'none'].includes(o.liner))) {
    assert.ok(o.supplierSnapshot && o.supplierSkuSnapshot, t.name + ' / ' + s.title + ' / ' + o.title + ': staff code');
  }
}
assert.equal(site.sections[1].options.find(o => o.title === 'Dark slate').supplierSkuSnapshot, 'Alkorplan Touch – Elegance');
assert.equal(site.sections[1].options.find(o => o.title === 'Black slate').supplierSnapshot, 'CGT');
assert.equal(bag.sections[1].options.find(o => o.title === 'Classic blue mosaic').supplierSkuSnapshot, 'Bag liner 0.75 mm – Persia Blue Mosaic');
// …which the customer's copy leaves out and the order keeps.
const engine = fs.readFileSync('public/quote-studio-engine.js', 'utf8');
const snap = engine.slice(engine.indexOf('function customerSnapshot('), engine.indexOf('\n', engine.indexOf('function customerSnapshot(')));
assert.ok(snap.length > 500 && !/supplier/i.test(snap), 'the customer snapshot never carries supplier fields');
assert.match(engine, /supplier:o\.supplierSnapshot\|\|'',supplierSku:o\.supplierSkuSnapshot\|\|''/, 'order lines keep them');
assert.match(snap, /tier:o\.tier\|\|'',look:o\.look\|\|'',photo:o\.photo\|\|'',kind:o\.kind,/);
// Staff can see and change them in Quote Studio.
const studio = fs.readFileSync('public/quote-studio-workspace.js', 'utf8');
assert.match(studio, /<legend>Ordering \(staff only\)<\/legend>'\+field\('Supplier or maker','supplier',o\.supplierSnapshot\|\|''\)\+field\('Their design name or code','supplierSku',o\.supplierSkuSnapshot\|\|''\)/);
assert.match(studio, /if\('supplier' in v\)o\.supplierSnapshot=String\(v\.supplier\|\|''\)\.trim\(\);if\('supplierSku' in v\)o\.supplierSkuSnapshot=String\(v\.supplierSku\|\|''\)\.trim\(\);/);

// 4. Looks, price levels and anti-slip on every finish; real pool photos where we have one.
const LOOKS = ['plain', 'mosaic', 'stone', 'textured', 'designer', 'feature'];
for (const t of liners) for (const s of t.sections.filter(s => ['floor', 'wall'].includes(s.liner))) for (const o of s.options.filter(o => o.liner !== 'match')) assert.ok(LOOKS.includes(o.look), o.title + ' has a look');
const fin = site.sections[1].options;
assert.ok(fin.every(o => ['tier-standard', 'tier-premium', 'tier-luxury'].includes(o.tier)));
assert.equal(fin.filter(o => o.photo).length, 30, 'thirty site finishes have a real pool photo');
assert.equal(bag.sections[1].options.filter(o => o.photo).length, 7, 'every plain bag colour has a real pool in a similar colour');
assert.ok(site.sections[4].options.slice(1).every(o => o.look === 'textured' && o.slip), 'steps: textured anti-slip');
assert.equal(new Set(fin.map(o => o.title)).size, fin.length, 'every site finish has its own name');
assert.equal(new Set(bag.sections[1].options.map(o => o.title)).size, 21, 'every bag design has its own name');

// 5. Site lining: one supply group per price level, each shown only for its level.
const supply = site.sections.filter(s => /^Supply and installation/.test(s.title));
assert.deepEqual(supply.map(s => s.when), ['tier-standard', 'tier-premium', 'tier-luxury']);
assert.ok(supply.every(s => s.rule === 'locked' && s.priceMode === 'full'));
const st = (title) => ({ selections: { [site.sections[1].id]: [fin.find(o => o.title === title).id] } });
const shownSupply = state => { const h = hiddenSectionIds(site, state); return supply.filter(s => !h.has(s.id)).map(s => s.when); };
assert.deepEqual(shownSupply({}), ['tier-premium'], 'starts on Black slate, a Premium finish');
assert.deepEqual(shownSupply(st('White')), ['tier-standard']);
assert.deepEqual(shownSupply(st('Dark slate')), ['tier-luxury']);
// The proposal and Quote Studio use the same rule (several keys, each must hold).
const portal = fs.readFileSync('public/quote-customer-portal.js', 'utf8');
for (const src of [engine, portal]) assert.match(src, /String\((s|sec)\.when\)\.split\(\/\\s\+\/\)\.filter\(Boolean\)/);
assert.match(fs.readFileSync('server/quote.js', 'utf8'), /export function hiddenSectionIds\(publicPayload,state=\{\}\)/);

// 6. The proposal: a 3D pool, a real-pool photo view, look filters, tucked-away walls, price levels, no brand words.
assert.match(portal, /function p3Scene\(x,wet(,extra,label)?\)\{/); // v1.171 lets a cover be laid over the pool
assert.match(portal, /function p3Face\(o,u,v,w,h,style,attrs\)\{const n=\[u\[1\]\*v\[2\]-u\[2\]\*v\[1\]/, 'faces placed with matrix3d');
assert.match(portal, /data-liner-view="photo" aria-pressed="'\+!!photo\+'">A real pool<\/button>/);
assert.match(portal, /data-liner-look="'\+esc\(v\)\+'" data-section="'\+esc\(section\.id\)\+'" aria-pressed="'\+\(cur===v\)\+'"/);
assert.match(portal, /'Choose a different finish for the steps':'Choose different walls'/);
assert.match(portal, /<em class="pc-swatch-tier tier-'\+t\[0\]\+'">'\+t\[1\]\+'<\/em>/);
assert.match(portal, /We can do this and will confirm the price\./);
assert.ok(!/<svg class="pc-liner-svg"/.test(portal), 'the flat drawing is replaced');
assert.ok(!/Relief anti-slip|Certikin|Renolit/i.test(portal), 'no maker names in the proposal page');
assert.match(portal, /bind\(\);restoreAcceptance\(\);showRecordedDecision\(\);observeSections\(\);activateNav\(\);p3Fit\(\);/);
assert.ok(!/toDataURL[^;]*\)\+'"/.test(portal), 'big pictures are set after drawing, not written into the page');
// Older quotes (with a style or range step) still get their checks.
assert.match(portal, /const LINER_RULES=\{plain:/); assert.match(portal, /function otherRange\(section,o,k\)/);

// 7. Pictures: every one present, web-sized, no camera data. Real-pool photos are all used.
const DIR = 'public/assets/quote-library/liner-photos', files = fs.readdirSync(DIR);
const used = new Set((JSON.stringify(liners).match(/\/assets\/quote-library\/[a-z-]+\/[a-z0-9-]+\.jpg/g) || []));
for (const u of used) assert.ok(fs.existsSync('public' + u), 'missing ' + u);
for (const f of files) assert.ok(used.has('/assets/quote-library/liner-photos/' + f), 'unused photo ' + f);
let total = 0;
for (const f of files) {
  const buf = fs.readFileSync(path.join(DIR, f)); total += buf.length;
  assert.ok(buf[0] === 0xff && buf[1] === 0xd8, f + ' is a JPEG');
  assert.ok(buf.length < 450e3, f + ' is small enough: ' + buf.length);
  assert.ok(!buf.includes('Exif') && !buf.includes('GPS') && !buf.includes('<x:xmpmeta'), f + ' has no camera or location data');
}
assert.ok(files.length === 38 && total < 6e6, files.length + ' photos, ' + total);
// Photos with logos on clothing or machines are no longer used by the starters.
for (const bad of ['photo-site-installer.jpg', 'photo-site-welding-steps.jpg', 'photo-smooth-seam-welding.jpg']) assert.ok(!JSON.stringify(liners).includes(bad), bad + ' not used');

// 8. No customer details.
const copy = JSON.stringify(liners);
assert.ok(!/@[a-z0-9-]+\.[a-z]/i.test(copy), 'no email addresses'); assert.ok(!/£\s?\d/.test(copy), 'no prices');

// 9. Styling: tokens only, readable text; in the build gate.
const css = fs.readFileSync('public/quote-customer-portal.css', 'utf8'), blk = css.slice(css.indexOf('/* v1.169 Liner preview'));
assert.ok(blk.length > 1500 && !/#[0-9a-f]{3,8}\b/i.test(blk) && [...blk.matchAll(/font-size:\s*(\d+)px/g)].every(m => Number(m[1]) >= 12));
assert.match(blk, /\.pc-p3-world \{[^}]*transform-style: preserve-3d;/);
assert.match(fs.readFileSync('scripts/build.sh', 'utf8'), /test-liner-design-v1169\.mjs/);
console.log('PASS v1.169 liner design first: ' + fin.length + ' site finishes (' + fin.filter(o => o.photo).length + ' with a real pool), ' + bag.sections[1].options.length + ' bag designs, ' + files.length + ' photos, ' + Math.round(total / 1e3) + ' KB, no maker names for customers');
