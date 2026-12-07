// v1.136: Home › Today redone. Checks the page draws from the same data as before, escapes text,
// keeps the detailed analysis and the restock report, and is wired into the build and offline cache.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = read('public/home-today.js');
const ym = (back) => { const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() - back); return d.toISOString().slice(0, 10); };

function run(opts = {}) {
  const store = {
    salesOrders: [
      { id: 'SO-1', status: 'Ready To Ship', created: ym(0), lines: [{ qty: 2, unitPrice: 100, unitCost: 60 }] },
      { id: 'SO-2', status: 'Needs Review', created: ym(1), lines: [{ qty: 1, unitPrice: 50 }] },
      { id: 'SO-3', status: 'Invoiced', created: ym(2), lines: [{ qty: 1, unitPrice: 80, unitCost: 40 }] },
      { id: 'SO-4', status: 'Cancelled', created: ym(0), lines: [{ qty: 9, unitPrice: 999 }] },
      { id: 'SO-5', status: 'Quote', created: ym(0), lines: [{ qty: 9, unitPrice: 999 }] },
      { id: 'SO-6', status: 'Picking', created: ym(9), lines: [{ qty: 1, unitPrice: 10 }] },
    ],
    jobs: opts.jobs || [{ id: 'J-1', name: 'Plant <b>room</b>', status: 'In Progress', customerId: 'C-1' }, { id: 'J-2', name: 'Done', status: 'Completed' }],
    customers: [{ id: 'C-1', name: 'Sample Customer' }],
  };
  const els = { 'screen-dashboard': { innerHTML: '' } };
  let bound = 0, oldCalls = 0;
  const storage = { 'poolshed:jump-recent': JSON.stringify([{ kind: 'record', id: 'SO-1', title: 'SO-1 · <i>x</i>', type: 'Sales order' }]) };
  const g = {
    console, Intl, Date, Math, Number, String, JSON, Object, Array,
    document: { getElementById: id => els[id] || null, addEventListener() {} },
    localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = v; } },
    PoolShedIcon: n => '<svg data-i="' + n + '"></svg>',
    PoolShedFrame: {
      tiles: () => opts.tiles || [{ n: 3, label: 'orders need review', sub: 'status Needs Review', go: ['salesorders', 'Sales Orders'], filter: 'Needs Review' }, { n: 0, label: 'contracts due', go: ['salesorders', 'Contracts'] }],
      homeFigures: () => [{ icon: 'invoice', label: 'Orders taken this month', value: '£200' }, { icon: 'cart', label: 'Open orders', value: '3' }, { icon: 'trend', label: 'Margin this month', value: '40%' }, { label: 'extra' }],
      statusList: () => [{ key: 'Needs Review', name: 'Needs Review', color: '#c80' }, { key: 'Ready To Ship', name: 'Ready To Ship', color: '#080' }, { key: 'Invoiced', name: 'Invoiced', color: '#000' }],
    },
    psDashboardDailyReview: () => opts.review || [],
    dashboardGreeting: () => 'Good morning, Sam',
    isAdminUser: () => !!opts.admin,
    dashboardJobFinancialSummary: j => ({ value: j.id === 'J-1' ? 12500 : 0 }),
  };
  g.window = g; vm.createContext(g);
  g.__store = store; vm.runInContext('var data = __store, active = "dashboard", dashboardView = ' + JSON.stringify(opts.view || 'today') + '; function bindDashboard(){ __bound(); } function renderDashboard(){ __old(); }', g);
  g.__bound = () => bound++; g.__old = () => oldCalls++;
  vm.runInContext(src, g);
  return { g, els, store, storage, get bound() { return bound; }, get oldCalls() { return oldCalls; } };
}

// Draws the page and binds the existing handlers.
let t = run();
vm.runInContext('renderDashboard()', t.g);
let html = t.els['screen-dashboard'].innerHTML;
assert.equal(t.bound, 1, 'existing dashboard handlers are bound');
assert.equal(t.oldCalls, 0, 'the new page replaces the old Today page');
for (const s of ['Good morning, Sam', 'Needs your attention', 'Orders taken · last 6 months', 'Order pipeline', 'Quick actions', 'Recent', 'Biggest open projects', 'Detailed analysis'])
  assert.ok(html.includes(s), 'shows ' + s);
assert.equal((html.match(/class="ht-kpi"/g) || []).length, 4, 'four key figures');
assert.ok(html.includes('Orders to ship') && html.includes('data-home-go="fulfilment|Picking List"'), 'orders to ship figure opens picking');
assert.ok(html.includes('1 thing needs you') && html.includes('3 orders need review') && html.includes('data-home-filter="Needs Review"'), 'to-do list from the frame tiles');
assert.ok(html.includes('All clear: contracts due.'), 'clear items listed');
assert.ok(!html.includes('Daily briefing'), 'AI briefing is for Admins only');
assert.ok(html.includes('Plant &lt;b&gt;room&lt;/b&gt;') && !html.includes('<b>room'), 'project names escaped');
assert.ok(html.includes('SO-1 · &lt;i&gt;x&lt;/i&gt;'), 'recent titles escaped');
assert.ok(html.includes('£13k') && !html.includes('>Done<'), 'open projects only, biggest value shown');
for (const a of ['new-sales-order', 'add-customer', 'new-purchase-order', 'goods-in', 'new-project', 'analytics']) assert.ok(html.includes('data-dashboard-quick="' + a + '"'), 'quick action ' + a);

// Six months of orders taken: cancelled, quotes and older orders left out; margin only on costed lines.
const m = JSON.parse(JSON.stringify(t.g.PoolShedHomeToday._salesByMonth()));
assert.equal(m.length, 6);
assert.equal(m[5].net, 200, 'this month: cancelled and quotes excluded');
assert.equal(m[5].margin, 40, 'margin on costed lines');
assert.equal(m[4].net, 50); assert.equal(m[4].margin, null, 'no margin without costs');
assert.equal(m[3].net, 80, 'invoiced orders still count as taken');
assert.equal(m.reduce((s, x) => s + x.n, 0), 3, 'orders older than six months left out');

// Pipeline: open orders only, by status.
assert.ok(/Needs Review<\/span><b>1<\/b>/.test(html) && /Ready To Ship<\/span><b>1<\/b>/.test(html) && /Picking<\/span><b>1<\/b>/.test(html), 'counts per status, unknown statuses added');
assert.ok(!/>Invoiced<\/span>/.test(html), 'closed statuses not in the pipeline');

// Admins get the briefing; the daily review expands.
t = run({ admin: true, review: [{ id: 'SO-2', type: 'order', text: 'Customer missing' }, { id: 'SO-2', type: 'order', text: 'Due date missing' }] });
html = t.g.PoolShedHomeToday.page();
assert.ok(html.includes('Daily briefing') && html.includes('data-dashboard-ai') && html.includes('id="psDashboardAIResult"'), 'AI briefing kept for Admins');
assert.ok(html.includes('1 record flagged by the daily checks') && html.includes('data-ht-review'), 'daily checks grouped per record');

// Nothing waiting and no projects: calm empty states.
t = run({ tiles: [{ n: 0, label: 'contracts due', go: ['salesorders', 'Contracts'] }], jobs: [] });
html = t.g.PoolShedHomeToday.page();
assert.ok(html.includes('nothing is waiting') && html.includes('Nothing is waiting.') && html.includes('No open projects.'), 'empty states');

// The restock report still uses the original screen.
t = run({ view: 'restockReport' });
vm.runInContext('renderDashboard()', t.g);
assert.equal(t.oldCalls, 1, 'restock report unchanged');

// Wiring.
assert.match(read('public/back-office-frame.js'), /if \(global\.PoolShedHomeToday\) \{ global\.PoolShedHomeToday\.paint\(\); return; \}/, 'frame hands Home over to the new page');
assert.match(read('public/back-office-frame.js'), /homeFigures: homeFigures, statusList: statusList/, 'frame shares its figures');
const ver = read('public/index.html').match(/app\.css\?v=([\d.]+)/)[1];
assert.ok(read('public/index.html').includes('home-today.js?v=' + ver), 'page script loaded');
assert.ok(read('public/service-worker.js').includes('"./home-today.js?v=' + ver + '"'), 'page script cached offline');
assert.ok(read('scripts/css-modules.mjs').includes('99-home-today.css'), 'styles registered');
const css = read('public/assets/css/system/99-home-today.css');
assert.match(css, /container: ht-page \/ inline-size/, 'layout follows the space it has');
assert.match(css, /width: ?100%/, 'container keeps its width');
console.log('home today v1.136: all checks passed');
