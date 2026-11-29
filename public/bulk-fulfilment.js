/* Pool Shed bulk fulfilment (from v1.101), like Brightpearl's bulk actions on the order list.
   Tick orders on Sales › Orders, then:
   - Fulfil (already there): creates goods-out notes for what is reserved;
   - Print pick lists: one combined picking list for every open goods-out note on the ticked orders, sorted by bin;
   - Ship…: ships every packed goods-out note on the ticked orders in one go (how it is going, courier, despatch date).
   Notes that are not packed yet are left alone and counted, so nothing ships before it is picked and packed. */
(function(global){
'use strict';
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function selected(){ return Array.prototype.slice.call(document.querySelectorAll('[data-so-select]:checked')).map(function(i){ return i.dataset.soSelect; }); }
function openNotes(ids){ var set = {}; ids.forEach(function(i){ set[i] = 1; }); return (D().goodsNotes || []).filter(function(g){ return g && set[g.salesOrderId] && !g.shipped && !g.cancelled && !g.hold; }); }
function pickLists(ids){
  var notes = openNotes(ids); if (!notes.length) return toast2('No open goods-out notes on those orders. Use Fulfil first to create them.');
  if (typeof printBulkPickingList === 'function' && printBulkPickingList(notes) === false) return;
  notes.forEach(function(n){ if (!n.printed && typeof markGoodsNotePrinted === 'function') markGoodsNotePrinted(n, true, false, false); });
  if (typeof saveAppData === 'function') saveAppData();
  toast2('Picking list printed for ' + notes.length + ' goods-out note' + (notes.length === 1 ? '' : 's') + '.');
  if (typeof render === 'function') render();
}
function ship(ids){
  var notes = openNotes(ids), ready = notes.filter(function(n){ return n.packed; }), waiting = notes.length - ready.length;
  if (!ready.length) return toast2(notes.length ? 'None of those goods-out notes are packed yet (' + notes.length + ' still to pick or pack).' : 'No open goods-out notes on those orders.');
  var go = function(v){
    if (!v) return; var done = 0;
    ready.forEach(function(n){ n.dispatchMode = v.mode; n.courier = String(v.courier || '').trim() || (v.mode === 'van' ? 'Our van' : v.mode === 'collection' ? 'Collection' : v.mode === 'post' ? 'Post' : ''); n.despatchDate = String(v.date || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
      if (typeof shipGoodsNote === 'function' && shipGoodsNote(n)) done++; });
    if (typeof saveAppData === 'function') saveAppData();
    toast2(done + ' goods-out note' + (done === 1 ? '' : 's') + ' shipped' + (waiting ? '; ' + waiting + ' not packed yet, left as they are' : '') + '.');
    if (typeof render === 'function') render();
  };
  if (!global.PoolShedDialog) return go(global.confirm('Ship ' + ready.length + ' packed goods-out notes?') ? { mode: 'courier', courier: '', date: '' } : null);
  global.PoolShedDialog.ask({ title: 'Ship ' + ready.length + ' packed goods-out note' + (ready.length === 1 ? '' : 's'), message: 'Stock comes off the shelf when you confirm.' + (waiting ? ' ' + waiting + ' other note' + (waiting === 1 ? ' is' : 's are') + ' not packed yet and will be left.' : '') + ' Tracking numbers can be added on each note.', confirmLabel: 'Ship ' + ready.length,
    fields: [{ name: 'mode', label: 'How are they going?', type: 'choice', value: 'courier', options: [['collection', 'Customer collecting'], ['van', 'Our van'], ['courier', 'Courier'], ['post', 'Post']] }, { name: 'courier', label: 'Courier or service', placeholder: 'e.g. DPD next day' }, { name: 'date', label: 'Despatch date', type: 'date', value: new Date().toISOString().slice(0, 10) }] }).then(go);
}
// add the two buttons to the order list's bulk bar
if (typeof global.salesOrderListView === 'function') {
  var base = global.salesOrderListView;
  global.salesOrderListView = salesOrderListView = function(){
    var html = base.apply(this, arguments);
    return String(html).replace('<button type="button" class="secondary" data-sales-list-action="invoice">', '<button type="button" class="secondary" data-so-bulk-pick>Print pick lists</button><button type="button" class="secondary" data-so-bulk-ship>Ship…</button><button type="button" class="secondary" data-sales-list-action="invoice">');
  };
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function(e){
  var t = e.target.closest && e.target.closest('[data-so-bulk-pick],[data-so-bulk-ship]'); if (!t) return;
  e.preventDefault(); e.stopPropagation();
  var ids = selected(); if (!ids.length) return toast2('Tick the orders first.');
  if (t.hasAttribute('data-so-bulk-pick')) pickLists(ids); else ship(ids);
}, true);
global.PoolShedBulkFulfilment = { pickLists: pickLists, ship: ship, openNotes: openNotes };
})(typeof window !== 'undefined' ? window : globalThis);
