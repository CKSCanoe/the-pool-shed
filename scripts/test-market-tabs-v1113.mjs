// v1.113: market prices on the order's Items & Pricing and Cost & Margin tabs, and Check all not yet priced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(f, 'utf8');
const data = {
  products: [{ id: 'P1', name: 'Pump', sku: 'HAY-1', supplierSku: 'SP1600', brand: 'Hayward', rrp: 500, cost: 300 }, { id: 'P2', name: 'Heater', sku: 'HEAT-9', rrp: 900, cost: 700 },
    { id: 'P3', name: 'Special', sku: 'CUSTOM-77', rrp: 50, cost: 10 }, { id: 'P4', name: 'Pods', sku: 'CL-5', rrp: 40, cost: 20 }],
  salesOrders: [{ id: 'SO-1', status: 'Open', lines: [{ productId: 'P1', qty: 1, unitPrice: 500 }, { productId: 'P2', qty: 1, unitPrice: 900 }, { productId: 'P3', qty: 1, unitPrice: 50 }, { productId: 'P4', qty: 2, unitPrice: 40 }, { productId: 'P4', qty: 1, unitPrice: 40 }] }],
  settings: { marketPrices: { on: true } }, marketPrices: { byProduct: { P4: { b: 30, src: 'search', n: 3, lo: 28, at: new Date().toISOString() } }, hist: {} } };
const body = { appendChild(){} }, searched = [];
const doc = { readyState: 'complete', body, addEventListener(){}, querySelector(){ return null; }, getElementById(){ return null; }, createElement(){ return { remove(){} }; } };
const ctx = { console, setTimeout: () => 0, Date, Math, JSON, Promise, Number, String, isFinite, document: doc, saveAppData(){}, toast(){}, render(){}, salesOrderTab: 'products',
  __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ role: 'Admin' }), addEventListener(){},
  fetch: (u, o) => { if (/status/.test(u)) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ search: true }) }); if (/search/.test(u)) searched.push(JSON.parse(o.body).q); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ offers: [], left: 249, perMonth: 250 }) }); } };
ctx.salesOrderTabContent = function(o){ return '<div class="tab-' + ctx.salesOrderTab + '">content</div>'; };
ctx.salesOrderDetail = function(o){ return '<div>detail</div><section class="op-tl">timeline</section>'; };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('public/market-prices.js'), ctx);
const M = ctx.PoolShedMarketPrices, o = data.salesOrders[0];

// the card is on Items & Pricing (after the items) and Cost & Margin (first), not on other tabs, not under the order
let h = ctx.salesOrderDetail(o); assert.ok(h.indexOf('detail') < h.indexOf('Market prices') && h.indexOf('Market prices') < h.indexOf('op-tl'), 'Items & Pricing: under the items, above the Timeline');
assert.ok(!/Market prices/.test(ctx.salesOrderTabContent(o)), 'drawn once on Items & Pricing');
ctx.salesOrderTab = 'cost'; h = ctx.salesOrderTabContent(o); assert.ok(h.indexOf('Market prices') < h.indexOf('tab-cost'), 'Cost & Margin: at the top');
assert.ok(!/Market prices/.test(ctx.salesOrderDetail(o)), 'not drawn twice on Cost & Margin');
ctx.salesOrderTab = 'fulfilment'; assert.ok(!/Market prices/.test(ctx.salesOrderTabContent(o)) && !/Market prices/.test(ctx.salesOrderDetail(o)), 'not on other tabs');

// Check all: each stocked item without a market price, once; CUSTOM items and priced items left out
assert.equal(JSON.stringify(M.unpriced(o)), JSON.stringify(['P1', 'P2']));
ctx.salesOrderTab = 'products'; assert.match(ctx.salesOrderDetail(o), /data-mp-checkall="SO-1">Check all 2 not yet priced/);
M.checkAll('SO-1'); assert.equal(M.state.queueTotal, 2); assert.equal(JSON.stringify(M.state.queue), JSON.stringify(['P2']), 'the next item waits its turn');
assert.equal(M.state.res.pid, 'P1');
await new Promise(r => setTimeout(r, 20));
data.marketPrices.byProduct.P1 = { b: 400, src: 'search', n: 2, lo: 390, at: new Date().toISOString() }; data.marketPrices.byProduct.P2 = { b: 800, src: 'search', n: 2, lo: 790, at: new Date().toISOString() };
assert.ok(!/data-mp-checkall/.test(ctx.salesOrderDetail(o)), 'no Check all once every item has a price');
const src = read('public/market-prices.js');
assert.ok(/data-mp-skip/.test(src) && /item ' \+ \(st\.queueTotal/.test(src), 'Skip and "item 2 of 3" while stepping through');
assert.ok(read('public/index.html').indexOf('sales-workspace.js') < read('public/index.html').indexOf('market-prices.js'));
// the 3 best prices under each checked item, cheapest first, with links; before VAT next to the listed price
const offers = [{ seller: 'D', price: 48, link: 'https://shop-d.example/p' }, { seller: 'A', price: 36, link: 'https://shop-a.example/p', title: 'Pump SP1600' }, { seller: 'C', price: 42, link: '' }, { seller: 'B', price: 39.6, link: 'javascript:alert(1)' }];
const t3 = M.topThree({ offers }, { incVat: true, vatRate: 20 });
assert.ok(t3.indexOf('>A<') < t3.indexOf('>B<') && t3.indexOf('>B<') < t3.indexOf('>C<') && !/>D</.test(t3), 'three cheapest, in order');
assert.match(t3, /£30\.00 before VAT/); assert.match(t3, /£36\.00 listed · Pump SP1600/); assert.match(t3, /href="https:\/\/shop-a\.example\/p" target="_blank" rel="noopener noreferrer"/);
assert.ok(!/javascript:/.test(t3) && /<b>B<\/b>/.test(t3) && /<b>C<\/b>/.test(t3), 'only https links become links');
assert.equal(M.topThree({ offers: [] }), '', 'nothing when there are no sellers (e.g. Merchant Center prices)');
data.marketPrices.byProduct.P1.offers = offers;
ctx.salesOrderTab = 'cost'; assert.match(ctx.salesOrderTabContent(o), /class="mp-top"[\s\S]*Best prices/, 'on the order card');
console.log('market tabs v1.113: ok');
