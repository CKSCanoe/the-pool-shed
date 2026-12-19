// v1.148: the quote experience. Checks the built-in "New pool build" starter template, how Quote Studio offers it
// (use or copy, never delete), the customer page's opening screen and motion (still for reduced motion, printable,
// no inline script under the page's security policy), readable type, the menu marker and the two Studio fixes.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// ---- the starter template
const box = {}; vm.runInNewContext(read('public/quote-starter-templates.js'), { globalThis: box, window: box });
const S = box.PoolShedQuoteStarters;
assert.ok(S && Object.isFrozen(S), 'starters load');
const list = S.list();
assert.equal(list.length, 5, 'the pool build, then the liner starters (v1.167 bag liner, v1.168 site lining and the choice), then v1.171 automatic pool cover'); assert.equal(list[4].id, 'QTPL-STARTER-POOL-COVER'); assert.equal(list[1].id, 'QTPL-STARTER-BAG-LINER');
const t = list[0];
assert.equal(t.id, 'QTPL-STARTER-POOL-BUILD');
assert.equal(t.builtIn, true);
assert.equal(t.projectType, 'New Pool Build');
assert.ok(S.isStarter(t) && !S.isStarter({}));
assert.notStrictEqual(S.list()[0], t, 'each call gives a fresh copy, so edits never leak into the starter');
list[0].name = 'changed'; assert.notEqual(S.list()[0].name, 'changed');
// v1.171: the generic 'Pool cover' group became the real covers (Coverstar and Roldeck) with their colours, fittings and
// extras, each shown only when that cover is chosen. v1.175: real equipment adds water care upgrades and a heater
// choice for each way of heating (heat pump, electric, gas), each shown only when that heating is chosen.
const coverGroups = t.sections.filter(s => s.cover), plain = t.sections.filter(s => !s.cover);
assert.equal(plain.length, 14, 'fourteen choice groups besides the cover'); assert.equal(coverGroups.length, 22, 'the cover choice and its 21 groups (v1.174: Aquadeck and HeatForm add ten)');
assert.deepEqual([...plain.map(s => s.title)], ['Pool construction', 'Interior finish', 'Steps and features', 'Filtration and water care', 'Water care and energy upgrades', 'Heating', 'Your heat pump', 'Your electric heater', 'Your gas heating', 'Lighting', 'Control and automation', 'Coping and surround', 'Extras', 'Included in your build']);
assert.equal(t.sections[9].title, 'Pool cover'); assert.ok(coverGroups.slice(1).every(s => /^cover-/.test(s.when)), 'cover details show only with their cover');
const ids = new Set();
for (const s of t.sections) {
  assert.ok(s.intro && s.intro.length > 20, s.title + ' has an introduction');
  assert.ok(['Your specification', 'Add to your pool', 'Included as standard'].includes(s.eyebrow) || (/^heat-/.test(s.when) && s.eyebrow === 'Your heating') || (s.cover && ['Your cover', 'Add to your cover', 'Included in your price'].includes(s.eyebrow)), s.title + ' has a proper label');
  assert.ok(s.options.length >= (s.rule === 'optional' ? 1 : 2), s.title + ' offers choices');
  for (const o of s.options) {
    assert.equal(o.unitPrice, 0, 'no real prices are shipped');
    assert.ok(s.layout === 'swatches' ? o.image : o.description && (s.rule === 'locked' || o.benefits.length), o.title + ' is described');
    assert.ok(!ids.has(o.id), 'ids are unique'); ids.add(o.id);
  }
  if (s.rule === 'single') assert.ok(s.options.filter(o => o.selected).length <= 1, s.title + ' starts with at most one pick');
}
assert.equal(t.sections.at(-1).rule, 'locked');
assert.deepEqual([...t.pages.map(p => p.type)], ['welcome', 'letter', 'about', 'gallery', 'options', 'layout', 'timeline', 'text', 'reviews', 'faqs', 'documents', 'terms', 'investment', 'acceptance']);
const timeline = t.pages.find(p => p.type === 'timeline');
assert.equal(JSON.stringify(timeline).match(/Accept and deposit|Survey and final design|Excavation|Structure and pipework|Finish and coping|Fill and commission|Handover/g).length, 7, 'seven build stages');
const all = JSON.stringify(t);
assert.ok(!/£\s?\d|@[a-z0-9-]+\.[a-z]/i.test(all), 'no prices or email addresses in the starter');

// ---- Quote Studio offers it: use or copy, never delete; copies are yours; missing prices are flagged
const engine = read('public/quote-studio-engine.js');
assert.match(engine, /PoolShedQuoteStarters/);
assert.match(engine, /\(yours\)/);
assert.match(engine, /has no price yet\./);
const ws = read('public/quote-studio-workspace.js');
assert.match(ws, /is-starter/);
assert.match(ws, /Make it yours/);
assert.match(ws, /Quotes are up to date\./, 'Refresh says what it did');
assert.match(ws, /back-list'\)\{selectedId='';createMode=false;sendModal=false;try\{if\(activeSubPage\.quotes==='Templates'\)activeSubPage\.quotes='Quotes'\}/, 'Back to quotes leaves Templates');
assert.match(ws, /function markEnter\(\)/, 'screens fade up when you move between them');
assert.match(ws, /prefers-reduced-motion: reduce/);
const index = read('public/index.html');
assert.ok(index.indexOf('quote-starter-templates.js') > index.indexOf('quote-looks.js') && index.indexOf('quote-starter-templates.js') < index.indexOf('quote-studio-engine.js'), 'starters load before the engine');
const sw = read('public/service-worker.js');
assert.match(sw, /const CACHE = 'pool-shed-v1\.176\.0-/);
for (const f of ['quote-starter-templates.js', 'quote-customer-motion.js']) assert.ok(sw.includes('./' + f + '?v=1.176.0'), f + ' kept for offline use');

// ---- customer page: opening screen and motion, under its security policy
const html = read('public/proposal.html');
assert.match(html, /<html[^>]*class="pc-opening"/);
assert.match(html, /id="pcOpening"[^>]*aria-hidden|id="pcOpening"/);
assert.match(html, /pool-bros-logo-small\.png/);
assert.match(html, /data-pc-opening-status/);
assert.ok(!/<script>(?!\s*<\/script>)|<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'no inline script (the page allows scripts from itself only)');
assert.ok(html.indexOf('quote-customer-motion.js') > html.indexOf('quote-customer-portal.js'), 'motion loads after the page script');
assert.ok(html.indexOf('id="pcOpening"') < html.indexOf('id="proposalApp"'), 'opening screen covers the page');
const motion = read('public/quote-customer-motion.js');
assert.match(motion, /prefers-reduced-motion/);
assert.match(motion, /pcOpeningSeen/);
assert.match(motion, /12000/, 'the opening screen never stays more than 12 seconds');
assert.match(motion, /beforeprint/);
assert.match(motion, /pc-editing/, 'still while staff edit the page');
assert.match(motion, /MutationObserver/);
const portal = read('public/quote-customer-portal.js');
assert.match(portal, /pc-brand-logo/);
assert.match(portal, /pc-hero-water/);
assert.match(portal, /function markNav\(\)/);
const ld = (() => { const i = portal.indexOf('function longDate('); const j = portal.indexOf('\n', i); return new Function(portal.slice(i, j) + ';return longDate')(); })();
assert.equal(ld('2027-01-10'), '10 January 2027'); assert.equal(ld('2026-12-31'), '31 December 2026');
assert.equal(ld(''), ''); assert.equal(ld('End of March'), 'End of March'); assert.equal(ld('2027-13-01'), '2027-13-01');
assert.match(portal, /Valid until '\+esc\(longDate\(p\.validUntil\)/);
assert.ok(!/CRM record|re-keying/.test(portal), 'the signing page talks to the customer, not about back-office records');
const css = read('public/quote-customer-portal.css');
const layer = css.slice(css.indexOf('/* v1.148 Signature experience'));
assert.ok(layer.length > 1000, 'v1.148 layer present');
assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css.slice(css.indexOf('/* v1.74 Customer experience'))), 'tokens only, no hex colours');
for (const m of layer.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 12, 'text is 12px or more (found ' + m[0] + ')');
assert.match(layer, /@media \(prefers-reduced-motion: reduce\)/);
assert.match(layer, /@media print/);
assert.match(layer, /#pcOpening\.is-ready/);
assert.match(layer, /\.pc-option\.selected::after/);
const studioCss = read('public/assets/css/system/59-quote-studio.css');
assert.match(studioCss, /v1\.148 Quote Studio motion/);
assert.ok(read('public/assets/css/app.css').includes('qsEnter'), 'app.css rebuilt from the system styles');
console.log('quote experience v1.148 ok');
