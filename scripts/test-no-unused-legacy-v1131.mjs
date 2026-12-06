// v1.131: the app carries no functions that nothing calls. 61 were removed in v1.131 (37 in the old core file,
// 01-legacy-01.js, and 24 across the area files): screens and helpers replaced long ago. This stops new ones building up.
// A function counts as used if its name appears anywhere else in the app (public/ or api/), including in HTML text.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (/\.(js|html)$/.test(e.name)) out.push(p); } return out; };
const legacy = fs.readFileSync(path.join(root, 'public/assets/js/01-legacy-01.js'), 'utf8');
const counts = new Map();
for (const f of [...walk(path.join(root, 'public')), ...walk(path.join(root, 'api'))])
  for (const w of fs.readFileSync(f, 'utf8').match(/[A-Za-z_$][\w$]*/g) || []) counts.set(w, (counts.get(w) || 0) + 1);

const removedFromCore = { salesPaymentsPage: 1, renderSales: 1, salesOrderBoard: 1, customerProfileStats: 1, printablePickSheet: 1, switchUser: 1, findUserByLogin: 1 };
const declared = [...legacy.matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]);
assert.ok(declared.length > 700, 'the core file was read (' + declared.length + ' functions)');
const unused = declared.filter(n => counts.get(n) === 1);
assert.deepEqual(unused, [], 'functions nothing calls in the core file: remove them, or call them');
const elsewhere = [];
for (const f of walk(path.join(root, 'public')).filter(f => f.endsWith('.js') && !f.endsWith('01-legacy-01.js')))
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm))
    if (counts.get(m[1]) === 1) elsewhere.push(path.relative(root, f) + ': ' + m[1]);
assert.deepEqual(elsewhere, [], 'functions nothing calls in the area files: remove them, or call them');
assert.equal(new Set(declared).size, declared.length, 'no function is declared twice (only the last copy would run)');

// the removed ones stay gone, and the work the customer and projects pages threw away is no longer done
for (const name of ['releaseShipmentAllocation', 'poListFilterBar', 'salesPaymentsPage', 'renderSales', 'salesOrderBoard', 'customerProfileStats', 'printablePickSheet', 'switchUser', 'findUserByLogin'])
  assert.ok(!(name in removedFromCore ? new RegExp('function ' + name + '\\(').test(legacy) : counts.has(name)), name + ' removed');
assert.ok(!/const profileStats = |const missingBins = /.test(legacy), 'unused totals are not worked out');
new (await import('node:vm')).Script(legacy, { filename: '01-legacy-01.js' });

console.log('Old code tidy v1.131: every function in the app is used (' + declared.length + ' in the core file); none declared twice');
