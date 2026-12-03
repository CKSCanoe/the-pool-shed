// v1.127: the after-release live check catches a missed deploy, a stale or changed file, and an open private API.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { checkLive, liveAddress, cacheName } from './check-live.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

assert.equal(liveAddress('index.html'), '/');
assert.equal(liveAddress('proposal.html'), '/proposal');
assert.equal(liveAddress(path.join('assets', 'css', 'app.css')), '/assets/css/app.css');
assert.equal(cacheName("x\nconst CACHE = 'pool-shed-v9-abc';\n"), 'pool-shed-v9-abc');

// A small "build" and a "live" copy of it served over HTTP.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'live-check-'));
const dist = path.join(tmp, 'dist');
const live = path.join(tmp, 'live');
const write = (dir, rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
const files = {
  'index.html': '<!doctype html><title>Pool Shed</title>',
  'proposal.html': '<!doctype html><title>Proposal</title>',
  'assets/js/app.js': 'console.log("v9")',
  'config.js': 'window.POOL_SHED_CONFIG = {"supabaseUrl":""};'
};
for (const [rel, text] of Object.entries(files)) { write(dist, rel, text); write(live, rel, text); }
write(dist, 'service-worker.js', "const CACHE = 'pool-shed-v9-r1-1111111111';\nself.x=1;\n");
// Live is fingerprinted with its own settings, so only the cache name's fingerprint and config.js differ.
write(live, 'service-worker.js', "const CACHE = 'pool-shed-v9-r1-2222222222';\nself.x=1;\n");
write(live, 'config.js', 'window.POOL_SHED_CONFIG = {"supabaseUrl":"https://example.invalid"};');

let apiStatus = 401;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/media') { res.writeHead(apiStatus); return res.end('{}'); }
  let rel = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
  if (!path.extname(rel)) rel += '.html';
  const p = path.join(live, rel);
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200); res.end(fs.readFileSync(p));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}`;
const quiet = () => {};
const run = () => checkLive({ url, dist, waitSeconds: 0, log: quiet });

try {
  let r = await run();
  assert.equal(r.ok, true, 'a matching live site passes: ' + r.problems.join('; '));
  assert.equal(r.compared, 4, 'every file but config.js is compared');

  // Vercel missed the deploy: live still on the previous release.
  write(live, 'service-worker.js', "const CACHE = 'pool-shed-v8-r1-3333333333';\nself.x=1;\n");
  r = await run();
  assert.equal(r.ok, false);
  assert.match(r.problems[0], /not on this release/);
  assert.match(r.problems[0], /redeploy/);
  write(live, 'service-worker.js', "const CACHE = 'pool-shed-v9-r1-2222222222';\nself.x=1;\n");

  // A file on live differs from the build.
  write(live, 'assets/js/app.js', 'console.log("v8")');
  r = await run();
  assert.equal(r.ok, false);
  assert.ok(r.problems.some(p => p.includes(path.join('assets', 'js', 'app.js'))), r.problems.join('; '));
  write(live, 'assets/js/app.js', files['assets/js/app.js']);

  // The worker itself changed (not just its fingerprint).
  write(live, 'service-worker.js', "const CACHE = 'pool-shed-v9-r1-2222222222';\nself.x=2;\n");
  r = await run();
  assert.equal(r.ok, false);
  assert.ok(r.problems.some(p => p.startsWith('service-worker.js')));
  write(live, 'service-worker.js', "const CACHE = 'pool-shed-v9-r1-2222222222';\nself.x=1;\n");

  // A file missing on live.
  fs.rmSync(path.join(live, 'proposal.html'));
  r = await run();
  assert.ok(r.problems.some(p => p.includes('proposal.html') && p.includes('404')));
  write(live, 'proposal.html', files['proposal.html']);

  // A private API that stops refusing signed-out requests.
  apiStatus = 200;
  r = await run();
  assert.ok(r.problems.some(p => p.includes('expected 401')));
  apiStatus = 401;

  assert.equal((await run()).ok, true, 'restored live passes again');
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

// The after-merge GitHub check runs this script against live.
const wf = fs.readFileSync(path.join(root, '.github/workflows/live-check.yml'), 'utf8');
assert.match(wf, /branches: \[main\]/);
assert.match(wf, /npm run build/);
assert.match(wf, /node scripts\/check-live\.mjs --wait \d+/);
assert.doesNotMatch(wf, /secrets\./, 'the live check needs no secrets');

console.log('Live check v1.127: missed deploy, changed file, missing file and open API all caught');
