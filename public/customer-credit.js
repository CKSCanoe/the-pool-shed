/* Pool Shed customer credit (from v1.102), Brightpearl-style credit control on the order itself.
   - On a sales order: a warning when the customer is over their credit limit (this order included) or has
     invoices past their terms, with the amounts, before more goods go out on account.
   - "Ready to dispatch": an order is ready when nothing is on hold, every stock line is reserved, something is left
     to ship, and it is either paid or the customer is on account (credit terms).
   - Accounts › Credit control: a review list of orders marked invoiced with no payment recorded, oldest first, so
     they can be chased or matched to payments taken elsewhere.
   Read only apart from opening the order. */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function today(){ return new Date().toISOString().slice(0, 10); }
function addDays(iso, n){ var t = Date.parse(String(iso || '').slice(0, 10) + 'T12:00:00Z'); if (!isFinite(t)) return ''; return new Date(t + num(n) * 864e5).toISOString().slice(0, 10); }
function totals(o){ try { return typeof salesOrderTotals === 'function' ? salesOrderTotals(o) : { gross: 0, paid: 0 }; } catch (_) { return { gross: 0, paid: 0 }; } }
function invoiced(o){ return o.invoiceSource === 'Ledger' || /^INV-/.test(String(o.xeroRef || '')) || o.status === 'Invoiced' || o.status === 'Completed'; }
function customerOf(o){ return (D().customers || []).find(function(c){ return c && c.id === o.customerId; }) || null; }
function onAccount(c){ return !!c && (num(c.creditDays) > 0 || num(c.creditLimit) > 0) && !/pay before|proforma|cash/i.test(String(c.creditTermType || '')); }

// what a customer owes on orders already invoiced, and how much of it is past their terms
function account(customerId, exceptOrderId){
  var c = (D().customers || []).find(function(x){ return x && x.id === customerId; }) || {}, days = num(c.creditDays), owed = 0, overdue = 0, oldest = null, lines = [];
  (D().salesOrders || []).forEach(function(o){ if (!o || o.customerId !== customerId || o.id === exceptOrderId || o.status === 'Cancelled' || !invoiced(o)) return;
    var t = totals(o), bal = Math.max(0, num(t.gross) - num(t.paid)); if (bal <= 0.005) return;
    var from = String(o.invoicedAt || o.invoiceDate || o.due || o.created || '').slice(0, 10), due = addDays(from, days), late = due && due < today();
    owed += bal; if (late) { overdue += bal; if (!oldest || due < oldest) oldest = due; } lines.push({ id: o.id, bal: bal, due: due, late: late }); });
  return { customer: c, limit: num(c.creditLimit), days: days, owed: Math.round(owed * 100) / 100, overdue: Math.round(overdue * 100) / 100, oldestDue: oldest, orders: lines };
}
function check(order){
  if (!order || !order.customerId) return null;
  var a = account(order.customerId, order.id), t = totals(order), thisOrder = invoiced(order) ? 0 : Math.max(0, num(t.gross) - num(t.paid));
  var after = a.owed + thisOrder, over = a.limit > 0 && after > a.limit + 0.005;
  if (!over && !(a.overdue > 0)) return null;
  return { over: over, overBy: Math.round((after - a.limit) * 100) / 100, after: after, account: a };
}
function banner(order){
  var x = check(order); if (!x) return '';
  var a = x.account, bits = [];
  if (x.over) bits.push('This order takes ' + esc(a.customer.name || 'the customer') + ' to ' + money(x.after) + ' owed, ' + money(x.overBy) + ' over their ' + money(a.limit) + ' credit limit.');
  if (a.overdue > 0) bits.push(money(a.overdue) + ' is past their ' + (a.days ? a.days + '-day' : '') + ' terms (oldest due ' + esc(a.oldestDue) + ').');
  return '<div class="cc-warn" role="status"><strong>Check the account before sending goods</strong><span>' + bits.join(' ') + '</span><span class="cc-orders">' + a.orders.filter(function(o){ return o.late || x.over; }).slice(0, 6).map(function(o){ return '<button type="button" class="link" data-open-so="' + esc(o.id) + '">' + esc(o.id) + ' ' + money(o.bal) + '</button>'; }).join(' ') + '</span></div>';
}
function stockLines(o){ return (o.lines || []).filter(function(l){ return !(typeof isNonStockSalesLine === 'function' ? isNonStockSalesLine(l) : l.lineType); }); }
function ready(order){
  if (!order || /On Hold|Cancelled|Invoiced|Completed|Shipped/.test(String(order.status || ''))) return false;
  var lines = stockLines(order); if (!lines.length) return false;
  var left = 0, short = 0;
  lines.forEach(function(l){ var q = num(l.qty), sh = Math.min(q, num(l.shipped)); left += q - sh; short += Math.max(0, q - sh - num(l.allocated)); });
  if (left <= 0 || short > 0) return false;
  var t = totals(order), paid = num(t.gross) > 0 && num(t.paid) >= num(t.gross) - 0.005;
  return paid || onAccount(customerOf(order));
}

// unpaid invoiced orders review (Accounts › Credit control)
function unpaid(){
  return (D().salesOrders || []).filter(function(o){ return o && o.status !== 'Cancelled' && invoiced(o); }).map(function(o){ var t = totals(o), bal = Math.max(0, num(t.gross) - num(t.paid)); return { o: o, gross: num(t.gross), paid: num(t.paid), bal: bal, c: customerOf(o) }; })
    .filter(function(x){ return x.bal > 0.005 && x.paid <= 0.005; }).sort(function(a, b){ return String(a.o.due || a.o.created || '').localeCompare(String(b.o.due || b.o.created || '')); });
}
function unpaidSection(){
  var rows = unpaid(); if (!rows.length) return '';
  var sum = rows.reduce(function(t, x){ return t + x.bal; }, 0);
  return '<section class="cc-unpaid panel"><div class="cc-head"><div><h3>Invoiced orders with no payment recorded</h3><p>' + rows.length + ' order' + (rows.length === 1 ? '' : 's') + ' · ' + money(sum) + '. Oldest first. Chase them, or record the payment if it was taken elsewhere.</p></div></div>' +
    '<div class="cc-table"><table><thead><tr><th>Order</th><th>Customer</th><th>Due</th><th class="n">Total</th><th></th></tr></thead><tbody>' + rows.map(function(x){
      var late = x.o.due && x.o.due < today();
      return '<tr><td><strong>' + esc(x.o.id) + '</strong><small>' + esc(x.o.status || '') + (x.o.xeroRef && x.o.xeroRef !== 'Draft' ? ' · ' + esc(x.o.xeroRef) : '') + '</small></td><td>' + esc(x.c ? x.c.name : '—') + '</td><td>' + esc(x.o.due || '—') + (late ? '<small class="cc-late">overdue</small>' : '') + '</td><td class="n">' + money(x.bal) + '</td><td class="n"><button type="button" class="secondary" data-open-so="' + esc(x.o.id) + '">Open order</button></td></tr>'; }).join('') + '</tbody></table></div></section>';
}

// wiring: banner on the order, section on Credit control
if (typeof global.salesOrderDetail === 'function') {
  var prevDetail = global.salesOrderDetail;
  global.salesOrderDetail = salesOrderDetail = function(order){
    var html = prevDetail.apply(this, arguments);
    try { var b = banner(order); if (b) { var i = html.indexOf('<section class="sof-bar"'); html = i >= 0 ? html.slice(0, i) + b + html.slice(i) : b + html; } } catch (e) { console.warn('Credit check skipped', e); }
    return html;
  };
}
if (typeof global.renderAccounting === 'function') {
  var prevAcc = global.renderAccounting;
  global.renderAccounting = renderAccounting = function(){
    var out = prevAcc.apply(this, arguments);
    try { place(); } catch (e) {}
    return out;
  };
}
// the credit control page paints again when the ledger answers, so the section is put back if it goes
function onCreditControl(){ return typeof selectedSubPage === 'function' && typeof active !== 'undefined' && active === 'accounting' && selectedSubPage('accounting') === 'Credit Control'; }
function place(){
  var sc = document.getElementById('screen-accounting'); if (!sc || !onCreditControl() || sc.querySelector('.cc-unpaid')) return;
  var html = unpaidSection(); if (!html) return; var host = document.createElement('div'); host.innerHTML = html;
  var kids = sc.children; sc.insertBefore(host.firstChild, kids.length > 1 ? kids[1] : null);   // just under the page's first block
}
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  var ccWatch = new MutationObserver(function(){ clearTimeout(ccWatch._t); ccWatch._t = setTimeout(place, 60); });
  var startWatch = function(){ var sc = document.getElementById('screen-accounting'); if (sc) ccWatch.observe(sc, { childList: true }); else setTimeout(startWatch, 500); }; startWatch();
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function(e){
  var b = e.target.closest && e.target.closest('.cc-warn [data-open-so], .cc-unpaid [data-open-so]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  try { selectedSalesOrderId = b.dataset.openSo; salesOrderView = 'detail'; activeSubPage.salesorders = 'Sales Orders'; active = 'salesorders'; } catch (_) {}
  if (typeof render === 'function') render();
}, true);
global.PoolShedCustomerCredit = { account: account, check: check, banner: banner, ready: ready, unpaid: unpaid, onAccount: onAccount };
})(typeof window !== 'undefined' ? window : globalThis);
