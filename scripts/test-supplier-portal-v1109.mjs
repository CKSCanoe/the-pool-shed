// v1.109 supplier portal: private links (hash only), supplier sees only their open POs, replies wait for staff.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { supplierView } from '../server/supplier-portal.js';
const read = f => fs.readFileSync(f, 'utf8');

// what a supplier sees
const snap = { pos: [
  { id: 'PO-1', supplier: 'Carro Pools', status: 'Sent', created: '2026-11-01', due: '2026-12-01', lines: [{ productId: 'P1', qty: 2, received: 0, unitCost: 10, supplierSku: 'C-1' }, { productId: 'X', qty: 1, received: 0, supplierSku: 'POCUSTOM-9', customProductName: 'Special' }] },
  { id: 'PO-2', supplier: 'carro pools ', status: 'Draft - Review', lines: [{ productId: 'P1', qty: 1, received: 0 }] },
  { id: 'PO-3', supplier: 'Carro Pools', status: 'Received', lines: [{ productId: 'P1', qty: 1, received: 1 }] },
  { id: 'PO-4', supplier: 'Other Ltd', status: 'Sent', lines: [{ productId: 'P1', qty: 1, received: 0 }] },
  { id: 'PO-5', supplier: 'Carro Pools', status: 'Confirmed', deliveryMethod: 'Drop Ship to Customer', customerShipTo: '1 Site Rd', lines: [{ productId: 'P1', qty: 1, received: 0 }] }],
  products: [{ id: 'P1', sku: 'AB-1', name: 'Pump' }] };
const v = supplierView(snap, 'Carro Pools');
assert.deepEqual(v.map(p => p.id), ['PO-1', 'PO-5'], 'own placed, open POs only: no drafts, no received, no other suppliers');
assert.deepEqual(v[0].lines.map(l => l.code + '|' + l.ourCode + '|' + l.description), ['C-1|AB-1|Pump', '||Special'], 'internal custom codes hidden');
assert.equal(v[1].deliverTo, '1 Site Rd', 'drop-ship address shown'); assert.equal(v[0].deliverTo, '');

// server: hash only, secret from a header, expiry and revocation, staff roles, origin check, missing table → not set up
const srv = read('server/supplier-portal.js');
assert.ok(/token_hash:hash\(token\)/.test(srv) && /randomBytes\(32\)/.test(srv) && !/token:token,/.test(srv.replace("return send(res,200,{id:row&&row.id,token,", '')), 'only the hash is stored');
assert.ok(/x-supplier-token/.test(srv) && /status!=='live'/.test(srv) && /expires_at\)<new Date\(\)/.test(srv), 'secret in a header; revoked and expired links refused');
assert.ok(/STAFF=new Set\(\['Admin','Management','Manager','Purchasing','Accounts'\]\)/.test(srv) && /appOriginAllowed/.test(srv), 'staff actions need a staff role and our origin');
assert.ok(/recent\.length>=100/.test(srv) && /length<=1000|slice\(0,1000\)/.test(srv), 'replies limited');
assert.ok(srv.includes('Database operation failed \\(404\\)') && /not set up yet/.test(srv), 'missing tables explain themselves');
assert.ok(/searchParams\.has\('supplier-portal'\)\)return supplierPortal\(req,res\)/.test(read('api/workspace-health.js')), 'shares an existing function');
assert.equal(fs.readdirSync('api').filter(f => f.endsWith('.js')).length, 12, 'still 12 server functions');

// database: new tables only, row level security on, no client access
const sql = read('database/036-supplier-portal.sql');
assert.ok(/create table if not exists public\.ps_supplier_links/.test(sql) && /create table if not exists public\.ps_supplier_replies/.test(sql));
assert.ok(/enable row level security/.test(sql) && /revoke all on public\.ps_supplier_links, public\.ps_supplier_replies from anon, authenticated/.test(sql) && !/\bgrant\b/i.test(sql));
assert.ok(!/alter table public\.(?!ps_supplier_)/.test(sql) && !/drop /i.test(sql), 'nothing existing changes');
assert.ok(/drop table if exists public\.ps_supplier_replies/.test(read('database/036-rollback.sql')));

// the page: secret stays after '#', sent in a header; no inline script; served apart from the app shell
const page = read('public/supplier-page.js'), html = read('public/supplier.html'), sw = read('public/service-worker.js'), vc = JSON.parse(read('vercel.json'));
assert.ok(/location\.hash/.test(page) && /'X-Supplier-Token': token/.test(page) && !/supplier-portal=view&|[?&]t=' \+ token/.test(page));
assert.ok(!/<script>/.test(html) && /supplier-page\.js/.test(html) && /noindex/.test(html));
assert.ok(/endsWith\('\/supplier'\)/.test(sw), 'offline helper leaves the page to the network');
assert.ok(vc.rewrites.some(r => r.source === '/supplier' && r.destination === '/supplier.html'));
for (const src of ['/supplier', '/supplier.html']) { const h = vc.headers.find(x => x.source === src); assert.ok(h && h.headers.some(x => x.key === 'Content-Security-Policy' && /script-src 'self'/.test(x.value)) && h.headers.some(x => x.key === 'Referrer-Policy' && x.value === 'no-referrer')); }

// staff side: off by default, Admin switches it, applying a reply
const data = { purchaseOrders: [{ id: 'PO-1', status: 'Sent', due: '2026-12-01' }], settings: {} };
let saves = 0; const doc = { addEventListener(){}, getElementById(){ return null; }, querySelector(){ return null; }, visibilityState: 'visible' };
const ctx = { console, setTimeout: () => 0, setInterval: () => 0, clearTimeout, Date, Math, JSON, Promise, document: doc, MutationObserver: function(){ this.observe = () => {}; }, saveAppData: () => saves++, toast: () => {}, render: () => {}, location: { origin: 'https://x' },
  __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex', role: 'Admin' }), addEventListener(){}, fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) }) };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('public/supplier-portal.js'), ctx);
const S = ctx.PoolShedSupplierPortal;
assert.equal(S.settings().on, false, 'off until switched on');
assert.ok(/Off\. When it is on/.test(S.box('Carro Pools')) && /Switch the supplier portal on/.test(S.box('Carro Pools')));
S.settings().on = true; S.state.replies = [{ id: 'r1', supplier_name: 'Carro Pools', po_id: 'PO-1', kind: 'confirm', confirmed_date: '2026-12-08', created_at: '2026-11-30T10:00:00Z' }, { id: 'r2', supplier_name: 'Carro Pools', po_id: 'PO-1', kind: 'note', note: 'Back order', created_at: '2026-11-30T10:01:00Z' }];
S.apply('r1'); S.apply('r2');
const po = data.purchaseOrders[0];
assert.equal(po.due, '2026-12-08'); assert.equal(po.originalDue, '2026-12-01'); assert.equal(po.status, 'Confirmed'); assert.match(po.supplierNotes, /Carro Pools: Back order/); assert.equal(po.portalReplies.length, 2);
assert.ok(read('public/index.html').includes('supplier-portal.js?v=1.128.0') && read('scripts/css-modules.mjs').includes('system/93-supplier-portal.css'));
console.log('v1.109 supplier portal test passed');
