/* Pool Shed suppliers (from v1.100): Purchasing › Suppliers works like Customers.
   Left: every supplier with search and filters (All, Proforma, Credit, Needs attention, Inactive), each showing
   where the account stands. Right: the supplier record with tabs: Overview, Account, Purchase orders,
   Products & prices, Contacts, Notes. The Account tab monitors the account (PoolShedSupplierAccount):
   proforma POs move Waiting for proforma → To pay → Paid, waiting for goods → Done; credit accounts show owed,
   on order, credit used against the limit, ageing and the next payment due, with Record invoice / Record payment.
   "+ New supplier" and Edit open a five-step setup like Create Customer (Supplier, Contacts, Address, Account,
   Ordering) with Previous / Next / Save along the bottom. Existing supplier records keep all their fields. */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
var sp = global.poolShedSuppliers || { sel: '', tab: 'overview', q: '', filter: 'all', cat: '', form: null };
global.poolShedSuppliers = sp;
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function A(){ return global.PoolShedSupplierAccount; }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function save(){ if (typeof saveAppData === 'function') saveAppData(); }
function redraw(){ if (typeof render === 'function') render(); }
function initials(n){ return String(n || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).slice(0, 2).map(function(w){ return w[0]; }).join('').toUpperCase() || '?'; }
function suppliers(){ return (D().suppliers || []).filter(function(s){ return s && s.name; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }); }
function byName(n){ return A().supplierByName(n); }
function inactive(s){ return /inactive|archived|on hold|blocked/i.test(String(s.status || '')); }
function pill(tone, label){ return '<span class="sp-pill ' + esc(tone || 'muted') + '">' + esc(label) + '</span>'; }
function openPo(id){ selectedPurchaseOrderId = id; purchaseOrderView = 'detail'; if (typeof activeSubPage !== 'undefined') activeSubPage.purchase = 'Purchase Orders'; if (typeof active !== 'undefined') active = 'purchase'; redraw(); }

// ---------- what they do, where they work, jobs they've done ----------
var CATEGORIES = {
  'Products & supplies': ['Pool chemicals', 'Pool equipment', 'Spas & hot tubs', 'Liners & covers', 'Plumbing & fittings', 'Electrical supplies', 'Building materials', 'Tools & plant hire', 'Carriage & couriers'],
  'Trades & services': ['Groundworks & excavation', 'Tree surgeon', 'Landscaping', 'Electrician', 'Plumber', 'Builder', 'Bricklayer', 'Concrete & screed', 'Tiler', 'Fencing', 'Skip hire', 'Crane & lifting', 'Waste removal', 'Surveyor', 'Scaffolding']
};
var TRADES = {}; CATEGORIES['Trades & services'].forEach(function(c){ TRADES[c.toLowerCase()] = 1; });
function cats(s){ return (Array.isArray(s.categories) ? s.categories : String(s.categories || s.category || '').split(',')).map(function(x){ return String(x).trim(); }).filter(Boolean); }
function areas(s){ return (Array.isArray(s.areas) ? s.areas : String(s.areas || '').split(',')).map(function(x){ return String(x).trim(); }).filter(Boolean); }
function isTrade(s){ return cats(s).some(function(c){ return TRADES[c.toLowerCase()]; }); }
function district(pc){ var m = String(pc || '').toUpperCase().replace(/\s+/g, ' ').trim().match(/^([A-Z]{1,2}\d[A-Z\d]?)/); return m ? m[1] : ''; }
function jobPlace(job){
  var c = job && (D().customers || []).find(function(x){ return x && x.id === job.customerId; }), a = c && c.addresses && typeof c.addresses === 'object' ? (c.addresses.delivery && c.addresses.delivery.line1 ? c.addresses.delivery : c.addresses.primary || c.addresses.billing || {}) : {};
  return { town: a.city || '', postcode: a.postcode || '', district: district(a.postcode) };
}
// jobs this supplier has worked on: from POs linked to a job, plus jobs logged by hand
function jobsFor(s){
  var key = String(s.name || '').toLowerCase(), jobs = {}, out = [], seen = {};
  (D().jobs || []).forEach(function(j){ if (j) jobs[j.id] = j; });
  (D().purchaseOrders || []).forEach(function(po){ var jid = po && (po.jobId || po.projectId); if (!jid || String(po.supplier || '').toLowerCase() !== key || po.status === 'Cancelled') return;
    if (seen[jid]) { seen[jid].pos.push(po.id); return; }
    var j = jobs[jid], pl = jobPlace(j);
    seen[jid] = { source: 'po', jobId: jid, job: j ? j.name : jid, date: String(po.created || po.orderDate || po.sentAt || po.due || '').slice(0, 10), town: pl.town, postcode: pl.postcode, district: pl.district, pos: [po.id] }; out.push(seen[jid]); });
  (Array.isArray(s.workLog) ? s.workLog : []).forEach(function(w){ out.push({ source: 'log', job: w.job || 'Job', date: w.date || '', town: w.town || '', postcode: w.postcode || '', district: district(w.postcode), notes: w.notes || '', rating: Number(w.rating) || 0, pos: [] }); });
  return out.sort(function(a, b){ return String(b.date).localeCompare(String(a.date)); });
}
function searchFields(s){
  var jb = jobsFor(s), a = s.address && typeof s.address === 'object' ? s.address : {};
  return [{ text: [s.name, s.legalName], weight: 3 },
    { text: cats(s).concat([s.code, s.contact, s.ordersEmail, s.email, s.accountsEmail, s.phone, s.mobile, s.accountNumber]).concat((s.contacts || []).map(function(c){ return [c && c.name, c && c.email, c && c.phone].join(' '); })), weight: 2 },
    { text: areas(s).concat([a.line1 || s.addressLine1, a.city || s.city, a.county || s.county, a.postcode || s.postcode, district(a.postcode || s.postcode), s.notes, s.deliveryTerms, isTrade(s) ? 'trade trades tradesman subcontractor service' : 'products supplies']).concat(jb.map(function(j){ return [j.job, j.town, j.postcode, j.district].join(' '); })), weight: 1 }];
}
function catTags(s, big){ var c = cats(s), a = areas(s); if (!c.length && !a.length) return ''; return '<span class="sp-tags' + (big ? ' big' : '') + '">' + c.map(function(x){ return '<i class="' + (TRADES[x.toLowerCase()] ? 'trade' : '') + '">' + esc(x) + '</i>'; }).join('') + (a.length ? '<i class="area">⌖ ' + esc(a.join(', ')) + '</i>' : '') + '</span>'; }

// ---------- supplier scorecard (v1.103): on time, damage and real lead time, from POs and deliveries ----------
function scorecard(s){
  var key = String(s.name || '').toLowerCase(), d = D(), pos = (d.purchaseOrders || []).filter(function(po){ return po && String(po.supplier || '').toLowerCase() === key && po.status !== 'Cancelled'; });
  var byPo = {}; pos.forEach(function(po){ byPo[po.id] = po; });
  var first = {}, recv = 0, damaged = 0;
  (d.receiptEvents || []).forEach(function(ev){ if (!ev || !byPo[ev.poId]) return; var t = String(ev.date || '').slice(0, 10); if (!first[ev.poId] || t < first[ev.poId]) first[ev.poId] = t; recv += num(ev.qty || ev.quantity); });
  (d.warehouseQcEvents || []).forEach(function(q){ if (q && byPo[q.poId] && /damaged/i.test(String(q.decision || ''))) damaged += num(q.qty); });
  var dated = 0, onTime = 0, leads = [];
  Object.keys(first).forEach(function(id){ var po = byPo[id], got = first[id];
    if (po.due) { dated++; if (got <= String(po.due).slice(0, 10)) onTime++; }
    var sent = String(po.supplierEmailSentAt || po.sentAt || po.created || '').slice(0, 10), a = Date.parse(sent + 'T12:00:00Z'), b = Date.parse(got + 'T12:00:00Z');
    if (isFinite(a) && isFinite(b) && b >= a) leads.push(Math.round((b - a) / 864e5)); });
  leads.sort(function(a, b){ return a - b; });
  return { orders: pos.length, delivered: Object.keys(first).length, onTimePct: dated ? Math.round(onTime / dated * 100) : null, dated: dated,
    damagePct: recv ? Math.round(damaged / recv * 1000) / 10 : null, received: recv, damaged: damaged,
    leadDays: leads.length ? leads[Math.floor(leads.length / 2)] : null, quotedLead: num(s.leadTimeDays) || null };
}
function scoreBox(s){
  var c = scorecard(s); if (!c.delivered) return '<section class="sp-box"><h3>Performance</h3><p class="sp-ok">No deliveries booked in yet, so there is nothing to score.</p></section>';
  var tone = function(v, good, bad, lowGood){ if (v == null) return ''; return lowGood ? (v <= good ? 'good' : v >= bad ? 'bad' : 'warn') : (v >= good ? 'good' : v <= bad ? 'bad' : 'warn'); };
  return '<section class="sp-box"><h3>Performance</h3><div class="sp-score">' +
    '<div class="' + tone(c.onTimePct, 90, 70) + '"><span>On time</span><strong>' + (c.onTimePct == null ? '—' : c.onTimePct + '%') + '</strong><small>' + (c.dated ? c.dated + ' deliveries with a due date' : 'no due dates set') + '</small></div>' +
    '<div class="' + tone(c.damagePct, 1, 5, true) + '"><span>Damaged</span><strong>' + (c.damagePct == null ? '—' : c.damagePct + '%') + '</strong><small>' + c.damaged + ' of ' + c.received + ' units</small></div>' +
    '<div class="' + (c.leadDays != null && c.quotedLead && c.leadDays > c.quotedLead * 1.25 ? 'warn' : '') + '"><span>Real lead time</span><strong>' + (c.leadDays == null ? '—' : c.leadDays + ' days') + '</strong><small>' + (c.quotedLead ? 'they quote ' + c.quotedLead + ' days' : 'typical, sent to first delivery') + '</small></div>' +
    '<div><span>Orders</span><strong>' + c.orders + '</strong><small>' + c.delivered + ' delivered</small></div></div></section>';
}

// ---------- directory ----------
function cardFigure(sm){
  if (sm.kind === 'Proforma') return sm.toPay > 0 ? money(sm.toPay) + ' to pay now' : sm.prepaid > 0 ? money(sm.prepaid) + ' paid, goods to come' : sm.awaitingCount ? sm.awaitingCount + ' waiting for proforma' : 'Nothing to pay';
  var s = sm.owed > 0 ? money(sm.owed) + ' owed' : 'Nothing owed';
  if (sm.limit > 0) s += ' · ' + money(Math.max(0, sm.available)) + ' available';
  return s;
}
function directory(list, sums){
  var counts = { all: list.length, Proforma: 0, Credit: 0, attention: 0, inactive: 0 };
  list.forEach(function(s){ var sm = sums[s.name]; counts[sm.kind]++; if (sm.attention.length) counts.attention++; if (inactive(s)) counts.inactive++; });
  var q = sp.q.trim(), SS = global.PoolShedSmartSearch, scores = {};
  var catCount = {}; list.forEach(function(s){ cats(s).forEach(function(c){ catCount[c] = (catCount[c] || 0) + 1; }); });
  var rows = list.filter(function(s){ var sm = sums[s.name];
    if (sp.cat === '__trades' ? !isTrade(s) : sp.cat === '__products' ? isTrade(s) : sp.cat && cats(s).map(function(c){ return c.toLowerCase(); }).indexOf(sp.cat.toLowerCase()) < 0) return false;
    if (sp.filter === 'Proforma' || sp.filter === 'Credit') { if (sm.kind !== sp.filter) return false; }
    else if (sp.filter === 'attention') { if (!sm.attention.length) return false; }
    else if (sp.filter === 'inactive') { if (!inactive(s)) return false; }
    else if (inactive(s) && !q) return false;
    if (q) { var sc = SS ? SS.score(q, SS.prepare(searchFields(s))) : ([s.name, s.code, s.contact].join(' ').toLowerCase().indexOf(q.toLowerCase()) >= 0 ? 1 : 0); if (!sc) return false; scores[s.name] = sc; }
    return true; });
  if (q) rows.sort(function(a, b){ return scores[b.name] - scores[a.name]; });
  var catSel = '<select class="sp-cat-select" data-sp-cat><option value="">Every kind of supplier</option><option value="__trades"' + (sp.cat === '__trades' ? ' selected' : '') + '>Trades & services only</option><option value="__products"' + (sp.cat === '__products' ? ' selected' : '') + '>Product suppliers only</option>' +
    Object.keys(catCount).sort().map(function(c){ return '<option value="' + esc(c) + '"' + (sp.cat === c ? ' selected' : '') + '>' + esc(c) + ' (' + catCount[c] + ')</option>'; }).join('') + '</select>';
  var chips = [['all', 'All'], ['Proforma', 'Proforma'], ['Credit', 'Credit'], ['attention', 'Needs attention'], ['inactive', 'Inactive']];
  return '<aside class="sp-dir"><div class="sp-dir-head"><input type="search" data-sp-q placeholder="Search name, trade, town, postcode, phone…" value="' + esc(sp.q) + '">' + catSel + '<div class="sp-chips">' +
    chips.map(function(c){ return '<button type="button" class="' + (sp.filter === c[0] ? 'on' : '') + '" data-sp-filter="' + c[0] + '">' + c[1] + '<em>' + counts[c[0]] + '</em></button>'; }).join('') + '</div>' + (q || sp.cat ? '<small class="sp-count">' + rows.length + ' of ' + list.length + ' suppliers' + (q ? ' · best matches first' : '') + '</small>' : '') + '</div><div class="sp-dir-list">' +
    (rows.map(function(s){ var sm = sums[s.name];
      return '<button type="button" class="sp-card' + (s.name === sp.sel ? ' active' : '') + '" data-sp-select="' + esc(s.name) + '">' + pill(sm.status.tone, sm.status.label) + '<strong>' + esc(s.name) + '</strong><small>' + (sm.kind === 'Proforma' ? 'Proforma · pay before release' : 'Credit · ' + esc(sm.termsLabel)) + (s.preferred ? ' · ★ preferred' : '') + (inactive(s) ? ' · ' + esc(s.status) : '') + '</small>' + catTags(s) + '<span>' + esc(cardFigure(sm)) + '</span></button>'; }).join('') || '<div class="sp-empty">No suppliers match' + (q ? ' “' + esc(q) + '”' : '') + '. Try fewer words, a trade, a town or part of a postcode.</div>') + '</div></aside>';
}

// ---------- record ----------
var TABS = [['overview', 'Overview'], ['account', 'Account'], ['jobs', 'Jobs & areas'], ['pos', 'Purchase orders'], ['products', 'Products & prices'], ['contacts', 'Contacts'], ['notes', 'Notes']];
function stat(label, value, small, tone){ return '<div class="sp-stat' + (tone ? ' ' + tone : '') + '"><span>' + esc(label) + '</span><strong>' + value + '</strong><small>' + small + '</small></div>'; }
function addrText(s){ var a = s.address && typeof s.address === 'object' ? s.address : {}; return [a.line1 || s.addressLine1, a.line2 || s.addressLine2, a.city || s.city, a.county || s.county, a.postcode || s.postcode, a.country || s.country].filter(Boolean).join(', '); }
function attentionHtml(sm){ if (!sm.attention.length) return '<p class="sp-ok">Nothing needs doing on this account.</p>';
  return '<ul class="sp-attn">' + sm.attention.map(function(a){ return '<li class="' + esc(a.tone) + '">' + (a.poId ? '<button type="button" class="sp-link" data-sp-open-po="' + esc(a.poId) + '">' + esc(a.text) + '</button>' : esc(a.text)) + '</li>'; }).join('') + '</ul>'; }
function overview(s, sm){
  var open = sm.live.filter(function(r){ return r.state !== 'done'; }), openValue = open.reduce(function(t, r){ return t + r.gross; }, 0);
  var tiles = stat('Account', sm.kind === 'Proforma' ? 'Proforma' : 'Credit', esc(sm.termsLabel));
  if (sm.kind === 'Proforma') tiles += stat('To pay now', money(sm.toPay), sm.toPayCount + ' PO' + (sm.toPayCount === 1 ? '' : 's') + ' waiting on payment', sm.toPay > 0 ? 'warn' : '') + stat('Paid, goods to come', money(sm.prepaid), 'money out, stock not in yet') + stat('Waiting for proforma', String(sm.awaitingCount), money(sm.awaitingProforma) + ' on sent POs');
  else tiles += stat('Owed', money(sm.owed), sm.overdue > 0 ? money(sm.overdue) + ' overdue' : 'none overdue', sm.overdue > 0 ? 'bad' : '') + stat('Credit available', sm.limit > 0 ? money(sm.available) : '—', sm.limit > 0 ? sm.usedPct + '% of ' + money(sm.limit) + ' used' : 'no credit limit set', sm.limit > 0 && sm.usedPct >= 80 ? 'warn' : '') + stat('Next payment', sm.nextDue ? money(sm.nextDue.amount) : '—', sm.nextDue ? 'due ' + esc(sm.nextDue.date) : 'nothing due');
  tiles += stat('On order', String(open.length), money(openValue) + ' sent' + (sm.notSent.length ? ' · ' + sm.notSent.length + ' not sent yet' : ''));
  var recent = sm.rows.slice(0, 5);
  return '<div class="sp-stats">' + tiles + '</div><div class="sp-two"><section class="sp-box"><h3>Needs attention</h3>' + attentionHtml(sm) + '</section>' +
    '<section class="sp-box"><h3>Details</h3><dl class="sp-dl"><div><dt>Contact</dt><dd>' + esc([s.contact, s.contactRole].filter(Boolean).join(' · ') || '—') + '</dd></div><div><dt>Orders email</dt><dd>' + esc(s.ordersEmail || s.email || '—') + '</dd></div><div><dt>Phone</dt><dd>' + esc(s.phone || s.mobile || '—') + '</dd></div><div><dt>Our account no.</dt><dd>' + esc(s.accountNumber || '—') + '</dd></div><div><dt>Lead time</dt><dd>' + (num(s.leadTimeDays) ? num(s.leadTimeDays) + ' days' : '—') + '</dd></div><div><dt>Minimum order</dt><dd>' + (num(s.minimumOrder) ? money(s.minimumOrder) : '—') + '</dd></div><div class="wide"><dt>Address</dt><dd>' + esc(addrText(s) || '—') + '</dd></div><div class="wide"><dt>What they do</dt><dd>' + esc(cats(s).join(', ') || '—') + '</dd></div><div class="wide"><dt>Areas covered</dt><dd>' + esc(areas(s).join(', ') || '—') + '</dd></div></dl></section></div>' +
    scoreBox(s) +
    '<section class="sp-box"><h3>Recent purchase orders</h3>' + poTable(recent) + (sm.rows.length > 5 ? '<button type="button" class="sp-link" data-sp-tab="pos">All ' + sm.rows.length + ' purchase orders</button>' : '') + '</section>';
}
function poActions(r){
  if (!r.placed) return '';
  if (r.kind === 'Proforma') { var b = '';
    if (r.state === 'awaiting-proforma') b += '<button type="button" class="secondary sp-mini" data-sp-proforma="' + esc(r.id) + '">Proforma received…</button>';
    if (r.outstanding > 0) b += '<button type="button" class="primary sp-mini" data-sp-pay="' + esc(r.id) + '">Record payment</button>';
    return b; }
  var c = '';
  if (r.owed > 0 || r.onOrder > 0) { if (!r.billed) c += '<button type="button" class="secondary sp-mini" data-sp-bill="' + esc(r.id) + '">Record invoice…</button>'; if (r.owed > 0) c += '<button type="button" class="primary sp-mini" data-sp-pay="' + esc(r.id) + '">Record payment</button>'; }
  return c;
}
function stateTone(r){ return { 'to-pay': 'warn', 'part-paid': 'warn', 'awaiting-proforma': 'info', 'paid-awaiting': 'info', done: 'good', overdue: 'bad', owed: 'warn', 'on-order': 'info', 'not-sent': 'muted' }[r.state] || 'muted'; }
function poTable(rows, withActions){
  if (!rows.length) return '<p class="sp-ok">No purchase orders yet.</p>';
  return '<div class="sp-table-wrap"><table class="sp-table"><thead><tr><th>PO</th><th>Created</th><th>Expected</th><th class="num">Received</th><th class="num">Total</th><th class="num">Paid</th><th>Account</th>' + (withActions ? '<th></th>' : '') + '</tr></thead><tbody>' +
    rows.map(function(r){ return '<tr><td><button type="button" class="sp-link strong" data-sp-open-po="' + esc(r.id) + '">' + esc(r.id) + '</button></td><td>' + esc(String(r.created || '').slice(0, 10)) + '</td><td>' + esc(r.expected || '—') + '</td><td class="num">' + r.received + ' / ' + r.ordered + '</td><td class="num">' + money(r.gross) + '</td><td class="num">' + money(r.paid) + '</td><td>' + pill(stateTone(r), r.label || r.state) + (r.dueDate ? '<small>due ' + esc(r.dueDate) + '</small>' : '') + (r.proformaRef ? '<small>proforma ' + esc(r.proformaRef) + '</small>' : '') + (r.billRef ? '<small>invoice ' + esc(r.billRef) + '</small>' : '') + '</td>' + (withActions ? '<td class="sp-acts">' + poActions(r) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
}
function jobsTab(s){
  var jb = jobsFor(s), places = {};
  jb.forEach(function(j){ var k = j.town || j.district; if (k) places[k] = (places[k] || 0) + 1; });
  return '<div class="sp-two"><section class="sp-box"><h3>What they do</h3>' + (cats(s).length ? '<div class="sp-tags big">' + cats(s).map(function(c){ return '<i class="' + (TRADES[c.toLowerCase()] ? 'trade' : '') + '">' + esc(c) + '</i>'; }).join('') + '</div>' : '<p class="sp-ok">No categories yet: add them with Edit (step 1).</p>') + '</section>' +
    '<section class="sp-box"><h3>Areas they cover</h3>' + (areas(s).length ? '<div class="sp-tags big">' + areas(s).map(function(a){ return '<i class="area">⌖ ' + esc(a) + '</i>'; }).join('') + '</div>' : '<p class="sp-ok">No areas yet: add towns or postcode areas with Edit (step 3).</p>') + (Object.keys(places).length ? '<p class="sp-muted">Worked in: ' + Object.keys(places).map(function(k){ return esc(k) + (places[k] > 1 ? ' (' + places[k] + ')' : ''); }).join(', ') + '</p>' : '') + '</section></div>' +
    '<section class="sp-box"><div class="sp-box-head"><h3>Jobs they’ve worked on</h3><button type="button" class="secondary sp-mini" data-sp-log-job>Log a job</button></div>' + (jb.length ? '<div class="sp-table-wrap"><table class="sp-table"><thead><tr><th>Job</th><th>Where</th><th>When</th><th>From</th><th>Notes</th></tr></thead><tbody>' +
      jb.map(function(j){ return '<tr><td><strong>' + esc(j.job) + '</strong>' + (j.rating ? '<small>' + '★★★★★'.slice(0, j.rating) + '☆☆☆☆☆'.slice(0, 5 - j.rating) + '</small>' : '') + '</td><td>' + esc([j.town, j.postcode].filter(Boolean).join(' ') || '—') + '</td><td>' + esc(j.date || '—') + '</td><td>' + (j.pos.length ? j.pos.map(function(id){ return '<button type="button" class="sp-link" data-sp-open-po="' + esc(id) + '">' + esc(id) + '</button>'; }).join(', ') : 'Logged') + '</td><td>' + esc(j.notes || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="sp-ok">No jobs yet. Jobs appear here automatically when a PO for a job uses this supplier, or press <b>Log a job</b> for work arranged another way (for example a tree surgeon booked by phone).</p>') + '</section>';
}
function account(s, sm){
  var out = '';
  if (sm.kind === 'Proforma') {
    var cols = [['awaiting-proforma', 'Waiting for proforma', 'Ask the supplier for the proforma invoice.'], ['to-pay', 'To pay', 'Pay it so the supplier releases the goods.'], ['paid-awaiting', 'Paid, waiting for goods', 'Money out; book the goods in when they arrive.'], ['done', 'Done', 'Paid and received.']];
    out += '<div class="sp-stats">' + stat('To pay now', money(sm.toPay), sm.toPayCount + ' PO' + (sm.toPayCount === 1 ? '' : 's'), sm.toPay > 0 ? 'warn' : '') + stat('Waiting for proforma', money(sm.awaitingProforma), sm.awaitingCount + ' PO' + (sm.awaitingCount === 1 ? '' : 's')) + stat('Paid, goods to come', money(sm.prepaid), sm.prepaidCount + ' PO' + (sm.prepaidCount === 1 ? '' : 's')) + stat('Overpaid', money(sm.overpaid), sm.overpaid > 0 ? 'ask for a credit' : 'none') + '</div>';
    out += '<div class="sp-flow">' + cols.map(function(c){ var rs = sm.live.filter(function(r){ return r.state === c[0] || (c[0] === 'to-pay' && r.state === 'part-paid'); }).slice(0, c[0] === 'done' ? 6 : 50);
      return '<section class="sp-col"><header><strong>' + c[1] + '</strong><em>' + rs.length + '</em></header><small>' + c[2] + '</small>' + (rs.map(function(r){ return '<div class="sp-tile' + (r.overdue ? ' bad' : '') + '"><button type="button" class="sp-link strong" data-sp-open-po="' + esc(r.id) + '">' + esc(r.id) + '</button><span>' + money(c[0] === 'done' ? r.gross : r.outstanding || r.gross) + (r.state === 'part-paid' ? ' left of ' + money(r.gross) : '') + '</span><small>' + (r.proformaRef ? 'Proforma ' + esc(r.proformaRef) + (r.proformaDue ? ' · due ' + esc(r.proformaDue) : '') : 'Expected ' + esc(r.expected || 'not set')) + '</small><div class="sp-tile-acts">' + poActions(r) + '</div></div>'; }).join('') || '<p class="sp-none">None</p>') + '</section>'; }).join('') + '</div>';
  } else {
    var pct = sm.limit > 0 ? Math.min(100, sm.usedPct) : 0;
    out += '<div class="sp-stats">' + stat('Owed', money(sm.owed), 'billed, or received and not billed') + stat('On order', money(sm.onOrder), 'sent, not received yet') + stat('Credit limit', sm.limit > 0 ? money(sm.limit) : 'Not set', sm.limit > 0 ? money(sm.available) + ' available' : 'set one with Edit › Account', sm.limit > 0 && sm.available < 0 ? 'bad' : '') + stat('Next payment', sm.nextDue ? money(sm.nextDue.amount) : '—', sm.nextDue ? 'due ' + esc(sm.nextDue.date) + ' (' + esc(sm.nextDue.poId) + ')' : 'nothing due') + '</div>';
    if (sm.limit > 0) out += '<div class="sp-limit"><div class="sp-bar"><i style="width:' + pct + '%" class="' + (sm.usedPct > 100 ? 'bad' : sm.usedPct >= 80 ? 'warn' : '') + '"></i></div><span>' + sm.usedPct + '% of the credit limit used (owed plus on order)</span></div>';
    out += '<div class="sp-ageing">' + [['Not due', sm.ageing.current, ''], ['1–30 days overdue', sm.ageing.d30, 'warn'], ['31–60 days', sm.ageing.d60, 'bad'], ['Over 60 days', sm.ageing.d90, 'bad']].map(function(a){ return '<div class="' + (a[1] > 0 ? a[2] : '') + '"><span>' + a[0] + '</span><strong>' + money(a[1]) + '</strong></div>'; }).join('') + '</div>';
    out += '<section class="sp-box"><h3>Purchase orders on the account</h3>' + poTable(sm.live.filter(function(r){ return r.state !== 'done'; }), true) + '</section>';
  }
  out += '<section class="sp-box"><h3>Needs attention</h3>' + attentionHtml(sm) + '</section>';
  if (sm.notSent.length) out += '<section class="sp-box"><h3>Not sent yet <small>(not on the account until sent: ' + money(sm.notSentValue) + ')</small></h3>' + poTable(sm.notSent) + '</section>';
  return out;
}
function products(s){
  var key = s.name.toLowerCase(), prods = {}; (D().products || []).forEach(function(p){ prods[p.id] = p; });
  var rows = (D().supplierProducts || []).filter(function(o){ return o && String(o.supplier || '').toLowerCase() === key && prods[o.productId]; });
  var extra = (D().products || []).filter(function(p){ return p && !p.deleted && String(p.preferredSupplier || p.supplier || '').toLowerCase() === key && !rows.some(function(o){ return o.productId === p.id; }); });
  if (!rows.length && !extra.length) return '<p class="sp-ok">No products linked to this supplier yet. Import their price list from Stock › Catalogue › Fill gaps › Supplier price list.</p>';
  var all = rows.map(function(o){ return { p: prods[o.productId], code: o.supplierSku, cost: o.cost, lead: o.leadTimeDays, min: o.minQty }; }).concat(extra.map(function(p){ return { p: p, code: p.supplierSku, cost: p.cost, lead: p.leadTimeDays, min: p.minimumOrderQuantity }; }));
  all.sort(function(a, b){ return String(a.p.name).localeCompare(String(b.p.name)); });
  return '<p class="sp-muted">' + all.length + ' products. Update prices in bulk from Stock › Catalogue › <b>Fill gaps</b> › Supplier price list.</p><div class="sp-table-wrap"><table class="sp-table"><thead><tr><th>Product</th><th>Supplier code</th><th class="num">Cost</th><th class="num">Lead time</th><th class="num">Min qty</th></tr></thead><tbody>' +
    all.slice(0, 300).map(function(r){ return '<tr><td><button type="button" class="sp-link" data-ph-open-product="' + esc(r.p.id) + '">' + esc(r.p.name) + '</button><small>' + esc(r.p.sku || '') + '</small></td><td>' + esc(r.code || '—') + '</td><td class="num">' + (num(r.cost) ? money(r.cost) : '—') + '</td><td class="num">' + (num(r.lead) ? num(r.lead) + ' d' : '—') + '</td><td class="num">' + (num(r.min) || '—') + '</td></tr>'; }).join('') + (all.length > 300 ? '<tr><td colspan="5" class="sp-muted">…and ' + (all.length - 300) + ' more</td></tr>' : '') + '</tbody></table></div>';
}
function contacts(s){
  var list = (Array.isArray(s.contacts) ? s.contacts : []).slice();
  if (s.contact && !list.some(function(c){ return c && c.name === s.contact; })) list.unshift({ name: s.contact, role: s.contactRole || 'Main contact', email: s.ordersEmail || s.email || '', phone: s.phone || '' });
  var routes = [['Purchase orders go to', s.ordersEmail], ['Remittances go to', s.accountsEmail], ['Returns go to', s.returnsEmail], ['General', s.email]].filter(function(r){ return r[1]; });
  return '<div class="sp-two"><section class="sp-box"><h3>People</h3>' + (list.length ? '<ul class="sp-people">' + list.map(function(c, i){ return '<li><span class="sp-ava">' + esc(initials(c.name)) + '</span><div><strong>' + esc(c.name) + '</strong><small>' + esc([c.role, c.email, c.phone].filter(Boolean).join(' · ')) + '</small></div></li>'; }).join('') + '</ul>' : '<p class="sp-ok">No contacts yet.</p>') + '<button type="button" class="secondary sp-mini" data-sp-add-contact>Add contact</button></section>' +
    '<section class="sp-box"><h3>Where things are sent</h3>' + (routes.length ? '<dl class="sp-dl">' + routes.map(function(r){ return '<div class="wide"><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : '<p class="sp-ok">No email addresses yet: add them with Edit.</p>') + '</section></div>';
}
function notes(s){
  return '<section class="sp-box"><h3>Notes</h3><textarea class="sp-notes" data-sp-notes rows="7" placeholder="Anything the team should know: delivery days, who to call, rebates…">' + esc(s.notes || '') + '</textarea><div class="sp-row"><button type="button" class="primary sp-mini" data-sp-save-notes>Save notes</button></div></section>';
}
function record(s){
  var sm = A().summary(s);
  var tabs = TABS.map(function(t){ var n = t[0] === 'pos' ? sm.rows.length : t[0] === 'account' ? sm.attention.length : null; return '<button type="button" class="' + (sp.tab === t[0] ? 'on' : '') + '" data-sp-tab="' + t[0] + '">' + t[1] + (n ? '<em>' + n + '</em>' : '') + '</button>'; }).join('');
  var body = sp.tab === 'jobs' ? jobsTab(s) : sp.tab === 'account' ? account(s, sm) : sp.tab === 'pos' ? '<section class="sp-box">' + poTable(sm.rows, true) + '</section>' : sp.tab === 'products' ? products(s) : sp.tab === 'contacts' ? contacts(s) : sp.tab === 'notes' ? notes(s) : overview(s, sm);
  return '<section class="sp-rec"><div class="sp-hero"><div class="sp-hero-main"><span class="sp-hero-ava">' + esc(initials(s.name)) + '</span><div class="sp-hero-copy"><h2>' + esc(s.name) + '</h2><p>' + esc([s.code, s.contact, s.ordersEmail || s.email].filter(Boolean).join(' · ')) + '</p><div class="sp-badges">' + pill(inactive(s) ? 'muted' : 'good', s.status || 'Active') + (s.preferred ? pill('info', '★ Preferred') : '') + pill(sm.kind === 'Proforma' ? 'warn' : 'info', sm.kind === 'Proforma' ? 'Proforma · pay before release' : 'Credit · ' + sm.termsLabel) + pill(sm.status.tone, sm.status.label) + '</div>' + catTags(s) + '</div>' +
    '<div class="sp-hero-actions"><button type="button" class="secondary" data-sp-edit="' + esc(s.name) + '">Edit</button><button type="button" class="secondary" data-sp-tab="account">Account</button><button type="button" class="primary" data-sc-new-po="' + esc(s.name) + '">New PO</button></div></div><nav class="sp-tabs">' + tabs + '</nav></div><div class="sp-body">' + body + '</div></section>';
}

// ---------- five-step setup (new and edit) ----------
var STEPS = [['Supplier', 'Name, what they do, company details'], ['Contacts', 'Who to order from and where things go'], ['Address & areas', 'Where they are and areas they cover'], ['Account', 'Proforma or credit, terms and limit'], ['Ordering', 'Lead time, minimums and notes']];
function blank(){ return { name: '', legalName: '', code: '', status: 'Active', preferred: false, website: '', vatNumber: '', companyNumber: '', contact: '', contactRole: '', phone: '', mobile: '', ordersEmail: '', accountsEmail: '', returnsEmail: '', email: '', line1: '', line2: '', city: '', county: '', postcode: '', country: 'United Kingdom', kind: 'Credit', termsDays: 30, creditLimit: '', accountNumber: '', paymentMethod: 'BACS', currency: 'GBP', orderMethod: 'Email', leadTimeDays: '', minimumOrder: '', freeCarriageThreshold: '', deliveryTerms: '', notes: '', categories: [], areas: [] }; }
function fromSupplier(s){ var a = s.address && typeof s.address === 'object' ? s.address : {}, f = blank();
  Object.keys(f).forEach(function(k){ if (s[k] != null && s[k] !== '') f[k] = s[k]; });
  f.line1 = a.line1 || s.addressLine1 || ''; f.line2 = a.line2 || s.addressLine2 || ''; f.city = a.city || s.city || ''; f.county = a.county || s.county || ''; f.postcode = a.postcode || s.postcode || ''; f.country = a.country || s.country || 'United Kingdom';
  f.kind = A().type(s); f.termsDays = f.kind === 'Credit' ? A().termsDays(s) : 30; f.freeCarriageThreshold = s.freeCarriageThreshold || s.freeShippingThreshold || ''; f.preferred = !!s.preferred; f.categories = cats(s); f.areas = areas(s); return f; }
function field(label, key, opts){ opts = opts || {}; var f = sp.form.d, v = f[key];
  if (opts.type === 'select') return '<label class="sp-f' + (opts.wide ? ' wide' : '') + '"><span>' + label + '</span><select data-sp-f="' + key + '">' + opts.options.map(function(o){ return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + (opts.hint ? '<small>' + opts.hint + '</small>' : '') + '</label>';
  if (opts.type === 'textarea') return '<label class="sp-f wide"><span>' + label + '</span><textarea data-sp-f="' + key + '" rows="4" placeholder="' + esc(opts.ph || '') + '">' + esc(v) + '</textarea></label>';
  return '<label class="sp-f' + (opts.wide ? ' wide' : '') + '"><span>' + label + (opts.req ? ' <b>*</b>' : '') + '</span><input data-sp-f="' + key + '" type="' + (opts.type || 'text') + '"' + (opts.type === 'number' ? ' min="0" step="' + (opts.step || '1') + '"' : '') + ' value="' + esc(v) + '" placeholder="' + esc(opts.ph || '') + '">' + (opts.hint ? '<small>' + opts.hint + '</small>' : '') + '</label>'; }
function stepBody(n){
  var f = sp.form.d;
  if (n === 1) return '<div class="sp-grid">' + field('Supplier / trading name', 'name', { req: true, ph: 'e.g. CPC Pool Supplies or Smith Tree Surgery' }) + catPicker(f) + field('Legal company name', 'legalName', { ph: 'As registered' }) + field('Supplier code', 'code', { ph: 'Made from the name if blank' }) + field('Status', 'status', { type: 'select', options: ['Active', 'On hold', 'Inactive'] }) + field('VAT number', 'vatNumber', { ph: 'GB123456789' }) + field('Company number', 'companyNumber') + field('Website', 'website', { ph: 'https://', wide: true }) +
    '<label class="sp-check wide"><input type="checkbox" data-sp-f="preferred"' + (f.preferred ? ' checked' : '') + '> <span><b>Preferred supplier</b><small>Offered first when the same product can come from more than one supplier.</small></span></label></div>';
  if (n === 2) return '<div class="sp-grid">' + field('Main contact', 'contact', { ph: 'Name' }) + field('Role', 'contactRole', { ph: 'e.g. Sales desk' }) + field('Phone', 'phone') + field('Mobile', 'mobile') + field('Orders email', 'ordersEmail', { type: 'email', hint: 'Purchase orders are emailed here.' }) + field('Accounts email', 'accountsEmail', { type: 'email', hint: 'Remittances and statements.' }) + field('Returns email', 'returnsEmail', { type: 'email' }) + field('General email', 'email', { type: 'email' }) + '</div>';
  if (n === 3) return '<div class="sp-grid">' + field('Address line 1', 'line1', { wide: true }) + field('Address line 2', 'line2', { wide: true }) + field('Town / city', 'city') + field('County', 'county') + field('Postcode', 'postcode') + field('Country', 'country') +
    '<div class="sp-f wide"><span>Areas they cover</span><div class="sp-tags big">' + f.areas.map(function(a, i){ return '<i class="area">⌖ ' + esc(a) + '<button type="button" class="sp-x" data-sp-area-remove="' + i + '" aria-label="Remove ' + esc(a) + '">×</button></i>'; }).join('') + '</div><input data-sp-area-input placeholder="Type a town, county or postcode area (e.g. Harrogate, North Yorkshire, LS) and press Enter"><small>Used when searching for someone to use on a job in that area. Jobs they work on add their towns automatically.</small></div></div>';
  if (n === 4) return '<div class="sp-kinds"><button type="button" class="sp-kind' + (f.kind === 'Proforma' ? ' on' : '') + '" data-sp-kind="Proforma"><strong>Proforma</strong><span>You pay before the supplier releases the goods. Pool Shed tracks each PO from proforma invoice to payment to delivery, so nothing is held up and nothing is paid twice.</span></button><button type="button" class="sp-kind' + (f.kind === 'Credit' ? ' on' : '') + '" data-sp-kind="Credit"><strong>Credit account</strong><span>The supplier invoices you and you pay within terms. Pool Shed shows what you owe, what is on order, credit used against the limit and what is overdue.</span></button></div>' +
    '<div class="sp-grid">' + (f.kind === 'Credit' ? field('Payment terms (days)', 'termsDays', { type: 'number', hint: 'Days from invoice to payment, e.g. 30.' }) + field('Credit limit (£)', 'creditLimit', { type: 'number', step: '0.01', hint: 'What the supplier lets you owe. Leave blank if none.' }) : '') + field('Our account number with them', 'accountNumber') + field('How you pay', 'paymentMethod', { type: 'select', options: ['BACS', 'Card', 'Direct debit', 'Cheque', 'Other'] }) + field('Currency', 'currency', { type: 'select', options: ['GBP', 'EUR', 'USD'] }) + '</div>';
  return '<div class="sp-grid">' + field('How orders are placed', 'orderMethod', { type: 'select', options: ['Email', 'Supplier portal', 'Phone', 'Rep visit'] }) + field('Lead time (days)', 'leadTimeDays', { type: 'number' }) + field('Minimum order (£)', 'minimumOrder', { type: 'number', step: '0.01' }) + field('Free carriage over (£)', 'freeCarriageThreshold', { type: 'number', step: '0.01' }) + field('Delivery terms', 'deliveryTerms', { wide: true, ph: 'e.g. next day before 3pm, pallet deliveries Tuesdays' }) + field('Notes', 'notes', { type: 'textarea', ph: 'Anything the team should know' }) + '</div>';
}
function setupPage(){
  var fm = sp.form, n = fm.step, isNew = fm.mode === 'new';
  return '<section class="sp-setup"><header class="sp-setup-head"><button type="button" class="secondary" data-sp-cancel>← Back to suppliers</button><div><h2>' + (isNew ? 'New supplier' : 'Edit ' + esc(fm.original)) + '</h2><p>Five short steps. Save at any point once the name is in.</p></div><button type="button" class="primary" data-sp-save>' + (isNew ? 'Save supplier' : 'Save changes') + '</button></header>' +
    '<div class="sp-progress"><i style="width:' + (n / STEPS.length * 100) + '%"></i></div><ol class="sp-steps">' + STEPS.map(function(s, i){ return '<li><button type="button" class="' + (i + 1 === n ? 'on' : i + 1 < n ? 'done' : '') + '" data-sp-step="' + (i + 1) + '"><em>' + (i + 1 < n ? '✓' : i + 1) + '</em><span><strong>' + s[0] + '</strong><small>' + s[1] + '</small></span></button></li>'; }).join('') + '</ol>' +
    '<section class="sp-box sp-step"><h3>' + n + ' · ' + STEPS[n - 1][0] + '</h3>' + stepBody(n) + '<div class="sp-msg" data-sp-msg></div></section>' +
    '<footer class="sp-setup-bar"><span>' + (isNew ? 'One supplier record feeds purchase orders, receiving, the account and price lists.' : 'Changes apply everywhere this supplier is used.') + '</span><div><button type="button" class="secondary" data-sp-step="' + Math.max(1, n - 1) + '"' + (n === 1 ? ' disabled' : '') + '>Previous</button>' + (n < STEPS.length ? '<button type="button" class="secondary" data-sp-step="' + (n + 1) + '">Next</button>' : '') + '<button type="button" class="primary" data-sp-save>' + (isNew ? 'Save supplier' : 'Save changes') + '</button></div></footer></section>';
}
function catPicker(f){
  var on = {}; f.categories.forEach(function(c){ on[c.toLowerCase()] = 1; });
  var known = {}; Object.keys(CATEGORIES).forEach(function(g){ CATEGORIES[g].forEach(function(x){ known[x.toLowerCase()] = 1; }); });
  var custom = f.categories.filter(function(c){ return !known[c.toLowerCase()]; });
  return '<div class="sp-f wide"><span>What they do</span>' + Object.keys(CATEGORIES).map(function(g){ return '<div class="sp-catgroup"><small>' + g + '</small><div class="sp-catchips">' + CATEGORIES[g].concat(g === 'Trades & services' ? custom : []).map(function(c){ return '<button type="button" class="' + (on[c.toLowerCase()] ? 'on' : '') + '" data-sp-cat-toggle="' + esc(c) + '">' + (on[c.toLowerCase()] ? '✓ ' : '') + esc(c) + '</button>'; }).join('') + '</div></div>'; }).join('') +
    '<div class="sp-catadd"><input data-sp-cat-input placeholder="Something else? e.g. Pool heating, Drainage"><button type="button" class="secondary sp-mini" data-sp-cat-add>Add</button></div></div>';
}
function validEmail(v){ return !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function saveForm(){
  var fm = sp.form, f = fm.d, d = D(), name = String(f.name || '').trim();
  if (!name) { fm.step = 1; redraw(); return toast2('Enter the supplier’s trading name.'); }
  var clash = (d.suppliers || []).find(function(s){ return s && String(s.name).trim().toLowerCase() === name.toLowerCase() && s.name !== fm.original; });
  if (clash) { fm.step = 1; redraw(); return toast2('There is already a supplier called ' + clash.name + '.'); }
  var bad = ['ordersEmail', 'accountsEmail', 'returnsEmail', 'email'].filter(function(k){ return !validEmail(String(f[k] || '').trim()); });
  if (bad.length) { fm.step = 2; redraw(); return toast2('Check the email address' + (bad.length > 1 ? 'es' : '') + ' on the Contacts step.'); }
  var s = fm.mode === 'edit' ? (d.suppliers || []).find(function(x){ return x && x.name === fm.original; }) : null, now = new Date().toISOString();
  if (!s) { s = { createdAt: now, contacts: [] }; d.suppliers = Array.isArray(d.suppliers) ? d.suppliers : []; d.suppliers.push(s); }
  var previous = s.name;
  var address = { line1: f.line1, line2: f.line2, city: f.city, county: f.county, postcode: f.postcode, country: f.country || 'United Kingdom' };
  var credit = f.kind === 'Credit', days = Math.max(0, Math.round(num(f.termsDays)));
  Object.assign(s, { name: name, legalName: f.legalName || name, code: String(f.code || '').trim() || name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, ''), status: f.status || 'Active', preferred: !!f.preferred, website: f.website, vatNumber: f.vatNumber, companyNumber: f.companyNumber,
    contact: f.contact, contactRole: f.contactRole, phone: f.phone, mobile: f.mobile, ordersEmail: String(f.ordersEmail || '').trim(), accountsEmail: String(f.accountsEmail || '').trim(), returnsEmail: String(f.returnsEmail || '').trim(), email: String(f.email || '').trim(),
    address: address, addressLine1: address.line1, addressLine2: address.line2, city: address.city, county: address.county, postcode: address.postcode, country: address.country,
    accountType: credit ? 'Credit' : 'Pro Forma', terms: credit ? (days ? 'Net ' + days : 'On receipt') : 'Pro Forma', termsDays: credit ? days : 0, creditLimit: credit ? Math.max(0, num(f.creditLimit)) : 0,
    accountNumber: f.accountNumber, paymentMethod: f.paymentMethod, currency: f.currency || 'GBP', orderMethod: f.orderMethod, leadTimeDays: Math.max(0, num(f.leadTimeDays)), minimumOrder: Math.max(0, num(f.minimumOrder)), freeCarriageThreshold: Math.max(0, num(f.freeCarriageThreshold)), deliveryTerms: f.deliveryTerms, notes: f.notes, categories: f.categories.slice(), areas: f.areas.slice(), updatedAt: now });
  if (previous && previous !== name) Object.keys(d).forEach(function(k){ var rows = d[k]; if (!Array.isArray(rows)) return; rows.forEach(function(r){ if (!r || r === s) return; if (r.supplier === previous) r.supplier = name; if (r.preferredSupplier === previous) r.preferredSupplier = name; }); });
  sp.sel = name; selectedSupplierName = name; sp.form = null; sp.tab = 'overview';
  try { if (global.PoolShedProductHub && global.PoolShedProductHub._resetCache) global.PoolShedProductHub._resetCache(); } catch (_) {}
  save(); toast2(name + (fm.mode === 'new' ? ' added.' : ' saved.')); redraw();
}

// ---------- page ----------
function page(){
  if (sp.form) return '<div class="sp-page">' + setupPage() + '</div>';
  var list = suppliers(), sums = {}; list.forEach(function(s){ sums[s.name] = A().summary(s); });
  if (!sp.sel || !list.some(function(s){ return s.name === sp.sel; })) sp.sel = (typeof selectedSupplierName !== 'undefined' && selectedSupplierName && list.some(function(s){ return s.name === selectedSupplierName; })) ? selectedSupplierName : (list[0] && list[0].name) || '';
  try { selectedSupplierName = sp.sel; } catch (_) {}
  var pro = list.filter(function(s){ return sums[s.name].kind === 'Proforma'; }), toPay = pro.reduce(function(t, s){ return t + sums[s.name].toPay; }, 0), owed = list.reduce(function(t, s){ return t + num(sums[s.name].owed); }, 0), overdue = list.reduce(function(t, s){ return t + num(sums[s.name].overdue); }, 0);
  var sel = list.find(function(s){ return s.name === sp.sel; });
  return '<div class="sp-page"><header class="cl-head"><div><h2>Suppliers</h2><p>' + list.length + ' suppliers · ' + pro.length + ' proforma · ' + (list.length - pro.length) + ' on credit · <b>' + money(toPay) + '</b> to pay before release · <b>' + money(owed) + '</b> owed on credit' + (overdue > 0 ? ' (<b class="sp-red">' + money(overdue) + ' overdue</b>)' : '') + '</p></div><div class="cl-head-actions"><button type="button" class="secondary" data-sp-export>Export</button><button type="button" class="primary" data-sp-new>+ New supplier</button></div></header>' +
    '<div class="sp-md">' + directory(list, sums) + (sel ? record(sel) : '<section class="sp-rec"><div class="sp-empty">Add your first supplier with <b>+ New supplier</b>.</div></section>') + '</div></div>';
}
function show(){ var s = document.getElementById('screen-purchase'), html = page(); if (s) s.innerHTML = html; return html; }
global.supplierManagementPage = supplierManagementPage = function(){ return page(); };
global.supplierProfilePage = supplierProfilePage = function(name){ if (name) { sp.sel = name; } return page(); };
global.supplierCataloguePage = supplierCataloguePage = function(name){ if (name) sp.sel = name; sp.tab = 'products'; return page(); };
global.openSupplierProfile = function(name){ if (name) sp.sel = name; sp.tab = 'overview'; sp.form = null; purchaseOrderView = 'suppliers'; activeSubPage.purchase = 'Suppliers'; active = 'purchase'; redraw(); };

function exportCsv(){ var rows = [['Supplier', 'Code', 'Account', 'Terms', 'Credit limit', 'Owed', 'On order', 'To pay before release', 'Overdue', 'Status', 'Orders email', 'Phone']];
  suppliers().forEach(function(s){ var m = A().summary(s); rows.push([s.name, s.code || '', m.kind, m.termsLabel, num(m.limit) || '', num(m.owed) || 0, num(m.onOrder) || 0, num(m.toPay) || 0, num(m.overdue) || 0, m.status.label, s.ordersEmail || '', s.phone || '']); });
  var csv = rows.map(function(r){ return r.map(function(v){ v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'suppliers-' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function logJob(su, v){
  su.workLog = Array.isArray(su.workLog) ? su.workLog : [];
  su.workLog.push({ job: v.job, town: v.town || '', postcode: String(v.postcode || '').toUpperCase(), date: v.date || today(), rating: parseInt(v.rating, 10) || 0, notes: v.notes || '', loggedAt: new Date().toISOString() });
  var place = v.town || district(v.postcode); su.areas = areas(su); if (place && !su.areas.some(function(a){ return a.toLowerCase() === String(place).toLowerCase(); })) su.areas.push(place);
  su.updatedAt = new Date().toISOString(); save();
}
function ask(opts){ return global.PoolShedDialog ? global.PoolShedDialog.ask(opts) : Promise.resolve(null); }
function poOf(id){ return (D().purchaseOrders || []).find(function(p){ return p && p.id === id; }); }
function grossOf(po){ return typeof purchaseOrderFinancials === 'function' ? purchaseOrderFinancials(po) : { gross: 0, paid: 0 }; }
var today = function(){ return new Date().toISOString().slice(0, 10); };
global.PoolShedSupplierActions = {
  proforma: function(id){ var po = poOf(id); if (!po) return; var t = grossOf(po);
    return ask({ title: 'Proforma invoice for ' + id, message: 'Record the proforma the supplier sent. Pay it with Record payment to get the goods released.', fields: [{ name: 'ref', label: 'Proforma invoice number', required: true }, { name: 'amount', label: 'Amount (£ inc VAT)', type: 'number', step: '0.01', value: t.gross.toFixed(2) }, { name: 'date', label: 'Date', type: 'date', value: today() }, { name: 'dueDate', label: 'Pay by (optional)', type: 'date' }], confirmLabel: 'Save proforma' })
      .then(function(v){ if (!v) return; var r = A().recordProforma(id, v); toast2(r.ok ? 'Proforma saved on ' + id + '.' : r.error); redraw(); }); },
  bill: function(id){ var po = poOf(id); if (!po) return; var t = grossOf(po), s = A().supplierByName(po.supplier);
    return ask({ title: 'Supplier invoice for ' + id, message: 'Due date is worked out from the supplier’s terms (' + A().termsLabel(s) + ') if you leave it blank.', fields: [{ name: 'ref', label: 'Supplier invoice number', required: true }, { name: 'total', label: 'Invoice total (£ inc VAT)', type: 'number', step: '0.01', value: t.gross.toFixed(2), required: true }, { name: 'date', label: 'Invoice date', type: 'date', value: today() }, { name: 'dueDate', label: 'Due date (optional)', type: 'date' }], confirmLabel: 'Save invoice' })
      .then(function(v){ if (!v) return; var r = A().recordBill(id, v); toast2(r.ok ? 'Invoice saved on ' + id + '.' : r.error); redraw(); }); },
  pay: function(id){ var po = poOf(id); if (!po) return; var t = grossOf(po), row = A().poAccount(po), due = row.kind === 'Proforma' ? row.outstanding : (row.owed || Math.max(0, t.gross - t.paid));
    return ask({ title: 'Record payment for ' + id, message: row.kind === 'Proforma' ? 'Once paid, the supplier can release the goods.' : 'Records the payment against this purchase order.', fields: [{ name: 'amount', label: 'Amount paid (£)', type: 'number', step: '0.01', value: num(due).toFixed(2), required: true }, { name: 'date', label: 'Date paid', type: 'date', value: today() }, { name: 'method', label: 'Paid by', type: 'select', options: ['BACS', 'Card', 'Direct debit', 'Cheque', 'Other'] }, { name: 'reference', label: 'Bank or card reference', required: row.kind === 'Proforma' }], confirmLabel: 'Record payment' })
      .then(function(v){ if (!v) return; var r = A().recordPayment(id, v); toast2(r.ok ? 'Payment recorded on ' + id + '.' : r.error); redraw(); }); }
};
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-sp-cat-toggle],[data-sp-cat-add],[data-sp-area-remove],[data-sp-log-job],[data-sp-select],[data-sp-filter],[data-sp-tab],[data-sp-open-po],[data-sp-new],[data-sp-edit],[data-sp-cancel],[data-sp-step],[data-sp-save],[data-sp-kind],[data-sp-export],[data-sp-proforma],[data-sp-bill],[data-sp-pay],[data-sp-add-contact],[data-sp-save-notes]'); if (!t) return;
    var ds = t.dataset; e.preventDefault(); e.stopPropagation();
    if (ds.spCatToggle && sp.form) { var cl = sp.form.d.categories, ix = cl.map(function(c){ return c.toLowerCase(); }).indexOf(ds.spCatToggle.toLowerCase()); if (ix >= 0) cl.splice(ix, 1); else cl.push(ds.spCatToggle); return redraw(); }
    if (ds.spCatAdd !== undefined && sp.form) { var ci = document.querySelector('[data-sp-cat-input]'), cv = ci && ci.value.trim(); if (cv && !sp.form.d.categories.some(function(c){ return c.toLowerCase() === cv.toLowerCase(); })) sp.form.d.categories.push(cv.charAt(0).toUpperCase() + cv.slice(1)); return redraw(); }
    if (ds.spAreaRemove != null && sp.form) { sp.form.d.areas.splice(Number(ds.spAreaRemove), 1); return redraw(); }
    if (ds.spLogJob !== undefined) { var su = byName(sp.sel); if (!su) return;
      return ask({ title: 'Log a job for ' + su.name, message: 'Record work they did that isn’t on a PO, so you can find them again for jobs in that area.', fields: [{ name: 'job', label: 'Job or site', required: true, placeholder: 'e.g. Pool build, Smith residence' }, { name: 'town', label: 'Town' }, { name: 'postcode', label: 'Postcode' }, { name: 'date', label: 'When', type: 'date', value: today() }, { name: 'rating', label: 'How did they do?', type: 'select', options: ['', '5 – excellent', '4 – good', '3 – OK', '2 – poor', '1 – don’t use'] }, { name: 'notes', label: 'Notes', type: 'textarea' }], confirmLabel: 'Log job' })
        .then(function(v){ if (!v) return; logJob(su, v); toast2('Job logged for ' + su.name + '.'); redraw(); }); }
    if (ds.spSelect) { sp.sel = ds.spSelect; return redraw(); }
    if (ds.spFilter) { sp.filter = ds.spFilter; return redraw(); }
    if (ds.spTab) { sp.tab = ds.spTab; return redraw(); }
    if (ds.spOpenPo) return openPo(ds.spOpenPo);
    if (ds.spNew !== undefined) { sp.form = { mode: 'new', step: 1, d: blank(), original: '' }; return redraw(); }
    if (ds.spEdit) { var s = byName(ds.spEdit); if (s) { sp.form = { mode: 'edit', step: 1, d: fromSupplier(s), original: s.name }; redraw(); } return; }
    if (ds.spCancel !== undefined) { sp.form = null; return redraw(); }
    if (ds.spStep) { sp.form.step = Math.min(STEPS.length, Math.max(1, Number(ds.spStep))); redraw(); var top = document.querySelector('.sp-setup'); if (top && top.scrollIntoView) top.scrollIntoView({ block: 'start' }); return; }
    if (ds.spSave !== undefined) return saveForm();
    if (ds.spKind) { sp.form.d.kind = ds.spKind; return redraw(); }
    if (ds.spExport !== undefined) return exportCsv();
    if (ds.spProforma) return global.PoolShedSupplierActions.proforma(ds.spProforma);
    if (ds.spBill) return global.PoolShedSupplierActions.bill(ds.spBill);
    if (ds.spPay) return global.PoolShedSupplierActions.pay(ds.spPay);
    if (ds.spAddContact !== undefined) { var sup = byName(sp.sel); if (!sup) return;
      return ask({ title: 'Add a contact at ' + sup.name, fields: [{ name: 'name', label: 'Name', required: true }, { name: 'role', label: 'Role' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Phone' }], confirmLabel: 'Add contact' })
        .then(function(v){ if (!v) return; if (!validEmail(v.email)) return toast2('Check the email address.'); sup.contacts = Array.isArray(sup.contacts) ? sup.contacts : []; sup.contacts.push({ name: v.name, role: v.role || '', email: v.email || '', phone: v.phone || '' }); if (!sup.contact) sup.contact = v.name; save(); redraw(); }); }
    if (ds.spSaveNotes !== undefined) { var s2 = byName(sp.sel), ta = document.querySelector('[data-sp-notes]'); if (s2 && ta) { s2.notes = ta.value; s2.updatedAt = new Date().toISOString(); save(); toast2('Notes saved.'); } return; }
  }, true);
  document.addEventListener('input', function(e){
    var t = e.target; if (!t.matches) return;
    if (t.matches('[data-sp-q]')) { sp.q = t.value; clearTimeout(sp._t); sp._t = setTimeout(function(){ var pos = t.selectionStart; redraw(); var n = document.querySelector('[data-sp-q]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } }, 200); return; }
    if (t.matches('[data-sp-f]') && sp.form) sp.form.d[t.getAttribute('data-sp-f')] = t.type === 'checkbox' ? t.checked : t.value;
  });
  document.addEventListener('keydown', function(e){ var t = e.target; if (!t.matches || !sp.form) return;
    if (t.matches('[data-sp-area-input]') && (e.key === 'Enter' || e.key === ',')) { e.preventDefault(); var v = t.value.trim().replace(/,$/, ''); if (v && !sp.form.d.areas.some(function(a){ return a.toLowerCase() === v.toLowerCase(); })) sp.form.d.areas.push(/^[a-z]{1,2}\d{0,2}[a-z]?$/i.test(v) ? v.toUpperCase() : v); redraw(); var n = document.querySelector('[data-sp-area-input]'); if (n) n.focus(); }
    if (t.matches('[data-sp-cat-input]') && e.key === 'Enter') { e.preventDefault(); var b = document.querySelector('[data-sp-cat-add]'); if (b) b.click(); var n2 = document.querySelector('[data-sp-cat-input]'); if (n2) n2.focus(); } });
  document.addEventListener('change', function(e){ var t = e.target; if (t.matches && t.matches('[data-sp-cat]')) { sp.cat = t.value; return redraw(); } if (t.matches && t.matches('[data-sp-f]') && sp.form) sp.form.d[t.getAttribute('data-sp-f')] = t.type === 'checkbox' ? t.checked : t.value; });
}
global.PoolShedSuppliers = { scorecard: scorecard, page: page, show: show, state: sp, saveForm: saveForm, blank: blank, fromSupplier: fromSupplier, STEPS: STEPS, CATEGORIES: CATEGORIES, jobsFor: jobsFor, searchFields: searchFields, cats: cats, areas: areas, logJob: logJob };
})(typeof window !== 'undefined' ? window : globalThis);
