/* Pool Shed v1.160.0 — My Hub (Home › Today). v1.138: UK pool industry news card (database 042).
   v1.136 redid Today; v1.137 makes it each person's own hub. The cards and key figures start from the person's role
   (Sales sees quotes, Warehouse sees picks and goods in, Purchasing sees POs, Admin and Management see the team),
   and each person can tick, untick and reorder cards, pin records and keep their own to-do list. That is saved as one
   record per person in data.hubLayouts, synced like every other record, so it follows them to any device.
   Admins can look at the hub another role starts with ("Hub for"); that preview changes nothing.
   Everything shown still comes from the same places as before (PoolShedFrame tiles / homeFigures, the order data). */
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
    var late = overdueTodos(); if (late.length) items.push({ n: late.length, text: late.length === 1 ? '1 of your to-dos is overdue' : late.length + ' of your to-dos are overdue', sub: late[0].text, icon: 'check', tone: 'warn', btn: 'Show', todos: true });
    return { items: items, clear: all.filter(function(x){ return !x.n; }).map(function(x){ return x.label; }), review: review };
  }
  var reviewOpen = false;
  function attentionCard(a){
    var rows = a.items.map(function(x){
      var act = x.quick ? ' data-dashboard-quick="' + esc(x.quick) + '"' : x.review ? ' data-ht-review' : x.todos ? ' data-hub-todo-show="overdue"' : ' data-home-go="' + esc(x.go) + '"' + (x.filter ? ' data-home-filter="' + esc(x.filter) + '"' : '');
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

  // ---------- v1.137 My Hub: who is looking, and their saved layout ----------
  var ROLES = ['Admin', 'Management', 'Accounts', 'Sales', 'Purchasing', 'Warehouse', 'Office'];
  var preview = null, customising = false;
  function user(){ try { return (global.__POOL_SHED_CURRENT_USER__ && global.__POOL_SHED_CURRENT_USER__()) || {}; } catch (_) { return {}; } }
  function realRole(){ var r = user().role; try { if (global.PoolShedIdentity && global.PoolShedIdentity.normalizeRole) return global.PoolShedIdentity.normalizeRole(r); } catch (_) {} return ROLES.indexOf(r) >= 0 ? r : 'Office'; }
  function isAdmin(){ return realRole() === 'Admin'; }
  function role(){ return preview || (realRole() === 'Engineer' ? 'Office' : realRole()); }
  function uid(){ var u = user(); return String(u.id || u.email || u.name || 'me'); }
  function save(){ try { if (global.__POOL_SHED_SAVE_APP_DATA__) global.__POOL_SHED_SAVE_APP_DATA__(); else if (typeof saveData === 'function') saveData(); } catch (_) {} }
  // Each person's hub is one record in data.hubLayouts (synced like every other record): visible cards in order, to-dos, pins.
  function hub(create){ var d = D(); if (!Array.isArray(d.hubLayouts)) { if (!create) return {}; d.hubLayouts = []; }
    var id = uid(), h = d.hubLayouts.find(function(x){ return x && String(x.id) === id; });
    if (!h && create) { h = { id: id, name: user().name || '', cards: null, todos: [], pins: [] }; d.hubLayouts.push(h); }
    return h || {}; }
  function changed(h){ h.updatedAt = new Date().toISOString(); save(); paint(); }
  function asRole(fn){ var f = frame(); return preview && f && f.withRole ? f.withRole(preview, fn) : fn(); }

  // ---------- cards ----------
  var CARDS = {
    attention: { col: 'main', name: 'Needs your attention', about: 'Your to-do list for today, by role' },
    quotes:    { col: 'main', name: 'Open quotes', about: 'Quotes waiting for the customer' },
    picks:     { col: 'main', name: 'To pick and ship', about: 'Orders ready to pick, picking or ready to ship' },
    goodsin:   { col: 'main', name: 'Goods in', about: 'Purchase orders on their way, by due date' },
    sales:     { col: 'main', name: 'Orders taken · 6 months', about: 'Orders and margin by month' },
    pipeline:  { col: 'main', name: 'Order pipeline', about: 'Open orders by status' },
    team:      { col: 'main', name: 'Team today', about: 'Orders each person has moved today' },
    news:      { col: 'main', name: 'UK pool industry news', about: 'Headlines from the trade press, GOV.UK and the news, daily' },
    tenders:   { col: 'main', name: 'Tenders', about: 'Pool and spa contracts to bid for, closing dates and renewals' },
    todos:     { col: 'side', name: 'My to-dos', about: 'Your own list: colours, priority and due dates' },
    pins:      { col: 'side', name: 'Pinned', about: 'Records you keep coming back to' },
    quick:     { col: 'side', name: 'Quick actions', about: 'Start the things you do most' },
    recent:    { col: 'side', name: 'Recent', about: 'Records you opened lately' },
    projects:  { col: 'side', name: 'Biggest open projects', about: 'Open projects by value' },
    ai:        { col: 'side', name: 'Daily briefing', about: 'AI read of today (Admins only)', admin: true }
  };
  var DEFAULTS = {
    Admin:      ['attention', 'tenders', 'news', 'sales', 'pipeline', 'team', 'todos', 'pins', 'quick', 'recent', 'projects', 'ai'],
    Management: ['attention', 'tenders', 'news', 'sales', 'pipeline', 'team', 'todos', 'pins', 'quick', 'recent', 'projects'],
    Sales:      ['attention', 'quotes', 'tenders', 'news', 'pipeline', 'sales', 'todos', 'pins', 'quick', 'recent', 'projects'],
    Accounts:   ['attention', 'sales', 'pipeline', 'todos', 'pins', 'quick', 'recent'],
    Purchasing: ['attention', 'goodsin', 'news', 'pipeline', 'todos', 'pins', 'quick', 'recent'],
    Warehouse:  ['attention', 'picks', 'goodsin', 'todos', 'pins', 'quick', 'recent'],
    Office:     ['attention', 'tenders', 'news', 'pipeline', 'sales', 'todos', 'pins', 'quick', 'recent', 'projects']
  };
  function allowed(id){ return CARDS[id] && (!CARDS[id].admin || isAdmin()); }
  function layout(){ var saved = !preview && hub().cards; var list = Array.isArray(saved) ? saved : (DEFAULTS[role()] || DEFAULTS.Office); return list.filter(allowed); }

  function openJson(action, id, title, type){ return esc(JSON.stringify({ kind: 'record', action: action, id: id, title: title, type: type })); }
  function custName(id){ var c = (D().customers || []).find(function(x){ return String(x.id) === String(id); }) || {}; return c.name || c.companyName || ''; }
  function suppName(id){ var c = (D().suppliers || []).find(function(x){ return String(x.id) === String(id); }) || {}; return c.name || c.companyName || ''; }
  function day(v){ if (!v) return ''; var d = new Date(String(v).length <= 10 ? v + 'T12:00:00' : v); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function today(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function rows(list, empty){ return list.length ? '<ul class="ht-rows">' + list.join('') + '</ul>' : '<p class="ht-empty small">' + ico('check') + '<span>' + esc(empty) + '</span></p>'; }
  function row(json, thumb, title, sub, right, rightTone){ return '<li><button type="button" class="ht-recent" data-home-recent="' + json + '"><span class="ht-thumb">' + esc(thumb) + '</span><span class="ht-row-text"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' +
    (right ? '<span class="ht-pill' + (rightTone ? ' ' + rightTone : '') + '">' + esc(right) + '</span>' : '') + '</button></li>'; }
  function head(title, sub, link){ return '<header class="ht-card-head"><div><h3>' + esc(title) + '</h3>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' + (link || '') + '</header>'; }

  function openQuotes(){
    var so = (D().salesOrders || []).filter(function(o){ return o.status === 'Quote'; }).map(function(o){ return { id: o.id, action: 'salesOrder', who: custName(o.customerId), net: lineSums(o).net, date: o.created, until: o.validUntil || '' }; });
    var qs = global.PoolShedQuoteStudio, studio = [];
    if (qs && qs.listQuotes) { try { studio = qs.listQuotes().filter(function(q){ return ['Accepted', 'Won', 'Declined', 'Lost', 'Expired', 'Cancelled', 'Converted'].indexOf(q.status) < 0; })
      .map(function(q){ var t = {}; try { t = qs.totals(q) || {}; } catch (_) {} return { id: q.id, action: 'quote', who: custName(q.customerId) || q.projectName || '', net: Number(t.net || 0), date: q.updatedAt || q.createdAt, until: q.validUntil || '', status: q.status }; }); } catch (_) {} }
    return so.concat(studio).sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); });
  }
  function quotesCard(){
    var list = openQuotes(), total = list.reduce(function(t, q){ return t + q.net; }, 0), t = today();
    return '<section class="ht-card ht-list" data-card="quotes">' + head('Open quotes', list.length ? plural(list.length, 'quote') + ' · ' + gbp(total) + ' ex VAT' : '', '<button type="button" class="ht-link" data-home-go="quotes|Quotes">All quotes ' + ico('arrow') + '</button>') +
      rows(list.slice(0, 6).map(function(q){ var late = q.until && String(q.until).slice(0, 10) < t;
        return row(openJson(q.action, q.id, q.id, q.action === 'quote' ? 'Quote' : 'Sales order'), 'Q', q.id + (q.who ? ' · ' + q.who : ''), (q.net ? gbp(q.net) + ' ex VAT' : (q.status || 'Quote')) + (q.until ? ' · valid to ' + day(q.until) : ''), late ? 'Expired' : (q.status || ''), late ? 'warn' : ''); }), 'No open quotes.') + '</section>';
  }
  function picksCard(){
    var t = today(), list = toShip().sort(function(a, b){ return String(a.due || '9999').localeCompare(String(b.due || '9999')); });
    return '<section class="ht-card ht-list" data-card="picks">' + head('To pick and ship', plural(list.length, 'order'), '<button type="button" class="ht-link" data-home-go="fulfilment|Picking List">Picking list ' + ico('arrow') + '</button>') +
      rows(list.slice(0, 8).map(function(o){ var late = o.due && String(o.due).slice(0, 10) < t;
        return row(openJson('salesOrder', o.id, o.id, 'Sales order'), 'SO', o.id + ' · ' + (custName(o.customerId) || 'No customer'), (o.due ? (late ? 'Was due ' : 'Due ') + day(o.due) : 'No due date') + ' · ' + plural((o.lines || []).length, 'line'), o.status, late ? 'warn' : ''); }), 'Nothing to pick or ship.') + '</section>';
  }
  function incoming(){ return (D().purchaseOrders || []).filter(function(o){ return ['Sent', 'Supplier Confirmed', 'Part Received'].indexOf(o.status) >= 0; }).sort(function(a, b){ return String(a.due || '9999').localeCompare(String(b.due || '9999')); }); }
  function goodsInCard(){
    var t = today(), list = incoming();
    return '<section class="ht-card ht-list" data-card="goodsin">' + head('Goods in', plural(list.length, 'purchase order') + ' on the way', '<button type="button" class="ht-link" data-home-go="purchase|Purchase Orders">All POs ' + ico('arrow') + '</button>') +
      rows(list.slice(0, 8).map(function(o){ var late = o.due && String(o.due).slice(0, 10) < t;
        return row(openJson('purchaseOrder', o.id, o.id, 'Purchase order'), 'PO', o.id + ' · ' + (suppName(o.supplierId) || 'Supplier'), o.due ? (late ? 'Was due ' : 'Due ') + day(o.due) : 'No due date', late ? 'Overdue' : o.status, late ? 'warn' : ''); }), 'Nothing on order.') + '</section>';
  }
  function teamCard(){
    var t = today(), moved = {};
    (D().salesOrders || []).concat(D().purchaseOrders || []).forEach(function(o){ if (o.statusUpdatedBy && String(o.statusUpdatedAt || '').slice(0, 10) === t) moved[o.statusUpdatedBy] = (moved[o.statusUpdatedBy] || 0) + 1; });
    var people = []; try { people = (global.__POOL_SHED_ALL_USERS__ && global.__POOL_SHED_ALL_USERS__()) || []; } catch (_) {}
    var list = people.filter(function(p){ return p && p.active !== false; }).map(function(p){ return { name: p.name || p.email || 'Team member', role: p.role || '', n: moved[p.name] || moved[p.email] || 0 }; })
      .sort(function(a, b){ return b.n - a.n || a.name.localeCompare(b.name); });
    return '<section class="ht-card ht-team" data-card="team">' + head('Team today', 'Orders each person has moved on today') +
      (list.length ? '<ul class="ht-rows">' + list.map(function(p){ var ini = p.name.split(/\s+/).map(function(w){ return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
        return '<li class="ht-person"><span class="ht-thumb">' + esc(ini) + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '</small></span><span class="ht-pill' + (p.n ? ' good' : '') + '">' + esc(p.n ? plural(p.n, 'order') : 'None yet') + '</span></li>'; }).join('') + '</ul>'
        : '<p class="ht-empty small">No team members found.</p>') + '</section>';
  }
  // v1.141 My to-dos: colour labels (names can be changed), High priority, due dates coloured by urgency, grouped
  // Overdue / Today / Next 7 days / Later / No date, filters, edit in place. Older to-dos (text, due, done) carry on as they are.
  var TODO_COLOURS = [['red', 'Urgent'], ['amber', 'Follow up'], ['green', 'Customer'], ['blue', 'Office'], ['purple', 'Personal']];
  var todoUi = { filter: 'all', showDone: false, editing: null, labels: false };
  function ymd(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function plusDays(n){ var d = new Date(); d.setDate(d.getDate() + n); return ymd(d); }
  function todoNames(h){ var out = {}, own = (h && h.todoLabels) || {}; TODO_COLOURS.forEach(function(c){ out[c[0]] = String(own[c[0]] || c[1]).slice(0, 24); }); return out; }
  function colourOf(x){ return TODO_COLOURS.some(function(c){ return c[0] === x.colour; }) ? x.colour : ''; }
  function todoState(x){ var t = today(); if (x.done) return 'done'; if (!x.due) return 'none'; if (x.due < t) return 'overdue'; if (x.due === t) return 'today'; return x.due <= plusDays(7) ? 'week' : 'later'; }
  function dueText(x, state){ if (state === 'done') return 'Done' + (x.doneAt ? ' ' + day(x.doneAt) : ''); if (!x.due) return '';
    if (state === 'overdue') return 'Overdue · ' + day(x.due); if (state === 'today') return 'Today'; if (x.due === plusDays(1)) return 'Tomorrow';
    var d = new Date(x.due + 'T12:00:00'); return state === 'week' ? d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : day(x.due); }
  function overdueTodos(){ if (preview) return []; return ((hub().todos) || []).filter(function(x){ return todoState(x) === 'overdue'; }); }
  function swatches(names, current, high){
    return '<div class="ht-swatches" role="radiogroup" aria-label="Colour">' + [['', 'No colour']].concat(TODO_COLOURS).map(function(c){ var label = c[0] ? names[c[0]] : 'No colour';
      return '<label class="ht-swatch" title="' + esc(label) + '"><input type="radio" name="colour" value="' + c[0] + '"' + ((current || '') === c[0] ? ' checked' : '') + ' aria-label="' + esc(label) + '"><i class="ht-dot' + (c[0] ? '' : ' none') + '"' + (c[0] ? ' data-c="' + c[0] + '"' : '') + '></i></label>'; }).join('') +
      '<label class="ht-high"><input type="checkbox" name="high"' + (high ? ' checked' : '') + '> High priority</label></div>'; }
  function todoItem(x, names){
    var st = todoState(x), c = colourOf(x);
    if (todoUi.editing === x.id && !x.done) return '<li class="ht-td editing"' + (c ? ' data-c="' + c + '"' : '') + '><form class="ht-td-form" data-hub-todo-edit-form="' + esc(x.id) + '">' +
      '<input name="text" maxlength="200" required value="' + esc(x.text) + '" aria-label="To-do">' +
      '<div class="ht-td-row"><input name="due" type="date" value="' + esc(x.due || '') + '" aria-label="Due date"><button type="submit" class="ht-go">Save</button><button type="button" class="ht-link" data-hub-todo-edit-cancel>Cancel</button></div>' +
      swatches(names, c, x.high) + '</form></li>';
    return '<li class="ht-td' + (x.done ? ' done' : '') + (x.high && !x.done ? ' high' : '') + '"' + (c ? ' data-c="' + c + '"' : '') + '>' +
      '<input type="checkbox" data-hub-todo="' + esc(x.id) + '"' + (x.done ? ' checked' : '') + ' aria-label="Done: ' + esc(x.text) + '">' +
      '<div class="ht-td-body"><button type="button" class="ht-td-text" data-hub-todo-edit="' + esc(x.id) + '"' + (x.done ? ' disabled' : '') + ' title="Edit">' + esc(x.text) + '</button>' +
      '<span class="ht-td-meta">' + (x.high && !x.done ? '<span class="ht-td-flag">High</span>' : '') + (dueText(x, st) ? '<span class="ht-td-due ' + st + '">' + esc(dueText(x, st)) + '</span>' : '') +
      (c ? '<span class="ht-td-tag"><i class="ht-dot" data-c="' + c + '"></i>' + esc(names[c]) + '</span>' : '') + '</span></div>' +
      '<button type="button" class="ht-x" data-hub-todo-del="' + esc(x.id) + '" aria-label="Delete to-do">×</button></li>'; }
  function todosCard(){
    if (preview) return '<section class="ht-card ht-todos" data-card="todos">' + head('My to-dos', 'Only you see this on your hub', '') + '<p class="ht-empty small">Each person keeps their own list.</p></section>';
    var h = hub(), all = (h.todos || []), names = todoNames(h), open = all.filter(function(x){ return !x.done; }), done = all.filter(function(x){ return x.done; });
    var n = { overdue: 0, today: 0, week: 0 }; open.forEach(function(x){ var s1 = todoState(x); if (n[s1] != null) n[s1]++; });
    var used = TODO_COLOURS.filter(function(c){ return open.some(function(x){ return colourOf(x) === c[0]; }); });
    if (todoUi.filter.indexOf('c:') === 0 && !used.some(function(c){ return 'c:' + c[0] === todoUi.filter; })) todoUi.filter = 'all';
    if (n[todoUi.filter] === 0) todoUi.filter = 'all';
    var sub = open.length ? [n.overdue ? n.overdue + ' overdue' : '', n.today ? n.today + ' due today' : '', open.length + ' to do'].filter(Boolean).join(' · ') : 'Only you see this on your hub';
    var links = '<button type="button" class="ht-link" data-hub-todo-labels aria-expanded="' + todoUi.labels + '">Colours</button>';
    var labelsForm = todoUi.labels ? '<form class="ht-td-labels" data-hub-todo-labels-form><p>Name your colours</p>' + TODO_COLOURS.map(function(c){ return '<label><i class="ht-dot" data-c="' + c[0] + '"></i><input name="' + c[0] + '" maxlength="24" value="' + esc(names[c[0]]) + '" aria-label="Name for ' + c[0] + '"></label>'; }).join('') +
      '<div class="ht-td-row"><button type="submit" class="ht-go">Save names</button><button type="button" class="ht-link" data-hub-todo-labels-reset>Reset</button></div></form>' : '';
    var add = '<form class="ht-todo-add" data-hub-todo-form><input name="text" maxlength="200" placeholder="Add a to-do…" aria-label="New to-do" autocomplete="off">' +
      '<div class="ht-td-row"><input name="due" type="date" aria-label="Due date"><button type="submit" class="ht-go">Add</button></div>' +
      '<div class="ht-td-quick"><button type="button" data-hub-todo-quick="0">Today</button><button type="button" data-hub-todo-quick="1">Tomorrow</button><button type="button" data-hub-todo-quick="7">Next week</button></div>' + swatches(names, '', false) + '</form>';
    var chip = function(key, label, count, dot){ return '<button type="button" class="ht-chip' + (dot ? ' ht-chip-dot' : '') + (todoUi.filter === key ? ' on' : '') + '" data-hub-todo-filter="' + esc(key) + '" aria-pressed="' + (todoUi.filter === key) + '"' + (dot ? ' title="' + esc(label) + '" aria-label="' + esc(label) + ', ' + count + '"' : '') + '>' +
      (dot ? '<i class="ht-dot" data-c="' + dot + '"></i>' : esc(label) + ' ') + '<span>' + count + '</span></button>'; };
    var chips = open.length > 2 ? '<div class="ht-chips ht-td-chips">' + chip('all', 'All', open.length) + (n.overdue ? chip('overdue', 'Overdue', n.overdue) : '') + (n.today ? chip('today', 'Today', n.today) : '') + (n.week ? chip('week', 'Next 7 days', n.week) : '') +
      used.map(function(c){ return chip('c:' + c[0], names[c[0]], open.filter(function(x){ return colourOf(x) === c[0]; }).length, c[0]); }).join('') + '</div>' : '';
    var f = todoUi.filter, shown = open.filter(function(x){ return f === 'all' ? true : f.indexOf('c:') === 0 ? colourOf(x) === f.slice(2) : todoState(x) === f; });
    var order = function(a, b){ return ((b.high ? 1 : 0) - (a.high ? 1 : 0)) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || String(a.at || '').localeCompare(String(b.at || '')); };
    var groups = [['overdue', 'Overdue'], ['today', 'Today'], ['week', 'Next 7 days'], ['later', 'Later'], ['none', 'No date']].map(function(g){
      var items = shown.filter(function(x){ return todoState(x) === g[0]; }).sort(order); if (!items.length) return '';
      return '<li class="ht-td-group ' + g[0] + '">' + esc(g[1]) + ' <span>' + items.length + '</span></li>' + items.map(function(x){ return todoItem(x, names); }).join(''); }).join('');
    var doneList = done.length ? '<div class="ht-td-done-bar"><button type="button" class="ht-link" data-hub-todo-done-toggle aria-expanded="' + todoUi.showDone + '">' + (todoUi.showDone ? 'Hide done' : 'Show done (' + done.length + ')') + '</button><button type="button" class="ht-link" data-hub-clear-done>Clear done</button></div>' +
      (todoUi.showDone ? '<ul class="ht-td-list">' + done.slice().sort(function(a, b){ return String(b.doneAt || '').localeCompare(String(a.doneAt || '')); }).map(function(x){ return todoItem(x, names); }).join('') + '</ul>' : '') : '';
    return '<section class="ht-card ht-todos" data-card="todos" id="ht-todos">' + head('My to-dos', sub, links) + labelsForm + add + chips +
      (groups ? '<ul class="ht-td-list">' + groups + '</ul>' : '<p class="ht-empty small">' + ico('check') + '<span>' + (open.length ? 'Nothing here. Try another filter.' : 'Nothing to do. Add one above.') + '</span></p>') + doneList + '</section>';
  }

  function pinsCard(){
    var list = preview ? [] : (hub().pins || []);
    return '<section class="ht-card ht-recents" data-card="pins">' + head('Pinned', list.length ? '' : 'Pin records from Recent with the pin button') +
      (list.length ? '<ul>' + list.map(function(r){ return '<li class="ht-pin-row">' + recentButton(r) + '<button type="button" class="ht-x" data-hub-unpin="' + esc(r.kind + '|' + r.id) + '" aria-label="Unpin ' + esc(r.title) + '">×</button></li>'; }).join('') + '</ul>' : '') + '</section>';
  }
  function recentButton(r){ var abbr = { 'Sales order': 'SO', 'Purchase order': 'PO', 'Quote': 'Q', 'Project': 'PJ' }[r.type], icn = { Customer: 'user', Product: 'package', Supplier: 'truck', Page: 'arrow' }[r.type];
    return '<button type="button" class="ht-recent" data-home-recent="' + esc(JSON.stringify({ kind: r.kind, action: r.action || '', id: r.id, tab: r.tab || '', sub: r.sub || '', title: r.title, type: r.type })) + '"><span class="ht-thumb">' + (abbr ? esc(abbr) : ico(icn || 'arrow')) + '</span><span><b>' + esc(r.title) + '</b><small>' + esc(r.type || '') + '</small></span></button>'; }
  function recentCard(){
    var recent = []; try { recent = JSON.parse(global.localStorage.getItem('poolshed:jump-recent') || '[]').slice(0, 5); } catch (_) {}
    var pinned = {}; (hub().pins || []).forEach(function(p){ pinned[p.kind + '|' + p.id] = 1; });
    var list = recent.map(function(r){ var k = r.kind + '|' + r.id, on = !!pinned[k];
      return '<li class="ht-pin-row">' + recentButton(r) + (preview ? '' : '<button type="button" class="ht-pin' + (on ? ' on' : '') + '" data-hub-pin="' + esc(JSON.stringify({ kind: r.kind, action: r.action || '', id: r.id, tab: r.tab || '', sub: r.sub || '', title: r.title, type: r.type })) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Unpin ' : 'Pin ') + esc(r.title) + '" title="' + (on ? 'Pinned' : 'Pin to your hub') + '">' + ico('pin') + '</button>') + '</li>'; }).join('');
    return '<section class="ht-card ht-recents" data-card="recent">' + head('Recent', '', '<button type="button" class="ht-link" data-jump-open>Jump to ' + ico('search') + '</button>') +
      (list ? '<ul>' + list + '</ul>' : '<p class="ht-empty small">Records you open with Jump to (Ctrl K) appear here.</p>') + '</section>';
  }
  var QUICK = {
    Sales:      [['new-sales-order', 'cart', 'Sales order'], ['new-quote', 'invoice', 'Quote'], ['add-customer', 'user', 'Customer'], ['new-project', 'calendar', 'Project'], ['sales-orders', 'receipt', 'All orders'], ['analytics', 'trend', 'Reports']],
    Accounts:   [['invoice-ready', 'invoice', 'Invoice ready'], ['credit-control', 'alert', 'Credit control'], ['payment-runs', 'pound', 'Payment runs'], ['add-customer', 'user', 'Customer'], ['sales-orders', 'receipt', 'All orders'], ['analytics', 'trend', 'Reports']],
    Purchasing: [['new-purchase-order', 'package', 'Purchase order'], ['goods-in', 'truck', 'Goods in'], ['replenishment', 'box', 'Reorder stock'], ['suppliers', 'user', 'Suppliers'], ['analytics', 'trend', 'Reports'], ['sales-orders', 'receipt', 'All orders']],
    Warehouse:  [['picking', 'truck', 'Picking list'], ['goods-in', 'package', 'Goods in'], ['replenishment', 'box', 'Reorder stock'], ['sales-orders', 'receipt', 'All orders']],
    other:      [['new-sales-order', 'cart', 'Sales order'], ['add-customer', 'user', 'Customer'], ['new-purchase-order', 'package', 'Purchase order'], ['goods-in', 'truck', 'Goods in'], ['new-project', 'calendar', 'Project'], ['analytics', 'trend', 'Reports']]
  };
  // quick actions the old Home already knows (data-dashboard-quick); the rest open a page directly
  var QUICK_GO = { 'new-quote': 'quotes|Quotes', 'invoice-ready': 'accounting|Invoice Ready', 'credit-control': 'accounting|Credit Control', 'payment-runs': 'accounting|Payment Runs', 'replenishment': 'products|Replenishment', 'suppliers': 'purchase|Suppliers', 'picking': 'fulfilment|Picking List' };
  function quickCard(){
    var Q = QUICK[role()] || QUICK.other;
    return '<section class="ht-card ht-quick" data-card="quick">' + head('Quick actions') + '<div class="ht-quick-grid">' +
      Q.map(function(q){ var attr = QUICK_GO[q[0]] ? 'data-home-go="' + esc(QUICK_GO[q[0]]) + '"' : 'data-dashboard-quick="' + esc(q[0]) + '"';
        return '<button type="button" ' + attr + '><span class="hm-ico accent">' + ico(q[1]) + '</span>' + esc(q[2]) + '</button>'; }).join('') + '</div></section>';
  }

  // ---------- key figures by role ----------
  function fig(icon, tone, label, value, sub, go, dir){ return { icon: icon, tone: tone, label: label, value: String(value), sub: sub, go: go || '', dir: dir || '' }; }
  function kpis(series){
    var f = frame() && frame().homeFigures ? asRole(function(){ return frame().homeFigures(); }) : [], r = role(), t = today(), weekAhead = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    var ship = toShip(), late = ship.filter(function(o){ return frame() && frame().isLate ? frame().isLate(o, 'sales') : false; }).length;
    var shipFig = fig('truck', late ? 'warn' : 'accent', 'Orders to ship', ship.length, ship.length ? (late ? late + ' waiting too long' : 'ready to pick or ship') : 'nothing waiting', 'fulfilment|Picking List', late ? 'down' : '');
    var po = incoming(), poLate = po.filter(function(o){ return o.due && String(o.due).slice(0, 10) < t; }).length, poWeek = po.filter(function(o){ return o.due && String(o.due).slice(0, 10) <= weekAhead; }).length;
    var out;
    if (r === 'Sales') { var q = openQuotes(), open = openOrders().length;
      out = [f[0], fig('invoice', 'accent', 'Open quotes', q.length, q.length ? gbp(q.reduce(function(s, x){ return s + x.net; }, 0)) + ' ex VAT' : 'none waiting', 'quotes|Quotes'), f[2], fig('cart', 'accent', 'Open orders', open, 'not yet invoiced', 'salesorders|Sales Orders')]; }
    else if (r === 'Warehouse') { var c = function(s){ return ship.filter(function(o){ return o.status === s; }).length; };
      out = [fig('truck', 'accent', 'Ready to pick', c('Ready To Pick'), 'orders waiting', 'fulfilment|Picking List'), fig('box', 'accent', 'Picking', c('Picking'), 'in progress', 'fulfilment|Picking List'),
             fig('truck', late ? 'warn' : 'good', 'Ready to ship', c('Ready To Ship'), late ? late + ' waiting too long' : 'packed and waiting', 'fulfilment|Picking List', late ? 'down' : ''), fig('package', poLate ? 'warn' : 'accent', 'Goods in this week', poWeek, poLate ? poLate + ' overdue' : 'POs due in 7 days', 'purchase|Purchase Orders', poLate ? 'down' : '')]; }
    else if (r === 'Purchasing') { var low = []; try { low = global.PoolShedCoreStock && global.PoolShedCoreStock.needsOrder ? global.PoolShedCoreStock.needsOrder() : []; } catch (_) {}
      out = [fig('package', 'accent', 'Open POs', po.length, 'sent or part received', 'purchase|Purchase Orders'), fig('alert', poLate ? 'warn' : 'good', 'Deliveries overdue', poLate, poLate ? 'chase the supplier' : 'all on time', 'purchase|Purchase Orders', poLate ? 'down' : 'up'),
             fig('truck', 'accent', 'Due this week', poWeek, 'POs due in 7 days', 'purchase|Purchase Orders'), fig('box', low.length ? 'warn' : 'good', 'Core lines to reorder', low.length, low.length ? 'at or below reorder point' : 'stock is healthy', 'products|Replenishment', low.length ? 'down' : '')]; }
    else out = f.slice(0, 3).concat([shipFig]);
    out = out.filter(Boolean);
    return '<div class="ht-kpis">' + out.map(function(x, i){
      var tag = x.go ? 'button type="button" data-home-go="' + esc(x.go) + '"' : 'div';
      return '<' + tag + ' class="ht-kpi">' +
        '<span class="ht-kpi-label"><span class="hm-ico ' + esc(x.tone || 'accent') + '">' + ico(x.icon) + '</span>' + esc(x.label) + '</span>' +
        '<span class="ht-kpi-value"><strong>' + esc(x.value) + '</strong>' + (i === 0 && x.label === 'Orders taken this month' ? spark(series.map(function(m){ return m.net; })) : '') + '</span>' +
        '<small class="ht-kpi-sub ' + esc(x.dir || '') + '">' + esc(x.sub || '') + '</small></' + (x.go ? 'button' : 'div') + '>';
    }).join('') + '</div>';
  }


  // ---------- v1.138 UK pool industry news (database 042; read daily by the server) ----------
  var NEWS_TOPICS = ['Commercial', 'Residential & hot tubs', 'Products & water care', 'Regulation', 'Events & trade', 'Business'];
  var news = { items: null, ranAt: null, state: 'idle', topic: 'All', more: false, tried: false, note: '' };
  function dbc(){ try { return global.__POOL_SHED_DB__ ? global.__POOL_SHED_DB__() : null; } catch (_) { return null; } }
  function wsId(){ try { return global.__POOL_SHED_WORKSPACE_ID__ ? global.__POOL_SHED_WORKSPACE_ID__() : 'pool-bros-main'; } catch (_) { return 'pool-bros-main'; } }
  function loadNews(){
    var c = dbc(); if (!c || typeof c.rpc !== 'function') { news.state = 'off'; return Promise.resolve(); }
    news.state = 'loading';
    return Promise.resolve(c.rpc('ps_news_list', { w: wsId(), max_rows: 60 })).then(function(r){
      if (r && r.error) { news.state = /function|schema cache|does not exist/i.test(r.error.message || '') ? 'off' : 'error'; return; }
      var d = (r && r.data) || {}; news.items = Array.isArray(d.items) ? d.items : []; news.ranAt = d.ran_at || null; news.state = 'ready';
      // the first person to open their hub after 12 hours without an update asks the server to read the feeds
      if (!news.tried && (!news.ranAt || Date.now() - Date.parse(news.ranAt) > 12 * 36e5)) { news.tried = true; return refreshNews(true); }
    }).catch(function(){ news.state = 'error'; }).then(paint);
  }
  function refreshNews(quiet){
    news.state = news.items ? 'refreshing' : 'loading'; news.note = ''; if (!quiet) paint();
    return Promise.resolve(typeof global.__POOL_SHED_AUTH_TOKEN__ === 'function' ? global.__POOL_SHED_AUTH_TOKEN__() : '').then(function(tk){
      return fetch('/api/workspace-health?industry-news=refresh', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: '{}' }); })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw new Error(j.error || 'The news could not be refreshed.');
        news.note = j.skipped ? 'Already up to date.' : (j.added ? plural(j.added, 'new story', 'new stories') + '.' : 'No new stories since the last check.'); }); })
      .catch(function(e){ news.note = quiet ? '' : (e.message || 'The news could not be refreshed.'); })
      .then(function(){ news.tried = true; return loadNews(); });
  }
  function ago(v){ var ms = Date.now() - Date.parse(v || ''); if (!isFinite(ms)) return ''; var h = Math.floor(ms / 36e5); if (h < 1) return 'just now'; if (h < 24) return h + 'h ago'; var d = Math.floor(h / 24); return d === 1 ? 'yesterday' : d < 7 ? d + ' days ago' : day(v); }
  function newsCard(){
    if (news.state === 'idle') { news.state = 'loading'; setTimeout(loadNews, 0); }
    var refresh = '<button type="button" class="ht-link" data-hub-news-refresh' + (news.state === 'refreshing' || news.state === 'loading' ? ' disabled' : '') + '>' + (news.state === 'refreshing' ? 'Checking…' : 'Refresh') + '</button>';
    var sub = news.ranAt ? 'Checked ' + ago(news.ranAt) + ' · trade press, GOV.UK and the news' : 'Trade press, GOV.UK and the news, checked daily';
    var body;
    if (news.state === 'off') body = '<p class="ht-empty small">' + ico('bell') + '<span>Industry news starts once the database update for it is in place.</span></p>';
    else if (news.state === 'error' && !news.items) body = '<p class="ht-empty small">' + ico('alert') + '<span>The news could not be loaded just now. Try Refresh.</span></p>';
    else if (!news.items) body = '<p class="ht-empty small">' + ico('clock') + '<span>Loading the latest headlines…</span></p>';
    else {
      var counts = {}; news.items.forEach(function(n){ counts[n.topic] = (counts[n.topic] || 0) + 1; });
      var list = news.items.filter(function(n){ return news.topic === 'All' || n.topic === news.topic; }), shown = list.slice(0, news.more ? 20 : 6);
      var chips = '<div class="ht-chips" role="group" aria-label="News topics">' + ['All'].concat(NEWS_TOPICS.filter(function(t){ return counts[t]; })).map(function(t){
        return '<button type="button" class="ht-chip' + (news.topic === t ? ' on' : '') + '" data-hub-news-topic="' + esc(t) + '" aria-pressed="' + (news.topic === t) + '">' + esc(t) + ' <span>' + (t === 'All' ? news.items.length : counts[t]) + '</span></button>'; }).join('') + '</div>';
      body = (news.items.length ? chips : '') + (shown.length ? '<ul class="ht-news">' + shown.map(function(n){ var safe = /^https?:\/\//i.test(n.url || '') ? n.url : '#';
          return '<li><a href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">' + esc(n.title) + '</a><small>' + esc(n.source || '') + (n.published_at ? ' · ' + esc(ago(n.published_at)) : '') + ' · ' + esc(n.topic || '') + '</small></li>'; }).join('') + '</ul>'
        : '<p class="ht-empty small">' + ico('check') + '<span>No headlines yet. They arrive after the next daily check, or press Refresh.</span></p>') +
        (list.length > 6 ? '<button type="button" class="ht-link ht-more" data-hub-news-more>' + (news.more ? 'Show fewer' : 'Show ' + Math.min(20, list.length) + ' headlines') + '</button>' : '');
    }
    return '<section class="ht-card ht-newscard" data-card="news">' + head('UK pool industry news', sub, refresh) + (news.note ? '<p class="ht-muted" role="status">' + esc(news.note) + '</p>' : '') + body + '</section>';
  }

  // ---------- customise ----------
  function customisePanel(){
    var on = layout(), off = Object.keys(CARDS).filter(function(id){ return allowed(id) && on.indexOf(id) < 0; });
    var item = function(id, shown, i, list){ var c = CARDS[id];
      return '<li class="' + (shown ? '' : 'off') + '"><label><input type="checkbox" data-hub-card="' + id + '"' + (shown ? ' checked' : '') + '><span><b>' + esc(c.name) + '</b><small>' + esc(c.about) + '</small></span></label>' +
        (shown ? '<span class="ht-move"><button type="button" data-hub-move="' + id + '" data-dir="-1" aria-label="Move ' + esc(c.name) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" data-hub-move="' + id + '" data-dir="1" aria-label="Move ' + esc(c.name) + ' down"' + (i === list.length - 1 ? ' disabled' : '') + '>↓</button></span>' : '') + '</li>'; };
    var group = function(col, title){ var shown = on.filter(function(id){ return CARDS[id].col === col; }), hidden = off.filter(function(id){ return CARDS[id].col === col; });
      return '<div><h4>' + title + '</h4><ul class="ht-custom-list">' + shown.map(function(id, i){ return item(id, true, i, shown); }).join('') + hidden.map(function(id){ return item(id, false); }).join('') + '</ul></div>'; };
    return '<section class="ht-card ht-customise" aria-label="Customise your hub">' + head('Customise your hub', 'Tick the cards you want and put them in your order. Saved to your login, so it follows you to any device.',
        '<span class="ht-custom-actions"><button type="button" class="ht-link" data-hub-reset>Reset to the ' + esc(role()) + ' layout</button><button type="button" class="hm-btn primary" data-hub-customise>Done</button></span>') +
      '<div class="ht-custom-cols">' + group('main', 'Main column') + group('side', 'Side column') + '</div></section>';
  }

  // ---------- page ----------
  var RENDER = { attention: function(c){ return attentionCard(c.a); }, quotes: quotesCard, picks: picksCard, goodsin: goodsInCard, sales: function(c){ return salesCard(c.series); }, pipeline: pipelineCard, team: teamCard, news: newsCard, tenders: function(){ return global.PoolShedTenders && global.PoolShedTenders.hubCard ? global.PoolShedTenders.hubCard() : ''; },
    todos: todosCard, pins: pinsCard, quick: quickCard, recent: recentCard, projects: projectsCard, ai: aiCard };
  function page(){
    var series = salesByMonth(), a = asRole(attentionItems), ctx = { series: series, a: a }, cards = layout();
    var col = function(which){ return cards.filter(function(id){ return CARDS[id].col === which; }).map(function(id){ try { return RENDER[id](ctx); } catch (e) { return ''; } }).join(''); };
    var hello = typeof dashboardGreeting === 'function' ? dashboardGreeting() : 'Hello';
    var date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    var roleSel = isAdmin() ? '<label class="ht-role"><span>Hub for</span><select data-hub-preview aria-label="See the hub as another role">' + ROLES.map(function(r){ return '<option value="' + r + '"' + (r === role() ? ' selected' : '') + '>' + r + (r === realRole() ? ' (you)' : '') + '</option>'; }).join('') + '</select></label>' : '';
    var main = col('main'), side = col('side');
    return '<div class="ht-page">' +
      '<header class="ht-head"><div><h2>' + esc(hello) + '</h2><p>' + esc(date) + ' · ' + (a.items.length ? esc(plural(a.items.length, 'thing')) + (a.items.length === 1 ? ' needs' : ' need') + ' you' : 'nothing is waiting') + ' · <span class="ht-role-name">' + esc(role()) + ' hub</span></p></div>' +
        '<div class="ht-head-actions">' + roleSel + '<button type="button" class="hm-btn" data-jump-open>' + ico('search') + ' Jump to…</button><button type="button" class="hm-btn ghost" data-home-refresh title="Fetch the latest from Accounts">Refresh</button>' +
        (preview ? '' : '<button type="button" class="hm-btn ghost" data-hub-customise aria-pressed="' + customising + '">Customise</button>') +
        '<button type="button" class="hm-btn primary" data-home-new>' + ico('plus') + ' New</button></div></header>' +
      (preview ? '<p class="ht-preview">' + ico('eye') + '<span>You are seeing the hub a <b>' + esc(preview) + '</b> user starts with. Only you see this preview; nothing is changed. <button type="button" class="ht-link" data-hub-preview-end>Back to my hub</button></span></p>' : '') +
      (customising && !preview ? customisePanel() : '') +
      kpis(series) +
      '<div class="ht-grid' + (side ? '' : ' one') + '"><div class="ht-main">' + (main || '<p class="ht-empty small">No cards in this column. Use Customise to add some.</p>') + '</div>' +
      (side ? '<aside class="ht-side">' + side + '</aside>' : '') + '</div></div>';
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
    document.addEventListener('click', function(e){ var t = e.target, c = function(sel){ return t.closest && t.closest('#screen-dashboard ' + sel); }, el;
      if ((el = c('[data-ht-review]'))) { reviewOpen = !reviewOpen; paint(); return; }
      if ((el = c('[data-hub-customise]'))) { customising = !customising; paint(); return; }
      if ((el = c('[data-hub-preview-end]'))) { preview = null; paint(); return; }
      if ((el = c('[data-hub-reset]'))) { var h0 = hub(true); h0.cards = null; changed(h0); return; }
      if ((el = c('[data-hub-move]'))) { var h1 = hub(true), list = layout().slice(), id = el.dataset.hubMove, dir = Number(el.dataset.dir), same = list.filter(function(x){ return CARDS[x].col === CARDS[id].col; }),
          j = same.indexOf(id), other = same[j + dir]; if (!other) return; var i1 = list.indexOf(id), i2 = list.indexOf(other); list[i1] = other; list[i2] = id; h1.cards = list; changed(h1); return; }
      if ((el = c('[data-hub-pin]'))) { var h2 = hub(true), it = null; try { it = JSON.parse(el.dataset.hubPin); } catch (_) {} if (!it) return; h2.pins = h2.pins || [];
        var k = it.kind + '|' + it.id, at = h2.pins.findIndex(function(p){ return p.kind + '|' + p.id === k; }); if (at >= 0) h2.pins.splice(at, 1); else h2.pins.unshift(it); h2.pins = h2.pins.slice(0, 8); changed(h2); return; }
      if ((el = c('[data-hub-unpin]'))) { var h3 = hub(true); h3.pins = (h3.pins || []).filter(function(p){ return p.kind + '|' + p.id !== el.dataset.hubUnpin; }); changed(h3); return; }
      if ((el = c('[data-hub-todo-del]'))) { var h4 = hub(true); h4.todos = (h4.todos || []).filter(function(x){ return x.id !== el.dataset.hubTodoDel; }); changed(h4); return; }
      if ((el = c('[data-hub-news-topic]'))) { news.topic = el.dataset.hubNewsTopic; news.more = false; paint(); return; }
      if ((el = c('[data-hub-news-more]'))) { news.more = !news.more; paint(); return; }
      if ((el = c('[data-hub-news-refresh]'))) { if (!el.disabled) refreshNews(false); return; }
      if ((el = c('[data-hub-todo-quick]'))) { var fq = el.closest('form'); if (fq && fq.elements.due) fq.elements.due.value = plusDays(Number(el.dataset.hubTodoQuick) || 0); return; }
      if ((el = c('[data-hub-todo-filter]'))) { todoUi.filter = el.dataset.hubTodoFilter; paint(); return; }
      if ((el = c('[data-hub-todo-show]'))) { todoUi.filter = el.dataset.hubTodoShow; var hs = hub(true); if (Array.isArray(hs.cards) && hs.cards.indexOf('todos') < 0) { hs.cards.push('todos'); changed(hs); } else paint();
        setTimeout(function(){ var card = document.getElementById('ht-todos'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); return; }
      if ((el = c('[data-hub-todo-done-toggle]'))) { todoUi.showDone = !todoUi.showDone; paint(); return; }
      if ((el = c('[data-hub-todo-edit]'))) { todoUi.editing = el.dataset.hubTodoEdit; paint(); setTimeout(function(){ var b = document.querySelector('#screen-dashboard [data-hub-todo-edit-form] input[name="text"]'); if (b) b.focus(); }, 0); return; }
      if ((el = c('[data-hub-todo-edit-cancel]'))) { todoUi.editing = null; paint(); return; }
      if ((el = c('[data-hub-todo-labels]'))) { todoUi.labels = !todoUi.labels; paint(); return; }
      if ((el = c('[data-hub-todo-labels-reset]'))) { var hl = hub(true); delete hl.todoLabels; todoUi.labels = false; changed(hl); return; }
      if ((el = c('[data-hub-clear-done]'))) { var h5 = hub(true); h5.todos = (h5.todos || []).filter(function(x){ return !x.done; }); changed(h5); return; }
    });
    document.addEventListener('change', function(e){ var t = e.target; if (!t.closest || !t.closest('#screen-dashboard')) return;
      if (t.matches('[data-hub-preview]')) { preview = t.value === realRole() ? null : t.value; customising = false; paint(); return; }
      if (t.matches('[data-hub-todo]')) { var h = hub(true), x = (h.todos || []).find(function(y){ return y.id === t.dataset.hubTodo; }); if (x) { x.done = t.checked; x.doneAt = t.checked ? new Date().toISOString() : ''; changed(h); } return; }
      if (t.matches('[data-hub-card]')) { var h2 = hub(true), list = layout().slice(), id = t.dataset.hubCard; list = list.filter(function(x){ return x !== id; }); if (t.checked) list.push(id); h2.cards = list; changed(h2); }
    });
    var pick = function(f){ var r = f.elements && f.elements.colour, v = r ? String(r.value || '') : ''; return TODO_COLOURS.some(function(c){ return c[0] === v; }) ? v : ''; };
    var dateOk = function(v){ return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : ''; };
    document.addEventListener('submit', function(e){ var f = e.target; if (!f.matches) return;
      if (f.matches('#screen-dashboard [data-hub-todo-edit-form]')) { e.preventDefault(); var he = hub(true), x = (he.todos || []).find(function(y){ return y.id === f.dataset.hubTodoEditForm; }), tx = String(f.elements.text.value || '').trim().slice(0, 200);
        if (x && tx) { x.text = tx; x.due = dateOk(f.elements.due.value); x.colour = pick(f); x.high = !!f.elements.high.checked; x.editedAt = new Date().toISOString(); }
        todoUi.editing = null; changed(he); return; }
      if (f.matches('#screen-dashboard [data-hub-todo-labels-form]')) { e.preventDefault(); var hn = hub(true), own = {};
        TODO_COLOURS.forEach(function(c){ var v = String(f.elements[c[0]].value || '').trim().slice(0, 24); if (v && v !== c[1]) own[c[0]] = v; }); hn.todoLabels = own; todoUi.labels = false; changed(hn); return; }
      if (!f.matches('#screen-dashboard [data-hub-todo-form]')) return; e.preventDefault();
      var text = String(f.elements.text.value || '').trim().slice(0, 200); if (!text) return; var h = hub(true); h.todos = h.todos || [];
      h.todos.push({ id: 'TD-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: text, due: dateOk(f.elements.due.value), colour: pick(f), high: !!(f.elements.high && f.elements.high.checked), done: false, at: new Date().toISOString() }); changed(h);
      setTimeout(function(){ var box = document.querySelector('#screen-dashboard [data-hub-todo-form] input[name="text"]'); if (box) box.focus(); }, 0); });
  }

  // Take over the Today page; the restock report and everything else stay as they were.
  if (typeof renderDashboard === 'function') {
    var previous = renderDashboard;
    renderDashboard = function(){ if (typeof dashboardView !== 'undefined' && dashboardView === 'restockReport') return previous(); if (!render()) previous(); };
  }
  global.PoolShedHomeToday = { page: page, paint: paint, render: render, _salesByMonth: salesByMonth, _attention: attentionItems, _layout: layout, _role: role, _preview: function(r){ preview = r || null; }, _customise: function(on){ customising = !!on; }, _news: news, _loadNews: loadNews, _todoUi: todoUi, _todoState: todoState };
})(typeof window !== 'undefined' ? window : globalThis);
