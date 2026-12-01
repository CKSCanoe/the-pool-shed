// v1.112: "A new version of Pool Shed is ready – Reload" when a release arrives; never reloads on its own.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(f, 'utf8');
const src = read('public/update-notice.js');

function run({ controller = true, cacheKeys = [] } = {}){
  const listeners = {}, docListeners = {}, body = { children: [], appendChild(el){ this.children.push(el); } };
  let reloads = 0, updates = 0;
  const sw = { controller: controller ? {} : null, addEventListener(t, f){ listeners[t] = f; }, getRegistration(){ return Promise.resolve({ update(){ updates++; return Promise.resolve(); } }); } };
  const doc = { body, visibilityState: 'visible', currentScript: { src: 'https://x/update-notice.js?v=7.20.0' }, addEventListener(t, f){ docListeners[t] = f; },
    createElement(){ return { className: '', innerHTML: '', setAttribute(){}, remove(){ body.children = body.children.filter(c => c !== this); } }; } };
  const ctx = { document: doc, navigator: { serviceWorker: sw, onLine: true }, location: { protocol: 'https:', reload(){ reloads++; } }, caches: { keys: () => Promise.resolve(cacheKeys) },
    setInterval: () => 0, setTimeout: f => { f(); return 0; }, addEventListener(){}, Date, Math, Number, String, Promise, console };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, listeners, docListeners, body, get reloads(){ return reloads; }, get updates(){ return updates; } };
}

// a release takes over an open page: the bar appears once
let t = run();
t.listeners.controllerchange(); t.listeners.controllerchange();
assert.equal(t.body.children.length, 1, 'one bar'); assert.match(t.body.children[0].innerHTML, /A new version of Pool Shed is ready/); assert.match(t.body.children[0].innerHTML, /data-pu-reload/);
// Reload reloads; nothing reloads on its own
assert.equal(t.reloads, 0, 'never reloads by itself');
const click = attr => t.docListeners.click({ preventDefault(){}, target: { closest: () => ({ hasAttribute: a => a === attr, closest: () => t.body.children[0] }) } });
click('data-pu-reload'); assert.equal(t.reloads, 1);
click('data-pu-later'); assert.equal(t.body.children.length, 0, 'Later hides it');

// first visit (nothing installed before): no bar
t = run({ controller: false }); t.listeners.controllerchange(); assert.equal(t.body.children.length, 0, 'no bar on a first install');

// the new version arrived before the page opened: the saved copy is newer than the page
const N = t.ctx.PoolShedUpdateNotice;
assert.equal(N.page, '7.20.0', 'sample versions stay fixed so version bumps do not change this test'); assert.equal(N.newer('7.21.0', '7.20.0'), true); assert.equal(N.newer('7.20.0', '7.20.0'), false); assert.equal(N.newer('7.9.0', '7.20.0'), false); assert.equal(N.newer('8.0.0', '7.20.0'), true);
t = run({ cacheKeys: ['pool-shed-v7.21.0-next-r1'] }); t.ctx.PoolShedUpdateNotice.compare(); await new Promise(r => setImmediate(r));
assert.equal(t.body.children.length, 1, 'newer saved copy: bar');
t = run({ cacheKeys: ['pool-shed-v7.20.0-x-r1'] }); t.ctx.PoolShedUpdateNotice.compare(); await new Promise(r => setImmediate(r));
assert.equal(t.body.children.length, 0, 'same version: no bar');
t = run({ cacheKeys: ['pool-shed-v7.20.0-x-r1', 'pool-shed-v7.21.0-y-r1'] }); t.ctx.PoolShedUpdateNotice.compare(); await new Promise(r => setImmediate(r));
assert.equal(t.body.children.length, 0, 'still installing (two copies): wait for the takeover');
// checks for a new version when you come back to the tab
t = run(); t.docListeners.visibilitychange(); await new Promise(r => setImmediate(r)); assert.equal(t.updates, 1);

// wiring
const idx = read('public/index.html');
assert.ok(idx.includes('update-notice.js?v=1.114.0'), 'loaded by the app'); assert.ok(read('public/service-worker.js').includes('./update-notice.js?v=1.114.0'), 'in the offline copy');
assert.ok(/skipWaiting/.test(read('public/service-worker.js')) && /clients\.claim/.test(read('public/service-worker.js')), 'new versions take over at once, so the bar can show');
assert.ok(read('scripts/css-modules.mjs').includes('system/95-update-notice.css'));
const css = read('public/assets/css/system/95-update-notice.css'); assert.ok(!/#[0-9a-f]{3,6}\b/i.test(css) && !/font-size:\s*(1[01]|[0-9])px/.test(css));
console.log('update notice v1.112: ok');
