// v1.139: Tenders. Database 043 (staff read and work tenders, only the server stores public notices), the tender reader
// (pool, spa and water-treatment work only; car pools and talent pools never), and the Sales › Tenders page, hub card
// and My work reminders.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
Object.assign(process.env, { SUPABASE_URL: 'https://database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'server-test', APP_ORIGIN: 'https://app.invalid' });

// ---------- database 043 ----------
const sql = read('database/043-tenders.sql'), bare = sql.replace(/--.*$/gm, '');
for (const t of ['ps_tenders', 'ps_tender_runs', 'ps_accreditations']) {
  assert.ok(bare.includes('alter table public.' + t + ' enable row level security;'), t + ' has row security');
  assert.ok(bare.includes('revoke all on public.' + t + ' from public, anon, authenticated;'), t + ' cannot be read or written directly');
}
for (const fn of ['ps_tenders_store(text, jsonb, jsonb)', 'ps_tenders_last_run(text)', 'ps_tender_require(text, text[])']) {
  assert.ok(bare.includes('revoke all on function public.' + fn + ' from public, anon, authenticated;'), fn + ' is server only');
  assert.ok(!bare.includes('grant execute on function public.' + fn), fn + ' never granted');
}
for (const fn of ['ps_tenders_list(text)', 'ps_tender_update(text, jsonb)', 'ps_tender_add(text, jsonb)', 'ps_tender_remove(text, bigint)', 'ps_accreditation_save(text, jsonb)', 'ps_accreditation_remove(text, bigint)'])
  assert.ok(bare.includes('grant execute on function public.' + fn + ' to authenticated;'), fn + ' for signed-in staff');
assert.match(bare, /unique \(workspace_id, source, source_id\)/, 'a public notice is stored once');
const store = bare.slice(bare.indexOf('function public.ps_tenders_store'), bare.indexOf('function public.ps_tenders_last_run'));
assert.ok(!/status\s*=\s*excluded|notes\s*=\s*excluded|owner_id\s*=\s*excluded/.test(store), 're-reading a notice never overwrites status, notes or owner');
assert.match(bare, /array\['Admin','Management','Sales','Office'\]/, 'who works tenders');
assert.match(bare.slice(bare.indexOf('function public.ps_accreditation_save')), /array\['Admin','Management','Office'\]/, 'who edits accreditations');
assert.match(bare.slice(bare.indexOf('function public.ps_tender_add')), /'duplicate', true/, 'the same job is never added twice');
assert.match(bare.slice(bare.indexOf('function public.ps_tender_remove')), /source in \('Constructionline','Other'\)/, 'only hand-added jobs can be removed');
assert.ok(!/\b(alter|drop|update)\s+table\s+(?!public\.ps_(tenders|tender_runs|accreditations))/i.test(bare) && !/create or replace function public\.(?!ps_tender|ps_accreditation)/.test(bare), 'additive: nothing existing changed');
const rb = read('database/043-rollback.sql');
for (const x of ['table if exists public.ps_tenders;', 'table if exists public.ps_tender_runs;', 'table if exists public.ps_accreditations;', 'function if exists public.ps_tenders_list', 'function if exists public.ps_tenders_store'])
  assert.ok(rb.includes('drop ' + x), 'rollback: ' + x);
assert.ok(fs.existsSync(new URL('../scripts/ops/test-043-tenders-staging.sql', import.meta.url)), 'staging proof kept');

// ---------- tender reader ----------
const T = await import('../server/tenders.js');
const now = Date.parse('2026-12-07T12:00:00Z');
assert.equal(T.match('Refurbishment of the learner pool and pool plant at Riverside Leisure Centre'), 'learner pool');
assert.equal(T.match('Swimming lessons for primary schools'), 'swimming');
assert.equal(T.match('Legionella risk assessments and water hygiene'), 'legionella');
assert.equal(T.match('Supply of hot tubs and saunas for a holiday park'), 'hot tubs');
assert.equal(T.match('Pool car hire and fleet management'), '', 'car pools are not ours');
assert.equal(T.match('Talent pool of interim consultants'), '', 'talent pools are not ours');
assert.equal(T.match('Supplier pool for grounds maintenance'), '', 'supplier pools are not ours');
assert.equal(T.match('Roofing works'), '');
assert.equal(T.match('Building works', ['45212212']), 'CPV 45212212', 'swimming-pool construction code matches on its own');
const rel = (o = {}) => ({ ocid: 'ocds-b5fd17-' + (o.id || '1'), id: (o.id || 'a1b2c3d4-0000-0000-0000-000000000001') + '-1', date: '2026-12-06T09:00:00Z',
  buyer: { id: 'B1', name: 'Riverside Council' }, parties: [{ id: 'B1', roles: ['buyer'], address: { region: 'UKK12', locality: 'Exeter', postalCode: 'EX1 1AA' } }],
  tender: Object.assign({ title: 'Leisure centre pool plant replacement', description: 'Replace filters and pumps.', status: 'active', value: { amount: 250000 },
    tenderPeriod: { endDate: '2026-12-20T12:00:00Z' }, classification: { id: '45000000' }, documents: [{ url: 'https://www.contractsfinder.service.gov.uk/Notice/a1b2c3d4-0000-0000-0000-000000000001' }] }, o.tender || {}) });
let x = T.fromRelease(rel(), 'Contracts Finder', now);
assert.equal(x.matched, 'leisure centre pool plant'.replace('leisure centre ', ''), 'matched phrase kept');
assert.equal(x.region, 'South West'); assert.equal(x.value_high, 250000); assert.equal(x.url, 'https://www.contractsfinder.service.gov.uk/Notice/a1b2c3d4-0000-0000-0000-000000000001');
assert.equal(x.closes_at, '2026-12-20T12:00:00Z');
assert.equal(T.fromRelease(rel({ tender: { tenderPeriod: { endDate: '2026-12-01T12:00:00Z' } } }), 'Contracts Finder', now), null, 'closed notices skipped');
assert.equal(T.fromRelease(rel({ tender: { status: 'cancelled' } }), 'Contracts Finder', now), null, 'cancelled notices skipped');
assert.equal(T.fromRelease(rel({ tender: { title: 'Pool cars for social workers', description: '' } }), 'Contracts Finder', now), null, 'not our work skipped');
x = T.fromRelease(rel({ id: '012345-2026' }), 'Find a Tender', now);
assert.equal(x.url, 'https://www.find-tender.service.gov.uk/Notice/012345-2026-1', 'Find a Tender link');

const pages = { cf: { releases: [rel(), rel({ id: 'a1b2c3d4-0000-0000-0000-000000000002', tender: { title: 'Grass cutting' } })], links: { next: 'https://www.contractsfinder.service.gov.uk/next' } },
  cfNext: { releases: [rel()] }, fts: { releases: [rel({ id: '099999-2026', tender: { title: 'Hydrotherapy pool refurbishment' } })] } };
const fetchImpl = async url => url.endsWith('/next') ? { ok: true, json: async () => pages.cfNext } : url.includes('contractsfinder') ? { ok: true, json: async () => pages.cf } : { ok: false, status: 503 };
let got = await T.collect({ fetchImpl, now, services: [T.SERVICES[0], T.SERVICES[1]] });
assert.equal(got.read, 3, 'pages followed'); assert.equal(got.items.length, 1, 'the same notice once; grass cutting dropped');
assert.ok(got.failed.length === 1 && got.failed[0].service === 'Find a Tender' && /503/.test(got.failed[0].error), 'one failing service never stops the other');
const calls = [];
const r = await T.run({ database: async (path, opts) => { calls.push({ path, body: opts.body }); return path.endsWith('last_run') ? null : { added: 1 }; }, w: 'pool-bros-main', fetchImpl, now });
assert.deepEqual(calls.map(c => c.path), ['rpc/ps_tenders_last_run', 'rpc/ps_tenders_store']); assert.equal(r.added, 1);
assert.ok(calls[1].body.items.every(i => !('status' in i) && !('notes' in i) && !('owner_id' in i)), 'the reader never sends status, notes or owner');

const res = () => { const o = { headers: {}, setHeader(k, v) { o.headers[k] = v; }, status(c) { o.code = c; return o; }, json(v) { o.body = v; return o; } }; return o; };
let out = res(); await T.default({ method: 'GET', headers: {} }, out); assert.equal(out.code, 405);
out = res(); await T.default({ method: 'POST', headers: { origin: 'https://evil.example' }, url: '/api/workspace-health?tenders=refresh' }, out); assert.equal(out.code, 403);
const src = read('server/tenders.js');
assert.match(src, /await staff\(req,STAFF_ROLES,/, 'signed-in active staff only');
assert.match(src, /Date\.now\(\)-new Date\(last\)\.getTime\(\)<MIN_GAP_MS/, 'at most every 30 minutes');
assert.ok(!/api[_-]?key|password|constructionline/i.test(src), 'no keys, no logins, Constructionline never read automatically');
const api = read('api/workspace-health.js');
assert.match(api, /searchParams\.has\('tenders'\)\)return tenders\(req,res\)/, 'routed through the existing function');
assert.match(api, /runTenders\(\)\.catch\(error=>/, 'daily job checks tenders; a failure never stops the van reminders or the news');
assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js')).length, 12, 'no new server function');

// ---------- page, hub card and reminders ----------
const day = n => new Date(Date.now() + n * 864e5).toISOString();
const ymd = n => day(n).slice(0, 10);
let tenders = [
  { id: 1, source: 'Contracts Finder', url: 'https://www.contractsfinder.service.gov.uk/Notice/x', title: 'Pool <b>plant</b> works', buyer: 'Riverside Council', region: 'South West', status: 'New', matched: 'pool plant', value_high: 250000, closes_at: day(12), created_at: day(-1) },
  { id: 2, source: 'Constructionline', url: 'javascript:alert(1)', title: 'Hotel spa pool', buyer: 'Hotel Group', status: 'Bidding', closes_at: day(2), owner_id: '11111111-1111-1111-1111-111111111111', owner_name: 'Sam', created_at: day(-5) },
  { id: 3, source: 'Find a Tender', url: 'https://www.find-tender.service.gov.uk/Notice/y', title: 'Hydrotherapy pool', buyer: 'NHS Trust', status: 'Won', created_at: day(-30) },
  { id: 4, source: 'Find a Tender', url: 'https://www.find-tender.service.gov.uk/Notice/z', title: 'Lido refurbishment', buyer: 'Town Council', status: 'Lost', created_at: day(-40) },
  { id: 5, source: 'Contracts Finder', url: 'https://www.contractsfinder.service.gov.uk/Notice/w', title: 'Legionella testing', buyer: 'Schools Trust', status: 'Watching', closes_at: day(5), created_at: day(-3) }];
let accs = [{ id: 1, name: 'Constructionline', level: 'Gold', expires_on: ymd(20) }, { id: 2, name: 'Public liability', level: '£10m', expires_on: ymd(-2) }, { id: 3, name: 'CHAS', expires_on: ymd(200) }];
const rpcs = [], fetches = [], listeners = {}, adapters = {};
let role = 'Sales';
const g = {
  console, Intl, Date, Math, Number, String, JSON, Object, Array, Promise, setTimeout: f => f(),
  document: { getElementById: () => null, addEventListener: (t, f) => { listeners[t] = f; }, querySelector: () => null },
  PoolShedIcon: n => '<svg data-i="' + n + '"></svg>',
  PoolShedActionAuthority: { registerSourceAdapter: (n, f) => { adapters[n] = f; }, refreshSources() {} },
  __POOL_SHED_CURRENT_USER__: () => ({ id: 'U-1', name: 'Sam', role }), __POOL_SHED_WORKSPACE_ID__: () => 'pool-bros-main',
  __POOL_SHED_ALL_USERS__: () => [{ id: '11111111-1111-1111-1111-111111111111', name: 'Sam' }, { id: 'local-user', name: 'Not a real login' }],
  __POOL_SHED_DB__: () => ({ rpc: async (name, args) => { rpcs.push({ name, args }); if (name === 'ps_tenders_list') return { data: { tenders, accreditations: accs, ran_at: day(-1), failed: [] } }; if (name === 'ps_tender_add') return { data: { duplicate: true, id: 2 } }; return { data: { ok: true } }; } }),
  __POOL_SHED_AUTH_TOKEN__: () => 'tok',
  fetch: async (url, opts) => { fetches.push({ url, opts }); return { ok: true, json: async () => ({ read: 40, added: 0 }) }; }
};
g.window = g; vm.createContext(g);
vm.runInContext('var active = "salesorders", activeSubPage = { salesorders: "Tenders" }; function render(){ return "drawn"; }', g);
vm.runInContext(read('public/tenders.js'), g);
const P = g.PoolShedTenders, tick = () => new Promise(r => setTimeout(r, 0));
assert.equal(typeof adapters.tenders, 'function', 'My work reminders registered');
let html = P.page(); for (let i = 0; i < 6; i++) await tick(); html = P.page();
assert.equal(rpcs[0].name, 'ps_tenders_list'); assert.equal(rpcs[0].args.w, 'pool-bros-main');
assert.equal(fetches.length, 1, 'checked over 12 hours ago: the page asks the server to check once');
assert.equal(fetches[0].url, '/api/workspace-health?tenders=refresh'); assert.equal(fetches[0].opts.method, 'POST'); assert.equal(fetches[0].opts.headers.Authorization, 'Bearer tok');
assert.ok(html.includes('Pool &lt;b&gt;plant&lt;/b&gt; works') && !html.includes('<b>plant'), 'titles escaped');
assert.ok(html.includes('href="https://www.contractsfinder.service.gov.uk/Notice/x" target="_blank" rel="noopener noreferrer"'), 'notice opens in a new tab, safely');
assert.ok(!html.includes('javascript:'), 'unsafe links never clickable');
assert.ok(html.includes('href="https://www.constructionline.co.uk/" target="_blank" rel="noopener noreferrer"'), 'Open Constructionline');
assert.ok(html.includes('data-td-add') && html.includes('Add from Constructionline'), 'Sales can add jobs');
assert.equal((html.match(/<li class="td-row/g) || []).length, 3, 'Open shows New, Watching, Bidding and Submitted');
assert.ok(html.includes('Closes ') && html.includes('£250k'), 'closing date and value');
assert.ok(html.includes('SUCCESS RATE') && html.includes('1 won of 2 decided, last 12 months'), 'win rate from decided bids');
assert.ok(html.includes('Expired ') && html.includes('Renew by '), 'accreditation renewals shown');
assert.ok(!html.includes('data-td-acc-new') && !html.includes('data-td-acc-edit'), 'Sales cannot edit accreditations');
assert.ok(!html.includes('value="local-user"'), 'only real logins can own a tender');
const click = node => listeners.click({ target: { closest: s => (s === '.td-page' ? {} : node && node.sel === s ? node : null) } });
click({ sel: '[data-td-filter]', dataset: { tdFilter: 'All' } }); html = P.page();
assert.equal((html.match(/<li class="td-row/g) || []).length, 5, 'All');
click({ sel: '[data-td-filter]', dataset: { tdFilter: 'Won' } }); html = P.page();
assert.equal((html.match(/<li class="td-row/g) || []).length, 1, 'Won');
listeners.change({ target: { closest: s => s === '.td-page' ? {} : null, matches: s => s === '[data-td-status]', dataset: { tdStatus: '1' }, value: 'Watching' } }); await tick();
const upd = rpcs.find(c => c.name === 'ps_tender_update'); assert.deepEqual(JSON.parse(JSON.stringify(upd.args)), { w: 'pool-bros-main', p: { id: 1, status: 'Watching' } }, 'status saved');
const form = { closest: s => s === '.td-page' ? {} : null, matches: s => s === '[data-td-add-form]', elements: { source: { value: 'Constructionline' }, title: { value: ' Hotel spa pool ' }, buyer: { value: 'Hotel Group' }, url: { value: '' }, reference: { value: '' }, value: { value: '£80,000' }, closes_at: { value: '' }, region: { value: '' }, notes: { value: '' } } };
listeners.submit({ target: form, preventDefault() {} }); for (let i = 0; i < 4; i++) await tick();
const add = rpcs.find(c => c.name === 'ps_tender_add'); assert.equal(add.args.p.title, 'Hotel spa pool'); assert.equal(add.args.p.value, '80000', 'pound sign and commas taken out');
html = P.page(); assert.ok(html.includes('already on the list, so it was not added again'), 'duplicate explained');

const rem = JSON.parse(JSON.stringify(adapters.tenders({})));
assert.deepEqual(rem.map(x => x.dedupeKey).sort(), ['accreditation:1:' + ymd(20), 'accreditation:2:' + ymd(-2), 'tender:2:closing', 'tender:5:closing'], 'reminders: bids and watched tenders closing within 7 days, renewals within 30 days');
assert.ok(rem.every(x => x.kind === 'follow_up' && x.source.module === 'salesorders'));
assert.equal(rem.find(x => x.dedupeKey === 'tender:2:closing').priority, 'high', 'two days left is urgent');

const card = P.hubCard();
assert.ok(card.includes('data-card="tenders"') && card.includes('data-home-go="salesorders|Tenders"') && card.includes('Public liability'), 'hub card: open tenders and renewals');
role = 'Warehouse'; html = P.page();
assert.ok(!html.includes('data-td-add') && !html.includes('<select data-td-status'), 'Warehouse can look but not change');

// ---------- wiring ----------
assert.match(read('public/back-office-frame.js'), /\['salesorders', 'Tenders', 'Tenders'\]/, 'in the Sales menu');
assert.match(read('public/assets/js/01-legacy-01.js'), /"Contracts", "Tenders", "Web Orders"/, 'in the classic sidebar');
assert.match(read('public/azzy-guide.js'), /'salesorders\|Tenders'/, 'Azzy explains the page');
const home = read('public/home-today.js');
assert.match(home, /tenders:\s+\{ col: 'main', name: 'Tenders'/, 'hub card registered');
assert.match(home, /Sales:\s+\['attention', 'quotes', 'tenders'/, 'on the Sales hub');
assert.match(read('public/index.html'), /<script src="\.\/tenders\.js\?v=[\d.]+" defer><\/script>/);
assert.match(read('public/service-worker.js'), /"\.\/tenders\.js\?v=[\d.]+"/);
const css = read('public/assets/css/system/99-tenders.css');
assert.match(css, /\.td-row \{/); assert.match(read('scripts/css-modules.mjs'), /system\/99-tenders\.css/);
console.log('tenders v1.139: all checks passed');
