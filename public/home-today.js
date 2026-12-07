/* Pool Shed v1.136.0 — Home › Today, redone.
   One header, four key figures, then two columns: what needs you, sales over six months and the order pipeline on the
   left; quick actions, recent records and the biggest projects on the right. The earlier detailed sales analysis is kept
   behind "Detailed analysis" so nothing is lost. Everything shown comes from the same places as before
   (PoolShedFrame.tiles / homeFigures for the to-do list and figures, the order data for the chart and pipeline). */
(function(global){
  'use strict';
  var OPEN_DETAIL_KEY = 'poolshed:home-detail-open';
  var CLOSED = ['Invoiced', 'Cancelled', 'Completed', 'Quote'];

  function frame(){ return global.PoolShedFrame || null; }
  function D(){ try { return typeof data !== 'undefined' ? data : {}; } catch (_) { return {}; } }
  function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function gbp(v, dp){ return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: dp == null ? 0 : dp, minimumFractionDigits: dp == null ? 0 : dp }).format(Number(v || 0)); }
  function short(v){ v = Number(v || 0); var a = Math.abs(v); return a >= 1e6 ? '£' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'm' : a >= 1e4 ? '£' + Math.round(v / 1e3) + 'k' : a >= 1e3 ? '£' + (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : gbp(v); }
  function ico(n){ return global.PoolShedIcon ? global.PoolShedIcon(n) : ''; }
  function plural(n, one, many){ return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  // ---------- figures ----------
  function lineSums(o){ var net = 0, cost = 0, costedNet = 0; (o.lines || []).forEach(function(l){ var q = Number(l.qty || 0), p = Number(l.specialPrice != null && l.specialPrice !== '' ? l.specialPrice : l.unitPrice || 0), c = Number(l.unitCost || 0); net += q * p; if (c > 0) { cost += q * c; costedNet += q * p; } }); return { net: net, cost: cost, costedNet: costedNet }; }
  function months(n){ var out = [], now = new Date(); for (var i = n - 1; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 15); out.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('en-GB', { month: 'short' }), net: 0, cost: 0, costedNet: 0, n: 0 }); } return out; }
  function salesByMonth(){
    var m = months(6), idx = {}; m.forEach(function(x, i){ idx[x.key] = i; });
    (D().salesOrders || []).forEach(function(o){ if (o.status === 'Cancelled' || o.status === 'Quote') return; var k = String(o.created || o.date || '').slice(0, 7); if (!(k in idx)) return;
      var s = lineSums(o), x = m[idx[k]]; x.net += s.net; x.cost += s.cost; x.costedNet += s.costedNet; x.n++; });
    m.forEach(function(x){ x.margin = x.costedNet > 0 ? (x.costedNet - x.cost) / x.costedNet * 100 : null; });
    return m;
  }
  function openOrders(){ return (D().salesOrders || []).filter(function(o){ return !o.isCompleted && CLOSED.indexOf(o.status) < 0; }); }
  function toShip(){ return openOrders().filter(function(o){ return ['Ready To Pick', 'Picking', 'Ready To Ship'].indexOf(o.status) >= 0; }); }

  function spark(values){
    var max = Math.max.apply(null, values.concat([1])), w = 96, h = 28, step = w / Math.max(1, values.length - 1);
    var pts = values.map(function(v, i){ return (i * step).toFixed(1) + ',' + (h - 2 - (v / max) * (h - 4)).toFixed(1); }).join(' ');
    return '<svg class="ht-spark" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function kpis(series){
    var f = frame() && frame().homeFigures ? frame().homeFigures() : [];
    var ship = toShip(), late = ship.filter(function(o){ return frame() && frame().isLate ? frame().isLate(o, 'sales') : false; }).length;
    f = f.slice(0, 3);
    f.push({ icon: 'truck', tone: late ? 'warn' : 'accent', label: 'Orders to ship', value: String(ship.length), sub: ship.length ? (late ? late + ' waiting too long' : 'ready to pick or ship') : 'nothing waiting', dir: late ? 'down' : '', go: 'fulfilment|Picking List' });
    return '<div class="ht-kpis">' + f.map(function(x, i){
      var tag = x.go ? 'button type="button" data-home-go="' + esc(x.go) + '"' : 'div';
      return '<' + tag + ' class="ht-kpi">' +
        '<span class="ht-kpi-label"><span class="hm-ico ' + esc(x.tone || 'accent') + '">' + ico(x.icon) + '</span>' + esc(x.label) + '</span>' +
        '<span class="ht-kpi-value"><strong>' + esc(x.value) + '</strong>' + (i === 0 ? spark(series.map(function(m){ return m.net; })) : '') + '</span>' +
        '<small class="ht-kpi-sub ' + esc(x.dir || '') + '">' + esc(x.sub || '') + '</small></' + (x.go ? 'button' : 'div') + '>';
    }).join('') + '</div>';
  }

  // ---------- needs your attention ----------
  var ICONS = { 'accounting|Invoice Ready': ['invoice', 'Invoice'], 'accounting|Credit Control': ['alert', 'Chase'], 'accounting|Payment Runs': ['pound', 'Pay'], 'salesorders|Sales Orders': ['cart', 'Open'],
    'fulfilment|Picking List': ['truck', 'Pick'], 'purchase|Purchase Orders': ['package', 'Open'], 'products|Replenishment': ['box', 'Reorder'], 'salesorders|Contracts': ['calendar', 'Create'], 'fleet|': ['van', 'Start'] };
  var ONE = { 'invoices overdue': 'invoice overdue', 'bills to pay this week': 'bill to pay this week', 'sales orders waiting too long': 'sales order waiting too long', 'orders need review': 'order needs review',
    'orders to pick and ship': 'order to pick and ship', 'deliveries overdue': 'delivery overdue', 'POs waiting too long': 'PO waiting too long', 'core stock lines to reorder': 'core stock line to reorder', 'contracts due': 'contract due', 'van report reminders': 'van report reminder' };
  function attentionItems(){
    var all = frame() && frame().tiles ? frame().tiles() : [], items = [];
    all.filter(function(x){ return x.n > 0; }).forEach(function(x){ var k = x.go.join('|'), m = ICONS[k] || ['bell', 'Open'];
      items.push({ n: x.n, text: x.n + ' ' + (x.n === 1 && ONE[x.label] ? ONE[x.label] : x.label), sub: x.sub || '', icon: m[0], tone: x.hot ? 'warn' : 'accent', btn: m[1], go: k, filter: x.filter || '' }); });
    var review = typeof global.psDashboardDailyReview === 'function' ? (function(){ try { return global.psDashboardDailyReview() || []; } catch (_) { return []; } })() : [];
    var flagged = {}; review.forEach(function(r){ flagged[(r.type || 'order') + '|' + r.id] = 1; });
    var nf = Object.keys(flagged).length;
    if (nf) items.push({ n: nf, text: plural(nf, 'record') + ' flagged by the daily checks', sub: (review[0] && review[0].text) || '', icon: 'alert', tone: 'warn', btn: 'Review', review: true });
    var restock = typeof restockAlerts === 'function' ? (function(){ try { return restockAlerts() || []; } catch (_) { return []; } })() : [];
    if (restock.length) items.push({ n: restock.length, text: plural(restock.length, 'location stock alert'), sub: 'below the minimum set for a van or store', icon: 'box', tone: 'warn', btn: 'View', quick: 'restock' });
    return { items: items, clear: all.filter(function(x){ return !x.n; }).map(function(x){ return x.label; }), review: review };
  }
  var reviewOpen = false;
  function attentionCard(a){
    var rows = a.items.map(function(x){
      var act = x.quick ? ' data-dashboard-quick="' + esc(x.quick) + '"' : x.review ? ' data-ht-review' : ' data-home-go="' + esc(x.go) + '"' + (x.filter ? ' data-home-filter="' + esc(x.filter) + '"' : '');
      return '<li class="ht-item"><span class="hm-ico round ' + esc(x.tone) + '">' + ico(x.icon) + '</span><span class="ht-item-text"><b>' + esc(x.text) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span>' +
        '<button type="button" class="ht-go"' + act + '>' + esc(x.btn) + '</button></li>';
    }).join('');
    var detail = '';
    if (reviewOpen && a.review.length) {
      var seen = {}, list = a.review.filter(function(r){ var k = (r.type || 'order') + '|' + r.id; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 12);
      detail = '<ul class="ht-review">' + list.map(function(r){ return '<li><span class="ht-tag">' + esc(r.type === 'project' ? 'Project' : 'Order') + '</span><b>' + esc(r.id) + '</b><span>' + esc(r.text) + '</span>' +
        '<button type="button" class="ht-link" data-business-open="' + esc(r.id) + '" data-business-type="' + esc(r.type || 'order') + '">Open</button></li>'; }).join('') + '</ul>';
    }
    return '<section class="ht-card ht-attention"><header class="ht-card-head"><h3>Needs your attention</h3>' + (a.items.length ? '<span class="ht-count">' + a.items.length + '</span>' : '') + '</header>' +
      (a.items.length ? '<ul class="ht-items">' + rows + '</ul>' + detail : '<p class="ht-empty">' + ico('check') + '<span><b>Nothing is waiting.</b> Orders, invoices, deliveries and stock are all up to date.</span></p>') +
      (a.items.length && a.clear.length ? '<p class="ht-clear">' + ico('check') + ' All clear: ' + esc(a.clear.join(', ')) + '.</p>' : '') + '</section>';
  }

  // ---------- sales chart ----------
  function salesCard(series){
    var max = Math.max.apply(null, series.map(function(m){ return m.net; }).concat([1])), total = series.reduce(function(t, m){ return t + m.net; }, 0);
    var costed = series.reduce(function(t, m){ return t + m.costedNet; }, 0), cost = series.reduce(function(t, m){ return t + m.cost; }, 0);
    var margin = costed > 0 ? Math.round((costed - cost) / costed * 1000) / 10 : null, orders = series.reduce(function(t, m){ return t + m.n; }, 0);
    var bars = series.map(function(m, i){ var h = Math.round(m.net / max * 100), cur = i === series.length - 1;
      return '<div class="ht-bar' + (cur ? ' current' : '') + '" title="' + esc(m.label + ': ' + gbp(m.net) + ' from ' + plural(m.n, 'order') + (m.margin == null ? '' : ', ' + m.margin.toFixed(1) + '% margin')) + '">' +
        '<span class="ht-bar-value">' + (m.net ? esc(short(m.net)) : '') + '</span><span class="ht-bar-track"><i style="height:' + Math.max(m.net ? 3 : 0, h) + '%"></i></span>' +
        '<span class="ht-bar-label">' + esc(m.label) + (cur ? ' <em>so far</em>' : '') + '</span><span class="ht-bar-margin">' + (m.margin == null ? '—' : m.margin.toFixed(0) + '%') + '</span></div>'; }).join('');
    var open = false; try { open = global.localStorage.getItem(OPEN_DETAIL_KEY) === '1'; } catch (_) {}
    return '<section class="ht-card ht-sales"><header class="ht-card-head"><div><h3>Orders taken · last 6 months</h3><p>' + esc(gbp(total)) + ' ex VAT from ' + esc(plural(orders, 'order')) + (margin == null ? '' : ' · ' + margin + '% margin on costed lines') + '</p></div>' +
      '<button type="button" class="ht-link" data-dashboard-quick="analytics">Reports ' + ico('arrow') + '</button></header>' +
      (total ? '<div class="ht-bars" role="img" aria-label="Orders taken by month">' + bars + '</div><p class="ht-legend"><span><i class="ht-key bar"></i>Orders taken (ex VAT)</span><span><i class="ht-key text"></i>Margin on lines with a cost</span></p>'
             : '<p class="ht-empty">' + ico('trend') + '<span><b>No orders in the last six months yet.</b> Orders appear here by the month they were taken.</span></p>') +
      '<details class="ht-detail" data-ht-detail' + (open ? ' open' : '') + '><summary>Detailed analysis: invoiced sales, cost, profit and filters</summary>' + detailHtml(open) + '</details></section>';
  }
  function detailHtml(open){
    if (!open || typeof dashboardCommercialSection !== 'function') return '<div class="ht-detail-body" data-ht-detail-body></div>';
    try { var r = dashboardRange(); return '<div class="ht-detail-body" data-ht-detail-body>' + dashboardCommercialSection(dashboardCommercialOrders(r), r) + '</div>'; } catch (e) { return '<p class="ht-empty">The detailed analysis could not be drawn.</p>'; }
  }

  // ---------- order pipeline ----------
  function pipelineCard(){
    var open = openOrders(), counts = {}; open.forEach(function(o){ counts[o.status] = (counts[o.status] || 0) + 1; });
    var list = frame() && frame().statusList ? frame().statusList('sales') : [];
    var stages = list.filter(function(s){ return CLOSED.indexOf(s.key) < 0 && (!s.hidden || counts[s.key]); });
    Object.keys(counts).forEach(function(k){ if (!stages.some(function(s){ return s.key === k; })) stages.push({ key: k, name: k, color: '#5C6971' }); });
    var total = open.length;
    var bar = total ? '<div class="ht-pipe-bar" aria-hidden="true">' + stages.filter(function(s){ return counts[s.key]; }).map(function(s){ return '<i style="flex:' + counts[s.key] + ';background:' + esc(s.color) + '"></i>'; }).join('') + '</div>' : '';
    var rows = stages.map(function(s){ var n = counts[s.key] || 0;
      return '<li><button type="button" class="ht-stage' + (n ? '' : ' none') + '" data-home-go="salesorders|Sales Orders" data-home-filter="' + esc(s.key) + '"><i style="background:' + esc(s.color) + '"></i><span>' + esc(s.name) + '</span><b>' + n + '</b></button></li>'; }).join('');
    return '<section class="ht-card ht-pipeline"><header class="ht-card-head"><div><h3>Order pipeline</h3><p>' + esc(plural(total, 'open order')) + ' by status</p></div>' +
      '<button type="button" class="ht-link" data-dashboard-quick="sales-orders">All orders ' + ico('arrow') + '</button></header>' + bar + '<ul class="ht-stages">' + rows + '</ul></section>';
  }

  // ---------- right column ----------
  function quickCard(){
    var Q = [['new-sales-order', 'cart', 'Sales order'], ['add-customer', 'user', 'Customer'], ['new-purchase-order', 'package', 'Purchase order'], ['goods-in', 'truck', 'Goods in'], ['new-project', 'calendar', 'Project'], ['analytics', 'trend', 'Reports']];
    return '<section class="ht-card ht-quick"><header class="ht-card-head"><h3>Quick actions</h3></header><div class="ht-quick-grid">' +
      Q.map(function(q){ return '<button type="button" data-dashboard-quick="' + q[0] + '"><span class="hm-ico accent">' + ico(q[1]) + '</span>' + esc(q[2]) + '</button>'; }).join('') + '</div></section>';
  }
  function recentCard(){
    var recent = []; try { recent = JSON.parse(global.localStorage.getItem('poolshed:jump-recent') || '[]').slice(0, 5); } catch (_) {}
    var rows = recent.map(function(r){ var abbr = { 'Sales order': 'SO', 'Purchase order': 'PO', 'Quote': 'Q', 'Project': 'PJ' }[r.type], icn = { Customer: 'user', Product: 'package', Supplier: 'truck', Page: 'arrow' }[r.type];
      return '<li><button type="button" class="ht-recent" data-home-recent="' + esc(JSON.stringify({ kind: r.kind, action: r.action || '', id: r.id, tab: r.tab || '', sub: r.sub || '', title: r.title, type: r.type })) + '"><span class="ht-thumb">' + (abbr ? esc(abbr) : ico(icn || 'arrow')) + '</span><span><b>' + esc(r.title) + '</b><small>' + esc(r.type || '') + '</small></span></button></li>'; }).join('');
    return '<section class="ht-card ht-recents"><header class="ht-card-head"><h3>Recent</h3><button type="button" class="ht-link" data-jump-open>Jump to ' + ico('search') + '</button></header>' +
      (rows ? '<ul>' + rows + '</ul>' : '<p class="ht-empty small">Records you open with Jump to (Ctrl K) appear here.</p>') + '</section>';
  }
  function projectsCard(){
    var jobs = (D().jobs || []).filter(function(j){ return ['Completed', 'Invoiced', 'Cancelled'].indexOf(j.status) < 0; });
    var rows = jobs.map(function(j){ var f = { value: 0, margin: 0 }; try { if (typeof dashboardJobFinancialSummary === 'function') f = dashboardJobFinancialSummary(j) || f; } catch (_) {}
      var c = (D().customers || []).find(function(x){ return String(x.id) === String(j.customerId); }) || {};
      return { j: j, value: Number(f.value || 0), margin: Number(f.margin || 0), customer: c.name || c.companyName || '' }; })
      .sort(function(a, b){ return b.value - a.value; }).slice(0, 5);
    var tone = function(s){ return s === 'On Hold' || s === 'Pending Parts' ? 'warn' : s === 'Ready To Invoice' ? 'good' : 'accent'; };
    return '<section class="ht-card ht-projects"><header class="ht-card-head"><h3>Biggest open projects</h3><button type="button" class="ht-link" data-dashboard-quick="projects">All projects ' + ico('arrow') + '</button></header>' +
      (rows.length ? '<ul>' + rows.map(function(r){ return '<li><button type="button" class="ht-project" data-dashboard-job-open="' + esc(r.j.id) + '"><span><b>' + esc(r.j.name || r.j.id) + '</b><small>' + esc(r.customer || 'No customer linked') + '</small></span>' +
        '<span class="ht-project-figs"><b>' + (r.value ? esc(short(r.value)) : '—') + '</b><span class="ht-pill ' + tone(r.j.status) + '">' + esc(r.j.status || 'Planning') + '</span></span></button></li>'; }).join('') + '</ul>'
        : '<p class="ht-empty small">No open projects. <button type="button" class="ht-link" data-dashboard-quick="new-project">Start one</button></p>') + '</section>';
  }
  function aiCard(){
    if (typeof isAdminUser !== 'function' || !isAdminUser()) return '';
    return '<section class="ht-card ht-ai"><header class="ht-card-head"><h3>Daily briefing</h3></header><p class="ht-muted">An AI read of today\'s outstanding work (Admins only; nothing is changed).</p>' +
      '<button type="button" class="ht-go" data-dashboard-ai>Review priorities</button><p id="psDashboardAIResult" class="ht-ai-result" aria-live="polite"></p></section>';
  }

  // ---------- page ----------
  function page(){
    var series = salesByMonth(), a = attentionItems();
    var hello = typeof dashboardGreeting === 'function' ? dashboardGreeting() : 'Hello';
    var date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return '<div class="ht-page">' +
      '<header class="ht-head"><div><h2>' + esc(hello) + '</h2><p>' + esc(date) + ' · ' + (a.items.length ? esc(plural(a.items.length, 'thing')) + (a.items.length === 1 ? ' needs' : ' need') + ' you' : 'nothing is waiting') + '</p></div>' +
        '<div class="ht-head-actions"><button type="button" class="hm-btn" data-jump-open>' + ico('search') + ' Jump to…</button><button type="button" class="hm-btn ghost" data-home-refresh title="Fetch the latest from Accounts">Refresh</button>' +
        '<button type="button" class="hm-btn primary" data-home-new>' + ico('plus') + ' New</button></div></header>' +
      kpis(series) +
      '<div class="ht-grid"><div class="ht-main">' + attentionCard(a) + salesCard(series) + pipelineCard() + '</div>' +
      '<aside class="ht-side">' + quickCard() + recentCard() + projectsCard() + aiCard() + '</aside></div></div>';
  }
  function render(){
    var el = typeof document !== 'undefined' && document.getElementById('screen-dashboard'); if (!el) return false;
    el.innerHTML = page();
    try { if (typeof bindDashboard === 'function') bindDashboard(); } catch (_) {}
    return true;
  }
  function paint(){ try { if (typeof active !== 'undefined' && active === 'dashboard' && (typeof dashboardView === 'undefined' || dashboardView !== 'restockReport')) render(); } catch (_) {} }

  if (typeof document !== 'undefined') {
    document.addEventListener('toggle', function(e){ var d = e.target; if (!d || !d.matches || !d.matches('[data-ht-detail]')) return;
      try { global.localStorage.setItem(OPEN_DETAIL_KEY, d.open ? '1' : '0'); } catch (_) {}
      var body = d.querySelector('[data-ht-detail-body]'); if (d.open && body && !body.innerHTML) { paint(); } }, true);
    document.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('[data-ht-review]'); if (!b) return; reviewOpen = !reviewOpen; paint(); });
  }

  // Take over the Today page; the restock report and everything else stay as they were.
  if (typeof renderDashboard === 'function') {
    var previous = renderDashboard;
    renderDashboard = function(){ if (typeof dashboardView !== 'undefined' && dashboardView === 'restockReport') return previous(); if (!render()) previous(); };
  }
  global.PoolShedHomeToday = { page: page, paint: paint, render: render, _salesByMonth: salesByMonth, _attention: attentionItems };
})(typeof window !== 'undefined' ? window : globalThis);
