// v1.136 Home › Today redone, v1.137 My Hub. Checks the page draws from the same data as before, escapes text,
// keeps the detailed analysis and the restock report, starts each role with its own cards and figures, saves each
// person's layout, to-dos and pins in their own record, lets Admins preview other roles, and is wired into the build.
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
    purchaseOrders: [{ id: 'PO-1', supplierId: 'SU-1', status: 'Sent', due: ym(1) }, { id: 'PO-2', status: 'Received', due: ym(1) }],
    suppliers: [{ id: 'SU-1', name: 'Aqua <Supplies>' }],
    jobs: opts.jobs || [{ id: 'J-1', name: 'Plant <b>room</b>', status: 'In Progress', customerId: 'C-1' }, { id: 'J-2', name: 'Done', status: 'Completed' }],
    customers: [{ id: 'C-1', name: 'Sample Customer' }],
  };
  const els = { 'screen-dashboard': { innerHTML: '' } };
  let bound = 0, oldCalls = 0, saves = 0; const listeners = {}, roleCalls = [];
  const storage = { 'poolshed:jump-recent': JSON.stringify([{ kind: 'record', id: 'SO-1', title: 'SO-1 · <i>x</i>', type: 'Sales order' }]) };
  const g = {
    console, Intl, Date, Math, Number, String, JSON, Object, Array, setTimeout: f => f(),
    document: { getElementById: id => els[id] || null, addEventListener: (t, f) => { listeners[t] = f; }, querySelector: () => null },
    localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = v; } },
    PoolShedIcon: n => '<svg data-i="' + n + '"></svg>',
    PoolShedFrame: {
      tiles: () => opts.tiles || [{ n: 3, label: 'orders need review', sub: 'status Needs Review', go: ['salesorders', 'Sales Orders'], filter: 'Needs Review' }, { n: 0, label: 'contracts due', go: ['salesorders', 'Contracts'] }],
      homeFigures: () => [{ icon: 'invoice', label: 'Orders taken this month', value: '£200' }, { icon: 'cart', label: 'Open orders', value: '3' }, { icon: 'trend', label: 'Margin this month', value: '40%' }, { label: 'extra' }],
      withRole: (r, fn) => { roleCalls.push(r); return fn(); },
      statusList: () => [{ key: 'Needs Review', name: 'Needs Review', color: '#c80' }, { key: 'Ready To Ship', name: 'Ready To Ship', color: '#080' }, { key: 'Invoiced', name: 'Invoiced', color: '#000' }],
    },
    psDashboardDailyReview: () => opts.review || [],
    __POOL_SHED_CURRENT_USER__: () => ({ id: opts.uid || 'U-1', name: 'Sam Example', role: opts.role || 'Admin' }),
    __POOL_SHED_ALL_USERS__: () => [{ id: 'U-1', name: 'Sam Example', role: 'Admin' }, { id: 'U-2', name: 'Alex <Sales>', role: 'Sales' }],
    __POOL_SHED_SAVE_APP_DATA__: () => { saves++; },
    dashboardGreeting: () => 'Good morning, Sam',
    isAdminUser: () => !!opts.admin,
    dashboardJobFinancialSummary: j => ({ value: j.id === 'J-1' ? 12500 : 0 }),
  };
  g.window = g; vm.createContext(g);
  g.__store = store; vm.runInContext('var data = __store, active = "dashboard", dashboardView = ' + JSON.stringify(opts.view || 'today') + '; function bindDashboard(){ __bound(); } function renderDashboard(){ __old(); }', g);
  g.__bound = () => bound++; g.__old = () => oldCalls++;
  vm.runInContext(src, g);
  return { g, els, store, storage, listeners, roleCalls, get bound() { return bound; }, get oldCalls() { return oldCalls; }, get saves() { return saves; } };
}

// Draws the page and binds the existing handlers.
let t = run({ role: 'Office' });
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
t = run({ role: 'Admin', admin: true, review: [{ id: 'SO-2', type: 'order', text: 'Customer missing' }, { id: 'SO-2', type: 'order', text: 'Due date missing' }] });
html = t.g.PoolShedHomeToday.page();
assert.ok(html.includes('Daily briefing') && html.includes('data-dashboard-ai') && html.includes('id="psDashboardAIResult"'), 'AI briefing kept for Admins');
assert.ok(html.includes('1 record flagged by the daily checks') && html.includes('data-ht-review'), 'daily checks grouped per record');

// Nothing waiting and no projects: calm empty states.
t = run({ role: 'Office', tiles: [{ n: 0, label: 'contracts due', go: ['salesorders', 'Contracts'] }], jobs: [] });
html = t.g.PoolShedHomeToday.page();
assert.ok(html.includes('nothing is waiting') && html.includes('Nothing is waiting.') && html.includes('No open projects.'), 'empty states');

// The restock report still uses the original screen.
t = run({ view: 'restockReport' });
vm.runInContext('renderDashboard()', t.g);
assert.equal(t.oldCalls, 1, 'restock report unchanged');


// ---------- v1.137 My Hub ----------
const el = (attrs, extra = {}) => Object.assign({ dataset: attrs }, extra);
const click = (t, sel, node) => t.listeners.click({ target: { closest: s => s === '#screen-dashboard ' + sel ? node : null } });
const change = (t, sel, node) => { node.closest = s => s === '#screen-dashboard' ? {} : null; node.matches = s => s === sel; t.listeners.change({ target: node }); };
const page = t => t.g.PoolShedHomeToday.page();
const cardsOf = t => JSON.parse(JSON.stringify(t.g.PoolShedHomeToday._layout()));

// Each role starts with its own cards and figures.
t = run({ role: 'Sales' }); html = page(t);
assert.deepEqual(cardsOf(t).slice(0, 2), ['attention', 'quotes'], 'Sales starts with quotes');
assert.ok(html.includes('Open quotes') && html.includes('Sales hub') && !html.includes('Team today') && !html.includes('Hub for'), 'Sales hub, no team or role picker');
t = run({ role: 'Warehouse' }); html = page(t);
assert.ok(html.includes('Ready to pick') && html.includes('Goods in this week') && html.includes('To pick and ship') && html.includes('Aqua &lt;Supplies&gt;') && !html.includes('Orders taken · last 6 months'), 'Warehouse: picks and goods in, supplier escaped, no sales chart');
assert.ok(html.includes('data-home-recent=') && html.includes('&quot;action&quot;:&quot;salesOrder&quot;') && html.includes('&quot;action&quot;:&quot;purchaseOrder&quot;'), 'rows open the order');
assert.ok(!html.includes('PO-2'), 'received POs left out');
t = run({ role: 'Purchasing' }); html = page(t);
assert.ok(html.includes('Open POs') && html.includes('Deliveries overdue') && html.includes('Core lines to reorder'), 'Purchasing figures');
t = run({ role: 'Admin', admin: true }); html = page(t);
assert.ok(html.includes('Team today') && html.includes('Alex &lt;Sales&gt;') && html.includes('data-hub-preview') && html.includes('Daily briefing'), 'Admin: team, role picker, briefing');

// Admin preview of another role changes nothing and reads figures as that role.
t.g.PoolShedHomeToday._preview('Sales'); html = page(t);
assert.ok(html.includes('Sales hub') && html.includes('Only you see this preview') && html.includes('Open quotes') && !html.includes('data-hub-customise') && !html.includes('Daily briefing'), 'preview shows the Sales start');
assert.ok(t.roleCalls.includes('Sales'), 'figures and to-do list read as the previewed role');
assert.equal(t.saves, 0, 'preview saves nothing');
t.g.PoolShedHomeToday._preview(null);

// Customise: untick, reorder, reset; saved in this person's own record.
t = run({ role: 'Office', uid: 'U-9' });
change(t, '[data-hub-card]', el({ hubCard: 'pipeline' }, { checked: false }));
let rec = t.store.hubLayouts.find(x => x.id === 'U-9');
assert.ok(rec && !rec.cards.includes('pipeline') && t.saves === 1, 'card hidden and saved to this person');
click(t, '[data-hub-move]', el({ hubMove: 'tenders', dir: '-1' }));
assert.deepEqual(JSON.parse(JSON.stringify(rec.cards.filter(x => ['attention', 'tenders'].includes(x)))), ['tenders', 'attention'], 'card moved up within its column');
change(t, '[data-hub-card]', el({ hubCard: 'team' }, { checked: true }));
assert.ok(rec.cards.includes('team'), 'card added');
assert.ok(!cardsOf(t).includes('ai'), 'Admin-only card never offered to others');
t.g.PoolShedHomeToday._customise(true); html = page(t);
assert.ok(html.includes('Customise your hub') && html.includes('Reset to the Office layout') && !html.includes('data-hub-card="ai"'), 'customise panel');
click(t, '[data-hub-reset]', el({}));
assert.equal(rec.cards, null, 'reset to the role layout');
assert.equal(t.store.hubLayouts.length, 1, 'one record per person');

// To-dos: add (escaped), tick, clear done.
const form = { matches: s => s === '#screen-dashboard [data-hub-todo-form]', elements: { text: { value: '  Ring <b>Harbour</b> View ' }, due: { value: '2026-01-01' } } };
t.listeners.submit({ target: form, preventDefault() {} });
assert.equal(rec.todos.length, 1); assert.equal(rec.todos[0].text, 'Ring <b>Harbour</b> View');
html = page(t);
assert.ok(html.includes('Ring &lt;b&gt;Harbour&lt;/b&gt; View') && html.includes('Overdue · '), 'to-do escaped and shown late');
change(t, '[data-hub-todo]', el({ hubTodo: rec.todos[0].id }, { checked: true }));
assert.ok(rec.todos[0].done, 'ticked');
click(t, '[data-hub-clear-done]', el({}));
assert.equal(rec.todos.length, 0, 'done cleared');
form.elements.text.value = '   '; t.listeners.submit({ target: form, preventDefault() {} });
assert.equal(rec.todos.length, 0, 'blank to-do ignored');

// Pins from Recent, then unpin.
const item = { kind: 'record', action: 'salesOrder', id: 'SO-1', title: 'SO-1', type: 'Sales order' };
click(t, '[data-hub-pin]', el({ hubPin: JSON.stringify(item) }));
assert.equal(rec.pins.length, 1); html = page(t);
assert.ok(html.includes('data-hub-unpin="record|SO-1"') && html.includes('aria-pressed="true"'), 'pinned');
click(t, '[data-hub-unpin]', el({ hubUnpin: 'record|SO-1' }));
assert.equal(rec.pins.length, 0, 'unpinned');

// Wiring.
assert.match(read('public/back-office-frame.js'), /if \(global\.PoolShedHomeToday\) \{ global\.PoolShedHomeToday\.paint\(\); return; \}/, 'frame hands Home over to the new page');
assert.match(read('public/back-office-frame.js'), /homeFigures: homeFigures, statusList: statusList, withRole: withRole/, 'frame shares its figures and role preview');
const ver = read('public/index.html').match(/app\.css\?v=([\d.]+)/)[1];
assert.ok(read('public/index.html').includes('home-today.js?v=' + ver), 'page script loaded');
assert.ok(read('public/service-worker.js').includes('"./home-today.js?v=' + ver + '"'), 'page script cached offline');
assert.ok(read('scripts/css-modules.mjs').includes('99-home-today.css'), 'styles registered');
const css = read('public/assets/css/system/99-home-today.css');
assert.match(css, /container: ht-page \/ inline-size/, 'layout follows the space it has');
assert.match(css, /width: ?100%/, 'container keeps its width');
console.log('my hub v1.137: all checks passed');
