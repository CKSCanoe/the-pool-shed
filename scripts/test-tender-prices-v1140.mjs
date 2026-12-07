// v1.140: tender prices and Pool Bros' success rate. Database 044 (three new columns; list, update and add read and
// write them) and the page: value or estimate and our price on every tender, the price fields, "Use as our price" from a
// linked quote, and the success-rate panel (last 12 months, by number and by value, public vs Constructionline).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// ---------- database 044 ----------
const bare = read('database/044-tender-prices.sql').replace(/--.*$/gm, '');
for (const c of ['value_estimate numeric(14,2)', 'bid_value numeric(14,2)', 'decided_at timestamptz'])
  assert.ok(bare.includes('alter table public.ps_tenders add column if not exists ' + c + ';'), 'new column ' + c);
assert.ok(!/drop column|alter column|drop table/i.test(bare), 'additive: no column changed or removed');
assert.ok(!/create or replace function public\.(?!ps_tenders_list|ps_tender_update|ps_tender_add|ps_tender_money)/.test(bare), 'only the tender functions are replaced');
assert.ok(bare.includes('revoke all on function public.ps_tender_money(text) from public, anon, authenticated;') && !bare.includes('grant execute on function public.ps_tender_money'), 'amount helper is internal');
for (const fn of ['ps_tenders_list(text)', 'ps_tender_update(text, jsonb)', 'ps_tender_add(text, jsonb)']) {
  assert.ok(bare.includes('revoke all on function public.' + fn + ' from public, anon;'), fn + ' not for the public key');
  assert.ok(bare.includes('grant execute on function public.' + fn + ' to authenticated;'), fn + ' for signed-in staff');
}
const upd = bare.slice(bare.indexOf('function public.ps_tender_update'), bare.indexOf('function public.ps_tender_add'));
assert.match(upd, /ps_tender_require\(w, array\['Admin','Management','Sales','Office'\]\)/, 'same people can change tenders');
assert.match(upd, /decided_at = case when new_status in \('Won','Lost'\)/, 'won or lost date kept');
assert.match(upd, /when t\.status = new_status then coalesce\(t\.decided_at, now\(\)\)/, 'saving notes later keeps the decided date');
assert.match(bare, /'\^\\d\{1,12\}\(\\\.\\d\{1,2\}\)\?\$'/, 'amounts: positive pounds and pence only');
const list = bare.slice(bare.indexOf('function public.ps_tenders_list'), bare.indexOf('function public.ps_tender_update'));
assert.match(list, /t\.value_estimate, t\.bid_value/); assert.match(list, /t\.decided_at/);
assert.match(list, /auth\.uid\(\) is null or not ps_workspace_can_read\(w\)/, 'list still for staff of the workspace only');
const rb = read('database/044-rollback.sql');
for (const x of ['drop column if exists decided_at', 'drop column if exists bid_value', 'drop column if exists value_estimate', 'drop function if exists public.ps_tender_money(text)'])
  assert.ok(rb.includes(x), 'rollback: ' + x);
assert.equal((rb.match(/create or replace function public\.ps_tender(s_list|_update|_add)\(/g) || []).length, 3, 'rollback puts back the 043 functions');
assert.ok(fs.existsSync(new URL('../scripts/ops/test-044-tender-prices-staging.sql', import.meta.url)), 'staging proof kept');

// ---------- page ----------
const day = n => new Date(Date.now() + n * 864e5).toISOString();
const T = (id, o) => Object.assign({ id, source: 'Contracts Finder', url: 'https://www.contractsfinder.service.gov.uk/Notice/' + id, title: 'Tender ' + id, buyer: 'Buyer ' + id, status: 'New', created_at: day(-60) }, o);
const tenders = [
  T(1, { status: 'Won', bid_value: 231500, value_high: 250000, decided_at: day(-30) }),
  T(2, { status: 'Lost', bid_value: 100000, value_high: 120000, decided_at: day(-60) }),
  T(3, { source: 'Constructionline', status: 'Won', bid_value: 70000, value_estimate: 80000, decided_at: day(-10) }),
  T(4, { source: 'Constructionline', status: 'Lost', value_estimate: 50000, decided_at: day(-20) }),
  T(5, { status: 'Lost', bid_value: 999999, decided_at: day(-500) }),
  T(6, { status: 'Bidding', value_estimate: 40000, closes_at: day(9), linked_ref: 'Q-1042' }),
  T(7, { status: 'Submitted', bid_value: 60000, value_low: 50000, value_high: 70000, closes_at: day(3) }),
  T(8, { status: 'New', closes_at: day(20) })];
const rpcs = [], listeners = {};
const g = {
  console, Intl, Date, Math, Number, String, JSON, Object, Array, Promise, setTimeout: f => f(),
  document: { getElementById: () => null, addEventListener: (t, f) => { listeners[t] = f; }, querySelector: () => null },
  PoolShedIcon: () => '', PoolShedActionAuthority: { registerSourceAdapter() {}, refreshSources() {} },
  PoolShedQuoteStudio: { listQuotes: () => [{ id: 'Q-1042' }], totals: () => ({ net: 38250.5 }) },
  __POOL_SHED_CURRENT_USER__: () => ({ id: 'U-1', role: 'Sales' }), __POOL_SHED_WORKSPACE_ID__: () => 'pool-bros-main', __POOL_SHED_ALL_USERS__: () => [],
  __POOL_SHED_DB__: () => ({ rpc: async (name, args) => { rpcs.push({ name, args }); return { data: name === 'ps_tenders_list' ? { tenders, accreditations: [], ran_at: new Date().toISOString(), failed: [] } : { ok: true, id: 9 } }; } }),
  __POOL_SHED_AUTH_TOKEN__: () => 'tok', fetch: async () => ({ ok: true, json: async () => ({}) })
};
g.window = g; vm.createContext(g);
vm.runInContext('var data = { salesOrders: [] }, active = "salesorders", activeSubPage = { salesorders: "Tenders" }; function render(){}', g);
vm.runInContext(read('public/tenders.js'), g);
const P = g.PoolShedTenders, tick = () => new Promise(r => setTimeout(r, 0));
P.page(); for (let i = 0; i < 6; i++) await tick();

const s = JSON.parse(JSON.stringify(P._stats()));
assert.equal(s.decided, 4, 'only decisions in the last 12 months count'); assert.equal(s.won, 2); assert.equal(s.rate, 50);
assert.equal(s.pricedValue, 401500, 'value bid on priced decided tenders'); assert.equal(s.pricedWon, 301500); assert.equal(s.valueRate, 75, 'win rate by value');
assert.equal(s.wonValue, 301500, 'work won at our price'); assert.equal(s.unpriced, 1, 'one decided bid has no price');
assert.deepEqual(s.pub, { n: 2, won: 1 }); assert.deepEqual(s.hand, { n: 2, won: 1 }, 'public vs Constructionline');
assert.equal(s.play, 2); assert.equal(s.playValue, 100000, 'in play: our price, otherwise the value or estimate');

assert.equal(P._priceLine(tenders[0]), 'Value £250k · Our price £231,500');
assert.equal(P._priceLine(tenders[3]), 'Estimated £50k · Our price not entered', 'decided without a price is flagged');
assert.equal(P._priceLine(tenders[6]), 'Value £50k–£70k · Our price £60,000');
assert.equal(P._priceLine(tenders[7]), 'Value not published');

let html = P.page();
assert.ok(html.includes('Pool Bros success rate') && html.includes('WIN RATE BY VALUE') && html.includes('75%'), 'success panel');
assert.ok(html.includes('£301,500 won of £401,500 bid'));
assert.ok(html.includes('Public tenders: 50% (1 of 2) · Constructionline and other: 50% (1 of 2)'));
assert.ok(html.includes('SUCCESS RATE') && html.includes('2 won of 4 decided, last 12 months'), 'key figure: success rate');
assert.ok(html.includes('class="td-price">Value £50k–£70k · Our price £60,000<'), 'price on each row');
assert.ok(html.includes('name="bid_value"') === false, 'price fields only in the open tender and the add form');

P._state.open[6] = true; html = P.page();
assert.ok(html.includes('Estimated value (£)<input name="value_estimate" inputmode="decimal" value="40000"'), 'estimate field filled');
assert.ok(html.includes('name="bid_value" inputmode="decimal" value=""'), 'our price field');
assert.ok(html.includes('Q-1042 totals £38,251 ex VAT.') && html.includes('data-td-use-quote="38250.5"'), 'offer the linked quote total as our price');
const form = { closest: s => s === '.td-page' ? {} : null, matches: s => s === '[data-td-notes-form]', dataset: { tdNotesForm: '6' },
  elements: { notes: { value: '' }, linked_ref: { value: 'Q-1042' }, value_estimate: { value: '£40,000' }, bid_value: { value: '38,250.50' } } };
listeners.submit({ target: form, preventDefault() {} }); await tick();
const u = rpcs.find(c => c.name === 'ps_tender_update');
assert.deepEqual(JSON.parse(JSON.stringify(u.args.p)), { id: 6, notes: '', linked_ref: 'Q-1042', value_estimate: '40000', bid_value: '38250.50' }, 'prices saved without £ or commas');
const inp = { value: '' }, btn = { dataset: { tdUseQuote: '38250.5' }, closest: s => s === 'form' ? { elements: { bid_value: inp } } : null };
listeners.click({ target: { closest: s => s === '.td-page' ? {} : s === '[data-td-use-quote]' ? btn : null } });
assert.equal(inp.value, '38250.5', 'Use as our price fills the field');

P._state.adding = true; html = P.page();
assert.ok(html.includes('Value or estimate (£)') && html.includes('Our price (£)<input name="bid_value"'), 'add form asks for both');
const card = P.hubCard(); assert.ok(card.includes('50% success, last 12 months'), 'hub card shows the success rate');
assert.match(read('public/assets/css/system/99-tenders.css'), /\.td-stats li \{/);
console.log('tender prices v1.140: all checks passed');
