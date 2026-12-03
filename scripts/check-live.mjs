#!/usr/bin/env node
// v1.127: after a release is merged, prove the live site is serving it.
//   node scripts/check-live.mjs [--url https://the-pool-shed.vercel.app] [--dist dist] [--wait 600]
// 1. Waits until live's offline worker carries this release's cache name (Vercel sometimes misses a merge).
// 2. Compares every built file with the live copy, byte for byte. config.js is skipped (live has its own
//    settings) and the worker is compared with its cache name set aside (its fingerprint includes config.js).
// 3. Checks that a signed-out request to a private API is still refused (401).
// Exit code 0 = live matches this build. It only reads public pages; it never signs in or writes anything.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_URL = 'https://the-pool-shed.vercel.app';
const CACHE_RE = /^const CACHE = '([^']+)';/m;

export function cacheName(source) {
  const m = String(source || '').match(CACHE_RE);
  return m ? m[1] : '';
}

// The served address of a built file: Vercel uses clean URLs, so pages lose ".html" and index.html is "/".
export function liveAddress(relative) {
  const p = relative.split(path.sep).join('/');
  if (p === 'index.html') return '/';
  if (p.endsWith('/index.html')) return '/' + p.slice(0, -'index.html'.length);
  if (p.endsWith('.html')) return '/' + p.slice(0, -'.html'.length);
  return '/' + p;
}

export function builtFiles(dist) {
  const out = [];
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    out.push(path.relative(dist, p));
  });
  walk(dist);
  return out;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const bust = () => 'live-check=' + Date.now() + Math.random().toString(36).slice(2, 8);

async function get(url, { fetchImpl = fetch } = {}) {
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetchImpl(url + sep + bust(), { cache: 'no-store', redirect: 'follow' });
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
}

export async function checkLive({ url = DEFAULT_URL, dist, base, waitSeconds = 0, pollSeconds = 20, fetchImpl = fetch, log = console.log } = {}) {
  const site = url.replace(/\/+$/, '');
  const problems = [];
  const builtWorker = fs.readFileSync(path.join(dist, 'service-worker.js'), 'utf8');
  const expected = base || cacheName(builtWorker).replace(/-[0-9a-f]{10}$/, '');
  if (!expected) return { ok: false, problems: ['The built service-worker.js has no cache name.'] };

  // 1. Is live on this release yet?
  const deadline = Date.now() + waitSeconds * 1000;
  let liveCache = '';
  for (;;) {
    try { liveCache = cacheName((await get(site + '/service-worker.js', { fetchImpl })).body.toString('utf8')); } catch (e) { liveCache = ''; }
    if (liveCache.startsWith(expected + '-')) break;
    if (Date.now() >= deadline) {
      problems.push(`Live is not on this release. Expected cache ${expected}-…, live has ${liveCache || 'nothing readable'}. ` +
        'If the merge did not deploy, redeploy main in Vercel (or merge the release-notes PR), then run this again.');
      return { ok: false, expected, liveCache, problems, compared: 0 };
    }
    log(`Waiting for live: it has ${liveCache || 'nothing readable'}, expecting ${expected}-…`);
    await sleep(pollSeconds * 1000);
  }
  log(`Live is on ${liveCache}`);

  // 2. Every built file matches the live copy.
  let compared = 0;
  for (const rel of builtFiles(dist)) {
    if (rel === 'config.js') continue;
    const local = fs.readFileSync(path.join(dist, rel));
    let live;
    try { live = await get(site + liveAddress(rel), { fetchImpl }); } catch (e) { problems.push(`${rel}: could not download (${e.message})`); continue; }
    if (live.status !== 200) { problems.push(`${rel}: live answered ${live.status}`); continue; }
    const same = rel === 'service-worker.js'
      ? local.toString('utf8').replace(CACHE_RE, 'CACHE') === live.body.toString('utf8').replace(CACHE_RE, 'CACHE')
      : local.equals(live.body);
    if (!same) problems.push(`${rel}: live copy differs from this build`);
    compared += 1;
  }
  log(`Compared ${compared} files with live`);

  // 3. Signed-out requests are still refused.
  try {
    const { status } = await get(site + '/api/media?action=statement-pdf', { fetchImpl });
    if (status !== 401) problems.push(`Signed-out statement PDF request answered ${status}, expected 401`);
    else log('Signed-out request refused (401)');
  } catch (e) { problems.push(`Signed-out check could not run (${e.message})`); }

  return { ok: problems.length === 0, expected, liveCache, problems, compared };
}

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dist = path.resolve(arg('dist', path.join(root, 'dist')));
  if (!fs.existsSync(path.join(dist, 'service-worker.js'))) {
    console.error(`No build at ${dist}. Run npm run build first.`);
    process.exit(2);
  }
  const result = await checkLive({ url: arg('url', DEFAULT_URL), dist, waitSeconds: Number(arg('wait', '0')) || 0 });
  if (result.ok) {
    console.log(`\n✓ Live matches this build (${result.liveCache}, ${result.compared} files)`);
  } else {
    console.error('\n✖ Live check failed:');
    result.problems.forEach(p => console.error('  - ' + p));
    process.exit(1);
  }
}
