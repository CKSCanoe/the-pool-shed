/* Pool Shed market prices (from v1.111). Free price check from Google Merchant Center: for products Pool Bros lists on
   Google, Google reports a benchmark price (what other retailers charge for the same item, matched by barcode) and
   sometimes a suggested price. Pool Shed reads them once a day (or on "Check prices now"), matches them to products by
   barcode, SKU or supplier part number, exact name, or a link you make once, and:
   - on a sales order, a Market prices card compares each line with the market and recommends a price: as near the
     market as possible but never below cost plus the minimum margin; "Use" puts it on the line as a special price;
   - Reports › Market check lists every matched product above or below the market, with CSV;
   - a bell notice when products are well above the market.
   Off until an Admin switches it on; needs the Merchant Center key in Vercel. Nothing is guessed: no benchmark, no advice. */
(function(global){
'use strict';
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function save(){ if (typeof saveAppData === 'function') saveAppData(); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function redraw(){ if (typeof global.render === 'function') global.render(); }
function me(){ try { return (global.__POOL_SHED_CURRENT_USER__ && global.__POOL_SHED_CURRENT_USER__()) || {}; } catch (_) { return {}; } }
function isAdmin(){ return String(me().role || '') === 'Admin'; }
function num(v){ var n = Number(v); return isFinite(n) ? n : 0; }
function r2(v){ return Math.round((num(v) + Number.EPSILON) * 100) / 100; }
function gbp(v){ return v == null || v === '' ? '—' : '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pct(v){ return (v > 0 ? '+' : '') + (Math.round(v * 10) / 10) + '%'; }
function today(){ return new Date().toISOString().slice(0, 10); }

function settings(){ var d = D(); d.settings = d.settings && typeof d.settings === 'object' ? d.settings : {};
  var s = d.settings.marketPrices = d.settings.marketPrices || {};
  if (s.on == null) s.on = false; if (s.minMargin == null) s.minMargin = 25; if (s.band == null) s.band = 5; if (s.undercut == null) s.undercut = 0;
  if (s.incVat == null) s.incVat = true; if (s.vatRate == null) s.vatRate = 20; return s; }
function on(){ return !!settings().on; }
function store(){ var d = D(); d.marketPrices = d.marketPrices && typeof d.marketPrices === 'object' ? d.marketPrices : { at: '', byProduct: {}, hist: {} }; d.marketPrices.byProduct = d.marketPrices.byProduct || {}; d.marketPrices.hist = d.marketPrices.hist || {}; return d.marketPrices; }
function products(){ return D().products || []; }
function prod(id){ return products().find(function(p){ return p && p.id === id; }) || null; }

// ---------- matching Google listings to products ----------
function gtinKey(v){ var s = String(v || '').replace(/\D/g, '').replace(/^0+/, ''); return s.length >= 7 ? s : ''; }
function skuKey(v){ return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function exVat(v, s){ s = s || settings(); return v == null ? null : r2(s.incVat ? v / (1 + num(s.vatRate) / 100) : v); }
function nameKey(v){ return String(v || '').toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9]+/g, ' ').trim(); }
// Google listing → product: a link you made, then barcode, then our SKU or the supplier's part number as Google's
// product ID (or its last part), then the exact same name. Products with CUSTOM codes are never matched automatically.
function match(rows, list, s, links){
  s = s || settings(); list = list || products(); links = links || (D().marketPrices && D().marketPrices.links) || {};
  var byGtin = {}, bySku = {}, byName = {}, known = {};
  list.forEach(function(p){ if (!p || !p.id || p.deleted === true) return; known[p.id] = true;
    [p.barcode, p.gtin, p.ean, p.upc].forEach(function(c){ var k = gtinKey(c); if (k && !byGtin[k]) byGtin[k] = p.id; });
    [p.sku, p.supplierSku, p.mpn].forEach(function(c){ var k2 = skuKey(c); if (k2 && k2.length >= 3 && !/^(PO)?CUSTOM/.test(k2)) bySku[k2] = bySku[k2] && bySku[k2] !== p.id ? '?' : p.id; });
    if (!/^CUSTOM/i.test(String(p.sku || ''))) { var n = nameKey(p.name); if (n.length >= 8) byName[n] = byName[n] && byName[n] !== p.id ? '?' : p.id; } });
  var out = {}, unmatched = 0, noBenchmark = 0, otherCurrency = 0, left = [];
  (rows || []).forEach(function(r){
    if (!r) return;
    var pid = null, how = '', lk = links[r.offerId || r.id];
    if (lk === '-') { unmatched++; if (left.length < 300) left.push({ k: r.offerId || r.id, t: r.title || '', b: r.benchmark && r.benchmark.v > 0 ? exVat(r.benchmark.v, s) : null, off: true }); return; }
    if (lk && known[lk]) { pid = lk; how = 'your link'; }
    if (!pid) (r.gtin || []).some(function(g){ var k = gtinKey(g); if (k && byGtin[k]) { pid = byGtin[k]; how = 'barcode'; return true; } return false; });
    if (!pid) { var o = String(r.offerId || ''), cands = [o, o.split(/[_~:]/).pop()]; cands.some(function(c){ var k = skuKey(c); if (k && bySku[k] && bySku[k] !== '?') { pid = bySku[k]; how = 'SKU'; return true; } return false; }); }
    if (!pid) { var nk = nameKey(r.title); if (nk && byName[nk] && byName[nk] !== '?') { pid = byName[nk]; how = 'name'; } }
    if (!pid) { unmatched++; if (left.length < 300) left.push({ k: r.offerId || r.id, t: r.title || '', b: r.benchmark && r.benchmark.v > 0 && (!r.benchmark.c || r.benchmark.c === 'GBP') ? exVat(r.benchmark.v, s) : null }); return; }
    if (!r.benchmark || !(r.benchmark.v > 0)) { noBenchmark++; return; }
    if (r.benchmark.c && r.benchmark.c !== 'GBP') { otherCurrency++; return; }
    out[pid] = { b: exVat(r.benchmark.v, s), s: r.suggested && r.suggested.v > 0 && (!r.suggested.c || r.suggested.c === 'GBP') ? exVat(r.suggested.v, s) : null, g: r.price ? r.price.v : null, t: r.title || '', o: r.offerId || '', k: r.offerId || r.id, m: how };
  });
  return { byProduct: out, unmatched: unmatched, noBenchmark: noBenchmark, otherCurrency: otherCurrency, left: left };
}

// ---------- the recommendation ----------
// our price and cost ex VAT; benchmark already ex VAT. Close to the market, never under cost + minimum margin.
function advise(our, cost, bench, s){
  s = s || settings(); our = num(our); cost = num(cost);
  if (!(bench > 0)) return { state: 'none' };
  var diff = our > 0 ? (our - bench) / bench * 100 : null, band = num(s.band), mm = Math.min(90, Math.max(0, num(s.minMargin)));
  var floor = cost > 0 ? r2(cost / (1 - mm / 100)) : 0, target = r2(bench * (1 - num(s.undercut) / 100));
  var out = { state: 'in-line', our: our, bench: bench, diff: diff, floor: floor, target: target, suggested: our };
  if (diff == null) { out.state = 'no-price'; out.suggested = Math.max(floor, target); }
  else if (diff > band) { out.state = 'above'; out.suggested = Math.max(floor, target); }
  else if (diff < -band) { out.state = 'below'; out.suggested = Math.max(floor, target); }
  if (floor && floor > target && out.state !== 'in-line') out.limited = true; // the market is under our minimum margin
  out.suggested = r2(out.suggested);
  out.margin = cost > 0 && out.suggested > 0 ? (out.suggested - cost) / out.suggested * 100 : null;
  out.change = r2(out.suggested - our);
  return out;
}
var LABEL = { 'in-line': 'In line with the market', above: 'Above the market', below: 'Below the market', 'no-price': 'No price set', none: 'No market price yet' };
function linePrice(o, l){ try { if (typeof salesOrderLinePrice === 'function') return salesOrderLinePrice(o, l); } catch (_) {} return num(l.specialPrice != null ? l.specialPrice : l.unitPrice); }
function costOf(p){ return num(p && (p.averageCost || p.landedCost || p.cost)); }

// ---------- server ----------
var st = { conn: null, busy: false, filter: 'above' };
function api(action, body){
  return Promise.resolve(typeof global.__POOL_SHED_AUTH_TOKEN__ === 'function' ? global.__POOL_SHED_AUTH_TOKEN__() : '').then(function(tk){
    return fetch('/api/workspace-health?market-prices=' + action, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .catch(function(){ var e = new Error('Pool Shed could not reach its server to check market prices. Try again shortly.'); e.status = 0; throw e; });
  }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) { var e = new Error(j.error || 'Market prices did not answer.'); e.status = r.status; throw e; } return j; }); });
}
function status(){ return api('status').then(function(j){ st.conn = j; return j; }).catch(function(e){ st.conn = { connected: false, error: e.message }; return st.conn; }); }
function applyRows(j){
  var m = match(j.rows || []), s = store(), day = String(j.at || new Date().toISOString()).slice(0, 10);
  s.at = j.at || new Date().toISOString(); s.byProduct = m.byProduct; s.listings = (j.rows || []).length; s.unmatched = m.unmatched; s.noBenchmark = m.noBenchmark; s.otherCurrency = m.otherCurrency; s.left = m.left; s.rows = (j.rows || []).slice(0, 3000).map(function(r){ return { id: r.id, offerId: r.offerId, title: r.title, gtin: r.gtin, benchmark: r.benchmark, suggested: r.suggested, price: r.price }; });
  Object.keys(m.byProduct).forEach(function(pid){ var h = s.hist[pid] = (s.hist[pid] || []).filter(function(x){ return x[0] !== day; }); h.push([day, m.byProduct[pid].b]); if (h.length > 12) h.splice(0, h.length - 12); });
  return m;
}
function refresh(quiet){
  if (st.busy) return Promise.resolve(); st.busy = true; if (!quiet) redraw();
  return api('refresh', {}).then(function(j){ var m = applyRows(j); save(); notice(); if (!quiet) toast2('Market prices checked: ' + Object.keys(m.byProduct).length + ' product' + (Object.keys(m.byProduct).length === 1 ? '' : 's') + ' matched.'); })
    .catch(function(e){ if (!quiet) toast2(e.message); else console.warn('Market prices skipped', e.message); })
    .then(function(){ st.busy = false; redraw(); });
}
function rowsAll(){
  var s = store(), set = settings();
  return Object.keys(s.byProduct).map(function(pid){ var p = prod(pid); if (!p) return null; var mk = s.byProduct[pid];
    return { p: p, mk: mk, a: advise(num(p.rrp), costOf(p), mk.b, set) }; }).filter(Boolean);
}
function notice(){ var nc = global.PoolShedNotificationsCommand; if (!nc || !nc.create || !on()) return;
  var above = rowsAll().filter(function(x){ return x.a.state === 'above'; });
  if (above.length) nc.create({ category: 'Sales', severity: 'attention', title: above.length + ' product' + (above.length === 1 ? ' is' : 's are') + ' priced above the market', message: 'More than ' + settings().band + '% above the typical price on Google Shopping. Open Reports › Market check.', dedupeKey: 'market-check:' + today() }); }

// ---------- sales order card ----------
function editable(o){ return !o.invoiceId && !/invoic|complete|cancel|dispatch|shipped|closed|void/i.test(String(o.status || '')); }
function orderCard(o){
  if (!on() || !o || !(o.lines || []).length) return '';
  var s = store(), set = settings(), ok = editable(o), rows = [];
  (o.lines || []).forEach(function(l, i){ if (!l || !l.productId || l.lineType === 'shipping') return; var mk = s.byProduct[l.productId]; if (!mk) return; var p = prod(l.productId) || {};
    var a = advise(linePrice(o, l), costOf(p), mk.b, set);
    rows.push('<tr class="mp-' + a.state + '"><td><b>' + esc(p.name || l.description || 'Item') + '</b><small>' + esc(p.sku || '') + '</small></td><td class="num">' + gbp(a.our) + '</td><td class="num">' + gbp(mk.b) + (mk.s ? '<small>Google suggests ' + gbp(mk.s) + '</small>' : '') + '</td><td><span class="mp-tag">' + esc(LABEL[a.state]) + (a.diff != null ? ' ' + pct(a.diff) : '') + '</span>' + (a.limited ? '<small>Matching it would go under your ' + set.minMargin + '% minimum margin</small>' : '') + '</td>' +
      '<td class="num">' + (a.state === 'in-line' ? '—' : gbp(a.suggested) + (a.margin != null ? '<small>' + Math.round(a.margin) + '% margin</small>' : '')) + '</td><td>' + (ok && a.state !== 'in-line' && a.change ? '<span class="mp-acts"><button type="button" class="secondary" data-mp-use="' + esc(o.id) + '|' + i + '|' + a.suggested + '">Use ' + gbp(a.suggested) + '</button></span>' : '') + '</td></tr>'); });
  var head = '<header><h3>Market prices</h3><small>' + (s.at ? 'Google Shopping, checked ' + esc(String(s.at).slice(0, 10)) + ' · prices before VAT' : 'Not checked yet') + '</small></header>';
  if (!rows.length) return '<section class="mp-card">' + head + '<p><small>No market price for the items on this order. Google gives one only for products listed on Google with a barcode.</small></p></section>';
  return '<section class="mp-card">' + head + '<div class="mp-scroll"><table class="mp-table"><thead><tr><th>Item</th><th class="num">Our price</th><th class="num">Market</th><th>Compared</th><th class="num">Recommended</th><th></th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div></section>';
}
function useOnLine(orderId, i, price){
  var o = (D().salesOrders || []).find(function(x){ return x && x.id === orderId; }), l = o && (o.lines || [])[i];
  if (!o || !l || !editable(o)) return toast2('This order can no longer be changed.');
  l.specialPrice = r2(price); l.priceNote = 'Market price check ' + today(); o.updatedAt = new Date().toISOString(); save(); toast2('Line price set to ' + gbp(price) + '.'); redraw();
}

// ---------- Reports › Market check ----------
function page(){
  var set = settings(), s = store(), all = rowsAll(), f = st.filter, admin = isAdmin();
  if (st.conn == null) status().then(redraw);
  var count = function(k){ return all.filter(function(x){ return x.a.state === k; }).length; };
  var list = all.filter(function(x){ return f === 'all' || x.a.state === f; }).sort(function(a, b){ return Math.abs(num(b.a.diff)) - Math.abs(num(a.a.diff)); });
  var conn = st.conn == null ? 'Checking the connection…' : st.conn.connected ? 'Google Merchant Center connected (account ' + esc(st.conn.account) + ').' : st.conn.error ? esc(st.conn.error) : 'Google Merchant Center is not connected yet: the account number and service account key go into Vercel (docs/GOOGLE-MERCHANT-SETUP.md).';
  return '<div class="mp-page"><header class="mp-head"><div><h2>Market check</h2><p>How your prices compare with the typical price for the same item on Google Shopping (Google Merchant Center, free). Google gives a market price only for products you list on Google with a barcode there. Pool Shed matches them to your products by barcode, SKU or supplier part number, the same name, or a link you make once. Prices are compared before VAT.</p></div>' +
    '<div class="mp-acts">' + (on() ? '<button type="button" data-mp-refresh' + (st.busy || !(st.conn && st.conn.connected) ? ' disabled' : '') + '>' + (st.busy ? 'Checking…' : 'Check prices now') + '</button><button type="button" class="secondary" data-mp-csv>Export CSV</button>' : '') + '</div></header>' +
    '<p class="mp-conn">' + conn + (s.at ? ' Last checked ' + esc(String(s.at).slice(0, 16).replace('T', ' ')) + ': ' + num(s.listings) + ' Google listings, ' + all.length + ' matched to products' + (s.unmatched ? ', ' + s.unmatched + ' not matched yet (link them below)' : '') + (s.noBenchmark ? ', ' + s.noBenchmark + ' with no market price from Google yet' : '') + '.' : '') + '</p>' +
    '<section class="mp-settings"><h3>Settings</h3>' + (admin ? '' : '<p><small>An Admin can change these.</small></p>') +
      '<label><input type="checkbox" data-mp-set="on"' + (set.on ? ' checked' : '') + (admin ? '' : ' disabled') + '> Market price check on</label>' +
      '<label>Minimum margin <input type="number" min="0" max="90" step="1" data-mp-set="minMargin" value="' + esc(set.minMargin) + '"' + (admin ? '' : ' disabled') + '> %</label>' +
      '<label>Flag when more than <input type="number" min="1" max="50" step="1" data-mp-set="band" value="' + esc(set.band) + '"' + (admin ? '' : ' disabled') + '> % from the market</label>' +
      '<label>Aim <input type="number" min="0" max="20" step="0.5" data-mp-set="undercut" value="' + esc(set.undercut) + '"' + (admin ? '' : ' disabled') + '> % under the market</label>' +
      '<label><input type="checkbox" data-mp-set="incVat"' + (set.incVat ? ' checked' : '') + (admin ? '' : ' disabled') + '> Google prices include VAT at <input type="number" min="0" max="30" step="0.5" data-mp-set="vatRate" value="' + esc(set.vatRate) + '"' + (admin ? '' : ' disabled') + '> %</label></section>' +
    (on() ? '<nav class="mp-filter">' + [['above', 'Above the market', count('above')], ['below', 'Below the market', count('below')], ['in-line', 'In line', count('in-line')], ['all', 'All matched', all.length]].map(function(x){ return '<button type="button" class="' + (f === x[0] ? 'on' : 'secondary') + '" data-mp-filter="' + x[0] + '">' + x[1] + ' (' + x[2] + ')</button>'; }).join('') + '</nav>' +
      (list.length ? '<div class="mp-scroll"><table class="mp-table"><thead><tr><th>Product</th><th class="num">Our RRP</th><th class="num">Market</th><th>Compared</th><th class="num">Google suggests</th><th class="num">Recommended</th><th class="num">Margin</th><th></th></tr></thead><tbody>' + list.map(function(x){ var a = x.a, mk = x.mk;
        return '<tr class="mp-' + a.state + '"><td><b>' + esc(x.p.name || '') + '</b><small>' + esc(x.p.sku || '') + ' · matched by ' + esc(mk.m) + '</small></td><td class="num">' + gbp(a.our) + '</td><td class="num">' + gbp(mk.b) + '</td><td><span class="mp-tag">' + esc(LABEL[a.state]) + (a.diff != null ? ' ' + pct(a.diff) : '') + '</span>' + (a.limited ? '<small>Under your minimum margin</small>' : '') + '</td><td class="num">' + gbp(mk.s) + '</td><td class="num">' + (a.state === 'in-line' ? '—' : gbp(a.suggested)) + '</td><td class="num">' + (a.margin != null ? Math.round(a.margin) + '%' : '<small>no cost</small>') + '</td><td><span class="mp-acts">' + (admin && a.state !== 'in-line' && a.change ? '<button type="button" class="secondary" data-mp-rrp="' + esc(x.p.id) + '|' + a.suggested + '">Set RRP</button>' : '') + (mk.m === 'name' || mk.m === 'your link' ? '<button type="button" class="secondary" data-mp-link="' + esc(mk.k) + '">Change</button>' : '') + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="mp-empty">' + (s.at ? 'Nothing here.' : 'No prices checked yet.') + '</p>') + leftHtml(s) : '') + '</div>';
}
function leftHtml(s){
  var left = s.left || []; if (!left.length) return '';
  return '<section class="mp-left"><h3>Google listings not matched (' + num(s.unmatched) + ')</h3><p><small>These are on Google but Pool Shed could not tell which product they are (no barcode, SKU or name in common). Link each one once and it is remembered.' + (s.unmatched > left.length ? ' Showing the first ' + left.length + '.' : '') + '</small></p><div class="mp-scroll"><table class="mp-table"><thead><tr><th>Google listing</th><th class="num">Market</th><th></th></tr></thead><tbody>' +
    left.map(function(x){ return '<tr><td><b>' + esc(x.t || 'Untitled') + '</b><small>' + esc(x.k) + (x.off ? ' · set to never match' : '') + '</small></td><td class="num">' + gbp(x.b) + '</td><td><span class="mp-acts"><button type="button" class="secondary" data-mp-link="' + esc(x.k) + '">Link to a product</button></span></td></tr>'; }).join('') + '</tbody></table></div></section>';
}
function rematch(){ var s = store(), m = match(s.rows || []); s.byProduct = m.byProduct; s.unmatched = m.unmatched; s.noBenchmark = m.noBenchmark; s.otherCurrency = m.otherCurrency; s.left = m.left; }
function link(key){
  var s = store(), row = (s.rows || []).find(function(r){ return (r.offerId || r.id) === key; }) || {};
  var ask = global.PoolShedDialog && global.PoolShedDialog.ask; if (!ask) return;
  ask({ title: 'Which product is this?', message: 'Google listing: ' + (row.title || key) + '. Type the Pool Shed SKU. Leave it empty to stop this listing being matched to anything.', confirmLabel: 'Save', fields: [{ name: 'sku', label: 'Pool Shed SKU', value: '' }] }).then(function(v){
    if (!v) return; var want = skuKey(v.sku), links = s.links = s.links || {};
    if (!want) { links[key] = '-'; rematch(); save(); toast2('This listing will not be matched.'); return redraw(); }
    var p = products().find(function(x){ return x && x.deleted !== true && skuKey(x.sku) === want; });
    if (!p) return toast2('No product with SKU ' + v.sku + '.');
    links[key] = p.id; rematch(); save(); toast2('Linked to ' + (p.name || p.sku) + '.'); redraw(); });
}
function csv(){
  var lines = [['Product', 'SKU', 'Our RRP', 'Market (ex VAT)', 'Difference %', 'Google suggests (ex VAT)', 'Recommended', 'Margin at recommended %', 'Matched by']].concat(rowsAll().map(function(x){ return [x.p.name, x.p.sku, x.a.our, x.mk.b, x.a.diff == null ? '' : Math.round(x.a.diff * 10) / 10, x.mk.s == null ? '' : x.mk.s, x.a.suggested, x.a.margin == null ? '' : Math.round(x.a.margin), x.mk.m]; }));
  var text = lines.map(function(r){ return r.map(function(v){ v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'market-check-' + today() + '.csv'; a.click();
}

// ---------- wiring ----------
if (typeof document !== 'undefined' && document.addEventListener) {
  var wrap = function(){
    if (typeof global.salesOrderDetail === 'function' && !global.salesOrderDetail._mp) {
      var baseD = global.salesOrderDetail;
      global.salesOrderDetail = function(o){ var h = baseD.apply(this, arguments); try { if (o && o.id) { var c = orderCard(o), i = h.lastIndexOf('<section class="op-tl'); h = c && i >= 0 ? h.slice(0, i) + c + h.slice(i) : h + c; } } catch (e) { console.warn('Market prices card skipped', e); } return h; }; // above the order history
      global.salesOrderDetail._mp = true; try { salesOrderDetail = global.salesOrderDetail; } catch (_) {}
    }
    if (typeof global.renderAnalytics === 'function' && !global.renderAnalytics._mp) {
      var baseA = global.renderAnalytics;
      global.renderAnalytics = function(){ var sub = ''; try { sub = (typeof activeSubPage !== 'undefined' && activeSubPage.analytics) || ''; } catch (_) {}
        if (sub === 'Market check') { var el = document.getElementById('screen-analytics'), h = page(); if (el) el.innerHTML = h; return h; }
        var out = baseA.apply(this, arguments);
        try { var links = document.querySelector('#screen-analytics .op2-links'); if (links && !links.querySelector('[data-op2-go="analytics|Market check"]')) { var b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.setAttribute('data-op2-go', 'analytics|Market check'); b.textContent = 'Market check'; links.appendChild(b); } } catch (_) {}
        return out; };
      global.renderAnalytics._mp = true; try { renderAnalytics = global.renderAnalytics; } catch (_) {}
    }
  };
  if (document.readyState === 'complete') wrap(); else document.addEventListener('DOMContentLoaded', wrap);
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-mp-use],[data-mp-refresh],[data-mp-filter],[data-mp-csv],[data-mp-rrp],[data-mp-link]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); var d = t.dataset;
    if (d.mpUse) { var u = d.mpUse.split('|'); return useOnLine(u[0], Number(u[1]), Number(u[2])); }
    if (t.hasAttribute('data-mp-refresh')) return refresh(false);
    if (d.mpFilter) { st.filter = d.mpFilter; return redraw(); }
    if (t.hasAttribute('data-mp-csv')) return csv();
    if (d.mpLink) { if (!isAdmin()) return toast2('Only an Admin can link Google listings.'); return link(d.mpLink); }
    if (d.mpRrp) { if (!isAdmin()) return toast2('Only an Admin can change RRPs.'); var r = d.mpRrp.split('|'), p = prod(r[0]); if (!p) return;
      var go = function(){ p.rrp = r2(r[1]); p.updatedAt = new Date().toISOString(); save(); toast2((p.name || 'Product') + ' RRP set to ' + gbp(p.rrp) + '.'); redraw(); };
      return global.PoolShedDialog && global.PoolShedDialog.confirm ? global.PoolShedDialog.confirm({ title: 'Change the RRP?', message: (p.name || 'This product') + ': ' + gbp(p.rrp) + ' to ' + gbp(r[1]) + ' (before VAT). Orders already made keep their prices.', confirmLabel: 'Set RRP' }).then(function(y){ if (y) go(); }) : go(); }
  }, true);
  document.addEventListener('change', function(e){
    var t = e.target.closest && e.target.closest('[data-mp-set]'); if (!t) return;
    if (!isAdmin()) return toast2('Only an Admin can change market price settings.');
    var k = t.dataset.mpSet, s = settings();
    s[k] = t.type === 'checkbox' ? t.checked : Math.max(0, num(t.value)); s.by = me().name || ''; s.at = new Date().toISOString(); save();
    if (k === 'on' && s.on && !(st.conn && st.conn.connected)) status().then(redraw); else redraw();
  }, true);
  // once a day, a little after Pool Shed opens
  global.addEventListener('pool-shed:app-visible', function(){ setTimeout(function(){ try { if (!on()) return; var at = Date.parse(store().at || 0) || 0; if (Date.now() - at < 20 * 36e5) return; status().then(function(c){ if (c && c.connected) refresh(true); }); } catch (_) {} }, 9000); });
}
global.PoolShedMarketPrices = { settings: settings, store: store, match: match, advise: advise, exVat: exVat, orderCard: orderCard, page: page, applyRows: applyRows, rematch: rematch, leftHtml: leftHtml, useOnLine: useOnLine, rowsAll: rowsAll, state: st };
})(typeof window !== 'undefined' ? window : globalThis);
