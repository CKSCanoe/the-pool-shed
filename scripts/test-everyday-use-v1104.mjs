// v1.104 everyday use: bell rules and "mark older read", column chooser on the main lists, Do actions in Jump to (Ctrl/Cmd+K).
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');

// notifications: mute a kind of update for this person, critical items still come through, mark older read
const data = { notifications: [
  { id: 'N-SO', salesOrderId: 'SO-1', trigger: 'Status changed', subject: 'SO-1 moved', status: 'Needs review', date: '2026-09-17 12:30' },
  { id: 'N-OLD', salesOrderId: 'SO-2', trigger: 'Status changed', subject: 'SO-2 moved', status: 'Needs review', date: '2025-01-10 09:00' },
  { id: 'N-PO', purchaseOrderId: 'PO-9', type: 'Supplier', message: 'PO-9 is late', status: 'Needs review', createdAt: '2026-09-17T10:00:00Z' }] };
const user = { id: 'u1', name: 'Admin', role: 'Admin' };
const ctx = { console, Date, Set, Map, JSON, Math, Intl };
ctx.globalThis = ctx; ctx.window = ctx;
ctx.__POOL_SHED_GET_DATA__ = () => data; ctx.__POOL_SHED_CURRENT_USER__ = () => user; ctx.__POOL_SHED_CAN_ACCESS__ = () => true; ctx.__POOL_SHED_IS_ADMIN__ = () => true;
let saves = 0; ctx.saveAppData = () => saves++;
vm.createContext(ctx); vm.runInContext(read('public/notifications-command-engine.js'), ctx);
const nc = ctx.PoolShedNotificationsCommand;
const all = nc.list(), orders = all.filter(n => n.category === 'Orders' && n.severity !== 'critical');
assert.ok(orders.length >= 1, 'order updates present');
nc.setMuted('Orders', true);
assert.equal(nc.list().filter(n => n.category === 'Orders' && n.severity !== 'critical').length, 0, 'muted kind leaves the bell');
assert.equal(nc.list({ includeMuted: true }).length, all.length, 'still there when asked for');
assert.ok(nc.list().every(n => n.category !== 'Orders' || n.severity === 'critical'), 'critical always comes through');
nc.setMuted('Orders', false); assert.equal(nc.list().length, all.length, 'unmuting brings them back');
assert.ok(saves >= 2, 'the choice is saved');
const r = nc.markOlderRead(14); assert.ok(r.ok && r.count >= 2, 'older items marked read');
const ws = read('public/notifications-command-workspace.js');
assert.ok(/data-nc-action="read-old"/.test(ws) && /data-nc-mute=/.test(ws) && /nc\.setMuted\(t\.dataset\.ncMute, *!t\.checked\)/.test(ws), 'bell rules wired in the panel');

// column chooser
const lc = read('public/list-columns.js');
assert.ok(/so-list-table/.test(lc) && /pl-table/.test(lc) && /th\.cl-check/.test(lc), 'sales orders, purchase orders, catalogue');
assert.ok(/poolshed:cols:/.test(lc) && /locked: first/.test(lc) && /lc-off/.test(lc), 'kept per list on this computer; first column always stays');
assert.ok(/btn\.textContent !== label/.test(lc), 'button label only changes when needed, so the watcher does not loop');
assert.ok(/\\u2191\\u2193/.test(lc), 'sort arrows ignored in column names');
const idx = read('public/index.html');
assert.ok(idx.includes('list-columns.js?v=1.151.0') && read('public/service-worker.js').includes('./list-columns.js?v=1.151.0'));
assert.ok(read('scripts/css-modules.mjs').includes('system/88-everyday-use.css'));

// Jump to: Do actions
const jt = read('public/jump-to.js');
for (const w of ['Receive a delivery', 'Import stock counts', 'Fill product gaps', 'Unpaid invoiced orders', 'New supplier', 'Ship packed orders', 'Stock insights'])
  assert.ok(jt.includes("'" + w + "'"), w);
assert.ok(/it\.kind === 'do'\) \{ doTask\(it\.id\)/.test(jt) && /item\.kind === 'do'\) return;/.test(jt), 'Do actions run and are not added to Recent');
assert.ok(/\[data-ph-section="Catalogue"\] >> \[data-si-open\]/.test(jt), 'opens the catalogue before pressing its button');
console.log('v1.104 everyday use test passed');
