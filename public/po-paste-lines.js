/* Pool Shed paste PO lines (from v1.103), like Shopify's import on a purchase order.
   On a purchase order, "or paste lines from a spreadsheet or supplier quote": paste the columns (with headings) for the
   code (SKU, supplier code or barcode), the quantity and, optionally, the cost. Lines are matched like the stock import,
   previewed (matched, not found, quantities), and added to the PO in one go; a product already on the PO has its
   quantity increased. Cost comes from the sheet, else this supplier's price, else the product's cost. */
(function(global){
'use strict';
var num = function(v){ var n = Number(String(v == null ? '' : v).replace(/[£,\s]/g, '')); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
var HEAD = { code: /^(sku|code|product ?code|item ?code|supplier ?(sku|code|ref|part)|part ?(no|number)|barcode|ean|mpn|stock ?code)$/i, qty: /^(qty|quantity|order ?qty|units|amount)$/i, cost: /^(cost|unit ?cost|price|unit ?price|net|net ?price|each)$/i };
function plan(po, text){
  var SI = global.PoolShedStockImport; if (!SI) return { error: 'The line reader is not available.' };
  var rows = SI.splitRows(text); if (!rows.length) return { error: 'Paste the lines first.' };
  var m = {}; (rows[0] || []).forEach(function(h, i){ Object.keys(HEAD).forEach(function(k){ if (m[k] == null && HEAD[k].test(String(h || '').trim())) m[k] = i; }); });
  var header = m.code != null && m.qty != null; if (!header) m = { code: 0, qty: rows[0].length > 1 ? 1 : null, cost: rows[0].length > 2 ? 2 : null };
  if (m.qty == null) return { error: 'There is no quantity column: add one headed “Qty”.' };
  var by = SI.indexProducts(), supKey = String(po.supplier || '').toLowerCase(), supIdx = {};
  (D().supplierProducts || []).forEach(function(o){ if (o && String(o.supplier || '').toLowerCase() === supKey && o.supplierSku) supIdx[SI.key(o.supplierSku)] = o; });
  var prods = {}; (D().products || []).forEach(function(p){ prods[p.id] = p; });
  var lines = [], missing = [], bad = [];
  (header ? rows.slice(1) : rows).forEach(function(r, i){ var code = String(r[m.code] || '').trim(), q = Math.floor(num(r[m.qty])), rowNo = i + (header ? 2 : 1);
    if (!code) return; if (!(q > 0)) { bad.push(rowNo + ': ' + code); return; }
    var k = SI.key(code), offer = supIdx[k], p = offer ? prods[offer.productId] : (by.sku[k] || by.barcode[k] || by.supplierSku[k]);
    if (!p) { missing.push(rowNo + ': ' + code); return; }
    var supOffer = offer || (D().supplierProducts || []).find(function(o){ return o && o.productId === p.id && String(o.supplier || '').toLowerCase() === supKey; });
    var cost = m.cost != null && num(r[m.cost]) > 0 ? num(r[m.cost]) : supOffer && num(supOffer.cost) > 0 ? num(supOffer.cost) : num(p.cost);
    var ex = lines.find(function(l){ return l.p.id === p.id; }); if (ex) { ex.qty += q; return; }
    lines.push({ p: p, qty: q, cost: Math.round(cost * 100) / 100, supplierSku: supOffer && supOffer.supplierSku || p.supplierSku || '' }); });
  return { lines: lines, missing: missing, bad: bad };
}
function apply(po, pl){
  var today = new Date().toISOString().slice(0, 10); po.lines = Array.isArray(po.lines) ? po.lines : [];
  pl.lines.forEach(function(l){ var ex = po.lines.find(function(x){ return x.productId === l.p.id && !x.salesOrderId; });
    if (ex) ex.qty = num(ex.qty) + l.qty;
    else po.lines.push({ productId: l.p.id, qty: l.qty, received: 0, unitCost: l.cost, supplierSku: l.supplierSku, orderedDate: today, dueDate: po.due || '', supplierNotes: 'Pasted from a spreadsheet' }); });
  if (typeof global.ensurePurchaseOrderLineIds === 'function') global.ensurePurchaseOrderLineIds(po);
  if (typeof saveAppData === 'function') saveAppData();
}
function open(poId){
  var po = (D().purchaseOrders || []).find(function(p){ return p && p.id === poId; }); if (!po) return;
  if (/Received|Cancelled|Completed/.test(String(po.status || '')) && !/Part/.test(String(po.status || ''))) return toast2('This PO is closed: start a new one for more lines.');
  if (!global.PoolShedDialog) return;
  global.PoolShedDialog.ask({ title: 'Paste lines into ' + po.id, message: 'Copy the columns from the spreadsheet or the supplier’s quote with their headings: code (SKU, supplier code or barcode), Qty and, if you have it, Cost.', confirmLabel: 'Preview',
    fields: [{ name: 'text', label: 'Lines', type: 'textarea', rows: 8, required: true, placeholder: 'Supplier code\tQty\tCost\nCLTAB201AS\t12\t18.40' }] }).then(function(v){
    if (!v) return; var pl = plan(po, v.text); if (pl.error) return toast2(pl.error);
    if (!pl.lines.length) return toast2('No lines matched a product' + (pl.missing.length ? ' (' + pl.missing.slice(0, 3).join(', ') + ')' : '') + '.');
    var total = pl.lines.reduce(function(t, l){ return t + l.qty * l.cost; }, 0);
    var msg = pl.lines.length + ' line' + (pl.lines.length === 1 ? '' : 's') + ', ' + pl.lines.reduce(function(t, l){ return t + l.qty; }, 0) + ' units, £' + total.toFixed(2) + ' net.' + (pl.missing.length ? ' Not found: ' + pl.missing.slice(0, 6).join(', ') + (pl.missing.length > 6 ? '…' : '') + '.' : '') + (pl.bad.length ? ' No quantity: ' + pl.bad.slice(0, 4).join(', ') + '.' : '');
    return global.PoolShedDialog.confirm({ title: 'Add ' + pl.lines.length + ' line' + (pl.lines.length === 1 ? '' : 's') + ' to ' + po.id + '?', message: msg, confirmLabel: 'Add lines' }).then(function(yes){
      if (!yes) return; apply(po, pl); toast2(pl.lines.length + ' line' + (pl.lines.length === 1 ? '' : 's') + ' added to ' + po.id + '.'); if (typeof render === 'function') render(); });
  });
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function(e){ var b = e.target.closest && e.target.closest('[data-po-paste-lines]'); if (!b) return; e.preventDefault(); e.stopPropagation(); open(b.dataset.poPasteLines); }, true);
global.PoolShedPoPaste = { plan: plan, apply: apply, open: open };
})(typeof window !== 'undefined' ? window : globalThis);
