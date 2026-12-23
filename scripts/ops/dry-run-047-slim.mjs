#!/usr/bin/env node
// Dry run of database 047 on a private copy of a workspace, in a throwaway local database (PGlite). Nothing is written
// anywhere else. Usage: node scripts/ops/dry-run-047-slim.mjs <workspace-data.json>
// The file is the workspace `data` object (for example from a read-only psql `select data::text ...`). Keep it out of
// the repository: it holds customer data. Prints counts and sizes only, so the output is safe to paste into the log.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/ops/dry-run-047-slim.mjs <workspace-data.json>'); process.exit(2); }
const original = JSON.parse(fs.readFileSync(file, 'utf8'));
const clone = v => JSON.parse(JSON.stringify(v));

const src = fs.readFileSync('public/assets/js/01-legacy-01.js', 'utf8');
function fn(name) {
  const at = src.indexOf('      function ' + name + '(');
  let i = src.indexOf('{', at), depth = 0;
  for (; i < src.length; i += 1) { if (src[i] === '{') depth += 1; else if (src[i] === '}') { depth -= 1; if (!depth) break; } }
  return src.slice(at, i + 1) + '\n';
}
const ctx = { Map, Set, Array, Object, JSON, String, Number, Error, Boolean };
vm.createContext(ctx);
vm.runInContext(['workspaceProductSlimFields', 'workspaceSlimProduct', 'workspaceUnslimProduct', 'workspaceServerForm',
  'workspaceKeyText', 'workspaceSectionKeys', 'workspaceDeepEqual', 'computeWorkspaceChanges'].map(fn).join(''), ctx);
const { workspaceSlimProduct: slim, workspaceUnslimProduct: unslim, workspaceServerForm: serverForm, workspaceDeepEqual: same, computeWorkspaceChanges: changesOf } = ctx;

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
const files = ['supabase-setup/Pool-Shed-v1.34-FRESH-SUPABASE-FULL-INSTALL.sql', ...fs.readdirSync('database').filter(f => /^\d{3}-.*\.sql$/.test(f) && !/rollback/.test(f) && f < '047').sort().map(f => 'database/' + f)];
for (const f of files) await pg.exec(fs.readFileSync(f, 'utf8'));
const W = 'pool-bros-main';
await pg.query('insert into public.workspace_snapshots(workspace_id,data) values ($1,$2::jsonb)', [W, JSON.stringify(original)]);
const issues0 = Number((await pg.query('select count(*) n from public.ps_record_sync_issues')).rows[0].n);
assert.equal(issues0, 0, 'the copy loads into the record store cleanly');

let t = Date.now();
await pg.exec(fs.readFileSync('database/047-workspace-slim.sql', 'utf8'));
const applyMs = Date.now() - t;
const now = (await pg.query('select data from public.workspace_snapshots where workspace_id=$1', [W])).rows[0].data;
const sizeBefore = Buffer.byteLength(JSON.stringify(original)), sizeAfter = Buffer.byteLength(JSON.stringify(now));

let lossless = 0, parity = 0;
now.products.forEach((p, i) => {
  if (same(unslim(clone(p)), original.products[i])) lossless += 1;
  if (same(p, slim(original.products[i]))) parity += 1;
});
const archived = (await pg.query('select batch_id, changes from public.ps_import_batch_changes')).rows;
const exactArchive = archived.every(r => same(r.changes, (original.productImportBatches || []).find(b => b.id === r.batch_id).changes));
const others = Object.keys(original).filter(k => k !== 'products' && k !== 'productImportBatches');
const othersSame = others.every(k => same(now[k], original[k]));
const restored = clone(now); restored.products.forEach(unslim);
restored.productImportBatches = (restored.productImportBatches || []).map(b => {
  const a = archived.find(r => r.batch_id === b.id);
  if (!a || b.changesArchived !== true) return b;
  const x = Object.assign({}, b, { changes: a.changes }); delete x.changesArchived; delete x.changeCount; return x;
});
// What a device holds after loading the slim workspace: products unslimmed, imports as stored. It must have nothing to send.
const appCopy = clone(now); appCopy.products.forEach(unslim);
const noChangesToSend = changesOf(serverForm(now), serverForm(appCopy)).sections.length === 0;
const issues = Number((await pg.query('select count(*) n from public.ps_record_sync_issues')).rows[0].n);
fs.writeFileSync(file.replace(/\.json$/, '') + '-after.json', JSON.stringify(now));
fs.writeFileSync(file.replace(/\.json$/, '') + '-restored.json', JSON.stringify(restored));

t = Date.now();
await pg.exec(fs.readFileSync('database/047-rollback.sql', 'utf8'));
const rollbackMs = Date.now() - t;
const rolled = (await pg.query('select data from public.workspace_snapshots where workspace_id=$1', [W])).rows[0].data;
const rollbackExact = same(rolled, original);
await pg.close();

console.log(`products                ${original.products.length}`);
console.log(`products exact after    ${lossless} (unslimmed = original)`);
console.log(`app/database identical  ${parity}`);
console.log(`imports archived        ${archived.length} (exact copies: ${exactArchive})`);
console.log(`other sections same     ${othersSame} (${others.length} sections)`);
console.log(`app would send nothing  ${noChangesToSend}`);
console.log(`sync problems           ${issues}`);
console.log(`workspace size          ${(sizeBefore / 1e6).toFixed(2)} MB -> ${(sizeAfter / 1e6).toFixed(2)} MB (${Math.round(100 - 100 * sizeAfter / sizeBefore)}% smaller)`);
console.log(`rollback exact          ${rollbackExact}`);
console.log(`local timings           047 ${applyMs} ms, rollback ${rollbackMs} ms (PGlite, not the live server)`);
const ok = lossless === original.products.length && parity === original.products.length && exactArchive && othersSame && noChangesToSend && issues === 0 && rollbackExact;
console.log(ok ? '\nPASS · nothing lost, and the rollback gives back the exact workspace' : '\nFAIL');
process.exit(ok ? 0 : 1);
