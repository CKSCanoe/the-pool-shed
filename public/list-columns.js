/* Pool Shed column chooser (from v1.104), like Brightpearl's list columns.
   The main lists (Sales orders, Purchase orders, Stock catalogue) get a "Columns" button: untick a column to hide it.
   The choice is kept on this computer for each list and put back every time the list is drawn again.
   The tick box and the first column (the order or product) always stay. Nothing is saved to the server. */
(function(global){
'use strict';
if (typeof document === 'undefined') return;
var PREFIX = 'poolshed:cols:';
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var TABLES = [
  { key: 'sales-orders', label: 'Sales orders', match: function(t){ return t.classList.contains('so-list-table'); } },
  { key: 'purchase-orders', label: 'Purchase orders', match: function(t){ return t.classList.contains('pl-table'); } },
  { key: 'catalogue', label: 'Catalogue', match: function(t){ return t.classList.contains('cl-table') && !!t.querySelector('thead th.cl-check'); } }
];
function kind(t){ for (var i = 0; i < TABLES.length; i++) if (TABLES[i].match(t)) return TABLES[i]; return null; }
function load(key){ try { var v = JSON.parse(global.localStorage.getItem(PREFIX + key) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } }
function save(key, list){ try { if (list.length) global.localStorage.setItem(PREFIX + key, JSON.stringify(list)); else global.localStorage.removeItem(PREFIX + key); } catch (_) {} }
function name(th){ return String(th.textContent || '').replace(/[\u2191\u2193\u25B2\u25BC\u21C5]/g, '').replace(/\s+/g, ' ').trim(); }   // sort arrows left out, so a sorted column keeps its name
// the header row's columns, with the grid position of each (colspan aware); the first named column is locked
function columns(t){
  var row = t.tHead && t.tHead.rows[t.tHead.rows.length - 1]; if (!row) return [];
  var out = [], pos = 0, first = true;
  Array.prototype.forEach.call(row.cells, function(th){ var n = name(th), span = th.colSpan || 1;
    if (n) { out.push({ name: n, pos: pos, span: span, locked: first }); first = false; }
    pos += span; });
  return out;
}
function apply(t){
  var k = kind(t); if (!k) return;
  var hide = load(k.key), off = {};
  columns(t).forEach(function(c){ if (!c.locked && hide.indexOf(c.name) >= 0) for (var i = 0; i < c.span; i++) off[c.pos + i] = 1; });
  var any = Object.keys(off).length;
  Array.prototype.forEach.call(t.rows, function(tr){ var pos = 0;
    Array.prototype.forEach.call(tr.cells, function(td){ var span = td.colSpan || 1, gone = span === 1 && !!off[pos];
      if (gone !== td.classList.contains('lc-off')) td.classList.toggle('lc-off', gone); pos += span; }); });
  t.classList.toggle('lc-trimmed', !!any);
  var btn = t._lcBtn, label = any ? 'Columns (' + hide.filter(function(n){ return columns(t).some(function(c){ return c.name === n && !c.locked; }); }).length + ' hidden)' : 'Columns';
  if (btn && btn.textContent !== label) btn.textContent = label;   // only when it changes, so the watcher below does not loop
}
function host(t){ var p = t.parentElement; return p && /-wrap\b|wrap$/.test(p.className || '') ? p : t; }
function scan(){
  Array.prototype.forEach.call(document.querySelectorAll('table'), function(t){
    var k = kind(t); if (!k) return;
    var h = host(t), prev = h.previousElementSibling;
    if (!prev || !prev.classList || !prev.classList.contains('lc-bar')) {
      var bar = document.createElement('div'); bar.className = 'lc-bar';
      bar.innerHTML = '<button type="button" class="secondary lc-btn" data-lc-open="' + esc(k.key) + '" aria-haspopup="dialog">Columns</button>';
      h.parentNode.insertBefore(bar, h); prev = bar;
    }
    t._lcBtn = prev.querySelector('.lc-btn');
    apply(t);
  });
}
function tableFor(btn){ var bar = btn.closest('.lc-bar'), n = bar && bar.nextElementSibling; if (!n) return null; return n.tagName === 'TABLE' ? n : n.querySelector('table'); }
function closePop(){ var p = document.getElementById('lc-pop'); if (p) p.remove(); }
function openPop(btn){
  closePop(); var t = tableFor(btn), k = t && kind(t); if (!k) return;
  var hide = load(k.key), cols = columns(t).filter(function(c){ return !c.locked; });
  var pop = document.createElement('div'); pop.id = 'lc-pop'; pop.className = 'lc-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', k.label + ' columns'); pop.dataset.lcKey = k.key;
  pop.innerHTML = '<strong>Show these columns</strong>' + cols.map(function(c){ return '<label><input type="checkbox" data-lc-col="' + esc(c.name) + '"' + (hide.indexOf(c.name) >= 0 ? '' : ' checked') + '> ' + esc(c.name) + '</label>'; }).join('') +
    '<footer><button type="button" class="link" data-lc-all>Show all</button><button type="button" class="secondary" data-lc-close>Done</button></footer>';
  document.body.appendChild(pop);
  var r = btn.getBoundingClientRect(); pop.style.top = Math.round(r.bottom + global.scrollY + 6) + 'px'; pop.style.left = Math.round(Math.max(8, Math.min(r.left + global.scrollX, global.innerWidth - 260))) + 'px';
  pop._table = t;
}
function setCol(key, col, show){ var hide = load(key).filter(function(n){ return n !== col; }); if (!show) hide.push(col); save(key, hide); scan(); }
document.addEventListener('click', function(e){
  var t = e.target.closest && e.target.closest('[data-lc-open],[data-lc-all],[data-lc-close]');
  if (!t) { if (!(e.target.closest && e.target.closest('#lc-pop'))) closePop(); return; }
  e.preventDefault(); e.stopPropagation();
  if (t.dataset.lcOpen) { if (document.getElementById('lc-pop')) return closePop(); return openPop(t); }
  var pop = document.getElementById('lc-pop'); if (!pop) return;
  if (t.hasAttribute('data-lc-all')) { save(pop.dataset.lcKey, []); scan(); pop.querySelectorAll('[data-lc-col]').forEach(function(i){ i.checked = true; }); return; }
  closePop();
}, true);
document.addEventListener('change', function(e){ var i = e.target; if (!i.matches || !i.matches('#lc-pop [data-lc-col]')) return; setCol(document.getElementById('lc-pop').dataset.lcKey, i.dataset.lcCol, i.checked); });
document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && document.getElementById('lc-pop')) closePop(); });
if (typeof MutationObserver !== 'undefined') {
  var watch = new MutationObserver(function(list){
    if (list.every(function(m){ var n = m.target.nodeType === 1 ? m.target : m.target.parentElement; return n && n.closest && n.closest('#lc-pop, .lc-bar'); })) return;
    clearTimeout(watch._t); watch._t = setTimeout(scan, 60); });
  var begin = function(){ if (document.body) { watch.observe(document.body, { childList: true, subtree: true }); scan(); } else setTimeout(begin, 100); }; begin();
}
global.PoolShedListColumns = { scan: scan, apply: apply, columns: columns, load: load, save: save, TABLES: TABLES };
})(typeof window !== 'undefined' ? window : globalThis);
