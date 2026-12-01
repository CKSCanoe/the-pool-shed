/* Pool Shed orders plus (from v1.106), Brightpearl order handling on every sales order.
   - Timeline: one list of everything that happened on the order (status, stock, shipping, money, notes and emails),
     newest first, with filters.
   - Back-to-back: "Buy what is short" raises draft POs for this order's shortfall with each product's supplier, and
     products marked "Buy to order automatically" are bought as soon as an order is short. Drafts are never sent.
   - Drop-ship: the supplier sends straight to the customer. The PO is linked to the order and set to deliver to the
     customer; "Supplier has delivered to the customer" closes both (no stock moves through the warehouse).
   - Returns: "Book a return" on a shipped order opens a return (RMA) with the lines, quantities and reason, and a
     returns note to print; the return is then received, restocked or quarantined and credited as before.
   - Payment before release: ask for full payment or a deposit before goods go out; until it is paid, goods-out notes
     cannot be created and the order is not "Ready". A proforma invoice can be printed for the customer to pay. */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function today(){ return new Date().toISOString().slice(0, 10); }
function save(){ if (typeof saveAppData === 'function') saveAppData(); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function redraw(){ if (typeof global.render === 'function') global.render(); }
function me(){ try { var u = typeof global.__POOL_SHED_CURRENT_USER__ === 'function' ? global.__POOL_SHED_CURRENT_USER__() : null; return (u && (u.name || u.email)) || 'Office'; } catch (_) { return 'Office'; } }
function ask(o){ return global.PoolShedDialog ? global.PoolShedDialog.ask(o) : Promise.resolve(null); }
function order(id){ return (D().salesOrders || []).find(function(o){ return o && o.id === id; }) || null; }
function cust(id){ return (D().customers || []).find(function(c){ return c && c.id === id; }) || {}; }
function prod(id){ try { return (typeof product === 'function' ? product(id) : null) || {}; } catch (_) { return {}; } }
function totals(o){ try { return typeof salesOrderTotals === 'function' ? salesOrderTotals(o) : { gross: 0, paid: 0, net: 0 }; } catch (_) { return { gross: 0, paid: 0, net: 0 }; } }
function nonStock(l){ try { return typeof isNonStockSalesLine === 'function' ? isNonStockSalesLine(l) : !!l.lineType; } catch (_) { return !!l.lineType; } }
function note(o, trigger, subject){ try { if (typeof addSalesOrderNotification === 'function') addSalesOrderNotification(o, trigger, subject, 'Internal note'); } catch (_) {} }
function closed(o){ return /Cancelled|Completed/.test(String(o.status || '')); }
function day(x){ return String(x || '').slice(0, 10); }

// ---------- payment before release (proforma / deposit) ----------
function payRule(o){ var r = o && o.payBeforeRelease; return r && (r.mode === 'full' || r.mode === 'deposit') ? r : null; }
function payState(o){
  var r = payRule(o); if (!r) return null;
  var t = totals(o), gross = num(t.gross), need = r.mode === 'full' ? gross : gross * Math.min(100, Math.max(1, num(r.pct))) / 100;
  var paid = num(t.paid); return { rule: r, need: Math.round(need * 100) / 100, paid: paid, gross: gross, met: paid >= need - 0.005, left: Math.max(0, Math.round((need - paid) * 100) / 100) };
}
function held(o){ var s = payState(o); return !!(s && !s.met); }
function guard(name){
  if (typeof global[name] !== 'function') return;
  var base = global[name];
  global[name] = function(a){ var o = typeof a === 'string' ? order(a) : a; if (o && held(o)) { var s = payState(o); toast2(o.id + ' is waiting for ' + (s.rule.mode === 'full' ? 'payment in full' : 'its deposit') + ': ' + money(s.left) + ' still to pay before goods go out.'); return; } return base.apply(this, arguments); };
  try { if (name === 'fulfilSalesOrder') fulfilSalesOrder = global[name]; if (name === 'createSelectedLineGoodsNote') createSelectedLineGoodsNote = global[name]; } catch (_) {}
}
guard('fulfilSalesOrder'); guard('createSelectedLineGoodsNote');
if (global.PoolShedCustomerCredit && typeof global.PoolShedCustomerCredit.ready === 'function') {
  var baseReady = global.PoolShedCustomerCredit.ready;
  global.PoolShedCustomerCredit.ready = function(o){ if (o && held(o)) return false; return baseReady.apply(this, arguments); };
}
function setPayRule(o){
  var r = payRule(o) || {};
  ask({ title: 'Payment before release for ' + o.id, message: 'Goods-out notes cannot be created until this is paid. Order total ' + money(totals(o).gross) + '.', confirmLabel: 'Save',
    fields: [{ name: 'mode', label: 'Ask for', type: 'choice', value: r.mode || 'deposit', options: [['deposit', 'A deposit'], ['full', 'Payment in full'], ['none', 'Nothing (release normally)']] }, { name: 'pct', label: 'Deposit %', type: 'number', value: r.pct || 50, step: 1 }] }).then(function(v){
    if (!v) return;
    if (v.mode === 'none') { delete o.payBeforeRelease; note(o, 'Payment before release', 'Payment before release removed by ' + me()); }
    else { o.payBeforeRelease = { mode: v.mode, pct: v.mode === 'deposit' ? Math.min(100, Math.max(1, num(v.pct) || 50)) : 100, by: me(), at: new Date().toISOString() }; note(o, 'Payment before release', (v.mode === 'full' ? 'Payment in full' : o.payBeforeRelease.pct + '% deposit') + ' required before goods go out (' + me() + ')'); }
    save(); redraw();
  });
}
function proformaHtml(o){
  var d = D(), co = d.companySettings || {}, c = cust(o.customerId), t = totals(o), s = payState(o);
  var lines = (o.lines || []).map(function(l){ var p = prod(l.productId), unit = 0; try { unit = typeof salesOrderLinePrice === 'function' ? salesOrderLinePrice(o, l) : num(l.unitPrice); } catch (_) { unit = num(l.unitPrice); }
    return '<tr><td>' + esc(p.sku || '') + '</td><td>' + esc(l.customProductName || p.name || l.description || l.productId) + '</td><td class="n">' + num(l.qty) + '</td><td class="n">' + money(unit) + '</td><td class="n">' + money(unit * num(l.qty)) + '</td></tr>'; }).join('');
  var addr = c.addresses && c.addresses.billing && c.addresses.billing.line1 ? c.addresses.billing : (c.addresses && c.addresses.primary) || {};
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Proforma invoice ' + esc(o.id) + '</title><style>body{font:14px/1.45 -apple-system,Segoe UI,Arial,sans-serif;color:#111;margin:32px}h1{font-size:22px;margin:0 0 4px}.top{display:flex;justify-content:space-between;gap:24px;margin-bottom:18px}.box{border:1px solid #ccc;border-radius:8px;padding:10px 14px;margin-bottom:14px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #ddd}.n{text-align:right}.due{font-size:18px;font-weight:700}</style></head><body>' +
    '<div class="top"><div><h1>Proforma invoice</h1><div><b>' + esc(o.id) + '</b>' + (o.customerPo ? ' · your ref ' + esc(o.customerPo) : '') + '</div><small>' + esc(today()) + ' · not a VAT invoice</small></div><div class="box"><b>' + esc(co.name || 'Pool Bros') + '</b><br><small>' + esc([co.phone, co.email].filter(Boolean).join(' · ')) + '</small></div></div>' +
    '<div class="box">' + esc(c.name || '') + '<br>' + [addr.line1, addr.line2, addr.city, addr.postcode].filter(Boolean).map(esc).join('<br>') + '</div>' +
    '<table><thead><tr><th>Code</th><th>Item</th><th class="n">Qty</th><th class="n">Unit</th><th class="n">Line</th></tr></thead><tbody>' + lines + '</tbody></table>' +
    '<table><tr><td>Total (inc VAT)</td><td class="n">' + money(t.gross) + '</td></tr>' + (num(t.paid) > 0 ? '<tr><td>Paid so far</td><td class="n">' + money(t.paid) + '</td></tr>' : '') +
    '<tr><td class="due">' + (s && s.rule.mode === 'deposit' ? 'Deposit due now (' + s.rule.pct + '%)' : 'Due now') + '</td><td class="n due">' + money(s ? s.left : Math.max(0, num(t.gross) - num(t.paid))) + '</td></tr></table>' +
    '<p>Please pay quoting <b>' + esc(o.id) + '</b>. Goods are released once payment is received. A VAT invoice follows when the goods are delivered.</p><script>window.onload=function(){window.print();}<\/script></body></html>';
}
function printDoc(html, what){ var w = global.open('', '_blank'); if (!w) return toast2('Allow pop-ups to print the ' + what + '.'); w.document.open(); w.document.write(html); w.document.close(); }

// ---------- back-to-back ----------
function shortNotOnPo(o){ var F = global.PoolShedSalesFlow; if (!F || !F.facts) return 0; var f = F.facts(o); return Math.max(0, f.short - f.onPo); }
function buyShort(o, products, quiet){
  var R = global.PoolShedReceive; if (!R || !R.createFrom) return [];
  var rows = R.toOrderRows().filter(function(r){ return r.soId === o.id && r.qty > 0 && (!products || products[r.productId]); });
  var noSup = rows.filter(function(r){ return !r.supplier; });
  var ids = rows.length > noSup.length ? R.createFrom('*', { order: o.id, products: products, quiet: true }) || [] : [];
  if (ids.length) note(o, 'Back-to-back', 'Draft ' + ids.join(', ') + ' raised for what is short (' + me() + ')');
  if (!quiet) {
    if (!rows.length) toast2('Nothing to buy: free stock or POs already cover ' + o.id + '.');
    else toast2((ids.length ? 'Draft ' + ids.join(', ') + ' ready to approve and send.' : '') + (noSup.length ? ' ' + noSup.length + ' item' + (noSup.length === 1 ? ' has' : 's have') + ' no supplier: choose one in Purchasing › To order.' : ''));
    if (ids.length) redraw();
  }
  return ids;
}
var autoDone = {};
function autoBuy(o){
  if (!o || !o.id || /Draft|Quote|Cancel|Hold|Invoic|Complet|Shipped/i.test(String(o.status || ''))) return;
  var pick = {}, any = false;
  (o.lines || []).forEach(function(l){ if (!nonStock(l) && prod(l.productId).backToBack) { var k = o.id + '|' + l.productId + '|' + num(l.qty); if (!autoDone[k]) { autoDone[k] = 1; pick[l.productId] = 1; any = true; } } });
  if (!any || !shortNotOnPo(o)) return;
  var ids = buyShort(o, pick, true);
  if (ids.length) { toast2('Buy to order: draft ' + ids.join(', ') + ' raised for ' + o.id + '.'); setTimeout(redraw, 30); }
}

// ---------- drop-ship ----------
function suppliers(){ var s = {}; (D().suppliers || []).forEach(function(x){ var n = x && (x.name || x.supplier); if (n) s[n] = 1; }); return Object.keys(s).sort(); }
function dropShipLines(o){ return (o.lines || []).map(function(l, i){ return { l: l, i: i, left: Math.max(0, num(l.qty) - num(l.shipped) - num(l.allocated)) }; }).filter(function(x){ return !nonStock(x.l) && x.left > 0; }); }
function dropShip(o){
  var rows = dropShipLines(o); if (!rows.length) return toast2('Nothing left to drop-ship: every item is shipped or reserved from stock.');
  var first = prod(rows[0].l.productId), sups = suppliers();
  ask({ title: 'Drop-ship ' + o.id, message: 'A PO is made for the supplier to deliver straight to ' + (cust(o.customerId).name || 'the customer') + ' at: ' + (o.shipTo || 'the order’s delivery address') + '. Set a quantity to 0 to leave it out.', confirmLabel: 'Make drop-ship PO',
    fields: [{ name: 'supplier', label: 'Supplier', type: 'select', required: true, value: first.preferredSupplier || first.supplier || '', options: [['', 'Choose…']].concat(sups.map(function(n){ return [n, n]; })) }]
      .concat(rows.map(function(x){ var p = prod(x.l.productId); return { name: 'q' + x.i, label: (p.sku ? p.sku + ' · ' : '') + (x.l.customProductName || p.name || 'Item') + ' (' + x.left + ' not shipped)', type: 'number', value: x.left, step: 1 }; }))
      .concat([{ name: 'note', label: 'Note for the supplier', value: o.deliveryNotes || '' }]) }).then(function(v){
    if (!v || !v.supplier) return;
    var lines = rows.map(function(x){ var q = Math.min(x.left, Math.max(0, Math.floor(num(v['q' + x.i])))); if (!q) return null; var p = prod(x.l.productId), offer = (D().supplierProducts || []).find(function(s){ return s && s.productId === x.l.productId && String(s.supplier).toLowerCase() === String(v.supplier).toLowerCase(); }) || {};
      return { productId: x.l.productId, qty: q, received: 0, salesOrderId: o.id, supplierSku: offer.supplierSku || p.supplierSku || '', unitCost: num(offer.cost) || num(p.cost) || num(x.l.unitCost), orderedDate: today(), dueDate: o.due || '', dropShip: true, customProductName: x.l.customProductName, description: x.l.description }; }).filter(Boolean);
    if (!lines.length) return toast2('No quantities chosen.');
    var d = D(), id = typeof nextPurchaseOrderId === 'function' ? nextPurchaseOrderId() : 'PO-' + Date.now();
    var po = { id: id, supplier: v.supplier, status: 'Draft - Review', source: 'Drop-ship', reviewStatus: 'Needs review', supplierEmailStatus: 'Blocked until reviewed', created: today(), due: o.due || '', lines: lines,
      dropShip: true, salesOrderId: o.id, deliveryMethod: 'Drop Ship to Customer', customerShipTo: o.shipTo || '', deliveryInstructions: 'Deliver direct to our customer ' + (cust(o.customerId).name || '') + ' for order ' + o.id + (v.note ? '. ' + v.note : '') };
    (d.purchaseOrders = d.purchaseOrders || []).unshift(po);
    if (typeof global.ensurePurchaseOrderLineIds === 'function') global.ensurePurchaseOrderLineIds(po);
    note(o, 'Drop-ship', id + ' raised for ' + v.supplier + ' to deliver straight to the customer (' + me() + ')');
    save(); toast2(id + ' ready to approve and send. Use “Supplier has delivered to the customer” on the PO when it arrives.');
    try { selectedPurchaseOrderId = id; purchaseOrderView = 'detail'; activeSubPage.purchase = 'Purchase Orders'; active = 'purchase'; } catch (_) {}
    redraw();
  });
}
function isDropShip(po){ return !!po && (po.dropShip || po.deliveryMethod === 'Drop Ship to Customer') && !!po.salesOrderId; }
function dropShipDelivered(po){
  var o = order(po.salesOrderId); if (!o) return toast2('The linked order ' + po.salesOrderId + ' was not found.');
  var moved = [];
  (po.lines || []).forEach(function(l){ var left = Math.max(0, num(l.qty) - num(l.received)); if (!left) return;
    l.received = num(l.received) + left; l.dropShipped = num(l.dropShipped) + left; l.receivedDate = today();
    var sl = (o.lines || []).find(function(x){ return x.productId === l.productId && num(x.qty) - num(x.shipped) > 0; });
    if (sl) { var q = Math.min(left, num(sl.qty) - num(sl.shipped)); sl.shipped = num(sl.shipped) + q; moved.push({ productId: l.productId, qty: q }); } });
  if (!moved.length && !(po.lines || []).length) return;
  po.status = 'Received'; po.receivedDate = today(); po.dropShipDeliveredAt = new Date().toISOString(); po.dropShipDeliveredBy = me();
  o.dropShipments = Array.isArray(o.dropShipments) ? o.dropShipments : [];
  o.dropShipments.push({ poId: po.id, supplier: po.supplier, date: today(), by: me(), lines: moved });
  note(o, 'Drop-ship delivered', po.supplier + ' delivered ' + moved.reduce(function(t, m){ return t + m.qty; }, 0) + ' item(s) straight to the customer (' + po.id + ')');
  save(); toast2(po.id + ' and ' + o.id + ' updated: delivered by the supplier. ' + o.id + ' can now be invoiced.'); redraw();
}
if (typeof global.purchaseOrderDetailPage === 'function') {
  var basePo = global.purchaseOrderDetailPage;
  global.purchaseOrderDetailPage = purchaseOrderDetailPage = function(po){
    var html = basePo.apply(this, arguments);
    try { if (isDropShip(po)) { var o = order(po.salesOrderId), left = (po.lines || []).some(function(l){ return num(l.qty) - num(l.received) > 0; }), draft = /Draft/i.test(String(po.status || ''));
      var bar = '<section class="op-ds"><div><strong>Drop-ship to ' + esc(o ? cust(o.customerId).name || o.id : po.salesOrderId) + '</strong><span>' + esc(po.customerShipTo || '') + ' · for ' + esc(po.salesOrderId) + (po.dropShipDeliveredAt ? ' · delivered ' + esc(day(po.dropShipDeliveredAt)) + ' (' + esc(po.dropShipDeliveredBy || '') + ')' : '') + '</span></div><div class="op-ds-acts"><button type="button" class="secondary" data-op-open-so="' + esc(po.salesOrderId) + '">Open ' + esc(po.salesOrderId) + '</button>' +
        (left && !draft ? '<button type="button" data-op-ds-done="' + esc(po.id) + '">Supplier has delivered to the customer</button>' : left ? '<small>Approve and send it first.</small>' : '') + '</div></section>';
      var k = '<section class="poa-strip"', i = html.indexOf(k); html = i >= 0 ? html.slice(0, i) + bar + html.slice(i) : bar + html; } } catch (e) { console.warn('Drop-ship bar skipped', e); }
    return html;
  };
}

// ---------- returns (RMA) ----------
function returnable(o){
  var credited = {}; (D().salesCredits || []).forEach(function(c){ if (c && c.originalSalesOrderId === o.id && c.status !== 'Cancelled') (c.lines || []).forEach(function(l){ credited[l.productId] = num(credited[l.productId]) + num(l.qty); }); });
  return (o.lines || []).map(function(l, i){ return { l: l, i: i, max: Math.max(0, num(l.shipped) - num(credited[l.productId])) }; }).filter(function(x){ return !nonStock(x.l) && x.max > 0; });
}
var REASONS = [['Unwanted', 'Unwanted / changed mind'], ['Faulty', 'Faulty'], ['Damaged in transit', 'Damaged in transit'], ['Wrong item sent', 'Wrong item sent'], ['Ordered in error', 'Ordered in error'], ['Other', 'Other']];
function bookReturn(o){
  var rows = returnable(o); if (!rows.length) return toast2('Nothing on ' + o.id + ' has shipped that is not already being returned.');
  ask({ title: 'Book a return from ' + o.id, message: 'Choose what is coming back. Nothing changes in stock until it arrives and is inspected.', confirmLabel: 'Book return',
    fields: rows.map(function(x){ var p = prod(x.l.productId); return { name: 'q' + x.i, label: (p.sku ? p.sku + ' · ' : '') + (x.l.customProductName || p.name || 'Item') + ' (up to ' + x.max + ')', type: 'number', value: 0, step: 1 }; })
      .concat([{ name: 'reason', label: 'Reason', type: 'select', value: 'Unwanted', options: REASONS }, { name: 'note', label: 'Note (what the customer said)', type: 'textarea' }]) }).then(function(v){
    if (!v) return;
    var lines = rows.map(function(x){ var q = Math.min(x.max, Math.max(0, Math.floor(num(v['q' + x.i])))); if (!q) return null; var unit = 0; try { unit = typeof salesOrderLinePrice === 'function' ? salesOrderLinePrice(o, x.l) : num(x.l.unitPrice); } catch (_) { unit = num(x.l.unitPrice); }
      return { productId: x.l.productId, qty: q, received: 0, condition: 'Pending', restock: false, damaged: false, credited: false, unitPrice: unit, taxCode: x.l.taxCode || '20% VAT' }; }).filter(Boolean);
    if (!lines.length) return toast2('Set how many of each item are coming back.');
    var d = D(), id = typeof nextSalesCreditId === 'function' ? nextSalesCreditId() : 'SC-' + Date.now();
    (d.salesCredits = d.salesCredits || []).push({ id: id, originalSalesOrderId: o.id, customerId: o.customerId, created: today(), status: 'Awaiting Return', reason: v.reason || 'Other', returnNote: String(v.note || '').trim(), bookedBy: me(), restockLocationId: 'L-WH-A1', rma: true, lines: lines });
    note(o, 'Return booked', id + ' booked: ' + lines.reduce(function(t, l){ return t + l.qty; }, 0) + ' item(s), ' + (v.reason || 'Other') + ' (' + me() + ')');
    save(); toast2(id + ' booked. Print the returns note for the customer; receive it here when it arrives.');
    try { selectedSalesCreditId = id; salesOrderView = 'creditDetail'; activeSubPage.salesorders = 'Sales Credits'; active = 'salesorders'; } catch (_) {}
    redraw();
  });
}
function returnsNoteHtml(c){
  var co = D().companySettings || {}, cu = cust(c.customerId), rows = (c.lines || []).map(function(l){ var p = prod(l.productId); return '<tr><td>' + esc(p.sku || '') + '</td><td>' + esc(p.name || l.productId) + '</td><td class="n">' + num(l.qty) + '</td></tr>'; }).join('');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Returns note ' + esc(c.id) + '</title><style>body{font:14px/1.45 -apple-system,Segoe UI,Arial,sans-serif;color:#111;margin:32px}h1{font-size:22px;margin:0 0 4px}.big{font-size:28px;font-weight:800;letter-spacing:.04em}.box{border:1px solid #ccc;border-radius:8px;padding:10px 14px;margin:14px 0}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #ddd}.n{text-align:right}</style></head><body>' +
    '<h1>Returns note</h1><div class="big">' + esc(c.id) + '</div><p>' + esc(cu.name || '') + ' · order ' + esc(c.originalSalesOrderId) + ' · ' + esc(c.created) + '</p>' +
    '<table><thead><tr><th>Code</th><th>Item</th><th class="n">Qty coming back</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="box">Reason: <b>' + esc(c.reason || '') + '</b>' + (c.returnNote ? '<br>' + esc(c.returnNote) : '') + '</div>' +
    '<div class="box"><b>Please put this note inside the parcel</b> and write <b>' + esc(c.id) + '</b> on the outside.<br>Send to: ' + esc(co.name || 'Pool Bros') + (co.address ? ', ' + esc(co.address) : '') + '</div><script>window.onload=function(){window.print();}<\/script></body></html>';
}
if (typeof global.salesCreditDetailPage === 'function') {
  var baseCredit = global.salesCreditDetailPage;
  global.salesCreditDetailPage = salesCreditDetailPage = function(credit){
    var html = baseCredit.apply(this, arguments);
    try { if (credit && credit.id) { var k = '<div class="detail-actions">', i = html.indexOf(k); if (i >= 0) html = html.slice(0, i + k.length) + '<button type="button" class="secondary" data-op-returns-note="' + esc(credit.id) + '">Print returns note</button>' + html.slice(i + k.length);
      if (credit.reason || credit.returnNote) { var j = html.indexOf('<div class="record-card-body">'); if (j >= 0) { j += '<div class="record-card-body">'.length; html = html.slice(0, j) + '<p class="op-rma-reason"><b>' + esc(credit.reason || '') + '</b>' + (credit.returnNote ? ' · ' + esc(credit.returnNote) : '') + (credit.bookedBy ? ' · booked by ' + esc(credit.bookedBy) : '') + '</p>' + html.slice(j); } } } } catch (e) { console.warn('Returns note skipped', e); }
    return html;
  };
}

// ---------- timeline ----------
var KIND_RE = [['status', /moved from|moved to|status|order created|on hold|cancell?ed/i], ['money', /payment|paid|invoic|deposit|credit|refund|proforma/i], ['shipping', /goods[- ]out|\bshipped\b|\bship\b|\bpicked\b|picking|\bpacked\b|despatch|dispatch|delivered|courier|collection|drop-ship/i], ['stock', /\bstock\b|allocat|reserv|\bPO-\d|purchase|back-to-back|receiv|\breturn/i]];
function kindOf(text){ for (var i = 0; i < KIND_RE.length; i++) if (KIND_RE[i][1].test(text)) return KIND_RE[i][0]; return 'notes'; }
function timeline(o){
  var d = D(), ev = [], seen = {};
  var add = function(at, kind, title, detail, by){ at = String(at || ''); if (!at) return; var k = at.slice(0, 16) + '|' + title; if (seen[k]) return; seen[k] = 1; ev.push({ at: at, kind: kind, title: title, detail: detail || '', by: by || '' }); };
  add(o.created, 'status', 'Order created', [o.source, o.channel].filter(Boolean).join(' · '));
  (d.notifications || []).filter(function(n){ return n && n.salesOrderId === o.id; }).concat((Array.isArray(o.notifications) ? o.notifications : []).filter(function(n){ return n && typeof n === 'object'; })).forEach(function(n){
    var title = n.subject || n.title || n.trigger || 'Update', body = String(n.body || n.message || ''), isEmail = /email/i.test(String(n.channel || '')) && /sent|ready|queued|failed/i.test(String(n.status || ''));
    if (body.trim() === String(title).trim()) body = '';
    add(n.createdAt || n.date, kindOf((n.trigger || '') + ' ' + title), title, [isEmail ? 'Email ' + String(n.status || '').toLowerCase() : '', body.slice(0, 160)].filter(Boolean).join(' · ')); });
  (o.payments || []).forEach(function(p){ add(p.date, 'money', (num(p.amount) < 0 ? 'Refund ' : 'Payment ') + money(Math.abs(num(p.amount))), [p.type, p.reference].filter(Boolean).join(' · ')); });
  if (o.invoicedAt || (o.xeroRef && /^INV-/.test(o.xeroRef))) add(o.invoicedAt || o.statusUpdatedAt || o.updatedAt, 'money', 'Invoiced' + (o.xeroRef && o.xeroRef !== 'Draft' ? ' ' + o.xeroRef : ''), '');
  (d.goodsNotes || []).forEach(function(g){ if (!g || (g.salesOrderId !== o.id && g.orderId !== o.id)) return; var q = (g.lines || []).reduce(function(t, l){ return t + num(l.qty); }, 0);
    add(g.created || g.createdAt, 'shipping', g.id + ' created', q + ' item(s)'); if (g.printedAt) add(g.printedAt, 'shipping', g.id + ' picking list printed', ''); if (g.packedAt) add(g.packedAt, 'shipping', g.id + ' packed', [g.boxes ? g.boxes + ' parcel(s)' : '', g.weight ? g.weight + ' kg' : ''].filter(Boolean).join(' · '));
    if (g.shipped) add(g.shippedAt || g.despatchDate, 'shipping', g.id + ' shipped', [g.courier, g.trackingRef ? 'tracking ' + g.trackingRef : ''].filter(Boolean).join(' · ')); });
  (d.purchaseOrders || []).forEach(function(po){ if (!po) return; var mine = (po.lines || []).filter(function(l){ return l.salesOrderId === o.id; }); if (!mine.length && po.salesOrderId !== o.id) return;
    add(po.created, 'stock', (isDropShip(po) ? 'Drop-ship ' : '') + po.id + ' raised', po.supplier + ' · ' + mine.reduce(function(t, l){ return t + num(l.qty); }, 0) + ' item(s) · ' + (po.status || ''));
    if (po.dropShipDeliveredAt) add(po.dropShipDeliveredAt, 'shipping', 'Delivered by ' + po.supplier, po.id + ' (drop-ship)', po.dropShipDeliveredBy); });
  (d.receiptEvents || []).forEach(function(r){ if (r && r.salesOrderId === o.id) add(r.date, 'stock', 'Received ' + num(r.qty) + ' × ' + (prod(r.productId).sku || r.productId) + ' on ' + r.poId, r.supplier || '', r.user); });
  (d.movements || []).forEach(function(m){ if (m && (m.ref === o.id) && !/receiv/i.test(String(m.type || ''))) add(m.date, 'stock', String(m.type || 'Stock') + ' ' + num(m.qty) + ' × ' + (prod(m.productId).sku || m.productId), [m.from, m.to].filter(Boolean).join(' → '), m.user); });
  (d.salesCredits || []).forEach(function(c){ if (c && c.originalSalesOrderId === o.id) { add(c.created, 'money', (c.rma ? 'Return ' : 'Credit ') + c.id + ' booked', (c.reason || '') + ' · ' + (c.status || ''), c.bookedBy); if (c.completed) add(c.completed, 'money', c.id + ' completed', ''); } });
  if (payRule(o)) add(o.payBeforeRelease.at, 'money', 'Payment before release set', o.payBeforeRelease.mode === 'full' ? 'Payment in full' : o.payBeforeRelease.pct + '% deposit', o.payBeforeRelease.by);
  if (o.statusUpdatedAt) add(o.statusUpdatedAt, 'status', 'Status: ' + (o.status || ''), '', o.statusUpdatedBy);
  var norm = function(v){ v = String(v).replace(' ', 'T'); return v.length === 10 ? v + 'T00:00' : v; };   // '2026-10-07 20:46' and ISO times sort together
  return ev.sort(function(a, b){ return norm(b.at).localeCompare(norm(a.at)); });
}
var KINDS = [['all', 'All'], ['status', 'Status'], ['stock', 'Stock & buying'], ['shipping', 'Shipping'], ['money', 'Money'], ['notes', 'Notes & changes']];
function timelineHtml(o){
  var ev = timeline(o), count = {}; ev.forEach(function(e){ count[e.kind] = (count[e.kind] || 0) + 1; });
  var when = function(at){ var s = String(at); return s.length > 10 ? s.slice(0, 10) + ' ' + s.slice(11, 16) : s; };
  return '<section class="op-tl" data-f="all"><header><h3>Timeline</h3><nav>' + KINDS.map(function(k){ var n = k[0] === 'all' ? ev.length : count[k[0]] || 0; return n || k[0] === 'all' ? '<button type="button" class="' + (k[0] === 'all' ? 'on' : '') + '" data-op-tl="' + k[0] + '">' + k[1] + ' <em>' + n + '</em></button>' : ''; }).join('') + '</nav></header>' +
    '<ol>' + ev.map(function(e){ return '<li data-k="' + e.kind + '"><time>' + esc(when(e.at)) + '</time><span class="op-dot op-' + e.kind + '"></span><div><b>' + esc(e.title) + '</b>' + (e.detail || e.by ? '<small>' + esc([e.detail, e.by].filter(Boolean).join(' · ')) + '</small>' : '') + '</div></li>'; }).join('') + '</ol></section>';
}

// ---------- the order page ----------
// v1.115: payment before release and the proforma invoice live on the Activity & Payments tab, explained
function payHtml(o){
  if (!o || !o.id) return '';
  var s = payState(o), invoiced = /Invoiced|Completed/.test(String(o.status || '')), done = invoiced || closed(o), rows = [];
  rows.push('<div class="op-pb-row"><div><b>Payment before goods go out</b><small>' + (s ? 'On: ' + (s.rule.mode === 'full' ? 'payment in full' : s.rule.pct + '% deposit') + ' must be paid before this order can be picked, packed or shipped. ' + (s.met ? 'It has been paid.' : 'Not paid yet.') : 'Off. Turn it on to hold this order until the customer has paid a deposit or in full; picking, packing and shipping wait until then.') + '</small></div>' +
    (done ? '' : '<button type="button" class="secondary" data-op-pay="' + esc(o.id) + '">' + (s ? 'Change' : 'Set up') + '</button>') + '</div>');
  if (!done && (s || (o.lines && o.lines.length))) rows.push('<div class="op-pb-row"><div><b>Proforma invoice</b><small>A payment request to send the customer before they pay (not a VAT invoice). It shows the items, delivery and total' + (s ? ', and the ' + (s.rule.mode === 'full' ? 'full amount' : 'deposit') + ' due' : '') + '.</small></div><button type="button" class="secondary" data-op-proforma="' + esc(o.id) + '">Print proforma</button></div>');
  return '<section class="op-paybox"><h3>Payment</h3>' + rows.join('') + '</section>';
}
function toolsHtml(o){
  if (!o || !o.id) return '';
  var b = [], s = payState(o), invoiced = /Invoiced|Completed/.test(String(o.status || ''));
  if (s) b.push('<div class="op-pay ' + (s.met ? 'met' : 'wait') + '"><strong>' + (s.met ? (s.rule.mode === 'full' ? 'Paid in full: goods can go out' : 'Deposit paid: goods can go out') : 'Waiting for ' + (s.rule.mode === 'full' ? 'payment in full' : s.rule.pct + '% deposit') + ' before goods go out') + '</strong><span>' + money(s.paid) + ' paid of ' + money(s.need) + ' needed' + (s.met ? '' : ' · ' + money(s.left) + ' to pay') + '</span></div>');
  var acts = [];
  if (!closed(o) && !invoiced) { var sh = shortNotOnPo(o); if (sh > 0) acts.push('<button type="button" data-op-buy="' + esc(o.id) + '">Buy what is short</button>'); if (dropShipLines(o).length) acts.push('<button type="button" data-op-ds="' + esc(o.id) + '">Drop-ship…</button>'); }
  if (returnable(o).length) acts.push('<button type="button" data-op-return="' + esc(o.id) + '">Book a return</button>');
  if (!b.length && !acts.length) return '';
  return '<section class="op-tools">' + b.join('') + (acts.length ? '<div class="op-acts">' + acts.join('') + '</div>' : '') + '</section>';
}
if (typeof global.salesOrderDetail === 'function') {
  var baseDetail = global.salesOrderDetail;
  global.salesOrderDetail = salesOrderDetail = function(o){
    var html = baseDetail.apply(this, arguments);
    try {
      if (o && o.id) {
        var tools = toolsHtml(o), k = '<section class="sof-bar"', i = html.indexOf(k);
        if (tools) html = i >= 0 ? html.slice(0, i) + tools + html.slice(i) : tools + html;
        // v1.115: the Timeline is on the More tab and the payment box on Activity & Payments, to keep the order tidy
        var tab = ''; try { tab = typeof salesOrderTab !== 'undefined' ? salesOrderTab : ''; } catch (_) {}
        if (tab === 'notes') html += payHtml(o);
        if (tab === 'custom') html += timelineHtml(o);
        setTimeout(function(){ try { autoBuy(o); } catch (e) { console.warn('Buy to order skipped', e); } }, 0);
      }
    } catch (e) { console.warn('Order extras skipped', e); }
    return html;
  };
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-op-buy],[data-op-ds],[data-op-return],[data-op-pay],[data-op-proforma],[data-op-ds-done],[data-op-open-so],[data-op-returns-note],[data-op-tl]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); var d = t.dataset;
    if (d.opTl) { var sec = t.closest('.op-tl'); sec.dataset.f = d.opTl; sec.querySelectorAll('[data-op-tl]').forEach(function(x){ x.classList.toggle('on', x === t); }); return; }
    if (d.opOpenSo) { try { selectedSalesOrderId = d.opOpenSo; salesOrderView = 'detail'; activeSubPage.salesorders = 'Sales Orders'; active = 'salesorders'; } catch (_) {} return redraw(); }
    if (d.opDsDone) { var po = (D().purchaseOrders || []).find(function(p){ return p.id === d.opDsDone; }); if (!po) return;
      var go = function(yes){ if (yes) dropShipDelivered(po); };
      return global.PoolShedDialog ? global.PoolShedDialog.confirm({ title: po.supplier + ' has delivered to the customer?', message: po.id + ' is marked received and ' + po.salesOrderId + ' shipped. No stock moves through the warehouse.', confirmLabel: 'Yes, delivered' }).then(go) : go(true); }
    if (d.opReturnsNote) { var c = (D().salesCredits || []).find(function(x){ return x.id === d.opReturnsNote; }); if (c) printDoc(returnsNoteHtml(c), 'returns note'); return; }
    var o = order(d.opBuy || d.opDs || d.opReturn || d.opPay || d.opProforma); if (!o) return;
    if (d.opBuy) return buyShort(o);
    if (d.opDs) return dropShip(o);
    if (d.opReturn) return bookReturn(o);
    if (d.opPay) return setPayRule(o);
    if (d.opProforma) { o.proformaPrintedAt = new Date().toISOString(); save(); return printDoc(proformaHtml(o), 'proforma invoice'); }
  }, true);
}
global.PoolShedOrdersPlus = { payHtml: payHtml, timeline: timeline, timelineHtml: timelineHtml, kindOf: kindOf, payState: payState, held: held, proformaHtml: proformaHtml, buyShort: buyShort, autoBuy: autoBuy, dropShipLines: dropShipLines, isDropShip: isDropShip, dropShipDelivered: dropShipDelivered, returnable: returnable, returnsNoteHtml: returnsNoteHtml, toolsHtml: toolsHtml };
})(typeof window !== 'undefined' ? window : globalThis);
