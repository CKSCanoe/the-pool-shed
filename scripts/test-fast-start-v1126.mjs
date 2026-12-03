// v1.126: opening Pool Shed no longer downloads all the code again. Versioned code comes from this release's offline
// cache first; the build stamps the cache name with a fingerprint of the files, so any change gives devices new code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
const sw = fs.readFileSync('public/service-worker.js', 'utf8');

// 1. run the worker's fetch handler with a fake cache and network
const store = new Map(); let fetches = 0; const listeners = {};
const caches = { open: async () => ({ match: async r => store.get(r.url || r), put: async (r, res) => { store.set(r.url || r, res); }, add: async () => {}, addAll: async () => {} }), match: async r => store.get(r.url || r), keys: async () => [] };
const ctx = { self: { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim() {} } }, caches, URL, Request: class { constructor(u) { this.url = u; } },
  location: { origin: 'https://app.example' }, fetch: async r => { fetches++; return { ok: true, clone() { return this; }, body: 'code ' + (r.url || r) }; }, Response: { error: () => ({ error: true }) }, console, Promise, setTimeout };
vm.createContext(ctx); vm.runInContext(sw, ctx);
const ask = async (url, destination = 'script') => { let p; const waits = []; listeners.fetch({ request: { method: 'GET', url, mode: 'no-cors', destination, headers: { has: () => false } }, respondWith: x => { p = x; }, waitUntil: x => waits.push(x) }); const r = await p; await Promise.all(waits); return r; };
let r = await ask('https://app.example/sales-workspace.js?v=1.126.0');
assert.equal(fetches, 1, 'first open fetches it once'); assert.equal(r.body, 'code https://app.example/sales-workspace.js?v=1.126.0');
r = await ask('https://app.example/sales-workspace.js?v=1.126.0');
assert.equal(fetches, 1, 'the next open uses the stored copy: no download'); assert.equal(r.body, 'code https://app.example/sales-workspace.js?v=1.126.0');
await ask('https://app.example/sales-workspace.js?v=1.127.0'); assert.equal(fetches, 2, 'a new release is a new address, so it downloads');
await ask('https://app.example/assets/css/app.css?v=1.126.0', 'style'); await ask('https://app.example/assets/css/app.css?v=1.126.0', 'style'); assert.equal(fetches, 3, 'styles too');
assert.ok(!/isVersionedRuntimeAsset\) \{\s*event\.respondWith\(\s*fetch\(request, \{ cache: 'no-store' \}\)/.test(sw), 'the old download-every-time rule is gone');
assert.match(sw, /if \(url\.pathname\.startsWith\('\/api\/'\) \|\| request\.headers\.has\('Authorization'\)\) return;/, 'signed-in and money responses still never cached');

// 2. the build stamps the cache name with a fingerprint of the files
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-stamp-'));
const write = (f, c) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), c); };
const stamp = () => { write('service-worker.js', "const CACHE = 'pool-shed-v9-r1';\n"); execFileSync('node', ['scripts/stamp-cache.mjs', dir]); return fs.readFileSync(path.join(dir, 'service-worker.js'), 'utf8').match(/const CACHE = '([^']+)'/)[1]; };
write('a.js', 'one'); write('config.js', 'window.POOL_SHED_CONFIG = {}'); write('assets/css/app.css', 'x{}');
const s1 = stamp(); assert.match(s1, /^pool-shed-v9-r1-[0-9a-f]{10}$/);
assert.equal(stamp(), s1, 'same files, same name');
write('a.js', 'two'); const s2 = stamp(); assert.notEqual(s2, s1, 'a changed file without a version bump still gives a new cache');
write('config.js', 'window.POOL_SHED_CONFIG = {"supabaseUrl":"new"}'); assert.notEqual(stamp(), s2, 'new settings reach devices too');
fs.rmSync(dir, { recursive: true, force: true });
const build = fs.readFileSync('scripts/build.sh', 'utf8');
assert.ok(build.indexOf('stamp-cache.mjs') > build.indexOf("f.write('window.POOL_SHED_CONFIG"), 'stamped after config.js is written');
console.log('fast start v1.126: ok');
