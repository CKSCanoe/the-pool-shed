#!/usr/bin/env node
// Pool Shed 046 check: runs the quote history rules from database/046-quote-delete-guard.sql against invented quotes and
// (read-only) against the live workspace, without creating anything in the database. The function body is a single SQL
// query, so it is run as a sub-query with old_data/new_data supplied as columns.
// Usage: set -a && . ./.env.phase0.local && set +a && node scripts/ops/test-046-quote-guard.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const DB = process.env.SUPABASE_DB_URL;
if (!DB) { console.error('SUPABASE_DB_URL is not set'); process.exit(2); }
const PSQL = fs.existsSync('/opt/homebrew/opt/libpq/bin/psql') ? '/opt/homebrew/opt/libpq/bin/psql' : 'psql';
const sql = fs.readFileSync(new URL('../../database/046-quote-delete-guard.sql', import.meta.url), 'utf8');
const body = sql.split('$fn$')[1].trim().replace(/;\s*$/, '');
const tag = '$j' + Math.random().toString(36).slice(2, 8) + '$';
const lit = v => tag + JSON.stringify(v) + tag + '::jsonb';
function run(query) {
  const out = execFileSync(PSQL, [DB, '-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', '-c', 'set default_transaction_read_only=on;', '-f', '-'],
    { input: query, encoding: 'utf8', env: { ...process.env, PGCONNECT_TIMEOUT: '20' } });
  return out.trim();
}
const check = (o, n) => run(`select coalesce((${body}), 'OK') from (select ${lit(o)} as old_data, ${lit(n)} as new_data) params;`);

const v1 = { id: 'V1', status: 'Published', publicationId: '00000000-0000-4000-8000-000000000001', total: 100 };
const draft = { id: 'Q-T1', status: 'Draft', acceptance: null, versions: [] };
const sent = { id: 'Q-T2', status: 'Sent', acceptance: null, versions: [v1] };
const signed = { id: 'Q-T3', status: 'Accepted', acceptance: { signer: 'Sample', at: '2026-01-01' }, versions: [{ ...v1, id: 'V3', status: 'Accepted' }] };
const ws = (quotes, bin = []) => ({ quotes, quoteSettings: { deletedQuotes: bin.map(q => ({ quote: q, deletedAt: '2026-12-21T10:00:00Z' })) } });

const cases = [
  ['nothing changed', ws([draft, sent, signed]), ws([draft, sent, signed]), 'OK'],
  ['draft with acceptance:null deleted into the bin', ws([draft, sent]), ws([sent], [draft]), 'OK'],
  ['draft with acceptance:null removed outright (no versions)', ws([draft]), ws([]), 'OK'],
  ['sent quote deleted into the bin with its versions', ws([sent]), ws([], [sent]), 'OK'],
  ['sent quote removed without the bin', ws([sent]), ws([]), 'Published or accepted quote history cannot be removed'],
  ['sent quote binned but its versions dropped', ws([sent]), ws([], [{ ...sent, versions: [] }]), 'Published or accepted quote history cannot be removed'],
  ['accepted quote removed', ws([signed]), ws([], [signed]), 'Accepted quotes cannot be deleted'],
  ['restore: Published version marked Withdrawn', ws([sent]), ws([{ ...sent, status: 'Draft', versions: [{ ...v1, status: 'Withdrawn' }] }]), 'OK'],
  ['published version content changed', ws([sent]), ws([{ ...sent, versions: [{ ...v1, total: 999 }] }]), 'Published quote versions are immutable'],
  ['withdrawn version with changed content', ws([sent]), ws([{ ...sent, versions: [{ ...v1, status: 'Withdrawn', total: 999 }] }]), 'Published quote versions are immutable'],
  ['accepted version cannot become Withdrawn', ws([signed]), ws([{ ...signed, versions: [{ ...signed.versions[0], status: 'Withdrawn' }] }]), 'Published quote versions are immutable'],
  ['customer signs (acceptance null to object)', ws([sent]), ws([{ ...sent, acceptance: { signer: 'Sample' } }]), 'OK'],
  ['accepted evidence changed', ws([signed]), ws([{ ...signed, acceptance: { signer: 'Other' } }]), 'Accepted quote evidence is immutable'],
  ['new quote added', ws([draft]), ws([draft, sent]), 'OK'],
  ['no quotes list at all', {}, {}, 'OK'],
];
let failed = 0;
for (const [name, o, n, want] of cases) {
  const got = check(o, n);
  const ok = got === want;
  if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : `  (got "${got}", want "${want}")`));
}

// The bug: a JSON null acceptance counts as "present" to an SQL null test.
const oldRule = run(`select (${lit({ acceptance: null })}->'acceptance') is not null;`);
console.log((oldRule === 't' ? 'PASS ' : 'FAIL ') + 'old rule saw acceptance:null as accepted (t = the bug): ' + oldRule);
if (oldRule !== 't') failed++;

// Live workspace, read-only: unchanged, and each quote moved into Deleted quotes.
const live = run(`select coalesce((${body}), 'OK') from (select data as old_data, data as new_data from workspace_snapshots where workspace_id='pool-bros-main') params;`);
console.log((live === 'OK' ? 'PASS ' : 'FAIL ') + 'live workspace unchanged: ' + live);
if (live !== 'OK') failed++;
const ids = run(`select string_agg(q->>'id', ',') from workspace_snapshots, jsonb_array_elements(data->'quotes') q where workspace_id='pool-bros-main';`).split(',').filter(Boolean);
for (const id of ids) {
  const moved = run(`with s as (select data from workspace_snapshots where workspace_id='pool-bros-main'),
    q as (select q from s, jsonb_array_elements(s.data->'quotes') q where q->>'id'='${id.replace(/'/g, "''")}'),
    n as (select jsonb_set(jsonb_set(s.data, '{quotes}', (select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(s.data->'quotes') x where x->>'id' <> '${id.replace(/'/g, "''")}')),
                 '{quoteSettings,deletedQuotes}', coalesce(s.data->'quoteSettings'->'deletedQuotes','[]'::jsonb) || jsonb_build_array(jsonb_build_object('quote',(select q from q),'deletedAt','2026-12-21T10:00:00Z')), true) as data from s)
    select coalesce((${body}), 'OK') from (select s.data as old_data, n.data as new_data from s, n) params;`);
  console.log((moved === 'OK' ? 'PASS ' : 'FAIL ') + `live quote ${id} deleted into Deleted quotes: ` + moved);
  if (moved !== 'OK') failed++;
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll 046 quote rule checks passed');
process.exit(failed ? 1 : 0);
