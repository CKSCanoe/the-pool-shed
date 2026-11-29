/* Pool Shed stock insights (from v1.102): Stock › Insights, one page for the stock questions Shopify and Brightpearl
   answer at a glance.
   - Stock states: On hand, Committed (reserved for orders), Available, Incoming (on open POs) and Unavailable
     (Quarantine, Receiving, Returns Hold) side by side for every stock-controlled product.
   - Running out: days of stock left at the last 90 days' sales rate, and 30-day sell-through.
   - ABC: products ranked by the last 12 months' sales value; A = the items making 80% of it, B the next 15%, C the rest.
   - Dead stock: stock on the shelf that has not sold for 180 days or more, and the money tied up in it.
   Read only: nothing is changed. Every list exports to CSV. */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
var HOLD = { 'L-QUARANTINE': 1, 'L-RECEIVING': 1, 'L-RETURNS-HOLD': 1 };
var st = global.poolShedInsights || { tab: 'out', q: '', page: 0 };
global.poolShedInsights = st;
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function day(s){ var t = Date.parse(String(s || '').slice(0, 10) + 'T12:00:00Z'); return isFinite(t) ? t : 0; }
function stocked(p){ if (!p || p.deleted || p.archived) return false; if (global.PoolShedBundleEngine && global.PoolShedBundleEngine.isBundle(p)) return false; var hub = global.PoolShedProductHub; return hub ? hub.isStocked(p) : true; }

function compute(now){
  now = now || Date.now();
  var d = D(), rows = {}, prod = {};
  (d.products || []).forEach(function(p){ if (stocked(p)) { prod[p.id] = p; rows[p.id] = { p: p, onHand: 0, committed: 0, unavailable: 0, incoming: 0, sold30: 0, sold90: 0, value12: 0, lastSold: 0 }; } });
  (d.stock || []).forEach(function(r){ var x = rows[r.productId]; if (!x) return; if (HOLD[r.locationId]) x.unavailable += num(r.qty); else { x.onHand += num(r.qty); x.committed += num(r.allocated); } });
  (d.purchaseOrders || []).forEach(function(po){ if (!po || /Cancelled|Draft/.test(String(po.status || ''))) return; (po.lines || []).forEach(function(l){ var x = rows[l.productId]; if (x) x.incoming += Math.max(0, num(l.qty) - num(l.received)); }); });
  (d.salesOrders || []).forEach(function(o){ if (!o || o.status === 'Cancelled') return; var t = day(o.created || o.date); if (!t) return; var age = (now - t) / 864e5;
    (o.lines || []).forEach(function(l){ var x = rows[l.productId]; if (!x) return; var q = num(l.qty);
      if (age <= 30) x.sold30 += q; if (age <= 90) x.sold90 += q; if (age <= 365) x.value12 += q * num(l.unitPrice != null ? l.unitPrice : (x.p.rrp || 0)); if (t > x.lastSold) x.lastSold = t; }); });
  var list = Object.keys(rows).map(function(k){ var x = rows[k]; x.available = Math.max(0, x.onHand - x.committed); x.rate = x.sold90 / 90;
    x.daysLeft = x.rate > 0 ? Math.floor(x.available / x.rate) : null; x.sellThrough = x.sold30 + x.onHand > 0 ? Math.round(x.sold30 / (x.sold30 + x.onHand) * 100) : null;
    x.stockValue = x.onHand * num(x.p.cost); x.daysSinceSale = x.lastSold ? Math.floor((now - x.lastSold) / 864e5) : null; return x; });
  // ABC by 12-month sales value
  var sold = list.filter(function(x){ return x.value12 > 0; }).sort(function(a, b){ return b.value12 - a.value12; }), total = sold.reduce(function(t, x){ return t + x.value12; }, 0), run = 0;
  sold.forEach(function(x){ var before = run; run += x.value12; x.abc = before / total < 0.8 ? 'A' : before / total < 0.95 ? 'B' : 'C'; });
  list.forEach(function(x){ if (!x.abc) x.abc = '—'; });
  return { list: list, total: total };
}
var TABS = [['out', 'Running out'], ['states', 'Stock states'], ['abc', 'ABC'], ['dead', 'Dead stock']];
function filtered(list){
  var q = st.q.trim(), S = global.PoolShedSmartSearch;
  if (!q) return list;
  return list.filter(function(x){ return S ? S.score(q, S.prepare([{ text: [x.p.name, x.p.sku, x.p.supplierSku, x.p.brand, x.p.category], weight: 1 }])) > 0 : String(x.p.name + ' ' + x.p.sku).toLowerCase().indexOf(q.toLowerCase()) >= 0; });
}
function rowsFor(tab, list){
  if (tab === 'out') return list.filter(function(x){ return x.rate > 0; }).sort(function(a, b){ return (a.daysLeft == null ? 1e9 : a.daysLeft) - (b.daysLeft == null ? 1e9 : b.daysLeft); });
  if (tab === 'states') return list.filter(function(x){ return x.onHand || x.committed || x.incoming || x.unavailable; }).sort(function(a, b){ return String(a.p.name).localeCompare(String(b.p.name)); });
  if (tab === 'abc') return list.filter(function(x){ return x.value12 > 0; }).sort(function(a, b){ return b.value12 - a.value12; });
  return list.filter(function(x){ return x.onHand > 0 && (x.daysSinceSale == null || x.daysSinceSale >= 180); }).sort(function(a, b){ return b.stockValue - a.stockValue; });
}
var COLS = {
  out: [['Product'], ['Available', 'n'], ['Sold 90 days', 'n'], ['Days left', 'n'], ['Sell-through 30 days', 'n'], ['Incoming', 'n']],
  states: [['Product'], ['On hand', 'n'], ['Committed', 'n'], ['Available', 'n'], ['Incoming', 'n'], ['Unavailable', 'n']],
  abc: [['Product'], ['Class'], ['Sales, 12 months', 'n'], ['Available', 'n'], ['Days left', 'n']],
  dead: [['Product'], ['On hand', 'n'], ['Last sold'], ['Value at cost', 'n']]
};
function cells(tab, x){
  var name = '<td><button type="button" class="link ins-name" data-ph-open-product="' + esc(x.p.id) + '">' + esc(x.p.name) + '</button><small>' + esc(x.p.sku || '') + '</small></td>', n = function(v){ return '<td class="n">' + v + '</td>'; };
  var left = x.daysLeft == null ? '—' : '<span class="' + (x.daysLeft <= 7 ? 'ins-bad' : x.daysLeft <= 21 ? 'ins-warn' : '') + '">' + x.daysLeft + '</span>';
  if (tab === 'out') return name + n(x.available) + n(x.sold90) + n(left) + n(x.sellThrough == null ? '—' : x.sellThrough + '%') + n(x.incoming || '—');
  if (tab === 'states') return name + n(x.onHand) + n(x.committed) + n('<strong>' + x.available + '</strong>') + n(x.incoming || '—') + n(x.unavailable ? '<span class="ins-warn">' + x.unavailable + '</span>' : '—');
  if (tab === 'abc') return name + '<td><span class="ins-abc ins-' + x.abc + '">' + x.abc + '</span></td>' + n(money(x.value12)) + n(x.available) + n(left);
  return name + n(x.onHand) + '<td>' + (x.daysSinceSale == null ? 'Never on an order' : x.daysSinceSale + ' days ago') + '</td>' + n(money(x.stockValue));
}
var INTRO = {
  out: 'Products that sell, soonest to run out first: days left at the last 90 days’ rate. Red is a week or less, amber three weeks.',
  states: 'Where every unit is: Committed is reserved for orders, Incoming is on open purchase orders, Unavailable is in Quarantine, Receiving or Returns Hold.',
  abc: 'A items make 80% of your sales value over 12 months: count them most often and never run out. C items are the long tail.',
  dead: 'Stock on the shelf that has not sold for 180 days or more, most money tied up first. Consider a promotion, a return to the supplier or a write-off.'
};
function page(){
  var c = compute(), list = filtered(c.list), rows = rowsFor(st.tab, list), PER = 100, pages = Math.max(1, Math.ceil(rows.length / PER)); if (st.page >= pages) st.page = pages - 1;
  var dead = rowsFor('dead', c.list), deadVal = dead.reduce(function(t, x){ return t + x.stockValue; }, 0), aCount = c.list.filter(function(x){ return x.abc === 'A'; }).length;
  var selling = rowsFor('out', c.list), outNow = selling.filter(function(x){ return x.daysLeft === 0; }).length, soon = selling.filter(function(x){ return x.daysLeft != null && x.daysLeft > 0 && x.daysLeft <= 14; }).length;
  var head = '<header class="cl-head"><div><h2>Stock insights</h2><p>' + c.list.length.toLocaleString('en-GB') + ' stock products · <b>' + outNow + '</b> selling but out of stock · <b>' + soon + '</b> run out within 14 days · <b>' + aCount + '</b> A items · <b>' + money(deadVal) + '</b> in dead stock</p></div><div class="cl-head-actions"><button type="button" class="secondary" data-ins-export>Export this list</button></div></header>';
  var tabs = '<nav class="cl-tabs">' + TABS.map(function(t){ return '<button type="button" class="' + (st.tab === t[0] ? 'on' : '') + '" data-ins-tab="' + t[0] + '">' + t[1] + '<em>' + rowsFor(t[0], list).length + '</em></button>'; }).join('') + '</nav>';
  var bar = '<div class="ins-bar"><input type="search" data-ins-q placeholder="Search products…" value="' + esc(st.q) + '"><span>' + esc(INTRO[st.tab]) + '</span></div>';
  var view = rows.slice(st.page * PER, st.page * PER + PER);
  var table = view.length ? '<div class="cl-table-wrap"><table class="cl-table ins-table"><thead><tr>' + COLS[st.tab].map(function(h){ return '<th' + (h[1] ? ' class="n"' : '') + '>' + h[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + view.map(function(x){ return '<tr>' + cells(st.tab, x) + '</tr>'; }).join('') + '</tbody></table></div>'
    : '<p class="ins-empty">' + (st.tab === 'dead' ? 'No dead stock: everything on the shelf has sold in the last 180 days.' : st.tab === 'out' ? 'Nothing has sold in the last 90 days yet, so there is no rate to work from.' : st.tab === 'abc' ? 'No sales in the last 12 months yet.' : 'No stock recorded yet. Import counts from Stock › Catalogue › Import stock counts.') + '</p>';
  var pager = pages > 1 ? '<div class="ins-pager"><button type="button" class="secondary" data-ins-page="-1"' + (st.page ? '' : ' disabled') + '>Previous</button><span>' + (st.page * PER + 1) + '–' + Math.min(rows.length, st.page * PER + PER) + ' of ' + rows.length + '</span><button type="button" class="secondary" data-ins-page="1"' + (st.page < pages - 1 ? '' : ' disabled') + '>Next</button></div>' : '';
  return '<div class="ins-page">' + head + '<section class="cl-card">' + tabs + bar + table + pager + '</section></div>';
}
function exportCsv(){
  var c = compute(), rows = rowsFor(st.tab, filtered(c.list)), cols = COLS[st.tab].map(function(h){ return h[0]; });
  var vals = function(x){ if (st.tab === 'out') return [x.p.name + ' (' + (x.p.sku || '') + ')', x.available, x.sold90, x.daysLeft == null ? '' : x.daysLeft, x.sellThrough == null ? '' : x.sellThrough + '%', x.incoming];
    if (st.tab === 'states') return [x.p.name + ' (' + (x.p.sku || '') + ')', x.onHand, x.committed, x.available, x.incoming, x.unavailable];
    if (st.tab === 'abc') return [x.p.name + ' (' + (x.p.sku || '') + ')', x.abc, x.value12.toFixed(2), x.available, x.daysLeft == null ? '' : x.daysLeft];
    return [x.p.name + ' (' + (x.p.sku || '') + ')', x.onHand, x.daysSinceSale == null ? 'never' : x.daysSinceSale + ' days', x.stockValue.toFixed(2)]; };
  var csv = [cols].concat(rows.map(vals)).map(function(r){ return r.map(function(v){ v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'stock-' + st.tab + '-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
if (typeof global.renderProducts === 'function') {
  var base = global.renderProducts;
  global.renderProducts = renderProducts = function(){
    try { if (typeof selectedSubPage === 'function' && selectedSubPage('products') === 'Stock Insights' && (typeof productView === 'undefined' || productView === 'list' || productView === 'profile')) { if (typeof productView !== 'undefined') productView = 'list'; var s = document.getElementById('screen-products'), html = page(); if (s) s.innerHTML = html; return html; } } catch (e) { console.warn('Stock insights fell back', e); }
    return base.apply(this, arguments);
  };
}
function redraw(){ if (typeof renderProducts === 'function') renderProducts(); }
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-ins-tab],[data-ins-page],[data-ins-export]'); if (!t) return; e.preventDefault();
    if (t.dataset.insTab) { st.tab = t.dataset.insTab; st.page = 0; return redraw(); }
    if (t.dataset.insPage) { st.page = Math.max(0, st.page + Number(t.dataset.insPage)); return redraw(); }
    if (t.hasAttribute('data-ins-export')) exportCsv();
  });
  document.addEventListener('input', function(e){ if (e.target.matches && e.target.matches('[data-ins-q]')) { st.q = e.target.value; st.page = 0; clearTimeout(st._t); var pos = e.target.selectionStart; st._t = setTimeout(function(){ redraw(); var n = document.querySelector('[data-ins-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } }, 250); } });
}
global.PoolShedStockInsights = { compute: compute, rowsFor: rowsFor, page: page, state: st };
})(typeof window !== 'undefined' ? window : globalThis);
