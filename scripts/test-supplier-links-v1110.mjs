// v1.110: supplier links can be deleted; the server reads a request body whether or not Vercel has already parsed it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { Readable } from 'node:stream';
import { body } from '../server/supplier-portal.js';
const read = f => fs.readFileSync(f, 'utf8');

// request body: already parsed object, already read string/Buffer, already-ended stream, raw stream, too large
assert.deepEqual(await body({ body: { supplier: 'A' } }), { supplier: 'A' }, 'parsed body used as-is');
assert.deepEqual(await body({ body: '{"supplier":"B"}' }), { supplier: 'B' }, 'string body parsed');
assert.deepEqual(await body({ body: Buffer.from('{"supplier":"C"}') }), { supplier: 'C' }, 'buffer body parsed');
assert.deepEqual(await body({ readableEnded: true }), {}, 'a stream already read does not hang');
assert.deepEqual(await body(Readable.from([Buffer.from('{"supplier":'), Buffer.from('"D"}')])), { supplier: 'D' }, 'raw stream still read');
await assert.rejects(body({ body: 'x'.repeat(20001) }), e => e.statusCode === 413);

// server: delete action, staff only, scoped to this workspace
const srv = read('server/supplier-portal.js');
const del = srv.slice(srv.indexOf("action==='delete'"), srv.indexOf("action==='replies'"));
assert.ok(srv.indexOf("const u=await staff(req)") < srv.indexOf("action==='delete'"), 'delete is a staff action');
assert.ok(/method:'DELETE'/.test(del) && /&workspace_id=eq\.'\+eq\(W\(\)\)/.test(del) && /req\.method!=='POST'/.test(del), 'delete removes one link in this workspace, POST only');
assert.ok(/references public\.ps_supplier_links\(id\) on delete cascade/.test(read('database/036-supplier-portal.sql')), 'its replies go with it (no database change needed)');

// staff screen: Delete on every link, confirm first, friendly message when the server cannot be reached
const data = { purchaseOrders: [], settings: { supplierPortal: { on: true } } };
const calls = [];
const doc = { addEventListener(){}, getElementById(){ return null; }, querySelector(){ return null; }, visibilityState: 'visible' };
const ctx = { console, setTimeout: () => 0, setInterval: () => 0, clearTimeout, Date, Math, JSON, Promise, document: doc, MutationObserver: function(){ this.observe = () => {}; }, saveAppData: () => {}, toast: () => {}, render: () => {}, location: { origin: 'https://x' },
  __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex', role: 'Admin' }), addEventListener(){},
  fetch: (u, o) => { calls.push([u, o && o.method]); return Promise.reject(new TypeError('Failed to fetch')); } };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('public/supplier-portal.js'), ctx);
const S = ctx.PoolShedSupplierPortal;
const future = new Date(Date.now() + 864e5).toISOString();
S.state.links['Carro Pools'] = [{ id: 'L1', label: 'Office', status: 'live', expires_at: future, created_at: future }, { id: 'L2', label: 'Old', status: 'revoked', revoked_at: future, expires_at: future, created_at: future }];
const html = S.box('Carro Pools');
assert.equal((html.match(/data-spo-delete="/g) || []).length, 2, 'Delete on live and switched-off links');
assert.equal((html.match(/data-spo-revoke="/g) || []).length, 1, 'Switch off only on the live link');
const page = read('public/supplier-portal.js');
assert.ok(/Delete this link\?/.test(page) && /danger: true/.test(page) && /api\('delete'/.test(page), 'asks before deleting');
await S.loadReplies();
assert.match(S.state.status, /could not reach its server/, 'a network failure explains itself instead of "Failed to fetch"');
assert.ok(read('public/assets/css/system/93-supplier-portal.css').includes('.spo-acts button.danger'));
console.log('supplier links v1.110: ok');
