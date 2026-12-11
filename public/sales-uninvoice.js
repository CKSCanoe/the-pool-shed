/* Pool Shed v1.151.0 — Un-invoice a sales order so it can be corrected, until a payment is made.
   An invoice made on the order itself is simply reopened and gets the same number when it is invoiced again.
   An invoice posted to the ledger is cancelled with a full credit note (the ledger is never edited, so VAT and
   sales stay right); invoicing again raises a new invoice number. Anything paid or part credited stays locked and
   is handled in Accounting. The order goes back to the step it was at, the reason is kept on the order, in its
   notes and in the audit log. Stock that has shipped stays shipped. */
(function(global){
  'use strict';
  var W = function(){ return typeof global.__POOL_SHED_WORKSPACE_ID__ === 'function' ? global.__POOL_SHED_WORKSPACE_ID__() : 'pool-bros-main'; };
  var DB = function(){ return typeof global.__POOL_SHED_DB__ === 'function' ? global.__POOL_SHED_DB__() : null; };
  var DATA = function(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? (global.__POOL_SHED_GET_DATA__() || {}) : {}; };
  var INVOICE_TAGS = ['Invoiced', 'Completed', 'Invoice complete - fulfilment outstanding'];
  var busy = false;

  function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function cash(v){ return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(Number(v || 0)); }
  function notify(m){ try { if (typeof global.toast === 'function') global.toast(m); else console.log(m); } catch (_) {} }
  function friendly(e){ return String(e && (e.message || e.error_description || e.error) || e || 'Something went wrong').replace(/^.*?ERROR:\s*/, ''); }
  function user(){ try { return (typeof global.currentUser === 'function' ? global.currentUser() : null) || {}; } catch (_) { return {}; } }
  function save(){ try { if (typeof global.__POOL_SHED_SAVE_APP_DATA__ === 'function') global.__POOL_SHED_SAVE_APP_DATA__(); else if (typeof global.saveAppData === 'function') global.saveAppData(); } catch (_) {} }
  function rerender(){ try { if (typeof global.render === 'function') global.render(); } catch (_) {} }
  function rpc(name, args){ var db = DB(); if (!db) return Promise.reject(new Error('Not connected. Sign in again.')); return db.rpc(name, args).then(function(r){ if (r.error) throw r.error; return r.data; }); }
  function find(id){ return (DATA().salesOrders || []).find(function(o){ return String(o.id) === String(id); }) || null; }
  function totals(order){ try { return global.salesOrderTotals(order); } catch (_) { return { gross: 0, paid: (order.payments || []).reduce(function(t, p){ return t + Number(p.amount || 0); }, 0) }; } }
  function canUse(){
    try { if (typeof global.isAdminUser === 'function' && global.isAdminUser()) return true; } catch (_) {}
    try { return typeof global.__POOL_SHED_CAN_ACCESS__ === 'function' && global.__POOL_SHED_CAN_ACCESS__('accounting'); } catch (_) { return false; }
  }

  function isInvoiced(order){
    if (!order) return false;
    return /^INV-/i.test(String(order.xeroRef || '')) || order.status === 'Invoiced' || (order.tags || []).indexOf('Invoiced') >= 0;
  }
  // Why an invoiced order cannot be reopened here ('' when it can).
  function blocker(order){
    if (!order) return 'Sales order not found.';
    if (!isInvoiced(order)) return order.id + ' is not invoiced.';
    if ((order.payments || []).length || totals(order).paid > 0.004) return order.id + ' has a payment against it. Refund or credit it in Accounting instead.';
    if ((DATA().salesCredits || []).some(function(c){ return String(c.originalSalesOrderId) === String(order.id); })) return order.id + ' has a sales credit. Correct it in Accounting instead.';
    return '';
  }

  // Ledger invoices still standing for the order. A paid or part-credited invoice stops the Un-invoice.
  function standingLedgerInvoices(order){
    return rpc('ps_sales_documents_list', { w: W(), max_rows: 5000 }).then(function(docs){
      docs = Array.isArray(docs) ? docs : [];
      var invoices = docs.filter(function(d){ return d.doc_type === 'sales_invoice' && d.source_type === 'sales_order' && String(d.source_id) === String(order.id); });
      var standing = [];
      for (var i = 0; i < invoices.length; i++) {
        var inv = invoices[i];
        var credited = docs.filter(function(d){ return d.doc_type === 'sales_credit' && d.reference === inv.doc_number; }).reduce(function(t, d){ return t + Number(d.gross || 0); }, 0);
        if (credited >= Number(inv.gross) - 0.004) continue; // already credited in full
        if (credited > 0.004) throw new Error(inv.doc_number + ' is part credited. Correct it in Accounting instead.');
        if (Number(inv.open) < Number(inv.gross) - 0.004) throw new Error(inv.doc_number + ' has a payment against it. Refund or credit it in Accounting instead.');
        standing.push(inv);
      }
      return standing;
    });
  }

  // Put the order back to where it was before it was invoiced.
  function reopen(order, reason, credits){
    var was = { invoice: order.xeroRef || '', source: order.invoiceSource || 'Local', status: order.status };
    var progress = null; try { progress = global.salesOrderProgress(order); } catch (_) {}
    var fullyShipped = !!(progress && progress.required > 0 && progress.shipped >= progress.required);
    if (order.status === 'Invoiced' || order.status === 'Completed') {
      order.status = fullyShipped ? 'Shipped' : (order.statusBeforeInvoice && ['Invoiced', 'Completed'].indexOf(order.statusBeforeInvoice) < 0 ? order.statusBeforeInvoice : 'Needs Review');
    }
    order.isCompleted = false; delete order.completedAt;
    order.tags = (order.tags || []).filter(function(t){ return INVOICE_TAGS.indexOf(t) < 0; });
    if (order.tags.indexOf('Invoice Ready') < 0 && fullyShipped) order.tags.push('Invoice Ready');
    order.xeroRef = 'Draft';
    delete order.invoiceSource; delete order.invoiceDate; delete order.invoiceEmailStatus; delete order.statusBeforeInvoice;
    var now = new Date().toISOString(), who = user().name || user().email || 'Pool Shed user';
    order.updatedAt = now; order.statusUpdatedAt = now; order.statusUpdatedBy = who;
    order.invoiceHistory = Array.isArray(order.invoiceHistory) ? order.invoiceHistory : [];
    order.invoiceHistory.push({ invoice: was.invoice, source: was.source, reopenedAt: now, reopenedBy: who, reason: reason, creditNotes: credits });
    var note = 'Invoice ' + was.invoice + ' reopened for correction by ' + who + (credits.length ? ' (cancelled by credit note ' + credits.join(', ') + ')' : '') + '. Reason: ' + reason;
    try { if (typeof global.addSalesOrderNotification === 'function') global.addSalesOrderNotification(order, 'Invoice reopened', note, 'Internal note'); } catch (_) {}
    var d = DATA(); if (!Array.isArray(d.auditLog)) d.auditLog = [];
    d.auditLog.push({ id: 'AUD-' + Date.now() + '-' + order.id, date: now, user: who, action: 'Sales order un-invoiced', product: order.id,
      previousValue: { invoice: was.invoice, source: was.source, status: was.status, gross: Number(totals(order).gross.toFixed(2)) },
      newValue: { status: order.status, creditNotes: credits }, reason: reason });
    save();
    try { if (typeof global.flushSharedWorkspaceSave === 'function') global.flushSharedWorkspaceSave('Sales order un-invoiced').catch(function(){}); } catch (_) {}
    return was;
  }

  function uninvoice(orderId){
    if (busy) return Promise.resolve(false);
    var order = find(orderId), why = blocker(order);
    if (why) { notify(why); return Promise.resolve(false); }
    if (!canUse()) { notify('Only Admin or Accounts can un-invoice an order.'); return Promise.resolve(false); }
    var ledger = order.invoiceSource === 'Ledger';
    var reason = global.prompt('Un-invoice ' + order.id + ' (' + order.xeroRef + ', ' + cash(totals(order).gross) + ') so it can be corrected?\n\n' +
      (ledger ? 'Invoice ' + order.xeroRef + ' is in the accounts, so it is cancelled with a full credit note. Invoicing the order again gives it a new invoice number.\n\n'
              : 'When you invoice it again it keeps the number ' + order.xeroRef + '.\n\n') +
      (order.invoiceEmailStatus && order.invoiceEmailStatus !== 'Not sent' ? 'The customer already has a copy of this invoice; send them the corrected one.\n\n' : '') +
      'What needs correcting? (for example: wrong price, missing line)');
    if (reason === null) return Promise.resolve(false);
    reason = String(reason).trim();
    if (!reason) { notify('Not un-invoiced. Give a reason so the change is on record.'); return Promise.resolve(false); }
    busy = true;
    var step = ledger
      ? standingLedgerInvoices(order).then(function(invoices){
          var made = [];
          return invoices.reduce(function(chain, inv){
            return chain.then(function(){ return rpc('ps_sales_credit_create', { w: W(), p: { invoice_id: inv.id, full: true, reason: 'Un-invoiced ' + order.id + ' for correction: ' + reason } }).then(function(x){ made.push(x && x.doc_number || 'credit note'); }); });
          }, Promise.resolve()).then(function(){ return made; });
        })
      : Promise.resolve([]);
    return step.then(function(credits){
      var current = find(orderId) || order;
      var was = reopen(current, reason, credits);
      notify(current.id + ' un-invoiced' + (credits.length ? ' (' + was.invoice + ' cancelled by ' + credits.join(', ') + ')' : '') + '. Correct it, then invoice it again.');
      rerender();
      return true;
    }).catch(function(e){ notify('Not un-invoiced: ' + friendly(e)); return false; }).then(function(ok){ busy = false; return ok; });
  }

  // The order page: an invoiced, unpaid order shows "Un-invoice" in place of "Invoice".
  function button(order){
    return '<button type="button" class="secondary so3-uninvoice" data-uninvoice-order="' + esc(order.id) + '" title="Reopen this invoice to correct the order (until it is paid)">Un-invoice</button>';
  }
  function decorate(html, order){
    if (!order || !isInvoiced(order) || blocker(order)) return html;
    var id = String(order.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var re = new RegExp('<button[^>]*data-open-invoice-confirm="' + id + '"[^>]*>[^<]*</button>');
    return re.test(html) ? html.replace(re, button(order)) : html;
  }
  if (typeof global.salesOrderDetail === 'function') {
    var previous = global.salesOrderDetail;
    global.salesOrderDetail = function(order){ var html = previous.apply(this, arguments); try { return decorate(html, order); } catch (e) { console.warn('Un-invoice button skipped', e); return html; } };
    try { salesOrderDetail = global.salesOrderDetail; } catch (_) {} // eslint-disable-line no-global-assign
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-uninvoice-order]') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      uninvoice(b.getAttribute('data-uninvoice-order'));
    }, true);
  }
  global.PoolShedUninvoice = Object.freeze({ uninvoice: uninvoice, blocker: blocker, isInvoiced: isInvoiced, decorate: decorate, reopen: reopen });
})(typeof window !== 'undefined' ? window : globalThis);
