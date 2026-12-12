/* Pool Shed v1.152.0 — sales order flow (blueprint step 2).
   Adds to the existing order page, without replacing it:
   - v1.122: four indicators like Brightpearl's (stock, shipping, invoice, payment), each set only by what was done,
     and every goods-out note as Printed → Picked → Packed → Shipped with when and who, plus its next action;
   - one highlighted next-step button that runs the existing action (allocate, goods-out step, invoice, payment);
   - a money summary: order total, balance and margin;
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
  // v1.122: like Brightpearl, where an order is comes from what has been done (allocated, goods-out notes printed,
  // picked, packed and shipped, invoices raised, payments taken), never from the status menu. Four separate
  // indicators: stock, shipping, invoice and payment. Older orders whose status was chosen by hand before v1.122
  // (the menu no longer offers those statuses) keep their place and say "marked by hand".
  function flow(order){
    var fx = facts(order), need = fx.need, tags = Array.isArray(order.tags) ? order.tags : [];
    var totals = typeof salesOrderTotals === 'function' ? salesOrderTotals(order) : { gross: 0, paid: 0, net: 0 };
    var ref = /^INV-/.test(String(order.xeroRef || '')) ? String(order.xeroRef) : '';
    var realInvoice = order.invoiceSource === 'Ledger' || order.invoiceSource === 'Local' || !!ref;
    var handInvoice = !realInvoice && (order.status === 'Invoiced' || order.status === 'Completed');
    var invoiced = realInvoice || handInvoice;
    var outstanding = tags.indexOf('Invoice complete - fulfilment outstanding') >= 0;   // invoiced first, goods still to go
    var shippedAll = need > 0 && fx.shipped >= need;
    var handShipped = need > 0 && !shippedAll && !outstanding && (DELIVERED.indexOf(order.status) >= 0 || order.isCompleted === true);
    var delivered = need === 0 ? (DELIVERED.indexOf(order.status) >= 0 || order.isCompleted === true || invoiced) : (shippedAll || handShipped);
    var paid = totals.gross > 0 && Number(totals.paid || 0) >= totals.gross - 0.005;
    var ind = indicators(order, fx, totals, { ref: ref, realInvoice: realInvoice, handInvoice: handInvoice, shippedAll: shippedAll, handShipped: handShipped });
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
    return { steps: steps, current: current, need: need, fx: fx, totals: totals, delivered: delivered, invoiced: invoiced, paid: paid, ind: ind };
  }
  function units(n){ return n + ' unit' + (n === 1 ? '' : 's'); }
  function indicators(order, fx, totals, k){
    var need = fx.need, covered = fx.shipped + fx.reserved, gross = Number(totals.gross || 0), paidAmt = Number(totals.paid || 0);
    // v1.124: an Admin may set a status by hand; the order then says who and why instead of "before tracking"
    var bh = order.statusByHand && order.statusByHand.status === order.status ? order.statusByHand : null;
    var why = bh ? 'Set by hand by ' + (bh.by || 'an Admin') + (bh.reason ? ': ' + String(bh.reason).slice(0, 90) + (String(bh.reason).length > 90 ? '…' : '') : '') : '';
    var stock = !need ? { state: 'na', label: 'No stock items', sub: 'Services or custom items' }
      : k.handShipped ? { state: 'hand', label: 'Not tracked', sub: bh ? 'Shipping set by hand' : 'Marked shipped by hand' }
      : k.shippedAll ? { state: 'done', label: 'All shipped', sub: units(need) }
      : covered >= need ? { state: 'done', label: 'All allocated', sub: units(need) }
      : covered > 0 ? { state: 'part', label: 'Part allocated', sub: covered + ' of ' + need + (fx.onPo ? ' · ' + fx.onPo + ' on order' : '') }
      : { state: 'none', label: 'Not allocated', sub: units(need) + (fx.onPo ? ' · ' + fx.onPo + ' on order' : '') };
    var furthest = fx.open.reduce(function(best, g){ var s = g.packed ? 3 : g.picked ? 2 : g.printed ? 1 : 0; return Math.max(best, s); }, -1);
    var shipping = !need ? { state: 'na', label: 'Nothing to ship', sub: 'No stock items' }
      : k.shippedAll ? { state: 'done', label: 'Shipped', sub: (order.dropShipments || []).length ? 'Delivered by the supplier' : units(need) }
      : k.handShipped ? { state: 'hand', label: 'Shipped', sub: why || 'Marked by hand, before tracking' }
      : fx.shipped > 0 ? { state: 'part', label: 'Part shipped', sub: fx.shipped + ' of ' + need }
      : furthest >= 0 ? { state: 'part', label: ['On goods-out note', 'Picking list printed', 'Picked', 'Packed'][furthest] + ', not shipped', sub: fx.open.length + ' goods-out note' + (fx.open.length === 1 ? '' : 's') }
      : { state: 'none', label: 'Not shipped', sub: units(need) };
    var invoice = k.realInvoice ? { state: 'done', label: 'Invoiced', sub: k.ref || (order.invoiceSource === 'Ledger' ? 'In the ledger' : 'Invoice raised') }
      : k.handInvoice ? { state: 'hand', label: 'Invoiced', sub: why ? why + ' (no invoice record)' : 'Marked by hand: no invoice record' }
      : { state: 'none', label: 'Not invoiced', sub: gross > 0 ? cash(gross) : '' };
    var payment = gross <= 0 ? { state: 'na', label: 'Nothing to pay', sub: '' }
      : paidAmt >= gross - 0.005 ? { state: 'done', label: 'Paid', sub: cash(paidAmt) }
      : paidAmt > 0 ? { state: 'part', label: 'Part paid', sub: cash(gross - paidAmt) + ' to pay' }
      : { state: 'none', label: 'Unpaid', sub: cash(gross) + (k.realInvoice || k.handInvoice ? ' due' : '') };
    return { stock: stock, shipping: shipping, invoice: invoice, payment: payment };
  }
  // a short "when · who" for each goods-out step
  function stamp(at, by){
    var d = at ? new Date(at) : null, t = d && !isNaN(d) ? d.getDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()] + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '';
    return [t, by || ''].filter(Boolean).join(' · ');
  }
  var GON_STEPS = [['printed', 'Printed', 'printedAt', 'printedBy'], ['picked', 'Picked', 'pickedAt', 'pickedBy'], ['packed', 'Packed', 'packedAt', 'packedBy'], ['shipped', 'Shipped', 'shippedAt', 'shippedBy']];
  // the goods-out note's next action: the same buttons as the Fulfilment tab (fulfilment-tab.js runs them)
  function noteAction(g){
    var id = esc(g.id);
    if (g.hold) return '<button type="button" class="secondary sof-gon-act" data-sof-tab="fulfilment">On hold: open</button>';
    if (g.shipped) return '';
    if (!g.printed && !g.picked) return '<button type="button" class="secondary sof-gon-act" data-ft-print="' + id + '">Print picking list</button>';
    if (!g.picked) return '<button type="button" class="secondary sof-gon-act" data-ft-pick="' + id + '">Mark picked</button>';
    if (!g.packed) return '<button type="button" class="secondary sof-gon-act" data-ft-pack="' + id + '">Mark packed</button>';
    return '<button type="button" class="secondary sof-gon-act" data-ft-ship="' + id + '">Ship…</button>';
  }
  function notesHtml(order, f){
    var all = (D().goodsNotes || []).filter(function(g){ return g && (g.salesOrderId === order.id || g.orderId === order.id) && !g.cancelled && String(g.status || '') !== 'Cancelled'; })
      .sort(function(a, b){ return (a.shipped ? 1 : 0) - (b.shipped ? 1 : 0) || String(b.createdAt || b.id).localeCompare(String(a.createdAt || a.id)); });
    if (!all.length) return '';
    var shown = all.slice(0, 3);
    return '<ul class="sof-gons" aria-label="Goods-out notes">' + shown.map(function(g){
      var n = (g.lines || []).reduce(function(t, l){ return t + Number(l.qty || 0); }, 0);
      var how = g.shipped ? [g.courier || g.dispatchMode || '', g.trackingRef || ''].filter(Boolean).join(' ') : '';
      var steps = GON_STEPS.map(function(s){ var on = !!g[s[0]], st = on ? stamp(g[s[2]], g[s[3]]) : '';
        return '<li class="' + (on ? 'done' : '') + '"><span>' + s[1] + '</span><small>' + esc(on ? (s[0] === 'shipped' && how ? how : st || 'done') : 'not yet') + '</small></li>'; }).join('');
      return '<li class="sof-gon"><div class="sof-gon-id"><strong>' + esc(g.id) + '</strong><small>' + units(n) + (g.hold ? ' · on hold' : '') + '</small></div><ol class="sof-gon-steps">' + steps + '</ol>' + (f && !f.delivered && f.fx.open[0] === g ? '' : noteAction(g)) + '</li>';   // the main button already offers the first note's step
    }).join('') + (all.length > shown.length ? '<li class="sof-gon-more"><button type="button" class="link" data-sof-tab="fulfilment">All ' + all.length + ' goods-out notes</button></li>' : '') + '</ul>';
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
      if (g) { var gid = esc(g.id), step = g.hold ? ['data-sof-tab', 'fulfilment', 'on hold'] : !g.printed && !g.picked ? ['data-ft-print', gid, 'Print the picking list'] : !g.picked ? ['data-ft-pick', gid, 'Mark picked'] : !g.packed ? ['data-ft-pack', gid, 'Mark packed'] : ['data-ft-ship', gid, 'Ship…'];
        return '<button type="button" class="primary sof-next" title="Ctrl+Enter" ' + step[0] + '="' + step[1] + '">' + gid + ': ' + step[2] + '</button>' + shortNote(f) + invoiceNow; }
      if (x.freeReserved > 0) return btn('data-fulfil-order', 'Create goods-out note (' + x.freeReserved + ' unit' + (x.freeReserved === 1 ? '' : 's') + ')') + shortNote(f) + invoiceNow;
      // nothing reserved yet, or free stock now there: offer Allocate (it reports what is short)
      if (x.short > 0) return (canAllocate(order) || (x.reserved + x.shipped === 0) ? btn('data-allocate-order', 'Allocate stock') : '') + shortNote(f);
      return btn('data-fulfil-order', 'Ship remaining items') + invoiceNow;
    }
    if (cur === 'allocated' || cur === 'packed' || cur === 'delivered') return f.need > 0 ? btn('data-fulfil-order', 'Ship remaining items') + invoiceNow : btn('data-sof-delivered', 'Work done: ready to invoice');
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
  var TILES = [['stock', 'Stock'], ['shipping', 'Shipping'], ['invoice', 'Invoice'], ['payment', 'Payment']];
  function bar(order){
    var f = flow(order), t = f.totals;
    var cost = typeof salesOrderCostSummary === 'function' ? salesOrderCostSummary(order) : null;
    var margin = cost && cost.sell > 0 ? Math.round((cost.margin / cost.sell) * 100) : null;
    var tiles = TILES.map(function(x){ var i = f.ind[x[0]];
      return '<li class="sof-ind-' + x[0] + ' ' + i.state + '"><span class="sof-ind-k">' + x[1] + '</span><strong>' + esc(i.label) + '</strong>' + (i.sub ? '<small>' + esc(i.sub) + '</small>' : '') + '</li>'; }).join('');
    return '<section class="sof-bar" aria-label="Where this order is">' +
      '<ul class="sof-ind" aria-label="Stock, shipping, invoice and payment">' + tiles + '</ul>' +
      notesHtml(order, f) +
      '<div class="sof-row"><div class="sof-next-wrap">' + nextButton(order, f) + '</div>' +
      '<dl class="sof-money"><div><dt>Order total</dt><dd>' + esc(cash(t.gross)) + '</dd></div>' +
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
  global.PoolShedSalesFlow = { flow: flow, facts: facts, indicators: function(o){ return flow(o).ind; } };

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
      if (dl) { e.preventDefault(); if (typeof global.__POOL_SHED_SET_ORDER_STATUS__ === 'function') global.__POOL_SHED_SET_ORDER_STATUS__(dl.dataset.sofDelivered, 'Invoice Ready', 'Work done: nothing to ship, ready to invoice'); return; }
    }, true);
  }
  if (typeof document !== 'undefined' && document.head && !document.getElementById('sof-styles')) {
    var st = document.createElement('style'); st.id = 'sof-styles';
    st.textContent =
      '.sof-bar{margin:12px 0 4px;padding:14px 16px;border:1px solid var(--color-border-default);border-radius:12px;background:var(--color-surface-default)}' +
      '.sof-ind{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;list-style:none;margin:0 0 12px;padding:0}.sof-ind li{border:1px solid var(--color-border-default);border-radius:10px;padding:9px 12px;background:var(--color-surface-default);min-width:0}' +
      '.sof-ind-k{display:block;font-size:12px;color:var(--color-text-secondary)}.sof-ind strong{display:block;font-size:15px}.sof-ind small{display:block;font-size:12.5px;color:var(--color-text-secondary)}' +
      '.sof-ind li.done{background:var(--color-status-success-bg);border-color:transparent}.sof-ind li.done strong{color:var(--color-status-success-text)}.sof-ind li.part strong{color:var(--color-status-attention-text)}.sof-ind li.none strong{color:var(--color-text-primary)}.sof-ind li.na strong{color:var(--color-text-muted)}.sof-ind li.hand strong{color:var(--color-text-secondary)}' +
      '.sof-gons{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:6px}.sof-gon{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.sof-gon-id{min-width:110px}.sof-gon-id small{display:block;font-size:12px;color:var(--color-text-secondary)}' +
      '.sof-gon-steps{display:flex;gap:4px;list-style:none;margin:0;padding:0;flex:1;min-width:280px}.sof-gon-steps li{flex:1;padding:5px 8px;border-radius:8px;background:var(--color-surface-subtle);font-size:13px;font-weight:600;color:var(--color-text-secondary)}.sof-gon-steps li small{display:block;font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sof-gon-steps li.done{background:var(--color-status-success-bg);color:var(--color-status-success-text)}' +
      '@media (max-width:720px){.sof-ind{grid-template-columns:repeat(2,minmax(0,1fr))}.sof-gon-steps{min-width:0;flex-basis:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '.sof-row{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center}.sof-next-wrap{min-width:200px}.sof-next{font-size:15px!important;padding:10px 18px!important}' +
      '.sof-note,.sof-done{font-weight:600;opacity:.8}.sof-done{color:var(--color-status-success-text);opacity:1}' +
      '.sof-money{display:flex;flex-wrap:wrap;gap:6px 22px;margin:0;flex:1}.sof-money div{min-width:84px}.sof-money dt{font-size:12.5px;opacity:.7}.sof-money dd{margin:0;font-weight:700;font-size:16px;white-space:nowrap;font-variant-numeric:tabular-nums}.sof-money dd.owed{color:var(--color-status-danger-text)}.sof-money dd.low{color:var(--color-status-attention-text)}' +
      '.sof-copy{margin-left:auto}.sof-quiet{opacity:.7}' +
      '';
    document.head.appendChild(st);
  }
  global.PoolShedOrderFlow = { flow: flow, bar: bar, oftenSold: oftenSold };  // v1.88: Quick add now sits under the product search
})(typeof window !== 'undefined' ? window : globalThis);
