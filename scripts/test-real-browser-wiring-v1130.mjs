// v1.130: the real-browser walk stays wired in (it needs Chrome, so the build itself cannot run it; GitHub does).
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const walk = read('scripts/test-real-browser-v1130.cjs');
for (const need of ['sidebarSubGroups', "theme: 'dark'", 'width: 390', 'offTop', 'pending()', "route(/^https?:\\/\\/(?!127\\.0\\.0\\.1)/", 'supabaseUrl":""'])
  assert.ok(walk.includes(need), 'the walk covers: ' + need);
const wf = read('.github/workflows/pool-shed-build-audit.yml');
assert.ok(wf.indexOf('node scripts/test-real-browser-v1130.cjs') > wf.indexOf('npm run build'), 'GitHub runs the walk after the build');
assert.ok(/pull_request:/.test(wf) && /qa-browser\//.test(wf), 'on every pull request, with the pictures kept');
assert.ok(read('.gitignore').includes('qa-browser/'), 'pictures are not committed');
assert.ok(JSON.parse(read('package.json')).scripts['test:real-browser'], 'npm run test:real-browser');
// the top bar fix the walk found: the actions area is as wide as its buttons need; long save messages end in "…"
const core = read('public/assets/css/system/30-workspace-core.css');
assert.match(core, /\.top-actions \{width:auto;max-width:64%;min-width:280px;gap:10px;grid-template-columns:minmax\(0,1fr\)\}/);
assert.match(core, /\.workspace-save-status\{display:inline-block;[^}]*text-overflow:ellipsis/);
console.log('Real-browser walk v1.130: wired into GitHub on every pull request; top bar fix in place');
