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
assert.equal(list.map(t => t.id).slice(0, 4).join(), 'QTPL-STARTER-POOL-BUILD,QTPL-STARTER-BAG-LINER,QTPL-STARTER-SITE-LINER,QTPL-STARTER-LINER-CHOICE'); // v1.171 adds the pool cover starter after these
const [pool, bag, site, both] = list;
assert.equal(site.name, 'Site lining'); assert.equal(both.name, 'Bag liner or site lining');
assert.ok(site.builtIn && both.builtIn && site.projectType === 'Liner Replacement' && both.projectType === 'Liner Replacement');

// Ids: unique, marked as each starter's own, never shared between starters.
const ids = t => t.sections.flatMap(s => [s.id].concat(s.options.map(o => o.id))).concat(t.pages.map(p => p.id));
const all = list.map(ids);
all.forEach((x, i) => assert.equal(new Set(x).size, x.length, list[i].id + ' ids unique'));
assert.equal(new Set(all.flat()).size, all.flat().length, 'no id shared between starters');
assert.ok(ids(site).every(x => /SITELINER/.test(x)) && ids(both).every(x => /LINERCHOICE/.test(x)));

// Site lining: the package. (v1.169: design first. The membrane range step is gone: the customer picks one finish, each
// carrying its price level, and the supply group for that level is the one shown and priced.)
assert.deepEqual(site.sections.map(s => [s.title, s.rule, s.options.length, s.liner || '', s.layout, s.when || '']), [
  ['Preparing your pool', 'locked', 1, '', 'cards', ''], ['Your finish', 'single', 66, 'floor', 'swatches', ''], ['Waterline border', 'single', 10, 'band', 'swatches', ''],
  ['Walls', 'single', 67, 'wall', 'swatches', ''], ['Steps, seats and ledges', 'single', 9, 'steps', 'swatches', ''],
  ['Supply and installation: Standard finishes', 'locked', 1, '', 'cards', 'tier-standard'], ['Supply and installation: Premium finishes', 'locked', 1, '', 'cards', 'tier-premium'],
  ['Supply and installation: Luxury finishes', 'locked', 1, '', 'cards', 'tier-luxury'], ['Finishing touches', 'multi', 3, '', 'cards', '']]);
assert.ok(list.slice(1).every(t => t.sections.every(s => s.options.every(o => o.unitPrice === 0 && o.vatRate === 20))), 'every price is the team’s to set');
const install = site.sections[6];
assert.equal(install.priceMode, 'full', 'fitting is included in the price for each level');
assert.match(install.options[0].description, /hot-air welded/);
const floor = site.sections[1].options;
assert.ok(floor.every(o => /^tier-(standard|premium|luxury)$/.test(o.tier) && o.badge && o.look), 'each finish knows its price level and look');
assert.equal(floor.find(o => o.selected).title, 'Black slate');
assert.equal(floor.find(o => o.selected).tier, 'tier-premium');
assert.deepEqual(['tier-standard', 'tier-premium', 'tier-luxury'].map(k => floor.filter(o => o.tier === k).length), [24, 29, 13]);
assert.equal(floor.filter(o => o.slip).length, 31, 'anti-slip: textured, tiled, stone, slate tiles, stone wash and two designer finishes');
assert.equal(site.sections[3].options[0].liner, 'match'); assert.ok(site.sections[3].options[0].selected);
assert.equal(site.sections[2].options.find(o => o.selected).liner, 'none', 'no border to start');
const steps = site.sections[4].options;
assert.equal(steps[0].liner, 'match'); assert.ok(steps.slice(1).every(o => o.liner === 'anti-slip' && o.slip));
assert.deepEqual(site.pages.map(p => p.type), ['welcome', 'letter', 'gallery', 'text', 'options', 'timeline', 'text', 'faqs', 'documents', 'terms', 'investment', 'acceptance']);
const sc = JSON.stringify(site);
assert.match(sc, /1\.5 to 2 mm/); assert.match(sc, /DIN 51097 Category C/); assert.match(sc, /crease-free/);
assert.match(sc, /Welded seams show as fine lines/, 'the honest note about seams is kept');

// Bag liner or site lining: one type choice, both packages behind it, shared extras.
const type = both.sections[0];
assert.equal(type.liner, 'type'); assert.equal(type.rule, 'single');
assert.deepEqual(type.options.map(o => [o.title, o.liner, !!o.selected]), [['Bag liner', 'type-bag', true], ['Site lining', 'type-site', false]]);
assert.deepEqual(both.sections.map(s => s.when || ''), ['', ...Array(5).fill('type-bag'), ...Array(5).fill('type-site'), 'type-site tier-standard', 'type-site tier-premium', 'type-site tier-luxury', '']);
assert.deepEqual(both.sections.slice(1, 6).map(s => s.title), bag.sections.slice(0, 5).map(s => s.title), 'the bag package as in the bag starter');
assert.deepEqual(both.sections.slice(6, 14).map(s => s.title), site.sections.slice(0, 8).map(s => s.title), 'the site package as in the site starter');
assert.equal(both.sections[14].title, 'Finishing touches');
assert.match(JSON.stringify(both), /Bag liner or site lining: the difference/);

// The server prices and accepts only the chosen package (and, for site lining, only the chosen finish's price level),
// hidden locked groups included.
const pub = JSON.parse(JSON.stringify(both));
const priceOf = s => s.title === 'Preparing your pool' ? (s.when === 'type-site' ? 700 : 400) : s.title === 'Supply and installation' ? 2250 : /^Supply and installation: (\w+)/.test(s.title) ? { Standard: 6000, Premium: 8000, Luxury: 11000 }[s.title.split(': ')[1].split(' ')[0]] : 0;
pub.sections.forEach(s => s.options.forEach(o => { o.unitPrice = priceOf(s); }));
const commercial = { operationalOptions: pub.sections.flatMap(s => s.options.map(o => ({ sectionId: s.id, optionId: o.id, rule: s.rule, lines: o.unitPrice ? [{ qty: 1, unitPrice: o.unitPrice, unitCost: 0 }] : [] }))) };
const pick = (title, when, optTitle) => { const s = pub.sections.find(x => x.title === title && (x.when || '') === when); return [s.id, [s.options.find(o => o.title === optTitle).id]]; };
const asBag = { selections: Object.fromEntries([pick('Bag liner or site lining?', '', 'Bag liner')]) };
const asSite = { selections: Object.fromEntries([pick('Bag liner or site lining?', '', 'Site lining')]) };
const asSitePlain = { selections: Object.fromEntries([pick('Bag liner or site lining?', '', 'Site lining'), pick('Your finish', 'type-site', 'White')]) };
assert.equal(hiddenSectionIds(pub, asBag).size, 8, 'bag chosen: the eight site groups are hidden');
assert.equal(hiddenSectionIds(pub, asSite).size, 5 + 2, 'site chosen: the five bag groups and the two other price levels are hidden');
assert.equal(hiddenSectionIds(pub, {}).size, 8, 'nothing sent yet: the starting choice (bag) decides');
const net = st => acceptedTotals(pub, acceptedLines(pub, commercial, st)).net;
assert.equal(net(asBag), 400 + 2250, 'bag: preparation, supply and fitting');
assert.equal(net(asSite), 700 + 8000, 'site: preparation, and the Premium level for the starting finish');
assert.equal(net(asSitePlain), 700 + 6000, 'a Standard finish is priced at the Standard level');
assert.ok(!selectedOptionIds(pub, asSite).has(pub.sections[1].options[0].id), 'the hidden bag preparation is not accepted');
const noType = JSON.parse(JSON.stringify(pub)); noType.sections.shift();
assert.equal(hiddenSectionIds(noType, {}).size, 2, 'without a type group only the two other price levels are hidden');

// Quote Studio, the proposal and the section editor follow the same rule.
const engine = fs.readFileSync('public/quote-studio-engine.js', 'utf8');
assert.match(engine, /function selectedOptions\(q\)\{const out=\[\];\(q\.sections\|\|\[\]\)\.filter\(s=>s\.visible!==false&&sectionShown\(q,s\)\)/);
assert.match(engine, /map\(s=>\(\{id:s\.id,liner:s\.liner\|\|'',when:s\.when\|\|'',/);
assert.match(engine, /map\(o=>\(\{id:o\.id,liner:o\.liner\|\|'',slip:!!o\.slip,(tier:o\.tier\|\|'',look:o\.look\|\|'',photo:o\.photo\|\|'',)?kind:o\.kind,/);
const portal = fs.readFileSync('public/quote-customer-portal.js', 'utf8');
assert.match(portal, /function initialSelected\(section\)\{return sectionShown\(section\)\?baseSelected\(section\):\[\]\}/);
// v1.176: both brochure paths draw choices through choicesHtml, which starts from the shown groups only.
assert.ok(portal.includes("function choicesHtml(sections){const shown=(sections||[]).filter(sectionShown)"), 'hidden groups are never drawn');
assert.equal(portal.split('choicesHtml(p.sections||[])').length - 1, 2);
// Proposals from before brochures (v1.72) have no liner groups, so their fixed layout is left exactly as it was.
assert.equal(portal.split('(p.sections||[]).map(sectionHtml)').length - 1, 1);
assert.ok(portal.includes("if(!p.brochure)return parts.welcome+parts.about+(p.sections||[]).map(sectionHtml).join('')"));
assert.match(portal, /function linerPick\(part\)\{const s=\(proposal\.sections\|\|\[\]\)\.find\(x=>x\.liner===part&&sectionShown\(x\)\)/);
assert.match(portal, /<strong>'\+esc\(pricedBelow\(section,o\)\?belowLabel\(section,o\):optionPrice\(section,o\)\|\|'Specified'\)/); // v1.175: the same rule, shared with the heating choice
assert.match(portal, /function belowLabel\(section,o\)\{return section\.liner==='type'\|\|o\.tier\?'Priced below'/, 'the liner type choice still says Priced below');
assert.match(portal, /if\(x\.steps\)for\(let k=0;k<3;k\+\+\)/); // v1.169: steps in the 3D pool
assert.match(portal, /is not an anti-slip finish\. For safety we recommend a textured anti-slip finish/);
assert.match(portal, /function otherRange\(section,o,k\)\{return !!k&&!editMode&&/);
assert.match(portal, /data-liner-all="'\+esc\(section\.id\)\+'" aria-expanded="'\+all\+'"/);
const studio = fs.readFileSync('public/quote-studio-workspace.js', 'utf8');
assert.match(studio, /function whenField\(s\)\{const drivers=\(q\(\)\?\.sections\|\|\[\]\)\.filter\(x=>\(x\.liner==='type'\|\|x\.cover==='type'\)&&x!==s\)/); // v1.171: the cover choice can drive it too
assert.match(studio, /if\('when' in v\)s\.when=String\(v\.when\|\|''\);/);

// Pictures: every one used, present, web-sized and free of camera data.
const DIR = 'public/assets/quote-library/site-liner', files = fs.readdirSync(DIR);
const used = new Set((JSON.stringify([site, both]).match(/\/assets\/quote-library\/site-liner\/[a-z0-9-]+\.jpg/g) || []).map(u => u.split('/').pop()));
for (const f of used) assert.ok(files.includes(f), 'missing ' + f);
// v1.169 dropped the installer photos (logos on their clothes); older quotes may still point at them, so they stay.
for (const f of files) assert.ok(used.has(f) || ['photo-site-installer.jpg', 'photo-site-welding-steps.jpg'].includes(f), 'unused picture ' + f);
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
assert.match(css, /\.pc-swatch\.is-off \{ display: none; \}/); // v1.169: tucked-away swatches are worked out in the page
assert.match(fs.readFileSync('scripts/build.sh', 'utf8'), /test-site-liner-v1168\.mjs/);
console.log('PASS v1.168 site lining and the choice: ' + site.sections.length + ' + ' + both.sections.length + ' groups, ' + files.length + ' pictures, ' + Math.round(total / 1e3) + ' KB');
