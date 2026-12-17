// v1.168: the "Site lining" starter and "Bag liner or site lining". Site lining is reinforced membrane welded in place,
// fitting included: a membrane range, then floor, walls, waterline border and anti-slip steps from real swatches, with
// designs from other ranges tucked away. The choice starter holds both packages; each package's groups carry when, so
// only the chosen one is shown, priced in Quote Studio and accepted by the server. Pictures ship with the app, sized for
// the web with no camera data; the templates hold no customer details.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { selectedOptionIds, acceptedLines, acceptedTotals, hiddenSectionIds } from '../server/quote.js';

const ctx = { window: {} }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync('public/quote-starter-templates.js', 'utf8'), ctx);
const list = JSON.parse(JSON.stringify((ctx.window.PoolShedQuoteStarters || ctx.PoolShedQuoteStarters).list()));
assert.equal(list.map(t => t.id).join(), 'QTPL-STARTER-POOL-BUILD,QTPL-STARTER-BAG-LINER,QTPL-STARTER-SITE-LINER,QTPL-STARTER-LINER-CHOICE');
const [pool, bag, site, both] = list;
assert.equal(site.name, 'Site lining'); assert.equal(both.name, 'Bag liner or site lining');
assert.ok(site.builtIn && both.builtIn && site.projectType === 'Liner Replacement' && both.projectType === 'Liner Replacement');

// Ids: unique, marked as each starter's own, never shared between starters.
const ids = t => t.sections.flatMap(s => [s.id].concat(s.options.map(o => o.id))).concat(t.pages.map(p => p.id));
const all = list.map(ids);
all.forEach((x, i) => assert.equal(new Set(x).size, x.length, list[i].id + ' ids unique'));
assert.equal(new Set(all.flat()).size, all.flat().length, 'no id shared between starters');
assert.ok(ids(site).every(x => /SITELINER/.test(x)) && ids(both).every(x => /LINERCHOICE/.test(x)));

// Site lining: the package.
assert.deepEqual(site.sections.map(s => [s.title, s.rule, s.options.length, s.liner || '', s.layout]), [
  ['Preparing your pool', 'locked', 1, '', 'cards'], ['Your membrane', 'single', 6, 'style', 'cards'], ['Floor', 'single', 66, 'floor', 'swatches'],
  ['Walls', 'single', 67, 'wall', 'swatches'], ['Waterline border', 'single', 10, 'band', 'swatches'], ['Steps, seats and ledges', 'single', 9, 'steps', 'swatches'],
  ['Supply and installation', 'locked', 1, '', 'cards'], ['Finishing touches', 'multi', 3, '', 'cards']]);
assert.ok(list.slice(1).every(t => t.sections.every(s => s.options.every(o => o.unitPrice === 0 && o.vatRate === 20))), 'every price is the team’s to set');
const install = site.sections[6];
assert.equal(install.priceMode, 'included', 'fitting is included in the membrane price');
assert.match(install.options[0].description, /hot-air welded/);
const ranges = site.sections[1].options;
assert.deepEqual(ranges.map(o => o.liner), ['range:plain', 'range:pattern', 'range:aquadecor', 'range:relief', 'range:aquasense', 'range:touch']);
assert.equal(ranges.find(o => o.selected).title, 'CGT Aquasense natural stone');
const floor = site.sections[2].options;
assert.ok(floor.every(o => /^range:/.test(o.liner) && o.badge), 'each floor swatch knows its range');
assert.equal(floor.find(o => o.selected).title, 'Black Slate');
assert.equal(floor.find(o => o.selected).liner, 'range:aquasense', 'the starting floor is in the starting range');
assert.deepEqual([...new Set(floor.map(o => o.liner))].map(k => [k, floor.filter(o => o.liner === k).length]), [['range:plain', 8], ['range:pattern', 6], ['range:aquadecor', 10], ['range:relief', 10], ['range:aquasense', 16], ['range:touch', 16]]);
assert.ok(floor.filter(o => o.slip).every(o => ['range:relief', 'range:aquasense', 'range:touch'].includes(o.liner)), 'only certified ranges are marked anti-slip');
assert.equal(site.sections[3].options[0].liner, 'match'); assert.ok(site.sections[3].options[0].selected);
assert.equal(site.sections[4].options.find(o => o.selected).liner, 'none', 'no border to start');
const steps = site.sections[5].options;
assert.equal(steps[0].liner, 'match'); assert.ok(steps.slice(1).every(o => o.liner === 'anti-slip' && o.slip));
assert.deepEqual(site.pages.map(p => p.type), ['welcome', 'letter', 'gallery', 'text', 'options', 'timeline', 'text', 'faqs', 'documents', 'terms', 'investment', 'acceptance']);
const sc = JSON.stringify(site);
assert.match(sc, /1\.5 to 2 mm/); assert.match(sc, /DIN 51097 Category C/); assert.match(sc, /crease-free/);
assert.match(sc, /Welded seams show as fine lines/, 'the honest note about seams is kept');

// Bag liner or site lining: one type choice, both packages behind it, shared extras.
const type = both.sections[0];
assert.equal(type.liner, 'type'); assert.equal(type.rule, 'single');
assert.deepEqual(type.options.map(o => [o.title, o.liner, !!o.selected]), [['Bag liner', 'type-bag', true], ['Site lining', 'type-site', false]]);
assert.deepEqual(both.sections.map(s => s.when || ''), ['', ...Array(6).fill('type-bag'), ...Array(7).fill('type-site'), '']);
assert.deepEqual(both.sections.slice(1, 7).map(s => s.title), bag.sections.slice(0, 6).map(s => s.title), 'the bag package as in the bag starter');
assert.deepEqual(both.sections.slice(7, 14).map(s => s.title), site.sections.slice(0, 7).map(s => s.title), 'the site package as in the site starter');
assert.equal(both.sections[14].title, 'Finishing touches');
assert.match(JSON.stringify(both), /Bag liner or site lining: the difference/);

// The server prices and accepts only the chosen package, hidden locked groups included.
const pub = JSON.parse(JSON.stringify(both)), price = { 'Preparing your pool': 400, 'Installation': 1200, 'Supply and installation': 0 };
pub.sections.forEach((s, si) => s.options.forEach((o, i) => { o.unitPrice = s.liner === 'style' ? (s.when === 'type-site' ? 6000 + i * 500 : 2000 + i * 250) : (price[s.title] ?? 0) + (s.when === 'type-site' && s.title === 'Preparing your pool' ? 300 : 0); }));
const commercial = { operationalOptions: pub.sections.flatMap(s => s.options.map(o => ({ sectionId: s.id, optionId: o.id, rule: s.rule, lines: o.unitPrice ? [{ qty: 1, unitPrice: o.unitPrice, unitCost: 0 }] : [] }))) };
const pick = (title, when, optTitle) => { const s = pub.sections.find(x => x.title === title && (x.when || '') === when); return [s.id, [s.options.find(o => o.title === optTitle).id]]; };
const asBag = { selections: Object.fromEntries([pick('Bag liner or site lining?', '', 'Bag liner')]) };
const asSite = { selections: Object.fromEntries([pick('Bag liner or site lining?', '', 'Site lining')]) };
assert.equal(hiddenSectionIds(pub, asBag).size, 7, 'bag chosen: the seven site groups are hidden');
assert.equal(hiddenSectionIds(pub, asSite).size, 6, 'site chosen: the six bag groups are hidden');
assert.equal(hiddenSectionIds(pub, {}).size, 7, 'nothing sent yet: the starting choice (bag) decides');
const net = st => acceptedTotals(pub, acceptedLines(pub, commercial, st)).net;
assert.equal(net(asBag), 400 + 2250 + 1200, 'bag: preparation, Plain with tile band, installation');
assert.equal(net(asSite), 700 + 8000 + 0, 'site: preparation, Aquasense, fitting included');
assert.ok(!selectedOptionIds(pub, asSite).has(pub.sections[1].options[0].id), 'the hidden bag preparation is not accepted');
const noType = JSON.parse(JSON.stringify(pub)); noType.sections.shift();
assert.equal(hiddenSectionIds(noType, {}).size, 0, 'without a type group nothing is hidden');

// Quote Studio, the proposal and the section editor follow the same rule.
const engine = fs.readFileSync('public/quote-studio-engine.js', 'utf8');
assert.match(engine, /function selectedOptions\(q\)\{const out=\[\];\(q\.sections\|\|\[\]\)\.filter\(s=>s\.visible!==false&&sectionShown\(q,s\)\)/);
assert.match(engine, /map\(s=>\(\{id:s\.id,liner:s\.liner\|\|'',when:s\.when\|\|'',/);
assert.match(engine, /map\(o=>\(\{id:o\.id,liner:o\.liner\|\|'',slip:!!o\.slip,kind:o\.kind,/);
const portal = fs.readFileSync('public/quote-customer-portal.js', 'utf8');
assert.match(portal, /function initialSelected\(section\)\{return sectionShown\(section\)\?baseSelected\(section\):\[\]\}/);
assert.equal(portal.split('(p.sections||[]).filter(sectionShown).map(sectionHtml)').length - 1, 2, 'hidden groups are never drawn');
// Proposals from before brochures (v1.72) have no liner groups, so their fixed layout is left exactly as it was.
assert.equal(portal.split('(p.sections||[]).map(sectionHtml)').length - 1, 1);
assert.ok(portal.includes("if(!p.brochure)return parts.welcome+parts.about+(p.sections||[]).map(sectionHtml).join('')"));
assert.match(portal, /function linerPick\(part\)\{const s=\(proposal\.sections\|\|\[\]\)\.find\(x=>x\.liner===part&&sectionShown\(x\)\)/);
assert.match(portal, /<strong>'\+esc\(section\.liner==='type'\?'Priced below':optionPrice\(section,o\)\|\|'Specified'\)/);
assert.match(portal, /function linerSteps\(x,n\)\{if\(!x\.steps\)return '';/);
assert.match(portal, /is not an anti-slip finish\. For safety we recommend a Relief anti-slip membrane/);
assert.match(portal, /function otherRange\(section,o,k\)\{return !!k&&!editMode&&/);
assert.match(portal, /data-liner-all="'\+esc\(section\.id\)\+'" aria-expanded="'\+all\+'"/);
const studio = fs.readFileSync('public/quote-studio-workspace.js', 'utf8');
assert.match(studio, /function whenField\(s\)\{const t=\(q\(\)\?\.sections\|\|\[\]\)\.find\(x=>x\.liner==='type'\);if\(!t\|\|t===s\)return '';/);
assert.match(studio, /if\('when' in v\)s\.when=String\(v\.when\|\|''\);/);

// Pictures: every one used, present, web-sized and free of camera data.
const DIR = 'public/assets/quote-library/site-liner', files = fs.readdirSync(DIR);
const used = new Set((JSON.stringify([site, both]).match(/\/assets\/quote-library\/site-liner\/[a-z0-9-]+\.jpg/g) || []).map(u => u.split('/').pop()));
for (const f of used) assert.ok(files.includes(f), 'missing ' + f);
for (const f of files) assert.ok(used.has(f), 'unused picture ' + f);
let total = 0;
for (const f of files) {
  const buf = fs.readFileSync(path.join(DIR, f)); total += buf.length;
  assert.ok(buf[0] === 0xff && buf[1] === 0xd8, f + ' is a JPEG');
  assert.ok(buf.length < (/^photo-/.test(f) ? 400e3 : 200e3), f + ' is small enough: ' + buf.length);
  assert.ok(!buf.includes('Exif') && !buf.includes('GPS') && !buf.includes('<x:xmpmeta'), f + ' has no camera or location data');
}
assert.equal(files.length, 69); assert.ok(total < 5e6, 'the library stays light: ' + total);
for (const f of (JSON.stringify([site, both]).match(/\/assets\/quote-library\/bag-liner\/[a-z0-9-]+\.jpg/g) || [])) assert.ok(fs.existsSync('public' + f), 'missing ' + f);

// No customer details.
const copy = JSON.stringify([site, both]);
assert.ok(!/@[a-z0-9-]+\.[a-z]/i.test(copy), 'no email addresses'); assert.ok(!/£\s?\d/.test(copy), 'no prices');

// Styling: tokens only, readable text.
const css = fs.readFileSync('public/quote-customer-portal.css', 'utf8'), blk = css.slice(css.indexOf('/* v1.168 Site lining'));
assert.ok(blk.length > 400 && !/#[0-9a-f]{3,8}\b/i.test(blk) && [...blk.matchAll(/font-size:\s*(\d+)px/g)].every(m => Number(m[1]) >= 12));
assert.match(blk, /\.pc-liner-swatches:not\(\.show-all\) \.pc-swatch\.is-other-range \{ display: none; \}/);
assert.match(fs.readFileSync('scripts/build.sh', 'utf8'), /test-site-liner-v1168\.mjs/);
console.log('PASS v1.168 site lining and the choice: ' + site.sections.length + ' + ' + both.sections.length + ' groups, ' + files.length + ' pictures, ' + Math.round(total / 1e3) + ' KB');
