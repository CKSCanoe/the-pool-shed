/* Pool Shed warehouse plus (from v1.107), Brightpearl warehouse and stock control.
   - Bins: each product can have a bin (e.g. A3-02). Pick lists sort by bin. Warehouse › Bins lists every stocked
     product with its bin to edit, products with no bin, bins standing empty and the best sellers to keep near packing.
   - Batch picking: "Print pick lists" on the order list makes one walk for many orders, sorted by bin, saying which
     orders each item goes to, with single-item orders first and a tote number for each order.
   - Phone picking: Warehouse › Phone picking is a big-button screen for a phone: open a goods-out note, tick each
     item as it is picked (in bin order), then Mark picked and Mark packed; deliveries due link to Goods in.
   - Rolling counts: Stock › Counts gets "This week's rolling count": a few items each week, A items first, those not
     counted for longest next. Enter what is on the shelf; differences are posted as stock movements. A bell reminder
     goes out once a week.
   - Forecast: Stock › Forecast uses last year's sales for the coming weeks (or the recent rate when there is no
     history yet) to suggest how much to buy and by when.
   - Transfers in transit: Stock › Transfers can send stock between locations in two steps, Dispatch then Receive, with
     what is on the road in between.
   - Landed costs: each purchase order shows freight and duty spread across its lines (the unit cost and the landed
     cost), with "Add freight or duty". */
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
function prod(id){ return (D().products || []).find(function(p){ return p && p.id === id; }) || null; }
function sub(tab){ try { return typeof selectedSubPage === 'function' ? selectedSubPage(tab) : ''; } catch (_) { return ''; } }
var HOLD = /quarantine|receiving|returns hold|van/i;
function locs(){ return (D().locations || []).filter(Boolean); }
function locName(id){ var l = locs().find(function(x){ return x.id === id; }); return l ? l.name : id; }
function shelfLoc(l){ return l && !HOLD.test(String(l.type || '') + ' ' + String(l.name || '')); }
function insights(){ try { return global.PoolShedStockInsights ? global.PoolShedStockInsights.compute().list : []; } catch (_) { return []; } }
function head(title, text, actions){ return '<header class="cl-head wp-head"><div><h2>' + esc(title) + '</h2><p>' + text + '</p></div><div class="cl-head-actions">' + (actions || '') + '</div></header>'; }

// ---------- bins ----------
function binOf(p){ return String((p && p.bin) || '').trim().toUpperCase(); }
function binFor(productId){ var b = binOf(prod(productId)); if (b) return b; var c = typeof pickingLocationCode === 'function' ? String(pickingLocationCode(productId) || '') : ''; return c === '0.0.0.0' ? '' : c; }   // '' = no bin and no stock row
if (typeof global.pickingLocationCode === 'function') {
  var basePick = global.pickingLocationCode;
  global.pickingLocationCode = pickingLocationCode = function(productId){ var b = binOf(prod(productId)); return b || basePick.apply(this, arguments); };
}
var bs = { filter: 'all', q: '' };
function custom(p){ return !p || p.virtual || p.hiddenFromCatalogue || /^CUSTOM/i.test(String(p.id || '')) || /^CUSTOM/i.test(String(p.sku || '')); }
// products worth a bin: in stock, already binned, or A/B sellers (not one-off custom items)
function binRows(){ return insights().filter(function(x){ return !custom(x.p) && (x.onHand > 0 || binOf(x.p) || x.abc === 'A' || x.abc === 'B'); }).map(function(x){ return { p: x.p, bin: binOf(x.p), onHand: x.onHand, abc: x.abc, sold90: x.sold90 }; }); }
function binsPage(){
  var all = binRows(), noBin = all.filter(function(r){ return !r.bin && r.onHand > 0; }), empty = all.filter(function(r){ return r.bin && r.onHand <= 0; });
  var best = all.filter(function(r){ return r.abc === 'A'; }).sort(function(a, b){ return b.sold90 - a.sold90; }).slice(0, 8);
  var q = bs.q.trim().toLowerCase(), list = bs.filter === 'nobin' ? noBin : bs.filter === 'empty' ? empty : bs.filter === 'a' ? all.filter(function(r){ return r.abc === 'A'; }) : all;
  if (q) list = list.filter(function(r){ return (r.p.name + ' ' + r.p.sku + ' ' + r.bin).toLowerCase().indexOf(q) >= 0; });
  list = list.slice().sort(function(a, b){ return (a.bin || 'ZZZ').localeCompare(b.bin || 'ZZZ') || String(a.p.sku).localeCompare(String(b.p.sku)); });
  var chip = function(k, label, n){ return '<button type="button" class="' + (bs.filter === k ? 'on' : '') + '" data-wp-bin-filter="' + k + '">' + label + ' <em>' + n + '</em></button>'; };
  return '<div class="wp-page"><button type="button" class="wp-back" data-wp-go="warehouse|Phone Picking">← Phone picking</button>' + head('Bins', 'Where each product lives on the shelf. Pick lists walk the warehouse in bin order. Type a bin and press Enter or Tab to save it.', '') +
    (best.length ? '<section class="wp-tip"><strong>Best sellers: keep these near packing</strong><span>' + best.map(function(r){ return esc(r.p.sku) + (r.bin ? ' (' + esc(r.bin) + ')' : ' (no bin)'); }).join(' · ') + '</span></section>' : '') +
    '<section class="cl-card"><div class="wp-bar"><nav class="wp-chips">' + chip('all', 'In stock, binned or selling', all.length) + chip('nobin', 'In stock, no bin', noBin.length) + chip('empty', 'Bins standing empty', empty.length) + chip('a', 'A items', all.filter(function(r){ return r.abc === 'A'; }).length) + '</nav><input type="search" data-wp-bin-q placeholder="Search product or bin" value="' + esc(bs.q) + '"></div>' +
    (list.length ? '<div class="cl-table-wrap"><table class="cl-table wp-table"><thead><tr><th>Bin</th><th>Product</th><th class="num">On hand</th><th>ABC</th><th class="num">Sold 90 days</th></tr></thead><tbody>' + list.slice(0, 400).map(function(r){
      return '<tr><td><input class="wp-bin-in" data-wp-bin="' + esc(r.p.id) + '" value="' + esc(r.bin) + '" placeholder="e.g. A3-02" maxlength="20" aria-label="Bin for ' + esc(r.p.sku) + '"></td><td><strong>' + esc(r.p.name) + '</strong><small>' + esc(r.p.sku || '') + '</small></td><td class="num">' + r.onHand + '</td><td>' + esc(r.abc) + '</td><td class="num">' + r.sold90 + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="wp-empty">Nothing here.</p>') + '</section></div>';
}
function setBin(id, v){ var p = prod(id); if (!p) return; var b = String(v || '').trim().toUpperCase().slice(0, 20); if (binOf(p) === b) return; if (b) p.bin = b; else delete p.bin; p.updatedAt = new Date().toISOString(); save(); toast2((p.sku || p.name) + (b ? ' is in bin ' + b + '.' : ' has no bin now.')); }

// ---------- batch picking ----------
function batchPick(notes){
  var orders = {}, items = {};
  notes.forEach(function(n){ var lines = (n.lines || []).filter(function(l){ return num(l.qty) > 0; }); if (!lines.length) return;
    var o = orders[n.salesOrderId] || (orders[n.salesOrderId] = { id: n.salesOrderId, notes: [], units: 0, lines: 0 });
    o.notes.push(n.id); lines.forEach(function(l){ o.units += num(l.qty); o.lines++; var p = prod(l.productId) || {}, bin = binFor(l.productId);
      var it = items[l.productId] || (items[l.productId] = { productId: l.productId, sku: p.sku || '', name: p.name || l.productId, bin: bin, qty: 0, to: {} });
      it.qty += num(l.qty); it.to[n.salesOrderId] = num(it.to[n.salesOrderId]) + num(l.qty); }); });
  var ord = Object.keys(orders).map(function(k){ return orders[k]; }).sort(function(a, b){ return (a.units === 1 ? 0 : 1) - (b.units === 1 ? 0 : 1) || a.lines - b.lines || String(a.id).localeCompare(String(b.id)); });
  ord.forEach(function(o, i){ o.tote = i + 1; });
  var tote = {}; ord.forEach(function(o){ tote[o.id] = o.tote; });
  var walk = Object.keys(items).map(function(k){ return items[k]; }).sort(function(a, b){ return String(a.bin || 'ZZZ').localeCompare(String(b.bin || 'ZZZ')) || String(a.sku).localeCompare(String(b.sku)); });
  walk.forEach(function(it){ it.split = Object.keys(it.to).sort(function(a, b){ return tote[a] - tote[b]; }).map(function(id){ return { id: id, tote: tote[id], qty: it.to[id] }; }); });
  return { orders: ord, walk: walk };
}
function batchPickHtml(notes){
  var b = batchPick(notes), co = D().companySettings || {};
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Batch pick list</title><style>body{font:14px/1.4 -apple-system,Segoe UI,Arial,sans-serif;color:#111;margin:28px}h1{font-size:22px;margin:0}h2{font-size:16px;margin:22px 0 6px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #ccc;vertical-align:top}.n{text-align:right}.bin{font-weight:800;font-size:16px}.chk{width:28px;font-size:18px}.to{font-size:13px}</style></head><body>' +
    '<h1>Batch pick list</h1><p>' + esc(co.name || 'Pool Bros') + ' · ' + b.orders.length + ' orders · ' + b.walk.length + ' items · ' + esc(new Date().toLocaleString('en-GB')) + '</p>' +
    '<h2>1. Walk the bins</h2><table><thead><tr><th>Bin</th><th>Code</th><th>Item</th><th class="n">Pick</th><th>Into totes</th><th class="chk"></th></tr></thead><tbody>' +
    b.walk.map(function(it){ return '<tr><td class="bin">' + esc(it.bin || '—') + '</td><td>' + esc(it.sku) + '</td><td>' + esc(it.name) + '</td><td class="n"><b>' + it.qty + '</b></td><td class="to">' + it.split.map(function(s){ return 'Tote ' + s.tote + ' (' + esc(s.id) + ') × ' + s.qty; }).join('<br>') + '</td><td class="chk">☐</td></tr>'; }).join('') + '</tbody></table>' +
    '<h2>2. Orders (single-item orders first)</h2><table><thead><tr><th>Tote</th><th>Order</th><th>Goods-out notes</th><th class="n">Units</th><th class="chk"></th></tr></thead><tbody>' +
    b.orders.map(function(o){ return '<tr><td class="bin">' + o.tote + '</td><td>' + esc(o.id) + '</td><td>' + esc(o.notes.join(', ')) + '</td><td class="n">' + o.units + '</td><td class="chk">☐</td></tr>'; }).join('') + '</tbody></table><script>window.onload=function(){window.print();}<\/script></body></html>';
}
if (global.PoolShedBulkFulfilment) {
  // the order list's "Print pick lists" now prints the batch walk
  global.printBulkPickingList = printBulkPickingList = function(notes){ var open = (notes || []).filter(function(n){ return !n.shipped; }); if (!open.length) { toast2('No unshipped goods-out notes for the pick list.'); return false; }
    var w = global.open('', '_blank'); if (!w) { toast2('Allow pop-ups to print the pick list.'); return false; } w.document.open(); w.document.write(batchPickHtml(open)); w.document.close(); return true; };
}

// ---------- phone picking ----------
var ph = { note: '', ticks: {}, scans: {}, po: '', rx: {}, err: '', ok: '' };
// v1.108 scanning: a code matches a product by barcode, SKU, supplier code (on the product or the supplier's price list)
function norm(c){ return String(c == null ? '' : c).trim().toUpperCase().replace(/\s+/g, ''); }
function codesFor(productId){ var p = prod(productId) || {}, out = [p.barcode, p.sku, p.supplierSku, p.mpn, p.gtin, p.ean];
  (D().supplierProducts || []).forEach(function(o){ if (o && o.productId === productId) out.push(o.supplierSku, o.barcode); });
  return out.map(norm).filter(Boolean); }
function scanRequired(){ var st = D().settings || {}; return !!st.scanToPick; }
function beep(bad){ try { if (global.navigator && navigator.vibrate) navigator.vibrate(bad ? [120, 60, 120] : 40); } catch (_) {} }
function scanPick(code){
  var g = (D().goodsNotes || []).find(function(x){ return x.id === ph.note; }); if (!g) return;
  var c = norm(code); if (!c) return; ph.err = ''; ph.ok = '';
  var lines = g.lines || [], hit = -1, full = -1;
  lines.forEach(function(l, i){ if (hit >= 0 || codesFor(l.productId).indexOf(c) < 0) return; if (num(ph.scans[g.id + '|' + i]) < num(l.qty)) hit = i; else full = i; });
  if (hit < 0) { beep(true); ph.err = full >= 0 ? 'All ' + num(lines[full].qty) + ' of ' + ((prod(lines[full].productId) || {}).sku || code) + ' already scanned.' : code + ' is not on ' + g.id + '. Check the item.'; return; }
  var k = g.id + '|' + hit; ph.scans[k] = num(ph.scans[k]) + 1; if (ph.scans[k] >= num(lines[hit].qty)) ph.ticks[k] = true;
  beep(false); ph.ok = ((prod(lines[hit].productId) || {}).sku || code) + ' ' + ph.scans[k] + ' of ' + num(lines[hit].qty);
}
function scanReceive(code){
  var po = (D().purchaseOrders || []).find(function(x){ return x.id === ph.po; }); if (!po) return;
  var c = norm(code); if (!c) return; ph.err = ''; ph.ok = '';
  var lines = (po.lines || []).map(function(l, i){ return { l: l, i: i, left: num(l.qty) - num(l.received) }; }).filter(function(x){ return x.left > 0 && !x.l.nonStockPurchase && codesFor(x.l.productId).indexOf(c) >= 0; });
  if (!lines.length) { beep(true); ph.err = code + ' is not due on ' + po.id + '.'; return; }
  var x = lines.find(function(y){ return num(ph.rx[po.id + '|' + y.i]) < y.left; }) || lines[0], k = po.id + '|' + x.i;
  ph.rx[k] = num(ph.rx[k]) + 1; beep(ph.rx[k] > x.left); ph.ok = ((prod(x.l.productId) || {}).sku || code) + ' ' + ph.rx[k] + ' of ' + x.left + (ph.rx[k] > x.left ? ' (more than ordered)' : '');
}
function scanBox(){ return '<div class="wp-scanbox"><input class="wp-scan" data-wp-scan placeholder="Scan or type a barcode / code, then Enter" autocomplete="off" aria-label="Scan">' + (global.BarcodeDetector ? '<button type="button" class="secondary" data-wp-camera>Camera</button>' : '') + '</div>' +
  (ph.err ? '<p class="wp-scan-msg bad" role="alert">' + esc(ph.err) + '</p>' : ph.ok ? '<p class="wp-scan-msg good" role="status">✓ ' + esc(ph.ok) + '</p>' : ''); }
function receivePhone(){
  var po = (D().purchaseOrders || []).find(function(x){ return x.id === ph.po; }); if (!po) { ph.po = ''; return phonePage(); }
  var lines = (po.lines || []).map(function(l, i){ return { l: l, i: i, left: num(l.qty) - num(l.received), got: num(ph.rx[po.id + '|' + i]) }; }).filter(function(x){ return x.left > 0 && !x.l.nonStockPurchase; });
  return '<div class="wp-phone"><button type="button" class="wp-back" data-wp-phone-back>← All</button><h2>Receive ' + esc(po.id) + '</h2><p>' + esc(po.supplier || '') + ' · scan each item as you unpack it.</p>' + scanBox() +
    '<ol class="wp-pick">' + lines.map(function(x){ var p = prod(x.l.productId) || {}; return '<li><div class="wp-rx ' + (x.got >= x.left ? 'on' : x.got ? 'part' : '') + '"><span class="wp-binbig">' + x.got + '/' + x.left + '</span><span class="wp-what"><b>' + esc(p.name || x.l.customProductName || x.l.productId) + '</b><small>' + esc(p.sku || '') + '</small></span><span class="wp-acts"><button type="button" class="secondary" data-wp-rx-minus="' + esc(po.id) + '|' + x.i + '" aria-label="One less">−</button></span></div></li>'; }).join('') + '</ol>' +
    '<div class="wp-big"><button type="button" data-wp-rx-book="' + esc(po.id) + '">Check and book in</button></div><p class="wp-hint">Opens the delivery on the PO with these counts filled in; anything damaged is marked there.</p></div>';
}
function openNotes(){ return (D().goodsNotes || []).filter(function(g){ return g && !g.shipped && !g.cancelled && String(g.status || '') !== 'Cancelled'; }).sort(function(a, b){ return (a.packed ? 1 : 0) - (b.packed ? 1 : 0) || (a.picked ? 1 : 0) - (b.picked ? 1 : 0) || String(a.id).localeCompare(String(b.id)); }); }
function custName(orderId){ var o = (D().salesOrders || []).find(function(x){ return x.id === orderId; }); var c = o && (D().customers || []).find(function(x){ return x.id === o.customerId; }); return c ? c.name : ''; }
function stage(g){ return g.packed ? 'Packed' : g.picked ? 'Picked' : g.printed ? 'Printed' : 'To pick'; }
function phonePage(){
  if (ph.po) return receivePhone();
  var notes = openNotes(), g = ph.note && notes.find(function(x){ return x.id === ph.note; });
  if (g) {
    var lines = (g.lines || []).map(function(l, i){ var p = prod(l.productId) || {}; return { i: i, l: l, p: p, bin: binFor(l.productId) }; }).sort(function(a, b){ return String(a.bin || 'ZZZ').localeCompare(String(b.bin || 'ZZZ')); });
    var done = lines.filter(function(x){ return ph.ticks[g.id + '|' + x.i] || g.picked; }).length;
    var req = scanRequired();
    return '<div class="wp-phone">' + '<button type="button" class="wp-back" data-wp-phone-back>← All notes</button><h2>' + esc(g.id) + '</h2><p>' + esc(g.salesOrderId + ' · ' + custName(g.salesOrderId)) + ' · ' + stage(g) + (req ? ' · scan each item' : '') + '</p>' + (g.picked ? '' : scanBox()) +
      '<ol class="wp-pick">' + lines.map(function(x){ var on = !!(ph.ticks[g.id + '|' + x.i] || g.picked); return '<li><button type="button" class="' + (on ? 'on' : '') + '" data-wp-tick="' + esc(g.id) + '|' + x.i + '"' + (g.picked || req ? ' disabled' : '') + '><span class="wp-binbig">' + esc(x.bin || '—') + '</span><span class="wp-what"><b>' + esc(x.p.name || x.l.productId) + '</b><small>' + esc(x.p.sku || '') + '</small></span><span class="wp-qty">' + (ph.scans[g.id + '|' + x.i] && !g.picked ? num(ph.scans[g.id + '|' + x.i]) + '/' : '× ') + num(x.l.qty) + '</span><span class="wp-tickmark">' + (on ? '✓' : '') + '</span></button></li>'; }).join('') + '</ol>' +
      '<div class="wp-big">' + (!g.picked ? '<button type="button" data-wp-picked="' + esc(g.id) + '"' + (done < lines.length ? ' disabled' : '') + '>Mark picked (' + done + ' of ' + lines.length + ')</button>' : !g.packed ? '<button type="button" data-wp-packed="' + esc(g.id) + '">Mark packed</button>' : '<p class="wp-done">Packed. Ship it from Dispatch or the order.</p>') + '</div></div>';
  }
  var pos = (D().purchaseOrders || []).filter(function(po){ return po && /Sent|Confirmed|Part/i.test(String(po.status || '')) && !po.dropShip && (po.lines || []).some(function(l){ return num(l.qty) - num(l.received) > 0 && !l.nonStockPurchase; }); });
  return '<div class="wp-phone"><h2>Phone picking</h2><p>Tap a goods-out note to pick it. Items are listed in bin order. <button type="button" class="link" data-wp-go="warehouse|Bins">Set up bins</button></p>' +
    (notes.length ? '<ul class="wp-cards">' + notes.map(function(n){ return '<li><button type="button" data-wp-note="' + esc(n.id) + '"><b>' + esc(n.id) + '</b><span>' + esc(n.salesOrderId + ' · ' + custName(n.salesOrderId)) + '</span><em class="wp-st-' + stage(n).replace(/\s/g, '').toLowerCase() + '">' + stage(n) + '</em><small>' + (n.lines || []).reduce(function(t, l){ return t + num(l.qty); }, 0) + ' item(s)</small></button></li>'; }).join('') + '</ul>' : '<p class="wp-empty">Nothing to pick.</p>') +
    '<label class="wp-req"><input type="checkbox" data-wp-scan-req' + (scanRequired() ? ' checked' : '') + '> Only scanned items can be picked (no tapping)</label>' + '<h3>Deliveries due in</h3>' + (pos.length ? '<ul class="wp-cards">' + pos.map(function(po){ return '<li><button type="button" data-wp-rx="' + esc(po.id) + '"><b>' + esc(po.id) + '</b><span>' + esc(po.supplier || '') + '</span><small>' + (po.lines || []).reduce(function(t, l){ return t + Math.max(0, num(l.qty) - num(l.received)); }, 0) + ' to come · scan to receive</small></button></li>'; }).join('') + '</ul>' : '<p class="wp-empty">No deliveries due.</p>') + '</div>';
}

function onScan(v){ if (ph.po) scanReceive(v); else if (ph.note) scanPick(v); else return; redraw(); setTimeout(function(){ var i = document.querySelector('[data-wp-scan]'); if (i) i.focus(); }, 30); }
function bookScanned(poId){
  var po = (D().purchaseOrders || []).find(function(x){ return x.id === poId; }), R = global.PoolShedReceive; if (!po || !R || !R.state) return;
  if (typeof global.ensurePurchaseOrderLineIds === 'function') global.ensurePurchaseOrderLineIds(po);
  var any = false; R.state.open = po.id; R.state.rows = {};
  (po.lines || []).forEach(function(l, i){ var left = num(l.qty) - num(l.received); if (left <= 0 || l.nonStockPurchase) return; var got = num(ph.rx[po.id + '|' + i]); if (got) any = true; R.state.rows[po.id + '|' + (l.receiptLineId || l.productId)] = { arrived: got, damaged: 0, wrong: false }; });
  if (!any) { R.state.open = ''; R.state.rows = {}; return toast2('Scan at least one item first.'); }
  try { active = 'purchase'; selectedPurchaseOrderId = po.id; purchaseOrderView = 'detail'; activeSubPage.purchase = 'Purchase Orders'; } catch (_) {}
  ph.po = ''; ph.rx = {}; redraw(); toast2('Check the counts on ' + po.id + ', then confirm the delivery.');
}
var cam = null;
function camera(){
  if (!global.BarcodeDetector || !navigator.mediaDevices) return toast2('This browser cannot read barcodes with the camera; use a scanner or type the code.');
  var det; try { det = new global.BarcodeDetector(); } catch (_) { return toast2('The camera barcode reader is not available here.'); }
  var box = document.createElement('div'); box.className = 'wp-cam'; box.innerHTML = '<video playsinline muted></video><button type="button" class="secondary" data-wp-cam-close>Done</button><p class="wp-cam-msg">Point the camera at a barcode</p>'; document.body.appendChild(box);
  var video = box.querySelector('video'), last = '', lastAt = 0, stop = function(){ if (cam && cam.stream) cam.stream.getTracks().forEach(function(t){ t.stop(); }); if (cam) clearInterval(cam.timer); cam = null; box.remove(); };
  box.querySelector('[data-wp-cam-close]').onclick = stop;
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function(stream){ cam = { stream: stream }; video.srcObject = stream; video.play();
    cam.timer = setInterval(function(){ det.detect(video).then(function(codes){ if (!codes.length) return; var v = codes[0].rawValue, now = Date.now(); if (v === last && now - lastAt < 1500) return; last = v; lastAt = now; onScan(v); var m = box.querySelector('.wp-cam-msg'); if (m) m.textContent = ph.err || ('✓ ' + ph.ok); }).catch(function(){}); }, 300); })
    .catch(function(){ stop(); toast2('Camera not allowed. Use a scanner or type the code.'); });
}

// ---------- rolling counts ----------
function rcSettings(){ var d = D(); d.settings = d.settings && typeof d.settings === 'object' ? d.settings : {}; d.settings.rollingCount = d.settings.rollingCount || { perWeek: 10, lastReminder: '' }; return d.settings.rollingCount; }
function counted(p){ return String(p.lastCountedAt || '').slice(0, 10); }
function dueToCount(n){
  var cut = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10), rank = { A: 0, B: 1, C: 2 };
  return insights().filter(function(x){ return !custom(x.p) && (x.onHand > 0 || binOf(x.p)); }).filter(function(x){ return !counted(x.p) || counted(x.p) < cut; })
    .sort(function(a, b){ return (rank[a.abc] == null ? 3 : rank[a.abc]) - (rank[b.abc] == null ? 3 : rank[b.abc]) || String(counted(a.p) || '0').localeCompare(String(counted(b.p) || '0')) || b.stockValue - a.stockValue; }).slice(0, n || rcSettings().perWeek);
}
function shelfRows(productId){ return (D().stock || []).filter(function(r){ return r && r.productId === productId && shelfLoc(locs().find(function(l){ return l.id === r.locationId; }) || { type: '' }); }); }
function expected(productId){ return shelfRows(productId).reduce(function(t, r){ return t + num(r.qty); }, 0); }
function postCount(entries){
  var ref = 'CC-' + today(), out = { counted: 0, changed: 0, value: 0, lines: [] };
  entries.forEach(function(e){ var p = prod(e.productId); if (!p || e.qty == null || e.qty === '' || !isFinite(Number(e.qty))) return; var want = Math.max(0, Math.floor(num(e.qty))), have = expected(p.id), diff = want - have;
    out.counted++; p.lastCountedAt = new Date().toISOString(); p.lastCountedBy = me();
    if (diff) { var rows = shelfRows(p.id).sort(function(a, b){ return num(b.qty) - num(a.qty); }), loc = rows[0] ? rows[0].locationId : (locs().find(shelfLoc) || {}).id;
      if (!loc) return;
      if (typeof addStock === 'function') addStock(p.id, loc, diff, 0); else { var r = rows[0]; if (r) r.qty = num(r.qty) + diff; }
      if (typeof addMovement === 'function') addMovement('Cycle count', p.id, diff, diff < 0 ? loc : 'Count gain', diff < 0 ? 'Count loss' : loc, ref, me(), 'Rolling count: system ' + have + ', counted ' + want);
      out.changed++; out.value += diff * num(p.avgCost != null ? p.avgCost : p.cost); out.lines.push({ productId: p.id, sku: p.sku, from: have, to: want, diff: diff }); } });
  var d = D(); d.cycleCountLog = Array.isArray(d.cycleCountLog) ? d.cycleCountLog : []; d.cycleCountLog.unshift({ ref: ref, at: new Date().toISOString(), by: me(), counted: out.counted, changed: out.lines });
  if (d.cycleCountLog.length > 200) d.cycleCountLog.length = 200;
  return out;
}
function countCard(){
  var list = dueToCount(), s = rcSettings(), last = (D().cycleCountLog || [])[0];
  return '<section class="wp-count"><header><div><h3>This week’s rolling count</h3><p>' + s.perWeek + ' items a week, A items first, then those not counted for longest. Count what is on the shelf (not in Quarantine or vans). Differences post as stock movements.' + (last ? ' Last count ' + esc(String(last.at).slice(0, 10)) + ' by ' + esc(last.by) + ': ' + last.counted + ' counted, ' + last.changed.length + ' changed.' : '') + '</p></div><label>Items a week <input type="number" min="1" max="100" step="1" data-wp-rc-per value="' + s.perWeek + '"></label></header>' +
    (list.length ? '<div class="cl-table-wrap"><table class="cl-table wp-table"><thead><tr><th>Product</th><th>Bin</th><th>ABC</th><th>Last counted</th><th class="num">System</th><th class="num">Counted</th></tr></thead><tbody>' + list.map(function(x){
      return '<tr><td><strong>' + esc(x.p.name) + '</strong><small>' + esc(x.p.sku || '') + '</small></td><td>' + esc(binOf(x.p) || '—') + '</td><td>' + esc(x.abc) + '</td><td>' + esc(counted(x.p) || 'Never') + '</td><td class="num">' + expected(x.p.id) + '</td><td class="num"><input type="number" min="0" step="1" class="wp-count-in" data-wp-count="' + esc(x.p.id) + '" aria-label="Counted ' + esc(x.p.sku) + '"></td></tr>'; }).join('') + '</tbody></table></div><div class="wp-count-foot"><button type="button" data-wp-count-post>Post count</button></div>' : '<p class="wp-empty">' + (insights().some(function(x){ return !custom(x.p) && x.onHand > 0; }) ? 'Everything in stock has been counted in the last 4 weeks.' : 'No catalogue products are in stock on the shelves yet, so there is nothing to count.') + '</p>') + '</section>';
}
function remindCount(){
  var s = rcSettings(), d = new Date(), monday = new Date(d.getTime() - ((d.getDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
  if (s.lastReminder === monday) return; var n = dueToCount().length; if (!n) return;
  var nc = global.PoolShedNotificationsCommand; if (!nc || !nc.create) return;
  nc.create({ category: 'Stock/Warehouse', title: 'Rolling count: ' + n + ' item' + (n === 1 ? '' : 's') + ' to count this week', message: 'Stock › Counts lists them, A items first.', dedupeKey: 'rolling-count:' + monday, severity: 'info' });
  s.lastReminder = monday; save();
}

// ---------- forecast ----------
var fc = { weeks: 8, q: '' };
function forecast(weeks){
  weeks = weeks || fc.weeks; var now = Date.now(), from = now - 365 * 864e5, to = from + weeks * 7 * 864e5, list = insights(), lastYear = {}, oldest = now;
  (D().salesOrders || []).forEach(function(o){ if (!o || o.status === 'Cancelled') return; var t = Date.parse(String(o.created || o.date || '').slice(0, 10) + 'T12:00:00Z'); if (!isFinite(t)) return; if (t < oldest) oldest = t;
    if (t >= from && t < to) (o.lines || []).forEach(function(l){ lastYear[l.productId] = num(lastYear[l.productId]) + num(l.qty); }); });
  var history = oldest <= from;
  return list.map(function(x){ var ly = num(lastYear[x.p.id]), recent = x.rate * weeks * 7, need = history ? ly : recent, basis = history ? 'Last year' : 'Recent rate';
    var cover = x.available + x.incoming, buy = Math.max(0, Math.ceil(need - cover)), lead = num(x.p.leadTimeDays) || 7, rate = need / (weeks * 7);
    var runOut = rate > 0 ? Math.floor(cover / rate) : null, orderBy = runOut == null ? '' : new Date(now + Math.max(0, runOut - lead) * 864e5).toISOString().slice(0, 10);
    return { p: x.p, need: Math.round(need), basis: basis, cover: cover, buy: buy, orderBy: orderBy, runOut: runOut, lead: lead }; })
    .filter(function(r){ return r.need > 0; }).sort(function(a, b){ return (b.buy > 0) - (a.buy > 0) || String(a.orderBy || '9').localeCompare(String(b.orderBy || '9')) || b.need - a.need; });
}
function forecastPage(){
  var rows = forecast(), history = rows.some(function(r){ return r.basis === 'Last year'; }), q = fc.q.trim().toLowerCase();
  if (q) rows = rows.filter(function(r){ return (r.p.name + ' ' + r.p.sku).toLowerCase().indexOf(q) >= 0; });
  var toBuy = rows.filter(function(r){ return r.buy > 0; });
  return '<div class="wp-page"><button type="button" class="wp-back" data-wp-go="products|Stock Insights">← Insights</button>' + head('Forecast', (history ? 'What sold in the same ' + fc.weeks + ' weeks last year' : 'Not a full year of sales yet, so this uses the last 90 days’ rate') + ', against what is free and on order, to suggest how much to buy and the date to order by (allowing each product’s lead time). ' + toBuy.length + ' product' + (toBuy.length === 1 ? '' : 's') + ' to buy.', '<button type="button" class="secondary" data-wp-fc-export>Export CSV</button>') +
    '<section class="cl-card"><div class="wp-bar"><label class="wp-weeks">Look ahead <select data-wp-fc-weeks>' + [4, 8, 12, 16, 26].map(function(w){ return '<option value="' + w + '"' + (w === fc.weeks ? ' selected' : '') + '>' + w + ' weeks</option>'; }).join('') + '</select></label><input type="search" data-wp-fc-q placeholder="Search products" value="' + esc(fc.q) + '"></div>' +
    (rows.length ? '<div class="cl-table-wrap"><table class="cl-table wp-table"><thead><tr><th>Product</th><th class="num">Expected sales</th><th>Based on</th><th class="num">Free + on order</th><th class="num">Suggest buying</th><th>Order by</th></tr></thead><tbody>' + rows.slice(0, 300).map(function(r){
      return '<tr><td><strong>' + esc(r.p.name) + '</strong><small>' + esc(r.p.sku || '') + '</small></td><td class="num">' + r.need + '</td><td>' + r.basis + '</td><td class="num">' + r.cover + '</td><td class="num">' + (r.buy ? '<b>' + r.buy + '</b>' : '—') + '</td><td>' + (r.buy ? esc(r.orderBy) + (r.orderBy <= today() ? ' <b class="wp-late">now</b>' : '') : '—') + '<small>' + r.lead + '-day lead</small></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="wp-empty">No sales to forecast from yet.</p>') + '</section></div>';
}

// ---------- transfers in transit ----------
function transfers(){ var d = D(); if (!Array.isArray(d.stockTransfers)) d.stockTransfers = []; return d.stockTransfers; }
function free(productId, locationId){ var r = (D().stock || []).find(function(x){ return x.productId === productId && x.locationId === locationId; }); return r ? Math.max(0, num(r.qty) - num(r.allocated)) : 0; }
function nextTransferId(){ var n = transfers().reduce(function(m, t){ var k = Number(String(t.id).replace(/\D/g, '')); return k > m ? k : m; }, 0); return 'TR-' + String(n + 1).padStart(4, '0'); }
function dispatch(from, to, lines, noteText){
  if (!from || !to || from === to) return { ok: false, reason: 'Choose two different locations.' };
  var bad = lines.filter(function(l){ return num(l.qty) > free(l.productId, from); });
  if (bad.length) return { ok: false, reason: (prod(bad[0].productId) || {}).sku + ': only ' + free(bad[0].productId, from) + ' free at ' + locName(from) + '.' };
  var t = { id: nextTransferId(), from: from, to: to, status: 'In transit', dispatchedAt: new Date().toISOString(), dispatchedBy: me(), note: noteText || '', lines: lines.map(function(l){ return { productId: l.productId, qty: Math.floor(num(l.qty)), received: 0 }; }) };
  t.lines.forEach(function(l){ if (typeof addStock === 'function') addStock(l.productId, from, -l.qty, 0); if (typeof addMovement === 'function') addMovement('Transfer out', l.productId, l.qty, from, 'In transit', t.id, me(), 'To ' + locName(to)); });
  transfers().unshift(t); return { ok: true, transfer: t };
}
function receiveTransfer(t, got){
  t.lines.forEach(function(l, i){ var q = Math.min(num(l.qty) - num(l.received), Math.max(0, Math.floor(num(got && got[i] != null ? got[i] : num(l.qty) - num(l.received))))); if (!q) return;
    l.received = num(l.received) + q; if (typeof addStock === 'function') addStock(l.productId, t.to, q, 0); if (typeof addMovement === 'function') addMovement('Transfer in', l.productId, q, 'In transit', t.to, t.id, me(), 'From ' + locName(t.from)); });
  var short = t.lines.some(function(l){ return num(l.received) < num(l.qty); });
  t.status = short ? 'Part received' : 'Received'; t.receivedAt = new Date().toISOString(); t.receivedBy = me(); return t;
}
function transferCard(){
  var open = transfers().filter(function(t){ return t.status !== 'Received' && t.status !== 'Closed'; }), done = transfers().filter(function(t){ return t.status === 'Received' || t.status === 'Closed'; }).slice(0, 5);
  var units = open.reduce(function(n, t){ return n + t.lines.reduce(function(m, l){ return m + num(l.qty) - num(l.received); }, 0); }, 0);
  var row = function(t){ return '<tr><td><strong>' + esc(t.id) + '</strong><small>' + esc(String(t.dispatchedAt).slice(0, 10) + ' · ' + t.dispatchedBy) + '</small></td><td>' + esc(locName(t.from)) + ' → ' + esc(locName(t.to)) + '</td><td>' + t.lines.map(function(l){ var p = prod(l.productId) || {}; return esc(p.sku || l.productId) + ' × ' + l.qty + (l.received ? ' (' + l.received + ' in)' : ''); }).join('<br>') + '</td><td>' + esc(t.status) + '</td><td class="num">' + (t.status === 'Received' ? '' : '<span class="wp-acts"><button type="button" data-wp-tr-receive="' + esc(t.id) + '">Receive</button></span>') + '</td></tr>'; };
  return '<section class="wp-count"><header><div><h3>Transfers in transit</h3><p>Send stock in two steps: Dispatch takes it off the shelf it leaves, Receive puts it on the shelf it arrives at. ' + (units ? units + ' unit(s) on the road now.' : 'Nothing on the road.') + '</p></div><span class="wp-acts"><button type="button" data-wp-tr-new>New transfer</button></span></header>' +
    (open.length || done.length ? '<div class="cl-table-wrap"><table class="cl-table wp-table"><thead><tr><th>Transfer</th><th>From → to</th><th>Items</th><th>Status</th><th></th></tr></thead><tbody>' + open.concat(done).map(row).join('') + '</tbody></table></div>' : '') + '</section>';
}
function newTransfer(){
  var L = locs(), opts = L.map(function(l){ return [l.id, l.name]; });
  var stocked = insights().filter(function(x){ return x.onHand > 0; }).map(function(x){ return x.p; });
  ask({ title: 'New transfer', message: 'Dispatch now; receive it when it arrives.', confirmLabel: 'Dispatch', fields: [{ name: 'from', label: 'From', type: 'select', required: true, value: (L.find(shelfLoc) || {}).id || '', options: opts }, { name: 'to', label: 'To', type: 'select', required: true, value: '', options: [['', 'Choose…']].concat(opts) },
    { name: 'lines', label: 'Items: one per line, code then quantity (e.g. PB-CPC-1 4)', type: 'textarea', required: true, rows: 5, placeholder: stocked.slice(0, 2).map(function(p){ return p.sku + ' 1'; }).join('\n') }, { name: 'note', label: 'Note (van, driver, reason)' }] }).then(function(v){
    if (!v) return; var bySku = {}; (D().products || []).forEach(function(p){ if (p && p.sku) bySku[String(p.sku).toUpperCase()] = p; });
    var lines = [], unknown = [];
    String(v.lines || '').split(/\n+/).forEach(function(row){ var m = row.trim().match(/^(\S+)[\s,;\t]+(\d+)/); if (!m) { if (row.trim()) unknown.push(row.trim()); return; } var p = bySku[m[1].toUpperCase()]; if (!p) unknown.push(m[1]); else lines.push({ productId: p.id, qty: Number(m[2]) }); });
    if (unknown.length) return toast2('Not found: ' + unknown.slice(0, 3).join(', ') + '. Use the product code and a quantity on each line.');
    if (!lines.length) return toast2('Add at least one item.');
    var r = dispatch(v.from, v.to, lines, v.note); if (!r.ok) return toast2(r.reason);
    save(); toast2(r.transfer.id + ' dispatched: ' + lines.length + ' item(s) on the road to ' + locName(v.to) + '.'); redraw();
  });
}

// ---------- landed costs on the PO ----------
function landedCard(po){
  var C = global.PoolShedStockCost; if (!C || !po || !(po.lines || []).length) return '';
  var stock = po.lines.filter(function(l){ return !(l.nonStockPurchase || l.lineType === 'custom-purchase'); }); if (!stock.length) return '';
  var charges = po.lines.filter(C.isCharge), total = charges.reduce(function(t, l){ return t + num(l.qty) * num(l.unitCost); }, 0), draft = /Draft|Approved|Sent|Confirmed|Part/i.test(String(po.status || ''));
  return '<section class="wp-landed"><header><div><h3>Landed cost</h3><p>' + (charges.length ? 'Freight and duty of ' + money(total) + ' (' + charges.map(function(l){ return esc(l.customProductName || 'Charge'); }).join(', ') + ') spread by value. Average cost uses the landed cost when stock is received.' : 'No freight or duty on this PO yet. Add it so product costs and margins include it.') + '</p></div>' + (draft ? '<span class="wp-acts"><button type="button" data-wp-landed-add="' + esc(po.id) + '">Add freight or duty</button></span>' : '') + '</header>' +
    (charges.length ? '<div class="cl-table-wrap"><table class="cl-table wp-table"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit cost</th><th class="num">Landed</th></tr></thead><tbody>' + stock.map(function(l){ var c = C.landedUnit(po, l), p = prod(l.productId) || {}; return '<tr><td><strong>' + esc(p.name || l.customProductName || l.productId) + '</strong><small>' + esc(p.sku || '') + '</small></td><td class="num">' + num(l.qty) + '</td><td class="num">' + money(c.unit) + '</td><td class="num"><b>' + money(c.landed) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' : '') + '</section>';
}
function addCharge(poId){
  ask({ title: 'Add freight or duty to ' + poId, message: 'It is added as a charge line on the PO and spread across the stock lines by value.', confirmLabel: 'Add', fields: [{ name: 'kind', label: 'What', type: 'choice', value: 'Freight', options: [['Freight', 'Freight / carriage'], ['Import duty', 'Import duty'], ['Customs', 'Customs / clearance'], ['Pallet charge', 'Pallet charge']] }, { name: 'amount', label: 'Amount (£, net)', type: 'number', required: true, step: '0.01' }, { name: 'ref', label: 'Invoice or reference' }] }).then(function(v){
    if (!v) return; var amt = num(v.amount); if (!(amt > 0)) return toast2('Enter an amount.');
    if (typeof global.purchaseAddCustomPoLine !== 'function') return toast2('Could not add the charge here. Add a custom line named “' + v.kind + '” on the PO.');
    var r = global.purchaseAddCustomPoLine(poId, { name: v.kind, description: v.ref || '', qty: 1, unitCost: amt, purchaseCategory: 'Freight', supplierSku: v.ref || '' });
    if (r && r.ok === false) return toast2(r.error || 'Could not add the charge.');
    save(); toast2(v.kind + ' ' + money(amt) + ' added to ' + poId + '.'); redraw();
  });
}
if (typeof global.purchaseOrderDetailPage === 'function') {
  var basePo = global.purchaseOrderDetailPage;
  global.purchaseOrderDetailPage = purchaseOrderDetailPage = function(po){
    var html = basePo.apply(this, arguments);
    try { var card = landedCard(po); if (card) { var k = '<main class="po-command-body">', i = html.indexOf(k); html = i >= 0 ? html.slice(0, i) + card + html.slice(i) : html + card; } } catch (e) { console.warn('Landed cost card skipped', e); }
    return html;
  };
}

// ---------- pages ----------
function wrapRender(name, tab, pages){
  if (typeof global[name] !== 'function') return;
  var base = global[name];
  global[name] = function(){
    try { var s = sub(tab); if (pages[s]) { var el = document.getElementById('screen-' + tab), html = pages[s](); if (el) el.innerHTML = html; return html; } } catch (e) { console.warn(name + ' page fell back', e); }
    return base.apply(this, arguments);
  };
  try { if (name === 'renderWarehouse') renderWarehouse = global[name]; if (name === 'renderProducts') renderProducts = global[name]; } catch (_) {}
}
wrapRender('renderWarehouse', 'warehouse', { 'Bins': binsPage, 'Phone Picking': phonePage });
// the warehouse menu only opens pages it knows (others go to Work Queue), so the two new pages open directly
if (typeof openSidebarSubGroup === 'function') { var baseOpen = openSidebarSubGroup; openSidebarSubGroup = function(tabId, subgroup){ if (tabId === 'warehouse' && (subgroup === 'Bins' || subgroup === 'Phone Picking')) { try { active = 'warehouse'; activeSubPage.warehouse = subgroup; } catch (_) {} if (typeof global.render === 'function') global.render(); return; } return baseOpen.apply(this, arguments); }; global.openSidebarSubGroup = openSidebarSubGroup; }
// the warehouse menu only opens pages it knows, so the two new pages are added to its list
if (typeof sidebarSubGroups === 'function') { var baseSubs = sidebarSubGroups; sidebarSubGroups = function(tabId){ var g = baseSubs.apply(this, arguments); if (tabId === 'warehouse' && Array.isArray(g)) { g = g.slice(); ['Phone Picking', 'Bins'].forEach(function(x){ if (g.indexOf(x) < 0) g.push(x); }); } return g; }; global.sidebarSubGroups = sidebarSubGroups; }
wrapRender('renderProducts', 'products', { 'Forecast': forecastPage });
// Forecast lives beside the Insights tabs (the Stock menu holds 7 pages at most)
if (typeof global.renderProducts === 'function') { var baseProducts = global.renderProducts; global.renderProducts = renderProducts = function(){ var out = baseProducts.apply(this, arguments);
  try { if (sub('products') === 'Stock Insights') { var nav = document.querySelector('#screen-products .ins-tabs, #screen-products [data-ins-tab]'); nav = nav && (nav.matches('[data-ins-tab]') ? nav.parentElement : nav); if (nav && !nav.querySelector('[data-wp-go]')) { var b = document.createElement('button'); b.type = 'button'; b.dataset.wpGo = 'products|Forecast'; b.textContent = 'Forecast'; nav.appendChild(b); } } } catch (_) {}
  return out; }; }
// Counts and Transfers keep their pages; the rolling count and transfers in transit go on top
// installed once every page script has loaded: the stock pages' own script loads after this one and replaces renderLocations
function wrapLocations(){
  if (typeof global.renderLocations !== 'function' || global.renderLocations._wp) return;
  var baseLoc = global.renderLocations;
  global.renderLocations = renderLocations = function(){
    var out = baseLoc.apply(this, arguments);
    try { var s = sub('locations'), el = document.getElementById('screen-locations'); if (el && (s === 'Cycle Counts' || s === 'Transfers & Top-Ups')) { var box = document.createElement('div'); box.innerHTML = s === 'Cycle Counts' ? countCard() : transferCard();
      var host = el.children.length === 1 ? el.firstElementChild : el, at = host.children.length > 1 ? host.children[1] : null; host.insertBefore(box.firstChild, at); } } catch (e) { console.warn('Stock card skipped', e); }   // just under the page heading
    return out;
  };
  global.renderLocations._wp = true;
  try { renderLocations = global.renderLocations; } catch (_) {}
}
if (typeof document !== 'undefined') { if (document.readyState === 'complete') wrapLocations(); else document.addEventListener('DOMContentLoaded', wrapLocations); }   // deferred scripts run while the page is still 'interactive'
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-wp-rx],[data-wp-rx-minus],[data-wp-rx-book],[data-wp-camera],[data-wp-go],[data-wp-bin-filter],[data-wp-note],[data-wp-phone-back],[data-wp-tick],[data-wp-picked],[data-wp-packed],[data-wp-receive],[data-wp-count-post],[data-wp-fc-export],[data-wp-tr-new],[data-wp-tr-receive],[data-wp-landed-add]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); var d = t.dataset;
    if (d.wpGo) { var g2 = d.wpGo.split('|'); if (global.PoolShedFrame && global.PoolShedFrame.openPage) global.PoolShedFrame.openPage(g2[0], g2[1]); return; }
    if (d.wpBinFilter) { bs.filter = d.wpBinFilter; return redraw(); }
    if (d.wpNote) { ph.note = d.wpNote; return redraw(); }
    if (t.hasAttribute('data-wp-phone-back')) { ph.note = ''; ph.po = ''; ph.err = ''; ph.ok = ''; return redraw(); }
    if (d.wpRx) { ph.po = d.wpRx; ph.note = ''; ph.err = ''; ph.ok = ''; return redraw(); }
    if (d.wpRxMinus) { var mk = d.wpRxMinus; ph.rx[mk] = Math.max(0, num(ph.rx[mk]) - 1); return redraw(); }
    if (d.wpRxBook) { bookScanned(d.wpRxBook); return; }
    if (t.hasAttribute('data-wp-camera')) { camera(); return; }
    if (d.wpTick) { if (scanRequired()) return toast2('Scan the item to pick it.'); ph.ticks[d.wpTick] = !ph.ticks[d.wpTick]; return redraw(); }
    if (d.wpPicked || d.wpPacked) { var g = (D().goodsNotes || []).find(function(x){ return x.id === (d.wpPicked || d.wpPacked); }); if (!g) return;
      var ok; try { if (d.wpPicked) ok = typeof markGoodsNotePicked === 'function' ? markGoodsNotePicked(g, true, true) : (g.picked = true); else ok = typeof markGoodsNotePacked === 'function' ? markGoodsNotePacked(g, true) : (g.packed = true); } catch (err) { return toast2(err.message || String(err)); }
      if (ok === false) return toast2(d.wpPicked ? g.id + ' cannot be marked picked: every line needs its stock reserved on the order (or the note is on hold).' : g.id + ' cannot be packed until every line is picked.');
      save(); toast2(g.id + (d.wpPicked ? ' picked.' : ' packed.')); return redraw(); }
    if (d.wpReceive) { try { selectedGoodsInPoId = d.wpReceive; activeSubPage.warehouse = 'Inbound'; active = 'warehouse'; } catch (_) {} return redraw(); }
    if (t.hasAttribute('data-wp-count-post')) { var entries = Array.prototype.slice.call(document.querySelectorAll('[data-wp-count]')).filter(function(i){ return i.value !== ''; }).map(function(i){ return { productId: i.dataset.wpCount, qty: i.value }; });
      if (!entries.length) return toast2('Enter the counted quantities first.');
      var preview = entries.map(function(x){ var p = prod(x.productId) || {}, have = expected(x.productId), diff = Math.floor(num(x.qty)) - have; return diff ? (p.sku || x.productId) + ': ' + have + ' → ' + Math.floor(num(x.qty)) : ''; }).filter(Boolean);
      var go = function(yes){ if (!yes) return; var r = postCount(entries); save(); toast2(r.counted + ' counted, ' + r.changed + ' adjusted' + (r.changed ? ' (' + (r.value >= 0 ? '+' : '−') + money(Math.abs(r.value)) + ')' : '') + '.'); redraw(); };
      return global.PoolShedDialog ? global.PoolShedDialog.confirm({ title: 'Post this count?', message: entries.length + ' counted. ' + (preview.length ? 'Stock changes: ' + preview.join(' · ') : 'No differences.'), confirmLabel: 'Post count' }).then(go) : go(true); }
    if (t.hasAttribute('data-wp-fc-export')) { var rows = forecast(), q = function(v){ v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var csv = [['Product', 'Code', 'Expected sales', 'Based on', 'Free + on order', 'Suggest buying', 'Order by']].concat(rows.map(function(r){ return [r.p.name, r.p.sku, r.need, r.basis, r.cover, r.buy, r.orderBy]; })).map(function(r){ return r.map(q).join(','); }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'forecast-' + today() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); return; }
    if (t.hasAttribute('data-wp-tr-new')) return newTransfer();
    if (d.wpTrReceive) { var tr = transfers().find(function(x){ return x.id === d.wpTrReceive; }); if (!tr) return;
      var left = tr.lines.map(function(l, i){ return { l: l, i: i, left: num(l.qty) - num(l.received) }; }).filter(function(x){ return x.left > 0; });
      return ask({ title: 'Receive ' + tr.id + ' at ' + locName(tr.to), confirmLabel: 'Receive', fields: left.map(function(x){ var p = prod(x.l.productId) || {}; return { name: 'q' + x.i, label: (p.sku || x.l.productId) + ' (' + x.left + ' sent)', type: 'number', value: x.left, step: 1 }; }) }).then(function(v){
        if (!v) return; var got = {}; left.forEach(function(x){ got[x.i] = v['q' + x.i]; }); receiveTransfer(tr, got); save(); toast2(tr.id + ' ' + tr.status.toLowerCase() + ' at ' + locName(tr.to) + '.'); redraw(); }); }
    if (d.wpLandedAdd) return addCharge(d.wpLandedAdd);
  }, true);
  document.addEventListener('change', function(e){
    var t = e.target; if (!t.matches) return;
    if (t.matches('[data-wp-bin]')) return setBin(t.dataset.wpBin, t.value);
    if (t.matches('[data-wp-scan-req]')) { var dd = D(); dd.settings = dd.settings || {}; dd.settings.scanToPick = !!t.checked; save(); return redraw(); }
    if (t.matches('[data-wp-rc-per]')) { rcSettings().perWeek = Math.min(100, Math.max(1, Math.floor(num(t.value)) || 10)); save(); return redraw(); }
    if (t.matches('[data-wp-fc-weeks]')) { fc.weeks = num(t.value) || 8; return redraw(); }
    if (t.matches('[data-wp-bin-q]')) { bs.q = t.value; return redraw(); }
    if (t.matches('[data-wp-fc-q]')) { fc.q = t.value; return redraw(); }
  });
  document.addEventListener('keydown', function(e){ if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-wp-bin]')) { e.preventDefault(); e.target.blur(); } });
  // scanners type the code and press Enter
  document.addEventListener('keydown', function(e){ if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('[data-wp-scan]')) return; e.preventDefault(); var v = e.target.value; e.target.value = ''; onScan(v); });
  // the weekly count reminder waits until the app has loaded its data (the same signal the morning draft POs use)
  if (typeof global.addEventListener === 'function') global.addEventListener('pool-shed:app-visible', function(){ setTimeout(function(){ try { if ((D().products || []).length) remindCount(); } catch (_) {} }, 5000); });
}
global.PoolShedWarehousePlus = { scanPick: scanPick, scanReceive: scanReceive, codesFor: codesFor, bookScanned: bookScanned, binOf: binOf, batchPick: batchPick, batchPickHtml: batchPickHtml, dueToCount: dueToCount, postCount: postCount, expected: expected, forecast: forecast, dispatch: dispatch, receiveTransfer: receiveTransfer, transfers: transfers, landedCard: landedCard, phonePage: phonePage, binsPage: binsPage, remindCount: remindCount, state: { bins: bs, phone: ph, forecast: fc } };
})(typeof window !== 'undefined' ? window : globalThis);
