// v1.179 A change the database refuses for a safety rule is never resent as a full workspace upload, and is not resent
// every 30 seconds. It stays on the device, the user is told why once, and it is tried again (small save only) after a
// new edit or after 10 minutes. Database 046 fixes the quote rule that refused every quote deletion.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = fs.readFileSync('public/assets/js/01-legacy-01.js', 'utf8');
const clone = v => JSON.parse(JSON.stringify(v));
const start = src.indexOf('      async function saveRemoteWorkspace(');
const end = src.indexOf('      async function refreshSharedWorkspaceFromRemote(', src.indexOf('      async function saveRemoteWorkspace('));
assert(start > 0 && end > start, 'save block found');
const block = src.slice(start, end);
const helpers = src.slice(src.indexOf('      function workspaceKeyText('), src.indexOf('      async function refreshSharedWorkspaceByDelta('))
  + src.slice(src.indexOf('      function workspaceDeepEqual('), src.indexOf('      // Returns { status: "saved"'));

function makeApp({ local, raw, reply }) {
  const store = new Map([['poolshed:v172:pendingSync', '1']]), calls = [], toasts = [];
  let clock = 1_000_000;
  const st = {
    data: local, workspaceBaseSnapshot: clone(raw), workspaceRemoteRaw: raw, workspaceLocalRevisionCounter: 1,
    remoteWorkspaceUpdatedAt: 'R1', workspaceSaveInFlight: false, workspaceSyncConflict: false, sharedWorkspaceReady: true,
    supabaseClient: { async rpc(name, args) { calls.push(name); return reply(name, args); } },
    supabaseSession: { user: { id: 'U1' } }, navigator: { onLine: true }, WORKSPACE_ID: 'pool-bros-main',
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    normalizeAppData: v => v, clone, writeOfflineSnapshot: async () => true, queueRemoteWorkspaceSave() {}, updateOfflineStatus() {},
    resolveSharedWorkspaceConflict: async () => false, toast: m => toasts.push(m), render() {}, console: { warn() {}, log() {} },
    crypto: globalThis.crypto, TextEncoder, structuredClone, Map, Set, Array, Object, Number, String, Uint8Array, Error, JSON,
    Date: { now: () => clock }, workspaceAccessView: v => v, workspaceAccessRules: null, absorbOthersAfterRecordSave: async () => {}
  };
  st.window = st;
  vm.createContext(st);
  vm.runInContext(helpers, st);
  vm.runInContext(block, st);
  // Date.now() is the test clock; new Date() is only used for the window marker.
  st.Date.prototype = globalThis.Date.prototype;
  return { st, calls, toasts, store, tick: ms => { clock += ms; } };
}
// new Date().toISOString() inside the block needs a constructor: give the vm a Date that keeps the fake now().
function withDate(app) { const fakeNow = app.st.Date.now; const D = function () { return new globalThis.Date(fakeNow()); }; D.now = fakeNow; app.st.Date = D; return app; }

const raw = { quotes: [{ id: 'Q-1', acceptance: null, versions: [] }, { id: 'Q-2', acceptance: null, versions: [] }], quoteSettings: { deletedQuotes: [] } };
const deleted = clone(raw); deleted.quoteSettings.deletedQuotes.push({ quote: deleted.quotes.shift(), deletedAt: '2026-12-21T10:00:00Z' });
const refusal = { data: null, error: { code: 'P0001', message: 'Published or accepted quote history cannot be removed' } };

// 1. Refused per-record save: no full upload, the user is told once, the change stays pending.
{
  const app = withDate(makeApp({ local: deleted, raw, reply: () => refusal }));
  const ok = await app.st.saveRemoteWorkspace(false);
  assert.equal(ok, false);
  assert.deepEqual(app.calls, ['ps_workspace_save_changes'], 'refused change: no full workspace upload');
  assert.equal(app.toasts.length, 1); assert.match(app.toasts[0], /refused your latest change: Published or accepted quote history cannot be removed/);
  assert.equal(app.store.get('poolshed:v172:pendingSync'), '1', 'the change is kept on this device');
  assert.equal(app.st.workspaceSaveInFlight, false);

  // 2. The 30-second retry timer and other triggers do not resend it.
  for (let i = 0; i < 10; i++) { app.tick(30_000); assert.equal(await app.st.saveRemoteWorkspace(false), false); }
  assert.deepEqual(app.calls, ['ps_workspace_save_changes'], 'no resend for 5 minutes of timer ticks');

  // 3. After 10 minutes it is tried once more (small save only), and refused again quietly.
  app.tick(5 * 60_000 + 1);
  await app.st.saveRemoteWorkspace(false);
  assert.deepEqual(app.calls, ['ps_workspace_save_changes', 'ps_workspace_save_changes'], 'retried after 10 minutes, small save only');
  assert.equal(app.toasts.length, 1, 'the same message is not repeated');

  // 4. A new edit is tried straight away.
  app.st.workspaceLocalRevisionCounter = 2;
  await app.st.saveRemoteWorkspace(false);
  assert.equal(app.calls.length, 3, 'a new edit is tried at once');

  // 5. Once the server accepts it (database 046), the refusal clears and the user is told.
  app.st.supabaseClient.rpc = async name => { app.calls.push(name); return { data: { updated_at: 'R2', merged: false }, error: null }; };
  app.st.workspaceLocalRevisionCounter = 3;
  assert.equal(await app.st.saveRemoteWorkspace(false), true);
  assert.equal(app.st.workspaceSaveRefusal, null);
  assert.match(app.toasts.at(-1), /now been shared/);
  assert.equal(app.st.remoteWorkspaceUpdatedAt, 'R2');
}

// 6. A refused full save (per-record saves switched off) is handled the same way.
{
  const app = withDate(makeApp({ local: deleted, raw, reply: name => name === 'ps_workspace_save_changes' ? { data: { fallback: true }, error: null } : refusal }));
  assert.equal(await app.st.saveRemoteWorkspace(false), false);
  assert.deepEqual(app.calls, ['ps_workspace_save_changes', 'ps_workspace_save']);
  app.tick(30_000); await app.st.saveRemoteWorkspace(false);
  assert.equal(app.calls.length, 2, 'refused full save is not repeated every 30 seconds');
}

// 7. Network and other errors keep the old behaviour: full save fallback and normal retries.
{
  const app = withDate(makeApp({ local: deleted, raw, reply: name => name === 'ps_workspace_save_changes' ? { data: null, error: { message: 'Failed to fetch' } } : { data: { updated_at: 'R5' }, error: null } }));
  assert.equal(await app.st.saveRemoteWorkspace(false), true);
  assert.deepEqual(app.calls, ['ps_workspace_save_changes', 'ps_workspace_save'], 'other errors: full save as before');
  assert.equal(app.toasts.length, 0);
}
{
  const app = withDate(makeApp({ local: deleted, raw, reply: () => ({ data: null, error: { message: 'Failed to fetch' } }) }));
  assert.equal(await app.st.saveRemoteWorkspace(false), false);
  app.tick(30_000); await app.st.saveRemoteWorkspace(false);
  assert.equal(app.calls.length, 4, 'network failures still retry on the timer');
}

// 8. Only database rule refusals count, and the status bar says the change was refused.
{
  const app = withDate(makeApp({ local: deleted, raw, reply: () => refusal }));
  assert.equal(app.st.workspaceRuleRefusal({ code: 'P0001', message: ' Safety lock ' }), 'Safety lock');
  assert.equal(app.st.workspaceRuleRefusal({ code: '57014', message: 'canceling statement due to statement timeout' }), '');
  assert.equal(app.st.workspaceRuleRefusal({ message: 'Failed to fetch' }), '');
  assert.equal(app.st.workspaceRuleRefusal(null), '');
}
assert(/Not shared: change refused/.test(src), 'status bar shows a refused change');
assert(/var workspaceSaveRefusal = null;/.test(src) && /var WORKSPACE_REFUSED_RETRY_MS = 10 \* 60 \* 1000;/.test(src), 'hoist-safe declarations');

// 9. Database 046: the quote rule treats acceptance:null as not accepted, lets deleted quotes into Deleted quotes,
//    and both history guards skip their work when quotes/jobs are unchanged. The rollback restores the old guards.
const m = fs.readFileSync('database/046-quote-delete-guard.sql', 'utf8');
const rb = fs.readFileSync('database/046-rollback.sql', 'utf8');
assert(/jsonb_typeof\(before->'acceptance'\) = 'object'/.test(m), 'acceptance counts only when it is an object');
assert(!/->'acceptance' is not null/.test(m.split('\n').filter(l => !/^\s*--/.test(l)).join('\n')), 'no SQL-null test on a JSON field');
assert(/deletedQuotes/.test(m) && /\(binned->'versions'\) @> \(before->'versions'\)/.test(m), 'deleted quotes keep every version');
assert(/v->>'status' = 'Withdrawn' and \(v - 'status'\) = \(ov - 'status'\)/.test(m), 'restore may mark a sent version Withdrawn, nothing else');
assert(/\(old\.data->'quotes'\) is not distinct from \(new\.data->'quotes'\) then return new/.test(m), 'quote guard skips unchanged quotes');
assert(/\(old\.data->'jobs'\) is not distinct from \(new\.data->'jobs'\) then return new/.test(m), 'project guard skips unchanged jobs');
assert(/^begin;/m.test(m) && /^commit;/m.test(m) && /^begin;/m.test(rb) && /^commit;/m.test(rb));
assert(/old_quote->'acceptance' is not null/.test(rb) && /drop function if exists public\.ps_quote_history_problem/.test(rb), 'rollback puts back the old guard');
for (const s of [m, rb]) assert(!/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s) && !/supabase\.co/.test(s), 'no emails or project refs');
// 10. On a real database (PGlite): every change loads, then the 046 guards are tested through real workspace saves,
//     and the 046 rollback shows the old rule refusing a deleted draft (the bug).
// The throwaway database needs the dev tools, which Vercel's build skips (as with the other database tests): skipped
// loudly there, required everywhere else.
let pglite = null;
try { pglite = { ...(await import('@electric-sql/pglite')), ...(await import('@electric-sql/pglite/contrib/pgcrypto')) }; }
catch (error) { if (!process.env.VERCEL) throw error; console.log('! 046 real-database check skipped on Vercel (dev tools not installed); it runs on the release Mac'); }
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
  for (const f of files) await pg.exec(fs.readFileSync(f, 'utf8'));
  const base = { jobs: [], salesOrders: [], purchaseOrders: [], customers: [], products: [], suppliers: [], stock: [], receiptEvents: [], putawayTransfers: [],
    quotes: [{ id: 'Q-T1', status: 'Draft', acceptance: null, versions: [] }, { id: 'Q-T2', status: 'Draft', acceptance: null, versions: [{ id: 'V1', status: 'Draft' }] },
             { id: 'Q-T3', status: 'Accepted', acceptance: { signer: 'Sample' }, versions: [] }],
    quoteSettings: { deletedQuotes: [] } };
  const save = async next => { try { await pg.query('update public.workspace_snapshots set data=$1::jsonb where workspace_id=$2', [JSON.stringify(next), 'W-TEST']); return 'OK'; } catch (e) { return e.message; } };
  const binOf = (d, id) => { const n = clone(d), i = n.quotes.findIndex(q => q.id === id); n.quoteSettings.deletedQuotes.push({ quote: n.quotes.splice(i, 1)[0], deletedAt: '2026-12-21T10:00:00Z' }); return n; };
  await pg.query('insert into public.workspace_snapshots(workspace_id,data) values ($1,$2::jsonb)', ['W-TEST', JSON.stringify(base)]);
  assert.equal(await save(binOf(base, 'Q-T1')), 'OK', '046: a draft with acceptance:null can be deleted');
  await save(base);
  assert.equal(await save(binOf(base, 'Q-T2')), 'OK', '046: a quote with versions goes into Deleted quotes');
  await save(base);
  const dropped = clone(base); dropped.quotes = dropped.quotes.filter(q => q.id !== 'Q-T2');
  assert.match(await save(dropped), /quote history cannot be removed/, '046: versions may not simply vanish');
  assert.match(await save(binOf(base, 'Q-T3')), /Accepted quotes cannot be deleted/, '046: accepted quotes stay');
  const other = clone(base); other.customers = [{ id: 'C1', name: 'Sample' }];
  assert.equal(await save(other), 'OK', '046: saves that do not touch quotes pass');
  await save(base);
  await pg.exec(fs.readFileSync('database/046-rollback.sql', 'utf8'));
  assert.match(await save(binOf(base, 'Q-T1')), /Published or accepted quote history cannot be removed/, 'before 046: deleting even a draft was refused (the bug)');
  await pg.exec(fs.readFileSync('database/046-quote-delete-guard.sql', 'utf8'));
  assert.equal(await save(binOf(base, 'Q-T1')), 'OK', '046 applies again after its rollback');
  await pg.close();
}
console.log('Save refusal v1.179 test passed: refused changes are not resent in full or every 30 seconds; database 046 rules checked.');
