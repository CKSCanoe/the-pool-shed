// v1.107 warehouse and stock: bins, batch picking, phone picking, rolling counts, forecast, transfers in transit, landed cost.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(f, 'utf8');
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const data = {
  locations: [{ id: 'L-WH', name: 'Main', type: 'Warehouse' }, { id: 'L-Q', name: 'Quarantine Hold', type: 'Quarantine' }, { id: 'L-VAN', name: 'Van 1', type: 'Engineer Van' }],
  products: [{ id: 'P1', sku: 'AA-1', name: 'Pump', cost: 100, bin: 'b2-01' }, { id: 'P2', sku: 'AA-2', name: 'Tabs', cost: 10, leadTimeDays: 5 }, { id: 'P3', sku: 'AA-3', name: 'Hose', cost: 5 }],
  stock: [{ productId: 'P1', locationId: 'L-WH', qty: 5, allocated: 1 }, { productId: 'P2', locationId: 'L-WH', qty: 20, allocated: 0 }, { productId: 'P2', locationId: 'L-Q', qty: 3, allocated: 0 }],
  salesOrders: [{ id: 'SO-1', created: day(-10), lines: [{ productId: 'P2', qty: 18 }] }, { id: 'SO-2', created: day(-20), lines: [{ productId: 'P1', qty: 1 }] }],
  goodsNotes: [{ id: 'GN-1', salesOrderId: 'SO-1', lines: [{ productId: 'P2', qty: 2 }, { productId: 'P1', qty: 1 }] }, { id: 'GN-2', salesOrderId: 'SO-2', lines: [{ productId: 'P1', qty: 1 }] }],
  purchaseOrders: [], movements: [], notifications: [], settings: {} };
let saves = 0; const toasts = [], created = [];
const ctx = { console, setTimeout: f => f(), clearTimeout, Date, Math, JSON, URL, saveAppData: () => saves++, toast: m => toasts.push(m), render: () => {},
  __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex' }),
  pickingLocationCode: id => id === 'P3' ? '0.0.0.0' : 'A.0.0.1',
  addStock: (p, l, q) => { let r = data.stock.find(x => x.productId === p && x.locationId === l); if (!r) data.stock.push(r = { productId: p, locationId: l, qty: 0, allocated: 0 }); r.qty += q; },
  addMovement: (type, productId, qty, from, to, ref) => data.movements.push({ type, productId, qty, from, to, ref }),
  PoolShedNotificationsCommand: { create: x => { created.push(x); return { ok: true }; } },
  PoolShedStockInsights: { compute: () => ({ list: data.products.map(p => { const on = data.stock.filter(s => s.productId === p.id && s.locationId !== 'L-Q').reduce((t, s) => t + s.qty, 0), sold = p.id === 'P2' ? 18 : p.id === 'P1' ? 1 : 0;
    return { p, onHand: on, available: on - (p.id === 'P1' ? 1 : 0), incoming: 0, rate: sold / 90, sold90: sold, abc: p.id === 'P2' ? 'A' : p.id === 'P1' ? 'B' : '—', stockValue: on * p.cost }; }) }) },
  PoolShedBulkFulfilment: {}, printBulkPickingList: () => 'old',
  PoolShedStockCost: { isCharge: l => !!l.nonStockPurchase && /freight/i.test(l.customProductName), landedUnit: (po, l) => ({ unit: l.unitCost, landed: l.unitCost * 1.1 }) } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(read('public/warehouse-plus.js'), ctx);
const W = ctx.PoolShedWarehousePlus;

// bins: product bin wins over the location code, upper case
assert.equal(ctx.pickingLocationCode('P1'), 'B2-01'); assert.equal(ctx.pickingLocationCode('P2'), 'A.0.0.1');
// batch picking: bin order, totes, single-item orders first
const b = W.batchPick(data.goodsNotes);
assert.deepEqual([...b.orders].map(o => o.id + ':' + o.tote), ['SO-2:1', 'SO-1:2'], 'single-item order first');
assert.deepEqual([...b.walk].map(w => w.bin + ' ' + w.sku + ' ' + w.qty), ['A.0.0.1 AA-2 2', 'B2-01 AA-1 2']);
assert.deepEqual(JSON.parse(JSON.stringify(b.walk[1].split)), [{ id: 'SO-2', tote: 1, qty: 1 }, { id: 'SO-1', tote: 2, qty: 1 }]);
assert.notEqual(ctx.printBulkPickingList, undefined); assert.ok(/Walk the bins/.test(W.batchPickHtml(data.goodsNotes)));
// rolling counts: A first, never counted first, shelf only (not quarantine), differences posted
assert.deepEqual([...W.dueToCount(5)].map(x => x.p.id), ['P2', 'P1']);
assert.equal(W.expected('P2'), 20, 'quarantine not counted');
const r = W.postCount([{ productId: 'P2', qty: '17' }, { productId: 'P1', qty: '5' }]);
assert.equal(r.counted, 2); assert.equal(r.changed, 1); assert.equal(data.stock[1].qty, 17); assert.equal(data.movements.at(-1).type, 'Cycle count'); assert.equal(data.movements.at(-1).qty, -3);
assert.equal(W.dueToCount(5).length, 0, 'counted this week'); assert.ok(data.products[1].lastCountedAt);
// weekly reminder once
data.products[0].lastCountedAt = ''; W.remindCount(); W.remindCount(); assert.equal(created.length, 1); assert.match(created[0].title, /Rolling count: 1 item to count this week/);
// forecast without a year of history uses the recent rate
const f = W.forecast(8); const p2 = f.find(x => x.p.id === 'P2'); assert.equal(p2.basis, 'Recent rate'); assert.equal(p2.need, Math.round(18 / 90 * 56)); assert.ok(p2.buy === 0 || p2.orderBy);
// transfers: dispatch takes it off, receive puts it on, can't send more than is free
assert.match(W.dispatch('L-WH', 'L-VAN', [{ productId: 'P1', qty: 9 }]).reason, /only 4 free/);
const t = W.dispatch('L-WH', 'L-VAN', [{ productId: 'P1', qty: 3 }], 'top up').transfer;
assert.equal(t.status, 'In transit'); assert.equal(data.stock[0].qty, 2); assert.ok(!data.stock.find(s => s.productId === 'P1' && s.locationId === 'L-VAN'));
W.receiveTransfer(t, { 0: 2 }); assert.equal(t.status, 'Part received'); assert.equal(data.stock.find(s => s.productId === 'P1' && s.locationId === 'L-VAN').qty, 2);
W.receiveTransfer(t, { 0: 1 }); assert.equal(t.status, 'Received');
assert.deepEqual(data.movements.filter(m => m.ref === t.id).map(m => m.type), ['Transfer out', 'Transfer in', 'Transfer in']);
// landed cost card
const po = { id: 'PO-1', status: 'Draft - Review', lines: [{ productId: 'P1', qty: 2, unitCost: 100 }, { productId: 'X', nonStockPurchase: true, customProductName: 'Freight', qty: 1, unitCost: 20 }] };
assert.ok(/Freight and duty of £20\.00[\s\S]*£110\.00/.test(W.landedCard(po)) && /Add freight or duty/.test(W.landedCard(po)));
// wiring
const js = read('public/warehouse-plus.js'), frame = read('public/back-office-frame.js');
assert.ok(/if \(ok === false\) return toast2/.test(js), 'a refused pick or pack is reported, not claimed');
assert.ok(/'pool-shed:app-visible'/.test(js) && !/setTimeout\(function\(\)\{ try \{ if \(D\(\)\.products && D\(\)\.products\.length\) remindCount/.test(js), 'reminder waits for the app to load');
assert.ok(/\['warehouse', 'Phone Picking', 'Phone picking'\]/.test(frame) && /'bins', 'Bins: where products live'/.test(read('public/jump-to.js')) && /'forecast', 'Forecast: what to buy/.test(read('public/jump-to.js')) && /data-wp-go="products\|Forecast"|wpGo = 'products\|Forecast'/.test(js));
assert.ok(/fieldRow\('Bin', input\(p, 'bin'\)\)/.test(read('public/product-editor.js')));
assert.ok(read('public/index.html').includes('warehouse-plus.js?v=1.151.0') && read('public/service-worker.js').includes('./warehouse-plus.js?v=1.151.0') && read('scripts/css-modules.mjs').includes('system/91-warehouse-plus.css'));
console.log('v1.107 warehouse test passed');
