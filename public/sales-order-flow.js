/* Pool Shed v1.117.0 — sales order flow (blueprint step 2).
   Adds to the existing order page, without replacing it:
   - a status rail showing where the order is: Ordered → Allocated → Picked & packed → Delivered → Invoiced → Paid;
   - one highlighted next-step button that runs the existing action (allocate, fulfil, mark delivered, invoice, payment);
   - a money summary: order total, invoiced, paid, balance and margin;
   - "Copy order" to start a new order from this one.
   Invoice and payment open in place on the order (sales-invoicing-workspace.js). Every rule stays where it was. */
(function(global){
  'use strict';
  if (typeof global.salesOrderDetail !== 'function' && typeof salesOrderDetail !== 'function') return;
  var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); };
  var DELIVERED = ['Shipped', 'Invoice Ready', 'Invoiced', 'Completed'];
  var cash = function(v){ return typeof money === 'function' ? money(Number(v || 0)) : '£' + Number(v || 0).toFixed(2); };

  function stockLines(order){ return (order.lines || []).filter(function(l){ return !(typeof isNonStockSalesLine === 'function' ? isNonStockSalesLine(l) : l.lineType); }); }
  // v1.101: where the order is, from the facts: reserved, on goods-out notes, shipped, and what is on order from
  // suppliers for the rest. Shipped stock counts as covered, so the bar moves on after shipping (it used to fall back
  // to "Allocate stock" once the reservation was used up by the shipment).
  function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : {}; }
  function facts(order){
    var lines = stockLines(order), d = D(), n = function(v){ return Number(v || 0); };
    var need = 0, shipped = 0, reserved = 0, packedLines = 0;
    lines.forEach(function(l){ var q = n(l.qty), sh = Math.min(q, n(l.shipped)); need += q; shipped += sh; reserved += Math.min(q - sh, n(l.allocated)); packedLines += Math.min(q - sh, n(l.packed)); });
    var notes = (d.goodsNotes || []).filter(function(g){ return g && (g.salesOrderId === order.id || g.orderId === order.id) && !g.cancelled && String(g.status || '') !== 'Cancelled'; });
    var open = notes.filter(function(g){ return !g.shipped; });
    var onNotes = open.reduce(function(t, g){ return t + (g.lines || []).reduce(function(s, l){ return s + n(l.qty); }, 0); }, 0);
    var short = Math.max(0, need - shipped - reserved);
    var onPo = 0, poIds = {};
    (d.purchaseOrders || []).forEach(function(po){ if (!po || po.status === 'Cancelled') return; (po.lines || []).forEach(function(l){ if (l.salesOrderId === order.id) { var p = Math.max(0, n(l.qty) - n(l.received)); if (p > 0) { onPo += p; poIds[po.id] = 1; } } }); });
    return { need: need, shipped: shipped, reserved: reserved, packedLines: packedLines, onNotes: Math.min(onNotes, reserved), freeReserved: Math.max(0, reserved - onNotes), short: short, onPo: Math.min(onPo, short), poIds: Object.keys(poIds), open: open };
  }
  function flow(order){
    var fx = facts(order), need = fx.need;
    var totals = typeof salesOrderTotals === 'function' ? salesOrderTotals(order) : { gross: 0, paid: 0, net: 0 };
    var delivered = DELIVERED.indexOf(order.status) >= 0 || order.isCompleted === true || (need > 0 && fx.shipped >= need);
    var invoiced = order.invoiceSource === 'Ledger' || /^INV-/.test(String(order.xeroRef || '')) || order.status === 'Invoiced';
    if (invoiced) delivered = true;   // an order is only fully invoiced once delivered
    var paid = totals.gross > 0 && Number(totals.paid || 0) >= totals.gross - 0.005;
    var packedAll = fx.open.length && fx.open.every(function(g){ return g.packed; }) && fx.freeReserved === 0;
    var steps = [
      { key: 'ordered', label: 'Ordered', done: (order.lines || []).length > 0 },
      { key: 'allocated', label: 'Allocated', done: need === 0 || fx.short === 0 || delivered, na: need === 0 },
      { key: 'packed', label: 'Picked & packed', done: need === 0 || delivered || (fx.short === 0 && (fx.shipped + Math.max(packedAll ? fx.onNotes : 0, fx.packedLines)) >= need), na: need === 0 },
      { key: 'delivered', label: 'Delivered', done: delivered },
      { key: 'invoiced', label: 'Invoiced', done: invoiced },
      { key: 'paid', label: 'Paid', done: paid }
    ];
    // the rail shows the first step not done; with stock still missing, the warehouse can still move what is reserved
    var current = steps.filter(function(x){ return !x.done; })[0] || null;
    return { steps: steps, current: current, need: need, fx: fx, totals: totals, delivered: delivered, invoiced: invoiced, paid: paid };
  }
  function shortNote(f){
    var x = f.fx; if (!x.short) return '';
    return '<span class="sof-note">' + x.short + ' unit' + (x.short === 1 ? '' : 's') + ' waiting for stock' + (x.onPo ? ' (' + x.onPo + ' on ' + esc(x.poIds.join(', ')) + ')' : '') + (x.onPo < x.short ? ' · <button type="button" class="link sof-alt" data-sof-toorder>order the rest</button>' : '') + '</span>';
  }
  function nextButton(order, f){
    var id = esc(order.id), cur = f.current && f.current.key, x = f.fx;
    if (order.status === 'On Hold') return '<span class="sof-note">On hold: change the status to carry on.</span>';
    if (!cur) return '<span class="sof-done">Complete: delivered, invoiced and paid.</span>';
    if (cur === 'ordered') return '<span class="sof-note">Add items below to start the order.</span>';
    var btn = function(attr, label){ return '<button type="button" class="primary sof-next" title="Ctrl+Enter" ' + attr + '="' + id + '">' + label + '</button>'; };
    // v1.89: invoicing ships the goods, so the warehouse steps are optional for counter and phone orders
    var invoiceNow = x.short ? '' : '<button type="button" class="link sof-alt" data-sof-invoice="' + id + '">Or invoice now: the goods ship with it</button>';
    if (!f.delivered && f.need > 0) {
      var g = x.open[0];
      if (g) { var step = !g.printed && !g.picked ? 'Print the picking list' : !g.picked ? 'Mark picked' : !g.packed ? 'Mark packed' : 'Ship';
        return '<button type="button" class="primary sof-next" title="Ctrl+Enter" data-sof-tab="fulfilment">' + esc(g.id) + ': ' + step + '</button>' + shortNote(f) + invoiceNow; }
      if (x.freeReserved > 0) return btn('data-fulfil-order', 'Create goods-out note (' + x.freeReserved + ' unit' + (x.freeReserved === 1 ? '' : 's') + ')') + shortNote(f) + invoiceNow;
      // nothing reserved yet, or free stock now there: offer Allocate (it reports what is short)
      if (x.short > 0) return (canAllocate(order) || (x.reserved + x.shipped === 0) ? btn('data-allocate-order', 'Allocate stock') : '') + shortNote(f);
      return btn('data-fulfil-order', 'Ship remaining items') + invoiceNow;
    }
    if (cur === 'allocated' || cur === 'packed' || cur === 'delivered') return f.need > 0 ? btn('data-fulfil-order', 'Ship remaining items') + invoiceNow : btn('data-sof-delivered', 'Mark as done');
    if (cur === 'invoiced') return btn('data-sof-invoice', 'Invoice ' + esc(cash(f.totals.gross)));
    if (cur === 'paid') return btn('data-sof-pay', 'Record payment ' + esc(cash(f.totals.gross - Number(f.totals.paid || 0))));
    return '';
  }
  // is there free stock that is not reserved yet for a short line?
  function canAllocate(order){
    var d = D(), hold = { 'L-QUARANTINE': 1, 'L-RECEIVING': 1, 'L-RETURNS-HOLD': 1 };
    return stockLines(order).some(function(l){ var gap = Number(l.qty || 0) - Number(l.shipped || 0) - Number(l.allocated || 0); if (gap <= 0) return false;
      return (d.stock || []).some(function(r){ return r.productId === l.productId && !hold[r.locationId] && Number(r.qty || 0) - Number(r.allocated || 0) > 0; }); });
  }
  // The items sold most often across all orders, for one-tap adding while an order is being built.
  var oftenCache = { at: 0, list: [] };
  function oftenSold(){
    if (Date.now() - oftenCache.at < 60000) return oftenCache.list;
    var d = typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : {}, count = {};
    (d.salesOrders || []).forEach(function(o){ (o.lines || []).forEach(function(l){ if (!l.productId || l.lineType) return; count[l.productId] = (count[l.productId] || 0) + 1; }); });
    oftenCache.list = Object.keys(count).sort(function(a, b){ return count[b] - count[a]; }).slice(0, 8)
      .map(function(id){ var p = typeof product === 'function' ? product(id) : null; return p ? { id: id, name: p.name || p.sku || id, sku: p.sku || '' } : null; }).filter(Boolean);
    oftenCache.at = Date.now(); return oftenCache.list;
  }
  function bar(order){
    var f = flow(order), t = f.totals;
    var cost = typeof salesOrderCostSummary === 'function' ? salesOrderCostSummary(order) : null;
    var margin = cost && cost.sell > 0 ? Math.round((cost.margin / cost.sell) * 100) : null;
    var rail = f.steps.map(function(x){ var cls = x.done ? (x.na ? 'na' : 'done') : (f.current && f.current.key === x.key ? 'now' : '');
      return '<li class="' + cls + '"><span>' + esc(x.label) + (x.na ? ' <small>n/a</small>' : '') + '</span></li>'; }).join('');
    var invoiceRef = /^INV-/.test(String(order.xeroRef || '')) ? order.xeroRef : '';
    return '<section class="sof-bar" aria-label="Where this order is">' +
      '<ol class="sof-rail">' + rail + '</ol>' +
      '<div class="sof-row"><div class="sof-next-wrap">' + nextButton(order, f) + '</div>' +
      '<dl class="sof-money"><div><dt>Order total</dt><dd>' + esc(cash(t.gross)) + '</dd></div>' +
      '<div><dt>Invoiced</dt><dd>' + (f.invoiced ? esc(invoiceRef || 'Yes') : '—') + '</dd></div>' +
      '<div><dt>Paid</dt><dd>' + esc(cash(t.paid)) + '</dd></div>' +
      '<div><dt>Balance</dt><dd class="' + (t.gross - Number(t.paid || 0) > 0.005 ? 'owed' : '') + '">' + esc(cash(Math.max(0, t.gross - Number(t.paid || 0)))) + '</dd></div>' +
      (margin == null ? '' : '<div><dt>Margin</dt><dd class="' + (margin < 20 ? 'low' : '') + '">' + margin + '%</dd></div>') + '</dl>' +
      '<button type="button" class="secondary sof-copy" data-sof-copy="' + esc(order.id) + '">Copy order</button></div></section>';
  }

  var previous = salesOrderDetail;
  salesOrderDetail = function(order){
    var html = previous.apply(this, arguments);
    try {
      var marker = '<div class="so3-command-accent" aria-hidden="true"></div>';
      var flowHtml = bar(order);
      html = html.indexOf(marker) >= 0 ? html.replace(marker, marker + flowHtml) : flowHtml + html;
      // The old row of equal buttons: the next step is now highlighted above, so the duplicates step back.
      html = html.replace('class="secondary so3-invoice" data-open-invoice-confirm=', 'class="secondary so3-invoice sof-quiet" data-open-invoice-confirm=');
    } catch (e) { console.warn('Order flow bar skipped', e); }
    return html;
  };
  global.salesOrderDetail = salesOrderDetail;
  global.PoolShedSalesFlow = { flow: flow, facts: facts };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function(e){
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var add = t.closest('[data-sof-add]');
      if (add) { e.preventDefault(); var parts = add.dataset.sofAdd.split('|'), search = document.getElementById('salesOrderProductSearch'), qty = document.getElementById('salesOrderProductQty');
        if (typeof addProductToSalesOrder === 'function' && search) { search.dataset.selectedProductId = parts[1]; if (qty) qty.value = 1; addProductToSalesOrder(parts[0]); }
        else if (typeof global.toast === 'function') global.toast('Open the Items tab to add products.');
        return; }
      var tabBtn = t.closest('[data-sof-tab]'); if (tabBtn) { e.preventDefault(); try { salesOrderTab = tabBtn.dataset.sofTab; } catch (_) {} if (typeof render === 'function') render(); return; }
      if (t.closest('[data-sof-toorder]')) { e.preventDefault(); if (global.PoolShedFrame) global.PoolShedFrame.openPage('purchase', 'To Order'); return; }
      var inv = t.closest('[data-sof-invoice]'), pay = t.closest('[data-sof-pay]'), cp = t.closest('[data-sof-copy]'), dl = t.closest('[data-sof-delivered]');
      if (inv) { e.preventDefault(); if (global.PoolShedSalesUI && global.PoolShedSalesUI.inlineInvoice) global.PoolShedSalesUI.inlineInvoice(inv.dataset.sofInvoice); return; }
      if (pay) { e.preventDefault(); var o = typeof salesOrder === 'function' ? salesOrder(pay.dataset.sofPay) : null;
        if (o && o.invoiceSource !== 'Ledger') { var b = document.querySelector('[data-open-payment="' + o.id + '"]'); if (b) { b.click(); return; } }
        if (o && global.PoolShedSalesUI && global.PoolShedSalesUI.inlinePayment) global.PoolShedSalesUI.inlinePayment(o); return; }
      if (cp) { e.preventDefault(); if (typeof global.__POOL_SHED_COPY_SALES_ORDER__ === 'function') global.__POOL_SHED_COPY_SALES_ORDER__(cp.dataset.sofCopy); return; }
      if (dl) { e.preventDefault(); if (typeof global.__POOL_SHED_SET_ORDER_STATUS__ === 'function') global.__POOL_SHED_SET_ORDER_STATUS__(dl.dataset.sofDelivered, 'Invoice Ready', 'Marked as done: ready to invoice'); return; }
    }, true);
  }
  if (typeof document !== 'undefined' && document.head && !document.getElementById('sof-styles')) {
    var st = document.createElement('style'); st.id = 'sof-styles';
    st.textContent =
      '.sof-bar{margin:12px 0 4px;padding:14px 16px;border:1px solid var(--color-border-default);border-radius:12px;background:var(--color-surface-default)}' +
      '.sof-rail{display:flex;gap:4px;list-style:none;margin:0 0 12px;padding:0;flex-wrap:wrap}.sof-rail li{flex:1 1 100px;text-align:center;font-size:13px;font-weight:700;padding:8px 4px;border-radius:8px;background:var(--color-surface-subtle);color:var(--color-text-secondary)}' +
      '.sof-rail li.done{background:var(--color-status-success-bg);color:var(--color-status-success-text)}.sof-rail li.na{background:var(--color-surface-subtle);color:var(--color-text-muted)}.sof-rail li.now{background:var(--color-action-primary);color:var(--color-action-contrast)}.sof-rail small{font-weight:500}' +
      '.sof-row{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center}.sof-next-wrap{min-width:200px}.sof-next{font-size:15px!important;padding:10px 18px!important}' +
      '.sof-note,.sof-done{font-weight:600;opacity:.8}.sof-done{color:var(--color-status-success-text);opacity:1}' +
      '.sof-money{display:flex;flex-wrap:wrap;gap:6px 22px;margin:0;flex:1}.sof-money div{min-width:84px}.sof-money dt{font-size:12.5px;opacity:.7}.sof-money dd{margin:0;font-weight:700;font-size:16px;white-space:nowrap;font-variant-numeric:tabular-nums}.sof-money dd.owed{color:var(--color-status-danger-text)}.sof-money dd.low{color:var(--color-status-attention-text)}' +
      '.sof-copy{margin-left:auto}.sof-quiet{opacity:.7}' +
      '';
    document.head.appendChild(st);
  }
  global.PoolShedOrderFlow = { flow: flow, bar: bar, oftenSold: oftenSold };  // v1.88: Quick add now sits under the product search
})(typeof window !== 'undefined' ? window : globalThis);
