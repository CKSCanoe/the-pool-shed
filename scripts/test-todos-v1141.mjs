// v1.141 My to-dos upgraded: colour labels (renamable), High priority, due dates coloured by urgency, grouped
// Overdue / Today / Next 7 days / Later / No date, filters, edit in place, done list, overdue to-dos in "Needs your
// attention". Older to-dos (text, due, done only) carry on unchanged; everything stays in the person's own hub record.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ymd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const todos = [
  { id: 'TD-old', text: 'Old style <b>to-do</b>', due: ymd(-3), done: false },            // saved before v1.141: no colour, no priority
  { id: 'TD-a', text: 'Ring Harbour View', due: ymd(0), colour: 'red', high: true, done: false },
  { id: 'TD-b', text: 'Send drawings', due: ymd(3), colour: 'blue', done: false },
  { id: 'TD-c', text: 'Book SPATEX', due: ymd(40), colour: 'purple', done: false },
  { id: 'TD-d', text: 'Read the trade mag', due: '', done: false },
  { id: 'TD-e', text: 'Done thing', due: ymd(-1), done: true, doneAt: new Date().toISOString() },
  { id: 'TD-f', text: 'Bad colour kept safe', colour: 'red" onmouseover="x', done: false }];
const store = { salesOrders: [], jobs: [], customers: [], hubLayouts: [{ id: 'U-1', cards: null, todos: JSON.parse(JSON.stringify(todos)), pins: [] }] };
const els = { 'screen-dashboard': { innerHTML: '' } }, listeners = {}; let saves = 0;
const g = {
  console, Intl, Date, Math, Number, String, JSON, Object, Array, setTimeout: f => f(),
  document: { getElementById: id => els[id] || null, addEventListener: (t, f) => { listeners[t] = f; }, querySelector: () => null },
  localStorage: { getItem: () => null, setItem() {} }, PoolShedIcon: n => '<svg data-i="' + n + '"></svg>',
  PoolShedFrame: { tiles: () => [], homeFigures: () => [], statusList: () => [], withRole: (r, fn) => fn() },
  __POOL_SHED_CURRENT_USER__: () => ({ id: 'U-1', name: 'Sam', role: 'Office' }), __POOL_SHED_ALL_USERS__: () => [],
  __POOL_SHED_SAVE_APP_DATA__: () => { saves++; }, dashboardGreeting: () => 'Hello'
};
g.window = g; vm.createContext(g); g.__store = store;
vm.runInContext('var data = __store, active = "dashboard", dashboardView = "today"; function bindDashboard(){} function renderDashboard(){}', g);
vm.runInContext(read('public/home-today.js'), g);
const H = g.PoolShedHomeToday, rec = store.hubLayouts[0];
const page = () => { vm.runInContext('renderDashboard()', g); return els['screen-dashboard'].innerHTML; };
const card = () => { const h = page(), i = h.indexOf('data-card="todos"'); return h.slice(i, h.indexOf('</section>', i)); };
const click = (sel, node) => listeners.click({ target: { closest: s => s === '#screen-dashboard ' + sel ? node : null } });
const el = (dataset, extra = {}) => Object.assign({ dataset }, extra);

let html = page(), c = card();
assert.ok(html.includes('1 of your to-dos is overdue') && html.includes('data-hub-todo-show="overdue"'), 'overdue to-dos reach Needs your attention');
assert.ok(c.includes('1 overdue · 1 due today · 6 to do'), 'header counts');
assert.ok(c.includes('Old style &lt;b&gt;to-do&lt;/b&gt;') && !c.includes('<b>to-do'), 'old to-do still shown, escaped');
const order = ['Overdue', 'Today', 'Next 7 days', 'Later', 'No date'].map(g1 => c.indexOf('ht-td-group ' + { Overdue: 'overdue', Today: 'today', 'Next 7 days': 'week', Later: 'later', 'No date': 'none' }[g1]));
assert.ok(order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), 'grouped Overdue, Today, Next 7 days, Later, No date');
assert.ok(c.includes('class="ht-td-due overdue">Overdue · ') && c.includes('class="ht-td-due today">Today<') && c.includes('class="ht-td-due week">'), 'due dates coloured by urgency');
assert.ok(c.includes('class="ht-td high" data-c="red"') && c.includes('class="ht-td-flag">High<'), 'colour and High priority');
assert.ok(c.includes('<i class="ht-dot" data-c="red"></i>Urgent') && c.includes('Office') && c.includes('Personal'), 'colour names shown');
assert.ok(!c.includes('onmouseover'), 'unknown colours never reach the page');
assert.ok(c.includes('Show done (1)') && !c.includes('Done thing'), 'done list folded away');
assert.ok(c.includes('data-hub-todo-filter="c:red"') && c.includes('aria-label="Urgent, 1"') && c.includes('data-hub-todo-filter="overdue"'), 'filters by when and by colour');

click('[data-hub-todo-filter]', el({ hubTodoFilter: 'c:blue' })); c = card();
assert.ok(c.includes('Send drawings') && !c.includes('Ring Harbour View'), 'colour filter');
click('[data-hub-todo-filter]', el({ hubTodoFilter: 'all' }));

// add with colour, priority and a quick date
const due = { value: '' };
const addForm = { matches: s => s === '#screen-dashboard [data-hub-todo-form]', elements: { text: { value: ' Chase <i>PO</i> ' }, due, colour: { value: 'green' }, high: { checked: true } } };
click('[data-hub-todo-quick]', el({ hubTodoQuick: '1' }, { closest: () => addForm }));
assert.equal(due.value, ymd(1), 'Tomorrow fills the date');
listeners.submit({ target: addForm, preventDefault() {} });
const added = rec.todos[rec.todos.length - 1];
assert.deepEqual(JSON.parse(JSON.stringify({ text: added.text, due: added.due, colour: added.colour, high: added.high, done: added.done })), { text: 'Chase <i>PO</i>', due: ymd(1), colour: 'green', high: true, done: false });
listeners.submit({ target: { matches: addForm.matches, elements: { text: { value: 'x' }, due: { value: 'nope' }, colour: { value: 'pink' }, high: { checked: false } } }, preventDefault() {} });
assert.equal(rec.todos[rec.todos.length - 1].colour, '', 'unknown colour refused'); assert.equal(rec.todos[rec.todos.length - 1].due, '', 'bad date refused');

// edit in place
click('[data-hub-todo-edit]', el({ hubTodoEdit: 'TD-old' })); c = card();
assert.ok(c.includes('data-hub-todo-edit-form="TD-old"') && c.includes('value="Old style &lt;b&gt;to-do&lt;/b&gt;"'), 'edit form');
listeners.submit({ target: { matches: s => s === '#screen-dashboard [data-hub-todo-edit-form]', dataset: { hubTodoEditForm: 'TD-old' }, elements: { text: { value: 'Old one, now amber' }, due: { value: ymd(2) }, colour: { value: 'amber' }, high: { checked: false } } }, preventDefault() {} });
const old = rec.todos.find(x => x.id === 'TD-old');
assert.ok(old.text === 'Old one, now amber' && old.colour === 'amber' && old.due === ymd(2) && !old.done, 'edited and kept');
html = page(); assert.ok(!html.includes('of your to-dos is overdue'), 'no longer overdue');

// rename colours, reset
click('[data-hub-todo-labels]', el({})); c = card(); assert.ok(c.includes('Name your colours'));
listeners.submit({ target: { matches: s => s === '#screen-dashboard [data-hub-todo-labels-form]', elements: { red: { value: 'Today!' }, amber: { value: 'Follow up' }, green: { value: '' }, blue: { value: 'Quotes <x>' }, purple: { value: 'Personal' } } }, preventDefault() {} });
assert.deepEqual(JSON.parse(JSON.stringify(rec.todoLabels)), { red: 'Today!', blue: 'Quotes <x>' }, 'only changed names kept');
c = card(); assert.ok(c.includes('Today!') && c.includes('Quotes &lt;x&gt;'), 'names used and escaped');
click('[data-hub-todo-labels-reset]', el({})); assert.equal(rec.todoLabels, undefined, 'reset');

// done list and clear done
click('[data-hub-todo-done-toggle]', el({})); c = card(); assert.ok(c.includes('Done thing') && c.includes('class="ht-td-due done">Done'), 'done list');
click('[data-hub-clear-done]', el({})); assert.ok(!rec.todos.some(x => x.done), 'clear done');
assert.equal(store.hubLayouts.length, 1, 'still one record per person'); assert.ok(saves > 0);

// role preview never shows (or changes) your own list
H._preview('Sales'); c = card(); assert.ok(c.includes('Each person keeps their own list.') && !c.includes('Send drawings'));
H._preview(null);

const css = read('public/assets/css/system/99-home-today.css');
for (const k of ['red', 'amber', 'green', 'blue', 'purple']) assert.ok(css.includes('[data-c="' + k + '"] { --td-c:'), 'colour ' + k);
assert.match(css, /\.ht-td-due\.overdue/); assert.ok(!/ht-todo-list/.test(css), 'old list styles removed');
console.log('my to-dos v1.141: all checks passed');
