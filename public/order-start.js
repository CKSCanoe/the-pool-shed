/* Pool Shed new sales orders (from v1.101): customer first, like Brightpearl.
   "New Sales Order" asks who the order is for (smart search, recent customers first, or a new customer) before
   anything is saved; it no longer creates an order for the first customer in the list. If an order started here is
   left with no items, Pool Shed offers to delete it when you move on, so empty orders don't pile up. */
(function(global){
'use strict';
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
var started = {};          // orders started in this session: id -> true
var st = { q: '' };
if (typeof global.createNewSalesOrder !== 'function') return;
var original = global.createNewSalesOrder;

function recentCustomers(){
  var d = D(), last = {};
  (d.salesOrders || []).forEach(function(o){ var k = o.customerId; if (!k) return; var t = String(o.created || o.date || ''); if (!last[k] || t > last[k]) last[k] = t; });
  return (d.customers || []).filter(function(c){ return c && !/archived|inactive/i.test(String(c.status || '')); })
    .sort(function(a, b){ return String(last[b.id] || '').localeCompare(String(last[a.id] || '')) || String(a.name).localeCompare(String(b.name)); });
}
function results(){
  var list = recentCustomers(), q = st.q.trim(), S = global.PoolShedSmartSearch, CS = global.PoolShedCustomerSearch;
  if (q && S && CS) list = S.rank(q, list, CS.fields);
  else if (q) list = list.filter(function(c){ return String(c.name).toLowerCase().indexOf(q.toLowerCase()) >= 0; });
  return list.slice(0, 8);
}
function paint(){
  var box = document.getElementById('os-start'); if (!box) return;
  var rows = results();
  box.querySelector('.os-list').innerHTML = rows.map(function(c, i){
    var a = c.addresses && typeof c.addresses === 'object' ? (c.addresses.delivery && c.addresses.delivery.line1 ? c.addresses.delivery : c.addresses.primary || c.addresses.billing || {}) : {};
    return '<button type="button" class="os-row' + (i === 0 ? ' first' : '') + '" data-os-pick="' + esc(c.id) + '"><strong>' + esc(c.name) + '</strong><small>' + esc([[c.firstName, c.lastName].filter(Boolean).join(' '), c.customerType, a.city, a.postcode].filter(Boolean).join(' · ')) + '</small></button>'; }).join('') ||
    '<p class="os-none">No customer matches “' + esc(st.q) + '”. Add them as a new customer.</p>';
}
function open(){
  close(); st.q = '';
  var box = document.createElement('div'); box.id = 'os-start'; box.className = 'os-wrap'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'New sales order: choose the customer');
  box.innerHTML = '<div class="os-card"><header><div><h2>New sales order</h2><p>Who is the order for?</p></div><button type="button" class="os-x" data-os-close aria-label="Close">×</button></header>' +
    '<input type="search" class="os-search" data-os-q placeholder="Name, company, postcode, phone or email…" autocomplete="off"><div class="os-list"></div>' +
    '<footer><button type="button" class="secondary" data-os-new>+ New customer</button><span>Enter picks the top match</span></footer></div>';
  document.body.appendChild(box); paint();
  setTimeout(function(){ var i = box.querySelector('[data-os-q]'); if (i) i.focus(); }, 30);
}
function close(){ var b = document.getElementById('os-start'); if (b) b.remove(); }
function start(customerId, newCustomerName){
  close();
  var before = (D().salesOrders || []).length;
  original.call(global, customerId || ((D().customers || [])[0] || {}).id);
  var d = D(), order = (d.salesOrders || [])[d.salesOrders.length - 1];
  if (!order || d.salesOrders.length === before) return;
  started[order.id] = true;
  if (newCustomerName != null) setTimeout(function(){   // open the order's own "New customer" drawer with what was typed
    var search = document.querySelector('.so-customer-picker input[type=search], [data-so-customer-search]'); if (search) search.value = newCustomerName;
    var btn = document.querySelector('[data-so-new-customer]'); if (btn) btn.click(); }, 120);
}
global.createNewSalesOrder = createNewSalesOrder = function(customerId){ if (customerId) return start(customerId); open(); };

// empty orders started here: offer to delete when the person moves on
var asking = false;
function sweep(){
  if (asking) return;
  var ids = Object.keys(started); if (!ids.length) return;
  var d = D(), viewing = (typeof salesOrderView !== 'undefined' && salesOrderView === 'detail' && typeof selectedSalesOrderId !== 'undefined') ? selectedSalesOrderId : '';
  var id = ids.find(function(x){ return x !== viewing; }); if (!id) return;
  var order = (d.salesOrders || []).find(function(o){ return o.id === id; });
  var blockers = order && typeof salesOrderDeleteBlockers === 'function' ? salesOrderDeleteBlockers(order) : ['unknown'];
  if (!order || (order.lines || []).length || blockers.length) { delete started[id]; return; }
  asking = true;
  var go = function(yes){ asking = false; delete started[id]; if (!yes) return;
    d.salesOrders = d.salesOrders.filter(function(o){ return o.id !== id; }); if (typeof saveAppData === 'function') saveAppData();
    if (typeof toast === 'function') toast(id + ' had no items and was deleted.'); if (typeof render === 'function') render(); };
  if (global.PoolShedDialog) global.PoolShedDialog.confirm({ title: id + ' has no items', message: 'You started ' + id + ' but did not add anything. Delete it so it does not clutter the order list?', confirmLabel: 'Delete ' + id, cancelLabel: 'Keep it' }).then(go);
  else go(global.confirm(id + ' has no items. Delete it?'));
}
if (typeof global.render === 'function') { var r0 = global.render; global.render = render = function(){ var out = r0.apply(this, arguments); setTimeout(sweep, 50); return out; }; }

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-os-pick],[data-os-new],[data-os-close]'); if (!t) { if (e.target && e.target.id === 'os-start') close(); return; }
    e.preventDefault();
    if (t.dataset.osPick) return start(t.dataset.osPick);
    if (t.hasAttribute('data-os-new')) return start(null, st.q);
    close();
  }, true);
  document.addEventListener('input', function(e){ if (e.target.matches && e.target.matches('[data-os-q]')) { st.q = e.target.value; paint(); } });
  document.addEventListener('keydown', function(e){
    if (!document.getElementById('os-start')) return;
    if (e.key === 'Escape') { e.preventDefault(); return close(); }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-os-q]')) { e.preventDefault(); var first = document.querySelector('#os-start [data-os-pick]'); if (first) start(first.dataset.osPick); }
  }, true);
}
global.PoolShedOrderStart = { open: open, close: close, start: start, sweep: sweep, _started: started };
})(typeof window !== 'undefined' ? window : globalThis);
