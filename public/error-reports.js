/* Pool Shed error reports (v1.128). When something breaks on someone's screen, Pool Shed now finds out.
   Catches uncaught errors, failed promises and errors the app logs, and sends a short report to the database
   (ps_error_report, database 040): message, file and line, the page title, app version and browser. The same error is
   sent once per page load and counted on the server. Email addresses and sign-in tokens are blanked out first.
   Reports made before sign-in, or while offline, wait on this device (up to 20) and are sent once signed in.
   Admins see them in Settings › Errors. Loaded first, so errors while Pool Shed opens are caught too. */
(function(global){
'use strict';
if (typeof document === 'undefined' || global.PoolShedErrorReports) return;
var KEY = 'poolshed:errorQueue', MAX_QUEUE = 20, MAX_PER_PAGE = 25, MAX_CONSOLE = 10;
var me = document.currentScript && document.currentScript.src || '';
var VERSION = (me.match(/[?&]v=(\d+\.\d+\.\d+)/) || [])[1] || '';
var seen = new Set(), sentThisPage = 0, consoleCount = 0, flushing = false, timer = null;
var W = function(){ return typeof global.__POOL_SHED_WORKSPACE_ID__ === 'function' ? global.__POOL_SHED_WORKSPACE_ID__() : 'pool-bros-main'; };
var DB = function(){ return typeof global.__POOL_SHED_DB__ === 'function' ? global.__POOL_SHED_DB__() : null; };

function scrub(text){
  return String(text == null ? '' : text)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}(\.[A-Za-z0-9_-]+){0,2}/g, '[token]')
    .replace(/((?:access|refresh)_token|apikey|api_key|token|code)=[^&#\s"']+/gi, '$1=[hidden]')
    .replace(/https?:\/\/[^/\s"')]+/g, '');
}
// file:line of the first frame that is Pool Shed's own code
function where(stack, fallback){
  var lines = String(stack || '').split('\n');
  for (var i = 0; i < lines.length; i += 1) {
    var m = lines[i].match(/([\w./-]+\.(?:js|html))(?:\?[^:\s)]*)?:(\d+)(?::(\d+))?/);
    if (m && !/supabase|jsdelivr|extension/.test(lines[i])) return m[1].replace(/^.*\//, '') + ':' + m[2] + (m[3] ? ':' + m[3] : '');
  }
  return fallback || '';
}
function hash(text){ var h = 2166136261; for (var i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
function fingerprint(kind, message, source){ return hash(kind + '|' + String(message).replace(/\d+/g, '#').slice(0, 200) + '|' + source); }
function ignore(message, source, stack){
  var all = String(message) + ' ' + String(source) + ' ' + String(stack);
  if (/(chrome|moz|safari|safari-web)-extension:\/\//.test(all)) return true;
  if (/ResizeObserver loop/.test(message)) return true;
  if (/^Script error\.?$/.test(String(message).trim()) && !source) return true;           // another site's script: no detail
  if (/Failed to fetch|Load failed|NetworkError|network error|AbortError|The user aborted/i.test(message)) return true; // weak signal
  if (!global.navigator || navigator.onLine === false) return true;
  return false;
}
function readQueue(){ try { var q = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(q) ? q : []; } catch (_) { return []; } }
function writeQueue(q){ try { if (q.length) localStorage.setItem(KEY, JSON.stringify(q.slice(-MAX_QUEUE))); else localStorage.removeItem(KEY); } catch (_) {} }

function report(kind, error, extra){
  try {
    var message = error && error.message ? (error.name && error.name !== 'Error' ? error.name + ': ' : '') + error.message : String(error == null ? 'Unknown error' : error);
    var stack = error && error.stack ? String(error.stack) : '';
    var source = where(stack, extra && extra.source);
    if (ignore(message, source, stack)) return false;
    var r = { kind: kind, version: VERSION, message: scrub(message).slice(0, 500), source: scrub(source).slice(0, 300),
      stack: scrub(stack).slice(0, 4000), page: scrub(document.title || location.pathname).slice(0, 200),
      browser: String(navigator.userAgent || '').slice(0, 200) };
    r.fingerprint = fingerprint(kind, r.message, r.source);
    if (seen.has(r.fingerprint) || sentThisPage >= MAX_PER_PAGE) return false;
    seen.add(r.fingerprint); sentThisPage += 1;
    var q = readQueue(); q.push(r); writeQueue(q);
    schedule(500);
    return true;
  } catch (_) { return false; }                                                            // reporting must never break the app
}
function schedule(ms){ clearTimeout(timer); timer = setTimeout(flush, ms); }
async function flush(){
  if (flushing) return; var q = readQueue(); if (!q.length) return;
  var db = DB(); if (!db || typeof db.rpc !== 'function' || navigator.onLine === false) return schedule(15000);
  flushing = true;
  try {
    while (q.length) {
      var res = await db.rpc('ps_error_report', { w: W(), r: q[0] });
      if (res && res.error) {
        if (/denied|JWT|not authenticated|permission/i.test(String(res.error.message || res.error))) break; // not signed in yet: keep
        q.shift();                                                                         // a report the server will not take
      } else q.shift();
      writeQueue(q);
    }
  } catch (_) { /* offline or not ready: try later */ }
  finally { flushing = false; writeQueue(q); if (q.length) schedule(30000); }
}

global.addEventListener('error', function(e){
  if (!e || (e.target && e.target !== global)) return;                                     // a picture or file that failed to load
  report('error', e.error || e.message, { source: e.filename ? String(e.filename).replace(/\?.*$/, '').replace(/^.*\//, '') + ':' + e.lineno + ':' + e.colno : '' });
});
global.addEventListener('unhandledrejection', function(e){ report('promise', e && e.reason); });
global.addEventListener('online', function(){ schedule(2000); });
document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') schedule(2000); });
// errors the app catches and logs are reported too (most real failures end up here)
if (global.console && typeof console.error === 'function') {
  var original = console.error;
  console.error = function(){
    try {
      if (consoleCount < MAX_CONSOLE) {
        var args = Array.prototype.slice.call(arguments), err = args.find(function(a){ return a instanceof Error; });
        var text = args.filter(function(a){ return typeof a === 'string'; }).join(' ');
        if (err || text) { consoleCount += 1; report('console', err ? Object.assign(Object.create(err), { message: (text ? text + ' — ' : '') + err.message, name: err.name, stack: err.stack }) : text); }
      }
    } catch (_) {}
    return original.apply(this, arguments);
  };
}
// queued reports from an earlier visit: send once Pool Shed is connected
global.addEventListener('load', function(){ schedule(8000); });

// ---------- Settings › Errors (Admins) ----------
var view = { rows: null, loading: false, msg: null };
function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
function ago(t){ var s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000); if (s < 90) return 'just now'; if (s < 5400) return Math.round(s / 60) + ' min ago'; if (s < 129600) return Math.round(s / 3600) + ' h ago'; return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
var KIND = { error: 'Crash', promise: 'Failed step', console: 'Logged' };
function redraw(){ try { if (typeof global.render === 'function') global.render(); } catch (_) {} }
async function load(){
  var db = DB(); view.loading = true; view.msg = null;
  try { if (!db) throw new Error('Not connected. Sign in again.'); var r = await db.rpc('ps_error_reports_list', { w: W(), max_rows: 200 }); if (r.error) throw new Error(String(r.error.message || r.error).replace(/^.*?ERROR:\s*/, '')); view.rows = r.data || []; }
  catch (e) { view.rows = []; view.msg = e.message; }
  finally { view.loading = false; redraw(); }
}
async function clear(ids){
  var db = DB(); if (!db) return;
  var r = await db.rpc('ps_error_reports_clear', { w: W(), ids: ids || null });
  view.msg = r.error ? String(r.error.message || r.error) : null;
  if (r.error) return redraw();
  view.rows = (view.rows || []).filter(function(x){ return ids && ids.indexOf(x.id) < 0; }); redraw();
}
function settingsBody(){
  if (view.rows === null && !view.loading) { view.loading = true; setTimeout(load, 0); }
  var rows = view.rows || [], pending = readQueue().length;
  var head = '<section class="settings-panel"><header><div><h2>Errors from people\'s screens</h2><p>Pool Shed sends these automatically when something goes wrong in someone\'s browser. The same error is counted, not listed again. Email addresses and sign-in tokens are blanked out; reports older than 90 days are removed.' + (pending ? ' ' + pending + ' waiting to send from this device.' : '') + '</p></div>' +
    '<div class="settings-head-actions"><button type="button" class="settings-btn" data-er-refresh>Refresh</button>' + (rows.length ? '<button type="button" class="settings-btn danger" data-er-clear-all>Clear all</button>' : '') + '</div></header>';
  if (view.msg) head += '<div class="settings-callout warn"><strong>Could not load errors</strong><p>' + esc(view.msg) + '</p></div>';
  if (view.loading && !rows.length) return head + '<div class="settings-panel-body"><p class="muted">Loading…</p></div></section>';
  if (!rows.length) return head + '<div class="settings-panel-body"><div class="settings-callout good"><strong>No errors reported.</strong><p>Pool Shed is running cleanly.</p></div></div></section>';
  return head + '<div class="settings-panel-body settings-table-wrap"><table class="settings-table er-table"><thead><tr><th>Last seen</th><th>What went wrong</th><th>Version</th><th>Times</th><th>Who</th><th></th></tr></thead><tbody>' +
    rows.map(function(x){
      var who = x.last_user_name && x.first_user_name && x.last_user_name !== x.first_user_name ? esc(x.first_user_name) + ', ' + esc(x.last_user_name) : esc(x.last_user_name || x.first_user_name || '');
      return '<tr><td title="' + esc(new Date(x.last_seen).toLocaleString('en-GB')) + '">' + esc(ago(x.last_seen)) + '</td>' +
        '<td><details class="er-detail"><summary><span class="settings-pill">' + esc(KIND[x.kind] || x.kind) + '</span> ' + esc(x.message) + '</summary>' +
        '<p class="muted">' + esc(x.source || 'no file') + ' · ' + esc(x.page) + ' · first seen ' + esc(new Date(x.first_seen).toLocaleString('en-GB')) + '</p>' +
        (x.stack ? '<pre>' + esc(x.stack) + '</pre>' : '') + '<p class="muted">' + esc(x.browser) + '</p></details></td>' +
        '<td>' + esc(x.app_version || '—') + '</td><td>' + esc(x.times) + '</td><td>' + who + '</td>' +
        '<td><button type="button" class="settings-btn" data-er-clear="' + esc(x.id) + '">Clear</button></td></tr>';
    }).join('') + '</tbody></table></div></section>';
}
document.addEventListener('click', function(e){
  var t = e.target.closest && e.target.closest('[data-er-refresh],[data-er-clear],[data-er-clear-all]'); if (!t) return;
  e.preventDefault();
  if (t.hasAttribute('data-er-refresh')) { view.rows = null; flush(); return redraw(); }
  if (t.hasAttribute('data-er-clear')) return clear([Number(t.getAttribute('data-er-clear'))]);
  var ask = global.PoolShedDialog && global.PoolShedDialog.confirm
    ? global.PoolShedDialog.confirm({ title: 'Clear all error reports?', message: 'Every error report is removed for everyone. This cannot be undone.', confirmLabel: 'Clear all', danger: true })
    : Promise.resolve(false);
  ask.then(function(ok){ if (ok) clear(null); });
});

global.PoolShedErrorReports = { report: report, flush: flush, pending: function(){ return readQueue(); }, settingsBody: settingsBody,
  _scrub: scrub, _where: where, _fingerprint: fingerprint, _ignore: ignore, _view: view, version: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
