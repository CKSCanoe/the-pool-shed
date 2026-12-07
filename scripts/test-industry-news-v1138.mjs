// v1.138: UK pool industry news. Database 042 (staff read, only the server writes), the feed reader (headline and link
// only, pool stories only, safe links) and the hub card.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
Object.assign(process.env, { SUPABASE_URL: 'https://database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'server-test', APP_ORIGIN: 'https://app.invalid' });

// ---------- database 042 ----------
const sql = read('database/042-industry-news.sql'), bare = sql.replace(/--.*$/gm, '');
for (const t of ['ps_industry_news', 'ps_industry_news_runs']) {
  assert.ok(bare.includes('alter table public.' + t + ' enable row level security;'), t + ' has row security');
  assert.ok(bare.includes('revoke all on public.' + t + ' from public, anon, authenticated;'), t + ' cannot be read or written directly');
}
for (const fn of ['ps_news_store(text, jsonb, jsonb)', 'ps_news_last_run(text)']) {
  assert.ok(bare.includes('revoke all on function public.' + fn + ' from public, anon, authenticated;'), fn + ' is server only');
  assert.ok(!bare.includes('grant execute on function public.' + fn), fn + ' never granted');
}
assert.match(bare, /grant execute on function public\.ps_news_list\(text, integer\) to authenticated;/);
const list = bare.slice(bare.indexOf('function public.ps_news_list'));
assert.match(list, /auth\.uid\(\) is null or not ps_workspace_can_read\(w\)/, 'only signed-in staff of the workspace read the news');
assert.match(bare, /on conflict \(workspace_id, url\) do nothing/, 'a story is stored once');
assert.match(bare, /interval '60 days'/, 'old stories removed');
assert.match(bare, /~ '\^https\?:\/\/'/, 'only web links stored');
assert.ok(!/\b(alter|drop|update)\s+table\s+(?!public\.ps_industry_news)/i.test(bare) && !/create or replace function public\.(?!ps_news_)/.test(bare), 'additive: nothing existing changed');
const rb = read('database/042-rollback.sql');
for (const x of ['function if exists public.ps_news_list', 'function if exists public.ps_news_last_run', 'function if exists public.ps_news_store', 'table if exists public.ps_industry_news_runs', 'table if exists public.ps_industry_news;'])
  assert.ok(rb.includes('drop ' + x), 'rollback: ' + x);

// ---------- feed reader ----------
const N = await import('../server/industry-news.js');
const now = Date.parse('2026-12-07T12:00:00Z');
const rss = `<rss><channel>
<item><title>NEW HEAT PUMP RANGE FOR UK POOLS</title><link>https://trade.example/news/heat-pumps</link><pubDate>Fri, 04 Dec 2026 10:00:00 +0000</pubDate>
  <category><![CDATA[Commercial Pools]]></category><description>Long article text that must never be kept.</description></item>
<item><title>Job opportunity: Pool Plant Operator, Everyone Active</title><link>https://trade.example/jobs/1</link><pubDate>Fri, 04 Dec 2026 10:00:00 +0000</pubDate></item>
<item><title>Very old pool story</title><link>https://trade.example/old</link><pubDate>Mon, 01 Jun 2026 10:00:00 +0000</pubDate></item>
<item><title>Bad link pool story</title><link>javascript:alert(1)</link><pubDate>Fri, 04 Dec 2026 10:00:00 +0000</pubDate></item>
</channel></rss>`;
let items = N.parseFeed(rss, { name: 'Trade', trade: true }, now);
assert.equal(items.length, 1, 'job adverts, old stories and unsafe links dropped');
assert.equal(items[0].title, 'New heat pump range for UK pools', 'all-capitals headline tidied');
assert.equal(items[0].topic, 'Products & water care');
assert.ok(!JSON.stringify(items).includes('Long article text'), 'never the article itself');
const atom = `<feed><entry><title>Government sets out leisure centre pool support</title><link rel="alternate" href="https://www.gov.uk/government/news/pools"/><updated>2026-12-05T09:00:00Z</updated></entry>
<entry><title>Loot box protections</title><link href="https://www.gov.uk/government/news/loot"/><updated>2026-12-05T09:00:00Z</updated></entry></feed>`;
items = N.parseFeed(atom, { name: 'GOV.UK', topic: 'Regulation' }, now);
assert.deepEqual(items.map(i => i.title), ['Government sets out leisure centre pool support'], 'non-trade feeds keep pool stories only');
assert.equal(items[0].topic, 'Regulation');
const bing = `<rss><channel><item><title>Plans for city&#39;s new &#163;41m swimming pool approved</title>
<link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;url=https%3a%2f%2fwww.bbc.co.uk%2fnews%2fpool&amp;c=1</link><pubDate>Wed, 02 Dec 2026 03:30:00 GMT</pubDate><News:Source>BBC</News:Source></item></channel></rss>`;
items = N.parseFeed(bing, { name: 'News search' }, now);
assert.equal(items[0].url, 'https://www.bbc.co.uk/news/pool', 'news-search links go straight to the story');
assert.equal(items[0].title, "Plans for city's new £41m swimming pool approved", 'entities decoded');
assert.equal(items[0].source, 'BBC');
assert.equal(N.dedupe([{ url: 'https://a.example/x', title: 'Same pool story today' }, { url: 'https://b.example/y', title: 'Same pool story today' }, { url: 'https://a.example/x/', title: 'Other' }]).length, 1, 'duplicates dropped');

const fetchImpl = async url => url.includes('poolandspascene') ? { ok: true, text: async () => rss } : url.includes('gov.uk') ? { ok: true, text: async () => atom } : { ok: false, status: 503 };
const got = await N.collect({ fetchImpl, now });
assert.ok(got.items.length >= 2 && got.failed.length >= 1 && got.failed.every(f => /503/.test(f.error)), 'one failing feed never stops the others');
const calls = [];
const r = await N.run({ database: async (path, opts) => { calls.push({ path, body: opts.body }); return { added: 2 }; }, w: 'pool-bros-main', fetchImpl });
assert.equal(calls[0].path, 'rpc/ps_news_store'); assert.equal(r.added, 2);
assert.ok(calls[0].body.items.every(i => Object.keys(i).sort().join() === 'published_at,source,title,topic,url'), 'only headline, source, date, topic and link sent');

// refresh: POST only, from the app, signed-in staff, at most every 30 minutes
const res = () => { const o = { headers: {}, setHeader(k, v) { o.headers[k] = v; }, status(c) { o.code = c; return o; }, json(v) { o.body = v; return o; } }; return o; };
let out = res(); await N.default({ method: 'GET', headers: {} }, out); assert.equal(out.code, 405);
out = res(); await N.default({ method: 'POST', headers: { origin: 'https://evil.example' }, url: '/api/workspace-health?industry-news=refresh' }, out); assert.equal(out.code, 403);
const src = read('server/industry-news.js');
assert.match(src, /await staff\(req,STAFF_ROLES,/, 'signed-in active staff only');
assert.match(src, /MIN_GAP_MS=30\*60\*1000/); assert.match(src, /Date\.now\(\)-new Date\(last\)\.getTime\(\)<MIN_GAP_MS/, 'at most every 30 minutes');
assert.ok(!/SERPAPI|api[_-]?key/i.test(src), 'no keys or paid services');
const api = read('api/workspace-health.js');
assert.match(api, /searchParams\.has\('industry-news'\)\)return industryNews\(req,res\)/, 'routed through the existing function');
assert.match(api, /let news;try\{news=await runIndustryNews\(\);\}catch/, 'daily cron reads the news; a failure never stops the van reminders');
assert.equal(fs.readdirSync(new URL('../api/', import.meta.url)).filter(f => f.endsWith('.js')).length, 12, 'no new server function');

// ---------- hub card ----------
const store = { salesOrders: [], jobs: [], customers: [] }, listeners = {}, fetches = [];
let rows = [
  { id: 1, url: 'https://trade.example/a', title: 'Pool <b>story</b>', source: 'Trade', topic: 'Commercial', published_at: new Date(Date.now() - 3 * 36e5).toISOString() },
  { id: 2, url: 'javascript:alert(1)', title: 'Bad link', source: 'X', topic: 'Regulation', published_at: new Date().toISOString() },
  ...Array.from({ length: 8 }, (_, i) => ({ id: 10 + i, url: 'https://trade.example/r' + i, title: 'Hot tub news ' + i, source: 'Trade', topic: 'Residential & hot tubs', published_at: new Date(Date.now() - 864e5 * (i + 1)).toISOString() }))];
let ranAt = new Date(Date.now() - 20 * 36e5).toISOString();
const g = {
  console, Intl, Date, Math, Number, String, JSON, Object, Array, Promise, setTimeout: f => f(),
  document: { getElementById: () => null, addEventListener: (t, f) => { listeners[t] = f; }, querySelector: () => null },
  localStorage: { getItem: () => null, setItem() {} }, PoolShedIcon: n => '<svg data-i="' + n + '"></svg>',
  PoolShedFrame: { tiles: () => [], homeFigures: () => [], statusList: () => [] },
  __POOL_SHED_CURRENT_USER__: () => ({ id: 'U-1', name: 'Sam', role: 'Sales' }), __POOL_SHED_WORKSPACE_ID__: () => 'pool-bros-main',
  __POOL_SHED_DB__: () => ({ rpc: async (name, args) => { assert.equal(name, 'ps_news_list'); assert.equal(args.w, 'pool-bros-main'); return { data: { items: rows, ran_at: ranAt } }; } }),
  __POOL_SHED_AUTH_TOKEN__: () => 'tok',
  fetch: async (url, opts) => { fetches.push({ url, opts }); ranAt = new Date().toISOString(); return { ok: true, json: async () => ({ found: 3, added: 3 }) }; }
};
g.window = g; vm.createContext(g); g.__store = store;
vm.runInContext('var data = __store, active = "home";', g);
vm.runInContext(read('public/home-today.js'), g);
const H = g.PoolShedHomeToday, tick = () => new Promise(r => setTimeout(r, 0));
assert.ok(JSON.parse(JSON.stringify(H._layout())).includes('news'), 'Sales hub starts with the news');
let html = H.page(); for (let i = 0; i < 6; i++) await tick(); html = H.page();
assert.equal(fetches.length, 1, 'news over 12 hours old: the first hub to open asks the server to read the feeds once');
assert.equal(fetches[0].url, '/api/workspace-health?industry-news=refresh'); assert.equal(fetches[0].opts.method, 'POST'); assert.equal(fetches[0].opts.headers.Authorization, 'Bearer tok');
assert.ok(html.includes('UK pool industry news') && html.includes('3 new stories.'), 'card and refresh result');
assert.ok(html.includes('Pool &lt;b&gt;story&lt;/b&gt;') && !html.includes('<b>story'), 'headlines escaped');
assert.ok(html.includes('href="https://trade.example/a" target="_blank" rel="noopener noreferrer"'), 'opens the story in a new tab, safely');
assert.ok(!html.includes('javascript:') && html.includes('href="#"'), 'unsafe links never clickable');
assert.equal((html.match(/<li><a /g) || []).length, 6, 'six headlines, then Show more');
assert.ok(html.includes('data-hub-news-more') && html.includes('data-hub-news-topic="Residential &amp; hot tubs"'), 'more and topic chips');
const click = (sel, node) => listeners.click({ target: { closest: s => s === '#screen-dashboard ' + sel ? node : null } });
click('[data-hub-news-topic]', { dataset: { hubNewsTopic: 'Commercial' } }); html = H.page();
assert.equal((html.match(/<li><a /g) || []).length, 1, 'topic filter');
click('[data-hub-news-topic]', { dataset: { hubNewsTopic: 'All' } }); click('[data-hub-news-more]', { dataset: {} }); html = H.page();
assert.equal((html.match(/<li><a /g) || []).length, 10, 'show more');
click('[data-hub-news-refresh]', { dataset: {}, disabled: false }); for (let i = 0; i < 6; i++) await tick();
assert.equal(fetches.length, 2, 'Refresh asks the server again (the server decides if it is too soon)');
const css = read('public/assets/css/system/99-home-today.css');
assert.match(css, /\.ht-news a \{/); assert.match(css, /\.ht-chip\.on \{/);
console.log('industry news v1.138: all checks passed');
