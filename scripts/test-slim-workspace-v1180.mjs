// v1.180 A lighter shared workspace with nothing lost (database 047).
// Products are stored without their blank fields; "_slim" lists the optional fields a product never had, so the app
// puts back exactly what it had. Old catalogue-import undo details move to their own table; Undo fetches them.
// The save safety check skips unchanged stock and ledgers. All numbers and names below are invented.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync('public/assets/js/01-legacy-01.js', 'utf8');
const clone = v => JSON.parse(JSON.stringify(v));

// Pull one top-level function out of the app source by matching braces.
function fn(name) {
  const at = src.indexOf('      function ' + name + '(');
  assert(at > 0, name + ' found');
  let i = src.indexOf('{', at), depth = 0;
  for (; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') { depth -= 1; if (depth === 0) break; }
  }
  return src.slice(at, i + 1) + '\n';
}
const ctx = { Map, Set, Array, Object, JSON, String, Number, Error, Boolean };
vm.createContext(ctx);
vm.runInContext(['workspaceProductSlimFields', 'workspaceSlimProduct', 'workspaceUnslimProduct', 'workspaceServerForm',
  'workspaceKeyText', 'workspaceSectionKeys', 'workspaceDeepEqual', 'computeWorkspaceChanges'].map(fn).join(''), ctx);
const { workspaceSlimProduct: slim, workspaceUnslimProduct: unslim, workspaceServerForm: serverForm, workspaceDeepEqual: same,
  computeWorkspaceChanges: changesOf } = ctx;

// Invented products covering every case seen in a real catalogue.
const full = (id, extra = {}) => Object.assign({
  id, sku: 'SKU-' + id, name: 'Sample product ' + id, category: 'Chemicals', supplier: 'Sample Supplier', supplierSku: 'S-' + id,
  cost: 1.5, rrp: 3, trade: 0, wholesale: 0, reorder: 0, deleted: false, purchaseAccount: '', stockAccount: '', salesAccount: '',
  variantSortOrder: 0, warranty: '', barcode: '', variantValue: '', isVariant: false, variantName: '', special: 0,
  parentName: '', parentSku: '', unit: 'Each'
}, extra);
const older = id => { const p = full(id); ['purchaseAccount', 'stockAccount', 'salesAccount', 'variantSortOrder', 'warranty', 'variantValue', 'isVariant', 'variantName', 'special', 'parentName', 'parentSku'].forEach(k => delete p[k]); return p; };
const products = [
  full('P-1'),                                                                         // every field blank
  full('P-2', { barcode: '5000000000001', trade: 2.25, isVariant: true, variantSortOrder: 3, parentSku: 'PAR-1', deleted: true }),
  older('P-3'),                                                                        // made before the optional fields existed
  full('P-4', { warranty: null, special: '0', barcode: 0, variantName: false }),       // blank-looking but different values
  (() => { const p = older('P-5'); p.warranty = ''; p.parentName = 'Parent'; return p; })(),
  full('P-6', { extraNote: 'kept', tags: [] })
];

// 1. Slim form drops only exact blanks, lists absent optional fields, and gives back exactly the same product.
const s1 = slim(products[0]);
assert.equal(s1._slim, '', 'a product with every field has nothing listed');
['trade', 'wholesale', 'reorder', 'deleted', 'barcode', 'isVariant', 'parentSku'].forEach(k => assert(!(k in s1), k + ' blank is dropped'));
assert.equal(s1.cost, 1.5); assert.equal(s1.unit, 'Each');
const s3 = slim(products[2]);
assert.equal(s3._slim, 'purchaseAccount,stockAccount,salesAccount,variantSortOrder,warranty,variantValue,isVariant,variantName,special,parentName,parentSku', 'absent fields listed in the fixed order');
const s4 = slim(products[3]);
assert.equal(s4.warranty, null); assert.equal(s4.special, '0'); assert.equal(s4.barcode, 0); assert.equal(s4.variantName, false);
for (const p of products) {
  const packed = slim(p);
  assert.notEqual(packed, p, 'slimming makes a new object');
  assert(same(unslim(clone(packed)), p), p.id + ': unslimming gives back exactly the same product');
  assert.equal(slim(packed), packed, p.id + ': slimming twice changes nothing');
  assert(JSON.stringify(packed).length <= JSON.stringify(p).length + 12 + packed._slim.length, p.id + ': only ever bigger by the list of fields it never had');
}
assert(JSON.stringify(slim(products[0])).length < JSON.stringify(products[0]).length * 0.7, 'blank-heavy products shrink a lot');
const plain = clone(products[1]);
assert.equal(unslim(plain), plain); assert(same(plain, products[1]), 'a full product (no _slim) is used exactly as it is');
assert.equal(slim(null), null); assert.equal(unslim('text'), 'text');

// 2. The app sends only real changes, whether the server still holds full products or slim ones.
const legacyRaw = { products: clone(products), customers: [{ id: 'C-1', name: 'Sample' }] };
const slimRaw = serverForm(clone(legacyRaw));
const appCopy = { products: clone(products), customers: [{ id: 'C-1', name: 'Sample' }] };
assert(slimRaw.products.every(p => typeof p._slim === 'string'), 'server form slims every product');
assert.equal(legacyRaw.products[0]._slim, undefined, 'server form does not change its input');
assert.equal(changesOf(serverForm(legacyRaw), serverForm(appCopy)).sections.length, 0, 'full products on the server: nothing to send');
assert.equal(changesOf(serverForm(slimRaw), serverForm(appCopy)).sections.length, 0, 'slim products on the server: nothing to send');
const edited = clone(appCopy); edited.products[2].rrp = 4;
let out = changesOf(serverForm(legacyRaw), serverForm(edited));
assert.equal(out.sections.length, 1); assert.equal(out.sections[0].upserts.length, 1, 'one edited product, one record sent');
assert.equal(out.sections[0].upserts[0][1]._slim.split(',').length, 11, 'and it is sent in slim form');
out = changesOf(serverForm(slimRaw), serverForm(edited));
assert.equal(out.sections[0].upserts.length, 1, 'same against slim products');

// 3. The app code: products are unslimmed on every load and saved in slim form, by both save paths.
assert(/source\.products = source\.products\.filter[^\n]*\n\s*workspaceUnslimProduct\(p\);/.test(src), 'normalizeAppData unslims each product first');
assert(src.includes('computeWorkspaceChanges(workspaceServerForm(workspaceRemoteRaw), workspaceServerForm(workspaceAccessView(localSnapshot)))'), 'record saves compare stored forms');
assert(src.includes('snapshot: workspaceServerForm(localSnapshot)'), 'the full save sends slim products');
assert(src.includes('workspaceRemoteRaw = workspaceServerForm(workspaceAccessView(localSnapshot));'), 'the server copy is kept in stored form');

// 4. The app and database list the same fields, in the same order, with the same blank values.
const sql = fs.readFileSync('database/047-workspace-slim.sql', 'utf8');
const sqlFields = [...sql.matchAll(/\((\d+), '([A-Za-z]+)', '([^']*)'::jsonb, (true|false)\)/g)].map(m => [m[2], JSON.parse(m[3]), m[4] === 'true']);
assert.deepEqual(sqlFields, clone(ctx.workspaceProductSlimFields()), 'database 047 and the app list identical slim fields');

// 5. Import history: undo details may live in their own table; Undo fetches them, and keeps them out of the workspace.
const imp = fs.readFileSync('public/assets/js/03-pb-import-governance-v192.js', 'utf8');
assert(imp.includes("b.changesArchived===true&&Number(b.changeCount)>0"), 'an archived import can still be undone');
assert(imp.includes("supabaseClient.rpc('ps_import_batch_changes_get',{w:WORKSPACE_ID,batch:b.id})"), 'Undo fetches the archived details');
assert(/if\(!\(await loadArchivedImportChanges\(b\)\)\)return toast/.test(imp), 'Undo stops with a message if they cannot be loaded');
assert((imp.match(/keepOut\(\)/g) || []).length >= 3, 'archived details are dropped again after Undo or a cancel');

// 6. Database 047 and its rollback, read as text.
assert(/continue when previous is not null and \(previous->ledger\) is not distinct from \(snapshot->ledger\)/.test(sql), 'unchanged ledgers skip the check');
assert(/if previous is null or \(previous->'stock'\) is distinct from \(snapshot->'stock'\)/.test(sql), 'unchanged stock skips the check');
assert(/raise exception 'The record store does not match the workspace for %; nothing was changed'/.test(sql), 'stops if the record store is out of step');
assert(/insert into ps_workspace_revisions\(workspace_id, data, updated_by, updated_at\)/.test(sql), 'keeps a full copy first');
assert(/revoke all on function public\.ps_workspace_slim\(text\) from public, anon, authenticated;/.test(sql), 'only the server can run the change');
const rb = fs.readFileSync('database/047-rollback.sql', 'utf8');
assert(/ps_product_unslim\(r\.data\)/.test(rb) && /jsonb_build_object\('changes', c\.changes\)/.test(rb), 'rollback restores products and import details');
assert(/CREATE OR REPLACE FUNCTION public\.ps_workspace_validate/.test(rb) && /raise exception 'Duplicate ledger event'/.test(rb), 'rollback restores the old check');

// 7. On a real database (PGlite): load every change, slim a sample workspace, prove nothing was lost, then roll back.
let pglite = null;
try { pglite = { ...(await import('@electric-sql/pglite')), ...(await import('@electric-sql/pglite/contrib/pgcrypto')) }; }
catch (error) { if (!process.env.VERCEL) throw error; console.log('! 047 real-database check skipped on Vercel (dev tools not installed); it runs on the release Mac'); }
if (pglite) {
  const { PGlite, pgcrypto } = pglite;
  const pg = new PGlite({ extensions: { pgcrypto } });
  await pg.exec(`create schema auth; create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
create role anon; create role authenticated; create role service_role bypassrls;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.role',true),''),'anon')$$;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
alter table storage.objects enable row level security; create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth, storage to anon, authenticated, service_role;
create function public.next_document_number(p_sequence_key text) returns text language sql security definer as $$select 'X-'||p_sequence_key$$;`);
  const files = ['supabase-setup/Pool-Shed-v1.34-FRESH-SUPABASE-FULL-INSTALL.sql', ...fs.readdirSync('database').filter(f => /^\d{3}-.*\.sql$/.test(f) && !/rollback/.test(f)).sort().map(f => 'database/' + f)];
  assert(files.includes('database/047-workspace-slim.sql'));
  for (const f of files) await pg.exec(fs.readFileSync(f, 'utf8'));
  const W = 'pool-bros-main';
  const one = async (q, p = []) => (await pg.query(q, p)).rows[0];
  const changes = n => Array.from({ length: n }, (_, i) => ({ productId: 'P-' + i, sku: 'SKU-' + i, changeType: 'created', before: null }));
  const original = {
    jobs: [], salesOrders: [], purchaseOrders: [], customers: [{ id: 'C-1', name: 'Sample' }], suppliers: [],
    stock: [{ productId: 'P-1', locationId: 'L1', qty: 5, allocated: 1 }], receiptEvents: [{ id: 'RE-1', qty: 2 }], putawayTransfers: [],
    products: clone(products),
    productImportBatches: [
      { id: 'IMP-1', status: 'Completed', fileName: 'sample.csv', created: 40, changes: changes(40) },
      { id: 'IMP-2', status: 'Saving', fileName: 'busy.csv', changes: changes(3) },
      { id: 'IMP-3', status: 'Undone', fileName: 'old.csv', changes: changes(2) },
      { id: 'IMP-4', status: 'Completed', fileName: 'empty.csv', changes: [] }
    ]
  };
  await pg.query('insert into public.workspace_snapshots(workspace_id,data) values ($1,$2::jsonb)', [W, JSON.stringify(original)]);
  const before = await one('select updated_at, octet_length(data::text) n from public.workspace_snapshots where workspace_id=$1', [W]);
  const seqBefore = Number((await one(`select max(change_seq) s from public.ps_records where workspace_id=$1`, [W])).s || 0);

  const result = (await one('select public.ps_workspace_slim($1) r', [W])).r;
  assert.equal(result.changed, true); assert.equal(result.products_slimmed, products.length); assert.equal(result.imports_archived, 2);
  assert(result.bytes_after < result.bytes_before, 'the workspace is smaller');
  const now = (await one('select data from public.workspace_snapshots where workspace_id=$1', [W])).data;

  // Nothing lost: every product unslims to exactly the original, and the database slims exactly as the app does.
  assert.equal(now.products.length, products.length);
  now.products.forEach((p, i) => {
    assert.equal(typeof p._slim, 'string');
    assert(same(unslim(clone(p)), products[i]), products[i].id + ': database slim form gives back the exact product');
    assert(same(p, slim(products[i])), products[i].id + ': database and app slim forms are identical');
  });
  for (const p of products) {
    const back = (await one('select public.ps_product_unslim(public.ps_product_slim($1::jsonb)) b', [JSON.stringify(p)])).b;
    assert(same(back, p), p.id + ': ps_product_unslim reverses ps_product_slim exactly');
  }
  const b = Object.fromEntries(now.productImportBatches.map(x => [x.id, x]));
  assert.equal(b['IMP-1'].changesArchived, true); assert.equal(b['IMP-1'].changeCount, 40); assert(!('changes' in b['IMP-1']));
  assert.equal(b['IMP-3'].changeCount, 2, 'undone imports are archived too');
  assert.deepEqual(b['IMP-2'].changes, original.productImportBatches[1].changes, 'an import still saving keeps its details');
  assert.deepEqual(b['IMP-4'].changes, [], 'an import with no details is left alone');
  const archived = (await pg.query('select batch_id, changes, change_count from public.ps_import_batch_changes order by batch_id')).rows;
  assert.deepEqual(archived.map(r => r.batch_id), ['IMP-1', 'IMP-3']);
  assert.deepEqual(archived[0].changes, original.productImportBatches[0].changes, 'the archived details are exact');
  ['customers', 'stock', 'receiptEvents'].forEach(k => assert.deepEqual(now[k], original[k], k + ' untouched'));

  // The record store moved with the workspace, with a new change number so every device picks it up.
  for (const sec of ['products', 'productImportBatches']) {
    const rebuilt = (await one(`select coalesce(jsonb_agg(data order by ord),'[]') r from public.ps_records where workspace_id=$1 and section=$2 and deleted_at is null`, [W, sec])).r;
    assert.deepEqual(rebuilt, now[sec], sec + ': record store matches the workspace');
  }
  const seqAfter = Number((await one(`select max(change_seq) s from public.ps_records where workspace_id=$1 and section='products'`, [W])).s);
  assert(seqAfter > seqBefore, 'products carry a new change number');
  assert.equal(Number((await one('select count(*) n from public.ps_record_sync_issues')).n), 0, 'no sync problems recorded');
  const rev = await one('select data from public.ps_workspace_revisions where workspace_id=$1 and updated_at=$2', [W, before.updated_at]);
  assert(rev && same(rev.data, original), 'a full copy of the workspace as it was is kept');
  assert.equal((await one('select public.ps_workspace_slim($1) r', [W])).r.changed, false, 'running it again changes nothing');

  // The safety check still refuses what it refused before; unchanged parts are skipped.
  const validate = async (prev, next) => { try { await pg.query('select public.ps_workspace_validate($1::jsonb,$2::jsonb,true)', [JSON.stringify(prev), JSON.stringify(next)]); return 'OK'; } catch (e) { return e.message; } };
  const badStock = clone(now); badStock.stock[0].allocated = 9;
  assert.match(await validate(now, badStock), /Invalid stock balance/, 'over-allocated stock still refused');
  const lostLedger = clone(now); lostLedger.receiptEvents = [];
  assert.match(await validate(now, lostLedger), /cannot be changed or removed/, 'removing ledger history still refused');
  const dup = clone(now); dup.receiptEvents.push(clone(dup.receiptEvents[0]));
  assert.match(await validate(now, dup), /Duplicate ledger event/, 'duplicate ledger events still refused');
  assert.match(await validate(null, badStock), /Invalid stock balance/, 'a first save is checked in full');
  const other = clone(now); other.customers.push({ id: 'C-2', name: 'Sample 2' });
  assert.equal(await validate(now, other), 'OK', 'an ordinary save passes');

  // Undo details: only workspace members can read them.
  const denied = await pg.query('select public.ps_import_batch_changes_get($1,$2)', [W, 'IMP-1']).then(() => 'OK', e => e.message);
  assert.match(denied, /Workspace access denied/, 'signed-out callers cannot read import details');
  const uid = '00000000-0000-4000-8000-000000000001';
  await pg.query('insert into auth.users(id,email) values ($1,$2)', [uid, 'sample@example.invalid']);
  await pg.query('insert into public.user_profiles(id,email,role) values ($1,$2,$3) on conflict (id) do nothing', [uid, 'sample@example.invalid', 'Admin']);
  await pg.query("update public.user_profiles set active=true where id=$1", [uid]);
  await pg.query("insert into public.ps_workspace_members(workspace_id,user_id,role) values ($1,$2,'admin') on conflict do nothing", [W, uid]);
  await pg.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  const got = (await one('select public.ps_import_batch_changes_get($1,$2) c', [W, 'IMP-1'])).c;
  assert.deepEqual(got, original.productImportBatches[0].changes, 'a member gets the exact undo details');
  await pg.query(`select set_config('request.jwt.claim.sub', '', false)`);

  // Continuity: unslimmed, every record is exactly as it was.
  const restoredView = clone(now); restoredView.products.forEach(unslim);
  assert(same(restoredView.products, original.products), 'continuity: every product exactly as before');

  // Rollback puts every product and import back in full form, exactly.
  await pg.exec(rb);
  const rolled = (await one('select data from public.workspace_snapshots where workspace_id=$1', [W])).data;
  assert(same(rolled.products, original.products), 'rollback: products exactly as before');
  assert(same(rolled.productImportBatches, original.productImportBatches), 'rollback: imports exactly as before');
  assert.equal((await one(`select count(*) n from pg_proc where proname in ('ps_workspace_slim','ps_product_slim','ps_workspace_unslim')`)).n, 0, 'rollback removes the 047 functions');
  await pg.exec(sql);
  const again = (await one('select data from public.workspace_snapshots where workspace_id=$1', [W])).data;
  assert(again.products.every(p => typeof p._slim === 'string') && again.productImportBatches[0].changesArchived === true, '047 applies again after its rollback');
  await pg.close();
}
console.log('Slim workspace v1.180 test passed: blank product fields and old import details leave the workspace with nothing lost; database 047 and its rollback checked.');
