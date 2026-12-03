// v1.126: put a fingerprint of the built files into the service worker's cache name (dist only; public is unchanged).
// The worker serves versioned code from its cache first, so the cache name must change whenever any file changes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const dist = process.argv[2];
if (!dist) throw new Error('usage: stamp-cache.mjs <dist>');
const hash = crypto.createHash('sha256');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return walk(p);
  if (p === path.join(dist, 'service-worker.js')) return;
  hash.update(path.relative(dist, p)); hash.update(fs.readFileSync(p));
});
walk(dist);
const stamp = hash.digest('hex').slice(0, 10);
const sw = path.join(dist, 'service-worker.js');
const src = fs.readFileSync(sw, 'utf8');
const re = /^const CACHE = '([^']+)';/m;
if (!re.test(src)) throw new Error('service-worker.js: CACHE line not found');
fs.writeFileSync(sw, src.replace(re, (m, name) => `const CACHE = '${name}-${stamp}';`));
console.log('Offline cache stamped: ' + src.match(re)[1] + '-' + stamp);
