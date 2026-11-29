// v1.99 Azzy's free built-in guide: "Explain this page" knows where you are (list pages and open records),
// adds the headline figures it can see, gives steps and next questions; "How do I…" questions get step-by-step
// answers; questions about specific records still go to Azzy's server lookups. No paid AI, no new packages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync('public/azzy-guide.js', 'utf8');
const visibleSet = new Set();
let place = { tab: 'purchase', sub: 'To Order', label: 'To order', area: { label: 'Purchasing' } };
const ctx = { document: { querySelector: s => visibleSet.has(s) ? { offsetParent: {} } : null }, PoolShedFrame: { currentPlace: () => place } };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const G = ctx.PoolShedAzzyGuide;

let a = G.answer('Explain this page', { text: 'To order\n29 lines · 1 supplier · £516.86 · updated as orders come in\nCPC' });
assert.match(a.text, /^This is \*\*To order\*\* \(Purchasing\)/); assert.match(a.text, /Right now: 29 lines · 1 supplier · £516\.86/); assert.match(a.text, /Create PO/);
assert(a.followups.includes('How do I receive a delivery?'));
for (const q of ['explain this page', 'What is this page for?', 'What should I do next here?', 'How does this page work?']) assert(G.answer(q, {}), q);

visibleSet.add('#screen-purchase .pof-bar'); assert.match(G.answer('Explain this page', {}).text, /a purchase order/, 'open PO recognised');
visibleSet.clear(); visibleSet.add('.pd-page'); visibleSet.add('.si-page'); assert.match(G.answer('Explain this page', {}).text, /Fill gaps/, 'Fill gaps wins over the shared page class');
visibleSet.clear(); visibleSet.add('.si-page'); assert.doesNotMatch(G.answer('Explain this page', { text: 'SI-1 · counted 2 products' }).text, /Right now/);
visibleSet.clear(); visibleSet.add('#screen-salesorders .so2-lines-table'); assert.match(G.answer('Explain this page', {}).text, /a sales order/);
visibleSet.clear(); visibleSet.add('#screen-products .pe-card'); assert.match(G.answer('Explain this page', {}).text, /product editor/);
visibleSet.clear(); place = { tab: 'nowhere', sub: 'Odd', label: 'Odd page', area: null };
assert.match(G.answer('Explain this page', {}).text, /don’t have a guide for this page yet/);

const how = q => (G.answer(q, {}) || {}).text || null;
assert.match(how('How do I receive a delivery?'), /Receive delivery/);
assert.match(how('What happens to damaged goods?'), /Quarantine/);
assert.match(how('Why isn’t a line reserved?'), /free stock/);
assert.match(how('How do I import a supplier price list?'), /Supplier price list/);
assert.match(how('How do I make a bundle?'), /Sell as a bundle/);
assert.match(how('What does To order show?'), /To order/);
assert.equal(how('how much chlorine is free?'), null, 'live questions go to Azzy');
assert.equal(how('what is the status of SO-2068'), null, 'record questions go to Azzy');
assert.equal(how('hello'), null);
// every follow-up the guide offers is itself answered by the guide
const all = [...Object.values(G.PAGES).flatMap(p => p.next || []), ...G.HOWTO.flatMap(h => h.f || [])];
for (const q of new Set(all)) assert(G.answer(q, {}), 'unanswered follow-up: ' + q);

const host = fs.readFileSync('public/azzy-jarvis-host.js', 'utf8'), index = fs.readFileSync('public/index.html', 'utf8');
assert(index.indexOf('azzy-guide.js') > 0 && index.indexOf('azzy-guide.js') < index.indexOf('azzy-jarvis-host.js'), 'guide loads before Azzy');
assert(fs.readFileSync('public/service-worker.js', 'utf8').includes('./azzy-guide.js?v='));
assert(/PoolShedAzzyGuide\?\.answer\?\.\(message,pageSnapshot\(\)\)/.test(host), 'Azzy asks the guide first');
assert(host.indexOf('PoolShedAzzyGuide?.answer') < host.indexOf("if(!bootHealthy())await bootstrap({force:true});if(!bootHealthy()){toast("), 'works even when the server is unreachable');
assert(/function appendRich\(/.test(host) && /host\.hidden=!authenticated;host\.style\.display/.test(host));
assert(!/body:\{message,context:state\.primaryContext,contexts:state\.activeContexts,page:/.test(host), 'page text stays in the browser');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
assert(!pkg.dependencies || !Object.keys(pkg.dependencies).length, 'no paid AI service and no production packages');
assert(!fs.existsSync('server/azzy/src/claude-brain.js'));
assert(fs.readFileSync('scripts/css-modules.mjs', 'utf8').includes('system/84-login-premium.css'), 'premium sign-in');
console.log('v1.99 Azzy guide test passed');
