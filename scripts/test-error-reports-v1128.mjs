// v1.128: errors on people's screens are caught, cleaned and sent to the database; Admins see them in Settings › Errors.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = read('public/error-reports.js');

function sandbox(opts = {}) {
  const listeners = {}, docListeners = {}, store = new Map(), calls = [], logged = [];
  let signedIn = opts.signedIn !== false;
  const db = { rpc: async (name, args) => {
    calls.push({ name, args: JSON.parse(JSON.stringify(args)) });
    if (!signedIn) return { error: { message: 'permission denied for function ps_error_report' } };
    if (name === 'ps_error_reports_list') return { data: opts.rows || [] };
    return { data: { ok: true } };
  } };
  const win = {
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
    __POOL_SHED_DB__: () => db, __POOL_SHED_WORKSPACE_ID__: () => 'pool-bros-main',
    navigator: { onLine: true, userAgent: 'TestBrowser/1.0' },
    console: { error: (...a) => logged.push(a), log() {}, warn() {} },
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    setTimeout: () => 0, clearTimeout() {}, location: { pathname: '/' }, Date, JSON, Math, Promise, Set, Error, Object, Array, String, Number, RegExp
  };
  win.window = win;
  win.document = { title: 'Sales Orders · The Pool Shed', currentScript: { src: 'https://app.example/error-reports.js?v=1.144.0' },
    addEventListener: (t, f) => { (docListeners[t] = docListeners[t] || []).push(f); }, visibilityState: 'visible' };
  vm.createContext(win);
  vm.runInContext(src, win);
  const fire = (t, e) => (listeners[t] || []).forEach(f => f(e));
  const queue = () => JSON.parse(store.get('poolshed:errorQueue') || '[]');
  return { win, g: vm.runInContext('window', win), api: win.PoolShedErrorReports, fire, queue, calls, logged, signIn: () => { signedIn = true; }, docListeners };
}

// cleaning
let s = sandbox();
const { _scrub: scrub, _where: where } = s.api;
assert.equal(scrub('Customer sam.jones@example.co.uk not found'), 'Customer [email] not found');
assert.equal(scrub('bad eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc123 token'), 'bad [token] token');
assert.equal(scrub('GET https://x.supabase.co/rest/v1/x?apikey=secret123&a=1'), 'GET /rest/v1/x?apikey=[hidden]&a=1');
assert.equal(scrub('#access_token=abc.def&type=x'), '#access_token=[hidden]&type=x');
assert.equal(where('TypeError: x\n    at f (https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2:1:2)\n    at g (https://app.example/sales-workspace.js?v=1.144.0:120:7)'), 'sales-workspace.js:120:7', 'first frame of our own code');
assert.equal(where('g@https://app.example/assets/js/01-legacy-01.js?v=1.144.0:55:3'), '01-legacy-01.js:55:3', 'Safari stack format');
assert.equal(s.api.version, '1.144.0');

// an uncaught error is queued once, cleaned, and sent
const err = new TypeError("Cannot read properties of undefined (reading 'lines') for a@b.com");
err.stack = "TypeError: Cannot read properties of undefined\n    at so2 (https://app.example/sales-workspace.js?v=1.144.0:88:12)";
s.fire('error', { target: s.g, error: err, filename: 'https://app.example/sales-workspace.js?v=1.144.0', lineno: 88, colno: 12 });
s.fire('error', { target: s.g, error: err });
assert.equal(s.queue().length, 1, 'the same error is reported once per page');
const q0 = s.queue()[0];
assert.equal(q0.kind, 'error'); assert.equal(q0.source, 'sales-workspace.js:88:12'); assert.equal(q0.version, '1.144.0');
assert.match(q0.message, /^TypeError: Cannot read .*\[email\]$/); assert.equal(q0.page, 'Sales Orders · The Pool Shed');
assert.ok(q0.fingerprint && !q0.message.includes('a@b.com'));
await s.api.flush();
assert.equal(s.calls.length, 1); assert.equal(s.calls[0].name, 'ps_error_report'); assert.equal(s.calls[0].args.w, 'pool-bros-main');
assert.equal(s.calls[0].args.r.source, 'sales-workspace.js:88:12');
assert.equal(s.queue().length, 0, 'sent reports leave the device');

// noise is ignored: a picture that failed to load, browser extensions, weak signal, offline
s.fire('error', { target: { tagName: 'IMG' } });
s.fire('error', { target: s.g, error: Object.assign(new Error('boom'), { stack: 'Error: boom\n at chrome-extension://abc/x.js:1:1' }) });
s.fire('unhandledrejection', { reason: new TypeError('Failed to fetch') });
s.fire('error', { target: s.g, message: 'Script error.', error: null });
s.fire('error', { target: s.g, message: 'ResizeObserver loop completed with undelivered notifications.' });
s.win.navigator.onLine = false; s.fire('error', { target: s.g, error: new Error('while offline') }); s.win.navigator.onLine = true;
assert.equal(s.queue().length, 0, 'noise is not reported');

// failed promises and errors the app logs are reported; the log still happens
s.fire('unhandledrejection', { reason: new Error('Save failed: record key mismatch') });
s.win.console.error('Project labour module failed to load', new Error('import failed'));
assert.equal(s.logged.length, 1, 'console.error still logs');
assert.deepEqual(s.queue().map(r => r.kind), ['promise', 'console']);
assert.match(s.queue()[1].message, /^Project labour module failed to load — import failed$/);

// before sign-in: reports wait on the device, then go once signed in
s = sandbox({ signedIn: false });
s.fire('error', { target: s.g, error: new Error('early') });
await s.api.flush();
assert.equal(s.queue().length, 1, 'kept while not signed in');
s.signIn(); await s.api.flush();
assert.equal(s.queue().length, 0, 'sent once signed in');

// one page cannot flood: at most 25 different errors
s = sandbox({ signedIn: false });
for (let i = 0; i < 40; i += 1) s.fire('error', { target: s.g, error: new Error('distinct problem ' + 'x'.repeat(i)) });
assert.equal(s.queue().length, 20, 'at most 20 wait on the device');

// reporting never breaks the app
s = sandbox();
assert.doesNotThrow(() => s.fire('error', { target: s.g, error: { get message() { throw new Error('nasty'); } } }));

// Settings › Errors: rows shown with text escaped
s = sandbox({ rows: [{ id: 7, kind: 'error', message: '<img src=x onerror=alert(1)>', source: 'a.js:1', stack: 'at a', page: 'Today', browser: 'Safari', times: 3,
  app_version: '1.144.0', first_seen: new Date().toISOString(), last_seen: new Date().toISOString(), first_user_name: 'Sam', last_user_name: 'Alex' }] });
s.api.settingsBody(); s.api._view.loading = false; s.api._view.rows = null;
// load as the page does
await (async () => { s.api._view.rows = (await s.win.__POOL_SHED_DB__().rpc('ps_error_reports_list', {})).data; })();
const html = s.api.settingsBody();
assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;') && !html.includes('<img src=x'), 'messages are escaped');
assert.ok(html.includes('Sam, Alex') && html.includes('data-er-clear="7"') && html.includes('Clear all') && html.includes('Crash'));
s.api._view.rows = [];
assert.match(s.api.settingsBody(), /No errors reported/);

// wiring
const idx = read('public/index.html'), sw = read('public/service-worker.js'), set = read('public/settings-command-workspace.js');
const at = name => idx.indexOf(name);
assert.ok(at('error-reports.js') > at('config.js') && at('error-reports.js') < at('identity-authority.js') && at('error-reports.js') < at('01-legacy-01.js'), 'loaded first, so errors while opening are caught');
assert.ok(/error-reports\.js\?v=\d/.test(sw), 'available offline');
assert.ok(/'Audit & Security','Errors'\]/.test(set) && /'Errors':errorsPage/.test(set), 'Settings › Errors');
assert.ok(!read('public/back-office-frame.js').includes("'Errors'"), 'the top menu keeps its 7 Settings items; Errors is in the Settings list');
assert.ok(read('scripts/css-modules.mjs').includes('system/97-error-reports.css'));
const sql = read('database/040-error-reports.sql');
assert.ok(/revoke all on public\.ps_error_reports from public, anon, authenticated/.test(sql) && /current_user_is_admin\(\)/.test(sql));

console.log('Error reports v1.128: caught, cleaned, deduplicated, kept until sign-in, noise ignored, Admin list escaped');
