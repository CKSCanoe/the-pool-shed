// v1.111: market prices from Google Merchant Center (free): matching, the recommendation, the server reader, the order card.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { generateKeyPairSync } from 'node:crypto';
import { combine, money, credentials, offers, serpKey } from '../server/market-prices.js';
const read = f => fs.readFileSync(f, 'utf8');

// ---- server: reading Google's answer ----
assert.deepEqual(money({ amountMicros: '129990000', currencyCode: 'GBP' }), { v: 129.99, c: 'GBP' });
assert.equal(money(null), null);
const rows = combine(
  [{ priceCompetitivenessProductView: { id: 'online~en~GB~A1', offerId: 'shopify_GB_1_2', title: 'Pump', brand: 'Hayward', price: { amountMicros: '600000000', currencyCode: 'GBP' }, benchmarkPrice: { amountMicros: '480000000', currencyCode: 'GBP' }, reportCountryCode: 'GB' } }],
  [{ productView: { id: 'online~en~GB~A1', offerId: 'shopify_GB_1_2', gtin: ['00610377123456'] } }, { productView: { id: 'online~en~GB~B2', offerId: 'HEAT-9', gtin: [] } }],
  [{ priceInsightsProductView: { id: 'online~en~GB~A1', suggestedPrice: { amountMicros: '540000000', currencyCode: 'GBP' }, effectiveness: 'HIGH' } }]);
assert.equal(rows.length, 2);
assert.deepEqual([...rows[0].gtin], ['00610377123456']); assert.equal(rows[0].benchmark.v, 480); assert.equal(rows[0].suggested.v, 540);
assert.equal(rows[1].benchmark, null, 'a listing with no benchmark stays without one');
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 1024 });
const key = JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
assert.equal(credentials({}), null, 'not connected without the key');
assert.equal(credentials({ GOOGLE_MERCHANT_ACCOUNT_ID: '123', GOOGLE_MERCHANT_SERVICE_ACCOUNT: key }).email, 'sa@x.iam.gserviceaccount.com');
assert.equal(credentials({ GOOGLE_MERCHANT_ACCOUNT_ID: '123', GOOGLE_MERCHANT_SERVICE_ACCOUNT: Buffer.from(key).toString('base64') }).account, '123', 'base64 key accepted');
const srv = read('server/market-prices.js');
assert.ok(/merchantapi\.googleapis\.com\/reports\/v1\/accounts\//.test(srv) && /auth\/content/.test(srv) && /price_competitiveness_product_view/.test(srv) && /FROM product_view/.test(srv));
assert.ok(/await staff\(req,ROLES/.test(srv) && /appOriginAllowed/.test(srv), 'signed-in staff only, our origin for POST');
assert.ok(!/db\(|saveAppData|workspace_snapshots/.test(srv), 'the server writes nothing');
assert.ok(/searchParams\.has\('market-prices'\)\)return marketPrices\(req,res\)/.test(read('api/workspace-health.js')));
assert.equal(fs.readdirSync('api').filter(f => f.endsWith('.js')).length, 12, 'still 12 server functions');
// market search (SerpApi Google Shopping, UK): shape of results, key only from Vercel, searches only on request
const offs = offers({ shopping_results: [
  { title: 'Hayward SP1600 pump', source: 'Pool Shop A', extracted_price: 489.99, product_link: 'https://www.google.co.uk/x' },
  { title: 'Hayward SP1600 pump', source: 'Pool Shop A', extracted_price: 489.99, product_link: 'https://www.google.co.uk/x' },
  { title: 'Hayward SP1600 pump (used)', source: 'Market', extracted_price: 200, second_hand_condition: 'used' },
  { title: 'No price', source: 'Z' }] });
assert.equal(offs.length, 2, 'duplicates and priceless results dropped'); assert.equal(offs[1].used, true); assert.equal(offs[0].seller, 'Pool Shop A');
assert.equal(serpKey({}), ''); assert.equal(serpKey({ SERPAPI_KEY: ' k ' }), 'k');
assert.ok(/engine:'google_shopping'/.test(srv) && /gl:'uk'/.test(srv) && /account\.json/.test(srv), 'UK Google Shopping; account check for searches left');
assert.ok(srv.indexOf("action==='search'") > srv.indexOf('await staff(req,ROLES'), 'search only for signed-in staff');
assert.ok(!/SERPAPI_KEY/.test(read('public/market-prices.js')) && !/api_key/.test(read('public/market-prices.js')), 'the key never reaches the browser');

// ---- app ----
const data = {
  products: [
    { id: 'P1', name: 'Hayward pump', sku: 'HAY-1', barcode: '610377123456', rrp: 500, cost: 300 },
    { id: 'P2', name: 'Heater', sku: 'HEAT-9', rrp: 900, cost: 700 },
    { id: 'P3', name: 'Special', sku: 'CUSTOM-77', rrp: 50, cost: 10 },
    { id: 'P4', name: 'Chlorine', sku: 'CL-5', barcode: '5012345678900', rrp: 40, cost: 30 }],
  salesOrders: [{ id: 'SO-1', status: 'Open', lines: [{ productId: 'P1', qty: 1, unitPrice: 500 }, { productId: 'P3', qty: 1, unitPrice: 50 }] },
    { id: 'SO-2', status: 'Invoiced', invoiceId: 'INV-1', lines: [{ productId: 'P1', qty: 1, unitPrice: 500 }] }],
  settings: {} };
let saves = 0;
const doc = { readyState: 'loading', addEventListener(){}, querySelector(){ return null; }, getElementById(){ return null; }, createElement(){ return {}; } };
const ctx = { console, setTimeout: () => 0, Date, Math, JSON, Promise, Number, String, isFinite, document: doc, saveAppData: () => saves++, toast: () => {}, render: () => {},
  __POOL_SHED_GET_DATA__: () => data, __POOL_SHED_CURRENT_USER__: () => ({ name: 'Alex', role: 'Admin' }), addEventListener(){}, fetch: () => Promise.reject(new TypeError('Failed to fetch')) };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('public/market-prices.js'), ctx);
const M = ctx.PoolShedMarketPrices, S = M.settings();
assert.equal(S.on, false, 'off until an Admin switches it on'); assert.equal(S.minMargin, 25); assert.equal(S.incVat, true);
assert.equal(M.orderCard(data.salesOrders[0]), '', 'nothing on orders while off');

// matching: barcode with leading zeros, SKU fallback, CUSTOM codes never matched, other currencies skipped
const g = (id, offerId, gtin, bench, cur = 'GBP', sug = null) => ({ id, offerId, gtin, benchmark: bench == null ? null : { v: bench, c: cur }, suggested: sug == null ? null : { v: sug, c: cur }, price: null });
const m = M.match([g('a', 'x', ['00610377123456'], 480, 'GBP', 540), g('b', 'heat-9', [], 1080), g('c', 'CUSTOM-77', [], 70), g('d', 'zz', ['5012345678900'], 50, 'EUR'), g('e', 'nope', ['999999999'], 10), g('f', 'CL-5', [], null)]);
assert.deepEqual(Object.keys(m.byProduct).sort(), ['P1', 'P2']);
assert.equal(m.byProduct.P1.m, 'barcode'); assert.equal(m.byProduct.P2.m, 'SKU');
assert.equal(m.byProduct.P1.b, 400, '£480 inc VAT is £400 before VAT'); assert.equal(m.byProduct.P1.s, 450);
assert.equal(m.unmatched, 2, 'CUSTOM item and unknown barcode not matched'); assert.equal(m.otherCurrency, 1); assert.equal(m.noBenchmark, 1);
assert.equal(M.exVat(120, { incVat: false, vatRate: 20 }), 120);
// staging products have no barcodes: supplier part number in Google's ID, exact name, your own links, and "never match"
data.products.push({ id: 'P5', name: 'Super pump 1600', sku: 'PB-X1', supplierSku: 'HAY-SP1600', rrp: 100, cost: 50 }, { id: 'P6', name: 'Zodiac TornaX RT 3200 cleaner', sku: 'PB-Z3', rrp: 600, cost: 400 });
let m2 = M.match([g('p', 'online~en~GB~hay-sp1600', [], 90), g('q', 'shopify_GB_1_2', [], 500), g('r', 'shopify_GB_9_9', [], 700)].map((x, i) => i === 1 ? Object.assign(x, { title: 'Zodiac TornaX RT 3200 Cleaner' }) : x));
assert.equal(m2.byProduct.P5.m, 'SKU', 'supplier part number as the last part of Google\'s ID');
assert.equal(m2.byProduct.P6.m, 'name', 'exact name, any case');
assert.equal(m2.unmatched, 1); assert.equal(m2.left[0].k, 'shopify_GB_9_9', 'unmatched listings kept to link by hand');
data.marketPrices = { byProduct: {}, hist: {}, links: { shopify_GB_9_9: 'P2', shopify_GB_1_2: '-' } };
m2 = M.match([g('q', 'shopify_GB_1_2', [], 500), g('r', 'shopify_GB_9_9', [], 700)].map((x, i) => i === 0 ? Object.assign(x, { title: 'Zodiac TornaX RT 3200 Cleaner' }) : x));
assert.equal(m2.byProduct.P2.m, 'your link'); assert.ok(!m2.byProduct.P6, '"never match" beats a name match'); assert.equal(m2.left[0].off, true);
delete data.marketPrices;

// the recommendation
const s = { minMargin: 25, band: 5, undercut: 0 };
let a = M.advise(500, 300, 400, s);
assert.equal(a.state, 'above'); assert.equal(a.suggested, 400); assert.equal(Math.round(a.margin), 25); assert.equal(Math.round(a.diff), 25);
a = M.advise(500, 350, 400, s);
assert.equal(a.state, 'above'); assert.equal(a.suggested, 466.67, 'never under cost plus 25% margin'); assert.equal(a.limited, true);
a = M.advise(410, 300, 400, s); assert.equal(a.state, 'in-line'); assert.equal(a.suggested, 410, 'in line: keep the price');
a = M.advise(300, 200, 400, s); assert.equal(a.state, 'below'); assert.equal(a.suggested, 400, 'room to raise towards the market');
a = M.advise(500, 200, 400, { minMargin: 25, band: 5, undercut: 2 }); assert.equal(a.suggested, 392, 'aim 2% under');
a = M.advise(500, 0, 400, s); assert.equal(a.suggested, 400); assert.equal(a.margin, null, 'no cost: no margin shown');
assert.equal(M.advise(500, 300, null, s).state, 'none', 'no benchmark: no advice');

// order card and using a price
S.on = true; M.applyRows({ at: '2026-12-01T08:00:00Z', rows: [g('a', 'x', ['610377123456'], 480)] });
assert.equal(JSON.stringify(M.store().hist.P1), JSON.stringify([['2026-12-01', 400]]), 'price history kept per product');
const card = M.orderCard(data.salesOrders[0]);
assert.match(card, /Market prices/); assert.match(card, /Above the market \+25%/); assert.match(card, /data-mp-use="SO-1\|0\|400"/);
assert.ok(!/Special/.test(card), 'items with no market price are left out');
assert.ok(!/data-mp-use/.test(M.orderCard(data.salesOrders[1])), 'invoiced orders cannot be changed');
M.useOnLine('SO-1', 0, 400); assert.equal(data.salesOrders[0].lines[0].specialPrice, 400); assert.match(data.salesOrders[0].lines[0].priceNote, /Market price check/); assert.equal(saves, 1);
M.useOnLine('SO-2', 0, 300); assert.equal(data.salesOrders[1].lines[0].specialPrice, undefined);
assert.match(M.page(), /Market check/); assert.match(M.page(), /Minimum margin/);

// Check market price: search words, picking the same item, saving, kept when Merchant Center refreshes
const pump = data.products.find(p => p.id === 'P5'); pump.brand = 'Hayward';
assert.equal(M.queryFor(pump), 'Hayward HAY-SP1600', 'brand plus supplier part number');
assert.equal(M.queryFor({ name: 'Hayward Super Pump', brand: 'Hayward', supplierSku: 'CUSTOM-1' }), 'Hayward Super Pump', 'name when there is no real part number');
const found = [{ title: 'Hayward HAY-SP1600 1.5hp', seller: 'A', price: 120 }, { title: 'Hayward hay sp1600', seller: 'B', price: 144 }, { title: 'Other pump', seller: 'C', price: 60 }, { title: 'HAY-SP1600 used', seller: 'D', price: 50, used: true }];
const pick = M.preselect(found, pump);
assert.equal(JSON.stringify([...pick]), JSON.stringify([true, true, false, false]), 'results with the part number ticked, others and used left out');
const sm = M.summarise(found, pick, { incVat: true, vatRate: 20 }); assert.equal(sm.b, 110); assert.equal(sm.lo, 100); assert.equal(sm.n, 2);
const kept = M.saveSearch('P5', 'Hayward HAY-SP1600', found, pick);
assert.equal(kept.src, 'search'); assert.equal(kept.b, 110); assert.equal(kept.offers.length, 2); assert.equal(kept.offers[0].price, 120);
M.applyRows({ at: '2026-12-02T08:00:00Z', rows: [] });
assert.ok(M.store().byProduct.P5 && M.store().byProduct.P5.src === 'search', 'searched prices survive a Merchant Center update');
const pc = M.productCard(pump); assert.match(pc, /Market price/); assert.match(pc, /Check again/); assert.match(pc, /Sellers \(2\)/); assert.match(pc, /google\.co\.uk\/search\?tbm=shop/);
data.salesOrders[0].lines.push({ productId: 'P2', qty: 1, unitPrice: 900 });
const card2 = M.orderCard(data.salesOrders[0]);
assert.match(card2, /data-mp-check="P2"/, 'items with no market price yet get Check market price'); assert.ok(!/CUSTOM-77/.test(card2), 'one-off CUSTOM items are left out');
assert.match(M.page(), /data-mp-find/, 'check any product by SKU from the report');

// wiring
const idx = read('public/index.html');
assert.ok(idx.indexOf('ops-plus.js') < idx.indexOf('market-prices.js') && idx.includes('market-prices.js?v=1.160.0'), 'loads after ops-plus');
assert.ok(read('public/service-worker.js').includes('./market-prices.js?v=1.160.0'));
assert.ok(read('scripts/css-modules.mjs').includes('system/94-market-prices.css'));
const css = read('public/assets/css/system/94-market-prices.css');
assert.ok(!/#[0-9a-f]{3,6}\b/i.test(css) && !/td(\.[\w-]+)*\s*\{[^}]*display:\s*flex/.test(css) && !/font-size:\s*(1[01]|[0-9])px/.test(css));
console.log('market prices v1.111: ok');
