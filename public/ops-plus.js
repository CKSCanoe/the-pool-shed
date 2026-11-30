/* Pool Shed operations plus (from v1.108).
   - Simple rules (Settings › Automation): plain "When … then …" rules that really run, each off until switched on:
     ready to pick, packed and waiting for dispatch, large orders, late purchase orders, orders waiting too long and
     customers over their credit limit. They only post to the bell (once per record), so nothing is changed or sent.
   - One supplier invoice across several POs: on a credit supplier's Account tab, record a monthly invoice once and
     share it across the POs and deliveries it covers, with a check that the amounts add up.
   - Aged debtors and creditors (Reports › Ageing): who owes you, who you owe and how late, on one page, with CSV.
   - Operations KPIs (Reports › KPIs): orders, sales, average order, time to ship, on-time shipping, perfect orders,
     margin by channel and by product, supplier on-time rate, for the last 30, 90 or 365 days. */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
var pct = function(a, b){ return b > 0 ? Math.round(a / b * 100) + '%' : '—'; };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function today(){ return new Date().toISOString().slice(0, 10); }
function ms(x){ var s = String(x || ''); if (!s) return NaN; return Date.parse(s.length === 10 ? s + 'T12:00:00Z' : s.replace(' ', 'T')); }
function daysBetween(a, b){ var x = ms(a), y = ms(b); return isFinite(x) && isFinite(y) ? (y - x) / 864e5 : null; }
function save(){ if (typeof saveAppData === 'function') saveAppData(); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function redraw(){ if (typeof global.render === 'function') global.render(); }
function me(){ try { var u = typeof global.__POOL_SHED_CURRENT_USER__ === 'function' ? global.__POOL_SHED_CURRENT_USER__() : null; return (u && (u.name || u.email)) || 'Office'; } catch (_) { return 'Office'; } }
function ask(o){ return global.PoolShedDialog ? global.PoolShedDialog.ask(o) : Promise.resolve(null); }
function totals(o){ try { return typeof salesOrderTotals === 'function' ? salesOrderTotals(o) : { gross: num(o.gross), paid: 0, net: num(o.net) }; } catch (_) { return { gross: 0, paid: 0, net: 0 }; } }
function cust(id){ return (D().customers || []).find(function(c){ return c && c.id === id; }) || {}; }
function prod(id){ return (D().products || []).find(function(p){ return p && p.id === id; }) || null; }
function nonStock(l){ try { return typeof isNonStockSalesLine === 'function' ? isNonStockSalesLine(l) : !!l.lineType; } catch (_) { return !!l.lineType; } }
function head(title, text, actions){ return '<header class="cl-head op2-head"><div><h2>' + esc(title) + '</h2><p>' + text + '</p></div><div class="cl-head-actions">' + (actions || '') + '</div></header>'; }
function csvDownload(name, rows){ var q = function(v){ v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(function(r){ return r.map(q).join(','); }).join('\n')], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function openOrder(id){ try { selectedSalesOrderId = id; salesOrderView = 'detail'; activeSubPage.salesorders = 'Sales Orders'; active = 'salesorders'; } catch (_) {} redraw(); }

// ---------- simple rules ----------
var OPEN = function(o){ return o && !/Cancelled|Completed|Invoiced/.test(String(o.status || '')); };
var RULES = [
  { id: 'ready', when: 'an order is paid (or on account) and all its stock is reserved', then: 'tell the warehouse it is ready to pick', category: 'Orders',
    find: function(){ var C = global.PoolShedCustomerCredit; return (D().salesOrders || []).filter(function(o){ return OPEN(o) && C && C.ready && C.ready(o); }).map(function(o){ return { key: o.id, title: o.id + ' is ready to pick', message: (cust(o.customerId).name || '') + ': paid or on account, and all its stock is reserved.', ref: o.id }; }); } },
  { id: 'packed', when: 'a goods-out note is packed', then: 'tell dispatch it is waiting to go', category: 'Stock/Warehouse',
    find: function(){ return (D().goodsNotes || []).filter(function(g){ return g && g.packed && !g.shipped && !g.cancelled; }).map(function(g){ return { key: g.id, title: g.id + ' is packed and waiting to ship', message: 'Order ' + g.salesOrderId + '. Ship it from Dispatch or the order.', ref: g.salesOrderId }; }); } },
  { id: 'big', when: 'an order over £{amount} is placed', then: 'ask a manager to check it', category: 'Orders', params: { amount: 5000 },
    find: function(p){ return (D().salesOrders || []).filter(function(o){ return OPEN(o) && num(totals(o).gross) > num(p.amount); }).map(function(o){ return { key: o.id, title: 'Large order ' + o.id + ': ' + money(totals(o).gross), message: (cust(o.customerId).name || '') + '. Please check the prices, stock and terms before it goes ahead.', ref: o.id }; }); } },
  { id: 'po-late', when: 'a purchase order is past its expected date and not all in', then: 'remind whoever buys', category: 'Purchasing',
    find: function(){ var t = today(); return (D().purchaseOrders || []).filter(function(po){ return po && po.due && po.due < t && /Sent|Confirmed|Part|Approved/i.test(String(po.status || '')) && (po.lines || []).some(function(l){ return !l.nonStockPurchase && num(l.qty) > num(l.received); }); }).map(function(po){ return { key: po.id + '|' + po.due, title: po.id + ' from ' + (po.supplier || 'the supplier') + ' is late', message: 'Expected ' + po.due + '. Chase the supplier for a new date.', ref: po.id }; }); } },
  { id: 'waiting', when: 'an order has waited {days} days with nothing shipped', then: 'flag it', category: 'Orders', params: { days: 7 },
    find: function(p){ var t = today(); return (D().salesOrders || []).filter(function(o){ var age = daysBetween(o.created, t); return OPEN(o) && age != null && age >= num(p.days) && (o.lines || []).some(function(l){ return !nonStock(l); }) && !(o.lines || []).some(function(l){ return num(l.shipped) > 0; }); }).map(function(o){ return { key: o.id + '|' + p.days, title: o.id + ' has waited ' + Math.floor(daysBetween(o.created, t)) + ' days', message: (cust(o.customerId).name || '') + ': nothing shipped yet.', ref: o.id }; }); } },
  { id: 'over-limit', when: 'a customer goes over their credit limit', then: 'tell their account manager', category: 'Customers',
    find: function(){ var C = global.PoolShedCustomerCredit; if (!C || !C.account) return []; return (D().customers || []).filter(function(c){ return c && num(c.creditLimit) > 0; }).map(function(c){ var a = C.account(c.id); return a.owed > num(c.creditLimit) + 0.005 ? { key: c.id + '|' + Math.round(a.owed), title: (c.name || c.id) + ' is over their credit limit', message: money(a.owed) + ' owed against a ' + money(c.creditLimit) + ' limit' + (c.accountManager ? '. For ' + c.accountManager + '.' : '.'), ref: c.id } : null; }).filter(Boolean); } }
];
function store(){ var d = D(); d.settings = d.settings && typeof d.settings === 'object' ? d.settings : {}; var s = d.settings.simpleRules = d.settings.simpleRules || { rules: {}, fired: {}, lastRun: '' }; s.rules = s.rules || {}; s.fired = s.fired || {}; return s; }
function cfg(r){ var s = store().rules[r.id] || {}; return { on: !!s.on, params: Object.assign({}, r.params || {}, s.params || {}) }; }
function label(r){ var p = cfg(r).params; return 'When ' + r.when.replace(/\{(\w+)\}/g, function(m, k){ return k === 'amount' ? num(p[k]).toLocaleString('en-GB') : num(p[k]); }) + ', ' + r.then + '.'; }
function runRules(opts){
  opts = opts || {}; var s = store(), nc = global.PoolShedNotificationsCommand, sent = 0;
  RULES.forEach(function(r){ var c = cfg(r); if (!c.on && !opts.dry) return;
    (r.find(c.params) || []).forEach(function(x){ var key = r.id + ':' + x.key; if (s.fired[key]) return; if (opts.dry) { sent++; return; }
      if (nc && nc.create) nc.create({ category: r.category, title: x.title, message: x.message + ' (rule: ' + label(r).replace(/\.$/, '') + ')', dedupeKey: 'rule:' + key, severity: 'info', sourceType: 'simple-rule', sourceId: x.ref });
      s.fired[key] = today(); sent++; }); });
  if (opts.dry) return sent;
  var keys = Object.keys(s.fired); if (keys.length > 2000) keys.sort(function(a, b){ return String(s.fired[a]).localeCompare(String(s.fired[b])); }).slice(0, keys.length - 2000).forEach(function(k){ delete s.fired[k]; });
  s.lastRun = new Date().toISOString(); s.lastSent = sent; if (sent || opts.manual) save();
  return sent;
}
function matches(r){ var c = cfg(r), s = store(); return (r.find(c.params) || []).filter(function(x){ return !s.fired[r.id + ':' + x.key]; }).length; }
function rulesCard(){
  var s = store(), on = RULES.filter(function(r){ return cfg(r).on; }).length;
  return '<section class="op2-rules"><header><div><h3>Simple rules</h3><p>Plain “when … then …” rules. Each one only posts to the bell, once for each order, note or PO, so nothing is changed or sent to anyone. They run when Pool Shed opens and every 10 minutes while it is open. ' + (s.lastRun ? 'Last run ' + esc(String(s.lastRun).slice(0, 16).replace('T', ' ')) + (s.lastSent != null ? ', ' + s.lastSent + ' notice' + (s.lastSent === 1 ? '' : 's') : '') + '.' : '') + '</p></div><span class="op2-acts"><button type="button" class="secondary" data-op2-run' + (on ? '' : ' disabled') + '>Run now</button></span></header>' +
    '<ul>' + RULES.map(function(r){ var c = cfg(r), n = matches(r);
      return '<li><label class="op2-switch"><input type="checkbox" data-op2-rule="' + r.id + '"' + (c.on ? ' checked' : '') + '><span>' + esc(label(r)) + '</span></label>' +
        (r.params ? '<span class="op2-params">' + Object.keys(r.params).map(function(k){ return '<label>' + (k === 'amount' ? 'Over £' : 'Days') + ' <input type="number" min="1" step="1" data-op2-param="' + r.id + '|' + k + '" value="' + esc(c.params[k]) + '"></label>'; }).join('') + '</span>' : '') +
        '<small>' + (n ? n + ' would be posted now' : 'Nothing matches right now') + '</small></li>'; }).join('') + '</ul></section>';
}

// ---------- one supplier invoice across several POs ----------
function billablePos(supplier){ var A = global.PoolShedSupplierAccount; if (!A) return []; var sm = A.summary(supplier); return (sm.live || []).filter(function(r){ return r.state !== 'done' && !r.po.supplierInvoiceRef && (r.receivedGross > 0 || r.gross > 0); }); }
function batchBill(supplier){
  var rows = billablePos(supplier); if (!rows.length) return toast2('No purchase orders on ' + supplier + '’s account are waiting for an invoice.');
  ask({ title: 'One invoice for several POs', message: supplier + ': enter the invoice, then how much of it is for each PO (start with what was received). Leave a PO at 0 if the invoice does not cover it.', confirmLabel: 'Record invoice',
    fields: [{ name: 'ref', label: 'Supplier invoice number', required: true }, { name: 'date', label: 'Invoice date', type: 'date', value: today() }, { name: 'total', label: 'Invoice total (£, inc VAT)', type: 'number', required: true, step: '0.01' }]
      .concat(rows.map(function(r){ return { name: 'po_' + r.id, label: r.id + ' (' + money(r.gross) + ' ordered' + (r.receivedGross ? ', ' + money(r.receivedGross) + ' received' : '') + ')', type: 'number', step: '0.01', value: (r.receivedGross || r.gross).toFixed(2) }; })) }).then(function(v){
    if (!v) return; var total = Math.round(num(v.total) * 100) / 100, parts = rows.map(function(r){ return { id: r.id, amount: Math.round(num(v['po_' + r.id]) * 100) / 100 }; }).filter(function(x){ return x.amount > 0; });
    if (!parts.length) return toast2('Put an amount against at least one PO.');
    var sum = Math.round(parts.reduce(function(t, x){ return t + x.amount; }, 0) * 100) / 100, diff = Math.round((total - sum) * 100) / 100;
    var go = function(yes){ if (!yes) return; var A = global.PoolShedSupplierAccount, bad = [];
      parts.forEach(function(x){ var r = A.recordBill(x.id, { ref: v.ref, total: x.amount, date: v.date }); if (!r.ok) bad.push(x.id + ': ' + r.error); else { var po = (D().purchaseOrders || []).find(function(p){ return p.id === x.id; }); if (po) { po.supplierInvoiceBatch = { ref: String(v.ref).trim(), total: total, pos: parts.map(function(y){ return y.id; }), by: me(), at: new Date().toISOString() }; } } });
      save(); toast2(bad.length ? bad.join(' · ') : 'Invoice ' + v.ref + ' recorded across ' + parts.length + ' PO' + (parts.length === 1 ? '' : 's') + '.'); redraw(); };
    if (Math.abs(diff) > 0.005) return global.PoolShedDialog.confirm({ title: 'The amounts do not add up', message: 'The POs add up to ' + money(sum) + ' but the invoice is ' + money(total) + ' (' + (diff > 0 ? money(diff) + ' more' : money(-diff) + ' less') + '). Check for carriage or a missing PO. Record it anyway?', confirmLabel: 'Record anyway' }).then(go);
    go(true);
  });
}

// ---------- aged debtors and creditors ----------
function bucket(due){ var late = due ? daysBetween(due, today()) : 0; return late == null || late <= 0 ? 'cur' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : 'd90'; }
function debtors(){
  var C = global.PoolShedCustomerCredit; if (!C || !C.account) return [];
  return (D().customers || []).map(function(c){ var a = C.account(c.id), b = { cur: 0, d30: 0, d60: 0, d90: 0 }; a.orders.forEach(function(o){ b[bucket(o.due)] += o.bal; }); return { id: c.id, name: c.name, total: a.owed, b: b }; }).filter(function(x){ return x.total > 0.005; }).sort(function(a, b){ return b.total - a.total; });
}
function creditors(){
  var A = global.PoolShedSupplierAccount; if (!A) return [];
  return (D().suppliers || []).filter(Boolean).map(function(s){ var sm = A.summary(s), b = { cur: 0, d30: 0, d60: 0, d90: 0 }, total = 0;
    if (sm.kind === 'Proforma') { total = num(sm.toPay); b.cur = total; }
    else { var g = sm.ageing || {}; b = { cur: num(g.current), d30: num(g.d30), d60: num(g.d60), d90: num(g.d90) }; total = num(sm.owed); }
    return { id: s.name, name: s.name, kind: sm.kind, total: total, b: b }; }).filter(function(x){ return x.total > 0.005; }).sort(function(a, b){ return b.total - a.total; });
}
function ageTable(title, rows, kind){
  var sum = { cur: 0, d30: 0, d60: 0, d90: 0, total: 0 }; rows.forEach(function(r){ ['cur', 'd30', 'd60', 'd90'].forEach(function(k){ sum[k] += r.b[k]; }); sum.total += r.total; });
  var cell = function(v, k){ return '<td class="num' + (v > 0 && (k === 'd60' || k === 'd90') ? ' op2-bad' : '') + '">' + (v > 0.005 ? money(v) : '—') + '</td>'; };
  return '<section class="cl-card op2-age"><h3>' + esc(title) + ' <small>' + money(sum.total) + '</small></h3>' + (rows.length ? '<div class="cl-table-wrap"><table class="cl-table op2-table"><thead><tr><th>' + (kind === 'debt' ? 'Customer' : 'Supplier') + '</th><th class="num">Not due</th><th class="num">1–30 days</th><th class="num">31–60 days</th><th class="num">Over 60 days</th><th class="num">Total</th></tr></thead><tbody>' +
    rows.map(function(r){ return '<tr><td><button type="button" class="op2-name" data-op2-open="' + kind + '|' + esc(r.id) + '">' + esc(r.name) + '</button>' + (r.kind === 'Proforma' ? '<small>Proforma: to pay before release</small>' : '') + '</td>' + cell(r.b.cur, 'cur') + cell(r.b.d30, 'd30') + cell(r.b.d60, 'd60') + cell(r.b.d90, 'd90') + '<td class="num"><b>' + money(r.total) + '</b></td></tr>'; }).join('') +
    '</tbody><tfoot><tr><td>Total</td>' + cell(sum.cur) + cell(sum.d30) + cell(sum.d60, 'd60') + cell(sum.d90, 'd90') + '<td class="num"><b>' + money(sum.total) + '</b></td></tr></tfoot></table></div>' : '<p class="op2-empty">Nothing owed.</p>') + '</section>';
}
function ageingPage(){
  var d = debtors(), c = creditors(), owedToUs = d.reduce(function(t, r){ return t + r.total; }, 0), weOwe = c.reduce(function(t, r){ return t + r.total; }, 0);
  return '<div class="op2-page">' + head('Aged debtors and creditors', 'Who owes you and who you owe, and how late, from invoiced orders and supplier accounts in Pool Shed. Owed to you ' + money(owedToUs) + ' · you owe ' + money(weOwe) + ' · difference ' + money(owedToUs - weOwe) + '.', '<button type="button" class="secondary" data-op2-age-export>Export CSV</button>') +
    ageTable('Debtors: customers who owe you', d, 'debt') + ageTable('Creditors: suppliers you owe', c, 'cred') + '</div>';
}

// ---------- operations KPIs ----------
var kp = { days: 90 };
function shipDate(o){ var d = D(), dates = [];
  (d.goodsNotes || []).forEach(function(g){ if (g && g.shipped && (g.salesOrderId === o.id || g.orderId === o.id)) dates.push(String(g.despatchDate || g.shippedAt || '').slice(0, 10)); });
  (o.dropShipments || []).forEach(function(x){ dates.push(String(x.date || '').slice(0, 10)); });
  dates = dates.filter(Boolean).sort(); return { first: dates[0] || '', last: dates[dates.length - 1] || '' }; }
function unitCost(p){ var C = global.PoolShedStockCost; var c = C && C.unitCost ? C.unitCost(p) : null; return c == null ? num(p && p.cost) : num(c); }
function kpis(days){
  days = days || kp.days; var d = D(), from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), t = today();
  var orders = (d.salesOrders || []).filter(function(o){ return o && o.status !== 'Cancelled' && String(o.created || '').slice(0, 10) >= from; });
  var credits = {}; (d.salesCredits || []).forEach(function(c){ if (c && c.status !== 'Cancelled') credits[c.originalSalesOrderId] = 1; });
  var out = { days: days, orders: orders.length, sales: 0, ship: [], shipped: 0, onTime: 0, complete: 0, perfect: 0, net: 0, cost: 0, channels: {}, products: {}, delivery: 0, noCost: 0, noCostNet: 0 };
  orders.forEach(function(o){ var tt = totals(o); out.sales += num(tt.gross); out.delivery += num(o.shippingCharge);
    var stock = (o.lines || []).filter(function(l){ return !nonStock(l); }), all = stock.length && stock.every(function(l){ return num(l.shipped) >= num(l.qty); }), sd = shipDate(o);
    if (sd.first) { out.shipped++; var dd = daysBetween(o.created, sd.first); if (dd != null) out.ship.push(Math.max(0, dd)); }
    if (all) { out.complete++; var ok = !o.due || (sd.last && sd.last <= String(o.due).slice(0, 10)); if (ok) out.onTime++; if (ok && !credits[o.id]) out.perfect++; }
    var ch = o.channel || o.source || 'Other', c = out.channels[ch] || (out.channels[ch] = { orders: 0, net: 0, cost: 0 }); c.orders++;
    (o.lines || []).forEach(function(l){ var q = num(l.qty), unit = 0; try { unit = typeof salesOrderLinePrice === 'function' ? salesOrderLinePrice(o, l) : num(l.unitPrice); } catch (_) { unit = num(l.unitPrice); }
      var p = prod(l.productId), cost = p ? unitCost(p) : num(l.unitCost), net = unit * q, cst = cost * q; if (!(cost > 0) || nonStock(l) && !p) { if (net > 0) { out.noCost++; out.noCostNet += net; } return; }   // lines with no known cost would read as 100% margin, so they are left out and counted
      c.net += net; c.cost += cst; out.net += net; out.cost += cst;
      if (p && !nonStock(l)) { var x = out.products[p.id] || (out.products[p.id] = { p: p, qty: 0, net: 0, cost: 0 }); x.qty += q; x.net += net; x.cost += cst; } }); });
  out.avgOrder = out.orders ? out.sales / out.orders : 0;
  out.avgShip = out.ship.length ? out.ship.reduce(function(a, b){ return a + b; }, 0) / out.ship.length : null;
  // suppliers: first delivery by the PO's expected date
  var due = 0, inTime = 0; (d.purchaseOrders || []).forEach(function(po){ if (!po || !po.due || String(po.created || '').slice(0, 10) < from) return; var first = (d.receiptEvents || []).filter(function(r){ return r && r.poId === po.id; }).map(function(r){ return String(r.date || '').slice(0, 10); }).sort()[0]; if (!first) return; due++; if (first <= po.due) inTime++; });
  out.poDue = due; out.poOnTime = inTime;
  return out;
}
function tile(label, value, sub){ return '<div class="op2-tile"><span>' + esc(label) + '</span><strong>' + value + '</strong>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
function kpiPage(){
  var k = kpis(), margin = k.net > 0 ? (k.net - k.cost) / k.net : null;
  var chans = Object.keys(k.channels).map(function(n){ var c = k.channels[n]; return { n: n, c: c, m: c.net > 0 ? (c.net - c.cost) / c.net : null }; }).sort(function(a, b){ return b.c.net - a.c.net; });
  var prods = Object.keys(k.products).map(function(id){ return k.products[id]; }).sort(function(a, b){ return (b.net - b.cost) - (a.net - a.cost); }).slice(0, 10);
  return '<div class="op2-page">' + head('Operations KPIs', 'Orders placed in the last ' + k.days + ' days. Margin uses average (landed) cost where stock has been received, else the cost price; lines with no cost recorded are left out of margin. Shipping times come from goods-out notes and drop-ship deliveries.', '<label class="op2-period">Period <select data-op2-days>' + [30, 90, 365].map(function(n){ return '<option value="' + n + '"' + (n === k.days ? ' selected' : '') + '>Last ' + n + ' days</option>'; }).join('') + '</select></label>') +
    '<div class="op2-tiles">' + tile('Orders', String(k.orders), money(k.sales) + ' sales') + tile('Average order', money(k.avgOrder), money(k.delivery) + ' delivery charged') + tile('Time to ship', k.avgShip == null ? '—' : (Math.round(k.avgShip * 10) / 10) + ' days', k.shipped + ' order' + (k.shipped === 1 ? '' : 's') + ' shipped') +
      tile('Shipped on time', pct(k.onTime, k.complete), k.complete + ' shipped in full') + tile('Perfect orders', pct(k.perfect, k.complete), 'in full, on time, no return') + tile('Gross margin', margin == null ? '—' : Math.round(margin * 100) + '%', money(k.net - k.cost) + ' on ' + money(k.net) + ' net' + (k.noCost ? '; ' + k.noCost + ' line' + (k.noCost === 1 ? '' : 's') + ' (' + money(k.noCostNet) + ') with no cost left out' : '')) + tile('Suppliers on time', pct(k.poOnTime, k.poDue), k.poDue + ' PO' + (k.poDue === 1 ? '' : 's') + ' delivered') + '</div>' +
    '<section class="cl-card"><h3 class="op2-h">Margin by channel</h3>' + (chans.length ? '<div class="cl-table-wrap"><table class="cl-table op2-table"><thead><tr><th>Channel</th><th class="num">Orders</th><th class="num">Net sales</th><th class="num">Margin</th></tr></thead><tbody>' + chans.map(function(x){ return '<tr><td>' + esc(x.n) + '</td><td class="num">' + x.c.orders + '</td><td class="num">' + money(x.c.net) + '</td><td class="num">' + (x.m == null ? '—' : Math.round(x.m * 100) + '%') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="op2-empty">No orders in this period.</p>') + '</section>' +
    '<section class="cl-card"><h3 class="op2-h">Top 10 products by margin</h3>' + (prods.length ? '<div class="cl-table-wrap"><table class="cl-table op2-table"><thead><tr><th>Product</th><th class="num">Sold</th><th class="num">Net sales</th><th class="num">Margin £</th><th class="num">Margin %</th></tr></thead><tbody>' + prods.map(function(x){ return '<tr><td><strong>' + esc(x.p.name) + '</strong><small>' + esc(x.p.sku || '') + '</small></td><td class="num">' + x.qty + '</td><td class="num">' + money(x.net) + '</td><td class="num">' + money(x.net - x.cost) + '</td><td class="num">' + (x.net > 0 ? Math.round((x.net - x.cost) / x.net * 100) + '%' : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="op2-empty">No product sales in this period.</p>') + '</section></div>';
}

// ---------- wiring ----------
var PAGES = { 'KPIs': kpiPage, 'Ageing': ageingPage };
function hook(){
  if (typeof global.renderAnalytics === 'function' && !global.renderAnalytics._op2) {
    var baseA = global.renderAnalytics;
    global.renderAnalytics = function(){ try { var s = (typeof activeSubPage !== 'undefined' && activeSubPage.analytics) || ''; if (PAGES[s]) { var el = document.getElementById('screen-analytics'), h = PAGES[s](); if (el) el.innerHTML = h; return h; } } catch (e) { console.warn('Report page fell back', e); }
      var out = baseA.apply(this, arguments);
      try { if (((typeof activeSubPage !== 'undefined' && activeSubPage.analytics) || 'Overview') === 'Overview') { var el2 = document.getElementById('screen-analytics'); if (el2 && !el2.querySelector('.op2-links')) { var box = document.createElement('div'); box.innerHTML = '<section class="op2-links"><strong>More reports</strong><button type="button" class="secondary" data-op2-go="analytics|KPIs">Operations KPIs</button><button type="button" class="secondary" data-op2-go="analytics|Ageing">Aged debtors and creditors</button></section>'; el2.insertBefore(box.firstChild, el2.firstChild); } } } catch (_) {}
      return out; };
    global.renderAnalytics._op2 = true; try { renderAnalytics = global.renderAnalytics; } catch (_) {}
  }
  if (typeof global.renderAutomation === 'function' && !global.renderAutomation._op2) {
    var baseR = global.renderAutomation;
    global.renderAutomation = function(){ var out = baseR.apply(this, arguments); try { var el = document.getElementById('screen-automation'); if (el && !el.querySelector('.op2-rules')) { var box = document.createElement('div'); box.innerHTML = rulesCard(); var host = el.children.length === 1 ? el.firstElementChild : el; host.insertBefore(box.firstChild, host.children.length > 1 ? host.children[1] : host.firstChild); } } catch (e) { console.warn('Rules card skipped', e); } return out; };
    global.renderAutomation._op2 = true; try { renderAutomation = global.renderAutomation; } catch (_) {}
  }
}
if (typeof document !== 'undefined') { if (document.readyState === 'complete') hook(); else document.addEventListener('DOMContentLoaded', hook); }
// supplier Account tab: the batch invoice button
if (global.PoolShedSuppliers && typeof global.PoolShedSuppliers.page === 'function') {
  var mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(function(){ clearTimeout(mo._t); mo._t = setTimeout(addBatchButton, 80); }) : null;
  var addBatchButton = function(){ try { var S = global.PoolShedSuppliers, st = S.state || {}; if (st.tab !== 'account') return; var name = st.sel || ''; var limit = document.querySelector('#screen-purchase .sp-stats'); if (!limit || document.querySelector('[data-op2-batch]')) return;
      var sup = (D().suppliers || []).find(function(s){ return s && (s.id === name || s.name === name); }); if (!sup) return; var A = global.PoolShedSupplierAccount; if (!A || A.type(sup) === 'Proforma') return;
      var b = document.createElement('div'); b.className = 'op2-batch'; b.innerHTML = '<button type="button" class="secondary" data-op2-batch="' + esc(sup.name) + '">One invoice for several POs…</button><small>For a monthly or combined supplier invoice.</small>'; limit.parentNode.insertBefore(b, limit.nextSibling); } catch (_) {} };
  var startMo = function(){ var sc = document.getElementById('screen-purchase'); if (sc && mo) mo.observe(sc, { childList: true, subtree: true }); else setTimeout(startMo, 500); }; startMo();
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-op2-run],[data-op2-go],[data-op2-open],[data-op2-age-export],[data-op2-batch]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); var d = t.dataset;
    if (t.hasAttribute('data-op2-run')) { var n = runRules({ manual: true }); toast2(n ? n + ' notice' + (n === 1 ? '' : 's') + ' posted to the bell.' : 'Nothing new to post.'); return redraw(); }
    if (d.op2Go) { var g = d.op2Go.split('|'); if (global.PoolShedFrame && global.PoolShedFrame.openPage) global.PoolShedFrame.openPage(g[0], g[1]); else { try { active = g[0]; activeSubPage[g[0]] = g[1]; } catch (_) {} redraw(); } return; }
    if (d.op2Open) { var p = d.op2Open.split('|'), id = p.slice(1).join('|');
      if (p[0] === 'debt') { try { selectedCrmCustomerId = id; activeSubPage.crm = 'All Customers'; active = 'crm'; } catch (_) {} return redraw(); }
      var S = global.PoolShedSuppliers; if (S && S.state) { S.state.sel = id; S.state.tab = 'account'; } if (global.PoolShedFrame && global.PoolShedFrame.openPage) global.PoolShedFrame.openPage('purchase', 'Suppliers'); return; }
    if (t.hasAttribute('data-op2-age-export')) { var rows = [['Type', 'Name', 'Not due', '1-30 days', '31-60 days', 'Over 60 days', 'Total']];
      debtors().forEach(function(r){ rows.push(['Debtor', r.name, r.b.cur.toFixed(2), r.b.d30.toFixed(2), r.b.d60.toFixed(2), r.b.d90.toFixed(2), r.total.toFixed(2)]); });
      creditors().forEach(function(r){ rows.push(['Creditor', r.name, r.b.cur.toFixed(2), r.b.d30.toFixed(2), r.b.d60.toFixed(2), r.b.d90.toFixed(2), r.total.toFixed(2)]); });
      return csvDownload('ageing-' + today() + '.csv', rows); }
    if (d.op2Batch) return batchBill(d.op2Batch);
  }, true);
  document.addEventListener('change', function(e){
    var t = e.target; if (!t.matches) return;
    if (t.matches('[data-op2-rule]')) { var s = store(), r = s.rules[t.dataset.op2Rule] = s.rules[t.dataset.op2Rule] || {}; r.on = !!t.checked; r.by = me(); r.at = new Date().toISOString(); save(); toast2(t.checked ? 'Rule on.' : 'Rule off.'); return redraw(); }
    if (t.matches('[data-op2-param]')) { var x = t.dataset.op2Param.split('|'), s2 = store(), r2 = s2.rules[x[0]] = s2.rules[x[0]] || {}; r2.params = r2.params || {}; r2.params[x[1]] = Math.max(1, Math.floor(num(t.value)) || 1); save(); return redraw(); }
    if (t.matches('[data-op2-days]')) { kp.days = num(t.value) || 90; return redraw(); }
  });
  // rules run once the app has loaded its data, then every 10 minutes
  if (typeof global.addEventListener === 'function') global.addEventListener('pool-shed:app-visible', function(){ setTimeout(function(){ try { if ((D().salesOrders || []).length) runRules(); } catch (e) { console.warn('Rules skipped', e); } }, 6000); });
  setInterval(function(){ try { if (document.visibilityState !== 'hidden' && (D().salesOrders || []).length && RULES.some(function(r){ return cfg(r).on; })) runRules(); } catch (_) {} }, 10 * 60 * 1000);
}
global.PoolShedOpsPlus = { RULES: RULES, runRules: runRules, label: label, matches: matches, rulesCard: rulesCard, batchBill: batchBill, billablePos: billablePos, debtors: debtors, creditors: creditors, ageingPage: ageingPage, kpis: kpis, kpiPage: kpiPage, state: kp };
})(typeof window !== 'undefined' ? window : globalThis);
