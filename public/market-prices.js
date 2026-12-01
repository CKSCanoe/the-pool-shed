/* Pool Shed market prices (from v1.111): live market research on products, free.
   - Check market price (on a sales order line, a product's Prices tab, or Reports › Market check): Pool Shed searches
     Google Shopping (UK) through SerpApi's free plan (250 searches a month; key in Vercel), shows the sellers and
     prices, you tick the results that are the same item, and it keeps the typical (median) and lowest price, before
     VAT, for 30 days. Open in Google Shopping is always there too, free and unlimited.
   - A recommended price: as near the market as possible (or a set % under), never below cost plus the minimum margin;
     "Use" puts it on an order line as a special price; Set RRP (Admin, asks first) on the report and product.
   - Optional, for later: Google Merchant Center's free benchmark prices for products listed on Google (needs a shop).
   Off until an Admin switches it on. Nothing is guessed: no market price, no advice. */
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
  s.at = j.at || new Date().toISOString(); s.byProduct = keepSearched(m.byProduct); s.listings = (j.rows || []).length; s.unmatched = m.unmatched; s.noBenchmark = m.noBenchmark; s.otherCurrency = m.otherCurrency; s.left = m.left; s.rows = (j.rows || []).slice(0, 3000).map(function(r){ return { id: r.id, offerId: r.offerId, title: r.title, gtin: r.gtin, benchmark: r.benchmark, suggested: r.suggested, price: r.price }; });
  Object.keys(m.byProduct).forEach(function(pid){ var h = s.hist[pid] = (s.hist[pid] || []).filter(function(x){ return x[0] !== day; }); h.push([day, m.byProduct[pid].b]); if (h.length > 12) h.splice(0, h.length - 12); });
  return m;
}
function keepSearched(fromGoogle){ var old = store().byProduct || {}; Object.keys(old).forEach(function(pid){ if (old[pid] && old[pid].src === 'search' && !fromGoogle[pid]) fromGoogle[pid] = old[pid]; }); return fromGoogle; }

// ---------- Google Shopping search (SerpApi, on demand) ----------
function searchOn(){ return !!(st.conn && st.conn.search); }
function goodCode(c){ c = String(c || '').trim(); return c.length >= 4 && !/^(PO)?CUSTOM/i.test(c) && /\d/.test(c) ? c : ''; }
function queryFor(p){ p = p || {}; var brand = String(p.brand || '').trim(), code = goodCode(p.supplierSku) || goodCode(p.mpn);
  var name = String(p.name || '').replace(/\s+/g, ' ').trim();
  var q = code ? (brand && name.toLowerCase().indexOf(brand.toLowerCase()) < 0 ? brand + ' ' : '') + code : (brand && name.toLowerCase().indexOf(brand.toLowerCase()) < 0 ? brand + ' ' : '') + name;
  return q.slice(0, 150); }
function shopLink(q){ return 'https://www.google.co.uk/search?tbm=shop&q=' + encodeURIComponent(q); }
function median(a){ a = a.slice().sort(function(x, y){ return x - y; }); var n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; }
// which results are the same item: titles with the part number in them; otherwise every new (not used) item
function preselect(offers, p){ var code = skuKey(goodCode(p && p.supplierSku) || goodCode(p && p.mpn));
  var hit = offers.map(function(o){ return !o.used && !!code && skuKey(o.title).indexOf(code) >= 0; });
  return hit.some(Boolean) ? hit : offers.map(function(o){ return !o.used; }); }
function summarise(offers, pick, set){ var pr = offers.filter(function(o, i){ return pick[i]; }).map(function(o){ return exVat(o.price, set); });
  return pr.length ? { b: r2(median(pr)), lo: r2(Math.min.apply(null, pr)), hi: r2(Math.max.apply(null, pr)), n: pr.length } : null; }
function saveSearch(pid, q, offers, pick){
  var p = prod(pid), sm = summarise(offers, pick); if (!p || !sm) return null; var s = store(), at = new Date().toISOString();
  s.byProduct[pid] = { b: sm.b, lo: sm.lo, hi: sm.hi, n: sm.n, s: null, t: p.name || '', k: 'search:' + pid, m: 'Shopping search', src: 'search', q: q, at: at,
    offers: offers.filter(function(o, i){ return pick[i]; }).sort(function(a, b){ return a.price - b.price; }).slice(0, 10).map(function(o){ return { seller: o.seller, price: o.price, title: o.title, link: /^https:\/\//.test(o.link) ? o.link : '' }; }) };
  var h = s.hist[pid] = (s.hist[pid] || []).filter(function(x){ return x[0] !== at.slice(0, 10); }); h.push([at.slice(0, 10), sm.b]); if (h.length > 12) h.splice(0, h.length - 12);
  save(); return s.byProduct[pid];
}
function usage(){ return api('usage').then(function(j){ st.usage = j; return j; }).catch(function(){ return null; }); }
function overlay(html){ var el = document.getElementById('mp-overlay'); if (!html) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'mp-overlay'; el.className = 'mp-overlay'; document.body.appendChild(el); } el.innerHTML = '<div class="mp-dialog" role="dialog" aria-modal="true">' + html + '</div>'; }
function drawResults(){ var r = st.res; if (!r) return overlay('');
  var p = prod(r.pid) || {}, sm = summarise(r.offers || [], r.pick || []), set = settings();
  var body = r.busy ? '<p>Searching Google Shopping…</p>' : r.error ? '<p class="mp-warn">' + esc(r.error) + '</p>' : !(r.offers || []).length ? '<p>No UK results. Try fewer words, the part number only, or Open in Google Shopping.</p>' :
    '<p><small>Tick the results that are the same item (same part, size and pack). Used items are left unticked. Prices shown as listed (with VAT).</small></p><div class="mp-scroll mp-results"><table class="mp-table"><thead><tr><th></th><th>Seller</th><th>Listing</th><th class="num">Price</th></tr></thead><tbody>' +
    r.offers.map(function(o, i){ return '<tr><td><input type="checkbox" data-mp-pick="' + i + '"' + (r.pick[i] ? ' checked' : '') + ' aria-label="Same item"></td><td>' + esc(o.seller || '—') + (o.used ? '<small>Used</small>' : '') + '</td><td>' + (/^https:\/\//.test(o.link) ? '<a href="' + esc(o.link) + '" target="_blank" rel="noopener noreferrer">' + esc(o.title) + '</a>' : esc(o.title)) + (o.delivery ? '<small>' + esc(o.delivery) + '</small>' : '') + '</td><td class="num">' + gbp(o.price) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  var step = st.queueTotal > 1 ? ' <small>(item ' + (st.queueTotal - (st.queue || []).length) + ' of ' + st.queueTotal + ')</small>' : '';
  overlay('<header><h3>Market price: ' + esc(p.name || p.sku || '') + step + '</h3><button type="button" class="secondary" data-mp-close aria-label="Close">Close</button></header>' +
    '<div class="mp-q"><label>Search Google Shopping (UK) for <input data-mp-q value="' + esc(r.q) + '"></label><button type="button" class="secondary" data-mp-search' + (r.busy ? ' disabled' : '') + '>Search</button><a href="' + esc(shopLink(r.q)) + '" target="_blank" rel="noopener noreferrer">Open in Google Shopping</a></div>' +
    '<p><small>' + (st.usage ? st.usage.left + ' of ' + (st.usage.perMonth || 250) + ' searches left this month. ' : '') + 'Each search uses one; the same search again within an hour is free.</small></p>' + body +
    '<footer><span class="mp-sum">' + (sm ? sm.n + ' ticked · typical ' + gbp(sm.b) + ' · lowest ' + gbp(sm.lo) + ' (before VAT' + (set.incVat ? '' : '') + ')' : 'Nothing ticked') + '</span><span class="mp-acts">' + (st.queue && st.queue.length ? '<button type="button" class="secondary" data-mp-skip>Skip</button>' : '') + '<button type="button" class="secondary" data-mp-close>' + (st.queue && st.queue.length ? 'Stop' : 'Cancel') + '</button><button type="button" data-mp-keep' + (sm ? '' : ' disabled') + '>Save market price</button></span></footer>');
}
function startSearch(pid){
  var p = prod(pid); if (!p) return;
  st.res = { pid: pid, q: queryFor(p), offers: [], pick: [], busy: false }; drawResults(); usage().then(drawResults);
  var r = st.res, go = function(){ if (st.res !== r) return; if (searchOn()) runSearch(); else { r.error = 'Market search is not connected yet (the SerpApi key goes into Vercel). You can still use Open in Google Shopping.'; drawResults(); } };
  if (st.conn == null || st.conn.error) { r.busy = true; drawResults(); status().then(function(){ r.busy = false; go(); }); } else go();
}
function runSearch(){
  var r = st.res; if (!r || r.busy) return; var inp = document.querySelector('[data-mp-q]'); if (inp) r.q = inp.value.trim();
  r.busy = true; r.error = ''; drawResults();
  api('search', { q: r.q }).then(function(j){ if (st.res !== r) return; r.offers = j.offers || []; r.pick = preselect(r.offers, prod(r.pid)); })
    .catch(function(e){ if (st.res === r) r.error = e.message; })
    .then(function(){ if (st.res !== r) return; r.busy = false; drawResults(); usage().then(function(){ if (st.res === r) drawResults(); }); });
}
function checkBtn(pid){ return '<button type="button" class="secondary" data-mp-check="' + esc(pid) + '">Check market price</button>'; }
function ageDays(at){ var t = Date.parse(at || ''); return t ? Math.floor((Date.now() - t) / 864e5) : null; }
function sourceNote(mk){ if (!mk) return ''; if (mk.src === 'search') { var d = ageDays(mk.at); return mk.n + ' seller' + (mk.n === 1 ? '' : 's') + ', lowest ' + gbp(mk.lo) + ' · ' + (d === 0 ? 'checked today' : d === 1 ? 'checked yesterday' : 'checked ' + d + ' days ago') + (d > 30 ? ' (old: check again)' : ''); } return 'Merchant Center' + (mk.s ? ' · Google suggests ' + gbp(mk.s) : ''); }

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
  if (st.conn == null && !st.asked) { st.asked = true; status().then(redraw); }
  (o.lines || []).forEach(function(l, i){ if (!l || !l.productId || l.lineType === 'shipping' || /^SHIP/i.test(l.productId)) return; var p = prod(l.productId); if (!p || /^CUSTOM/i.test(String(p.sku || ''))) return; var mk = s.byProduct[l.productId];
    if (!mk) { rows.push('<tr class="mp-none"><td><b>' + esc(p.name || l.description || 'Item') + '</b><small>' + esc(p.sku || '') + '</small></td><td class="num">' + gbp(linePrice(o, l)) + '</td><td class="num">—</td><td><span class="mp-tag">' + LABEL.none + '</span></td><td class="num"><span class="mp-acts">' + checkBtn(p.id) + '<a href="' + esc(shopLink(queryFor(p))) + '" target="_blank" rel="noopener noreferrer">Google Shopping</a></span></td></tr>'); return; }
    var a = advise(linePrice(o, l), costOf(p), mk.b, set);
    rows.push('<tr class="mp-' + a.state + '"><td><b>' + esc(p.name || l.description || 'Item') + '</b><small>' + esc(p.sku || '') + '</small></td><td class="num">' + gbp(a.our) + '</td><td class="num">' + gbp(mk.b) + '<small>' + esc(sourceNote(mk)) + '</small></td><td><span class="mp-tag">' + esc(LABEL[a.state]) + (a.diff != null ? ' ' + pct(a.diff) : '') + '</span>' + (a.limited ? '<small>Matching it would go under your ' + set.minMargin + '% minimum margin</small>' : '') + '</td>' +
      '<td class="num">' + (a.state === 'in-line' ? '—' : gbp(a.suggested) + (a.margin != null ? '<small>' + Math.round(a.margin) + '% margin</small>' : '')) + '<span class="mp-acts">' + (ok && a.state !== 'in-line' && a.change ? '<button type="button" class="secondary" data-mp-use="' + esc(o.id) + '|' + i + '|' + a.suggested + '">Use ' + gbp(a.suggested) + '</button>' : '') + (mk.src === 'search' ? '<button type="button" class="secondary" data-mp-check="' + esc(p.id) + '">Check again</button>' : '') + '</span></td></tr>' + topThree(mk, set)); });
  var todo = unpriced(o), head = '<header><h3>Market prices</h3><span class="mp-acts">' + (todo.length > 1 ? '<button type="button" class="secondary" data-mp-checkall="' + esc(o.id) + '">Check all ' + todo.length + ' not yet priced</button>' : '') + '</span><small>Google Shopping (UK) · prices before VAT</small></header>';
  if (!rows.length) return '';
  return '<section class="mp-card">' + head + '<div class="mp-scroll"><table class="mp-table"><thead><tr><th>Item</th><th class="num">Our price</th><th class="num">Market</th><th>Compared</th><th class="num">Recommended</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div></section>';
}
// the 3 cheapest matching sellers you ticked, with their links: listed price (with VAT) and before VAT to compare
function topThree(mk, set){
  var list = (mk && mk.offers || []).slice().sort(function(a, b){ return a.price - b.price; }).slice(0, 3); if (!list.length) return '';
  return '<tr class="mp-top"><td colspan="5"><span class="mp-top-h">Best prices</span><ol>' + list.map(function(o){ var name = esc(o.seller || 'Seller');
    return '<li><b>' + (/^https:\/\//.test(o.link || '') ? '<a href="' + esc(o.link) + '" target="_blank" rel="noopener noreferrer">' + name + '</a>' : name) + '</b> <span class="mp-top-p">' + gbp(exVat(o.price, set)) + ' before VAT</span> <small>' + gbp(o.price) + ' listed' + (o.title ? ' · ' + esc(String(o.title).slice(0, 90)) : '') + '</small></li>'; }).join('') + '</ol></td></tr>';
}
function unpriced(o){ var s = store(), seen = {};
  return (o.lines || []).map(function(l){ return l && l.productId; }).filter(function(pid){ var p = pid && prod(pid); if (!p || seen[pid] || /^CUSTOM/i.test(String(p.sku || '')) || /^SHIP/i.test(pid) || s.byProduct[pid]) return false; seen[pid] = true; return true; }); }
function checkAll(orderId){ var o = (D().salesOrders || []).find(function(x){ return x && x.id === orderId; }); if (!o) return;
  var list = unpriced(o); if (!list.length) return toast2('Every item on this order has a market price.');
  st.queue = list.slice(1); st.queueTotal = list.length; startSearch(list[0]); }
function next(){ if (st.queue && st.queue.length) { var pid = st.queue.shift(); return startSearch(pid); } st.queue = null; st.queueTotal = 0; }
function useOnLine(orderId, i, price){
  var o = (D().salesOrders || []).find(function(x){ return x && x.id === orderId; }), l = o && (o.lines || [])[i];
  if (!o || !l || !editable(o)) return toast2('This order can no longer be changed.');
  l.specialPrice = r2(price); l.priceNote = 'Market price check ' + today(); o.updatedAt = new Date().toISOString(); save(); toast2('Line price set to ' + gbp(price) + '.'); redraw();
}

// ---------- product Prices tab ----------
function productCard(p){
  if (!on() || !p || !p.id || /^CUSTOM/i.test(String(p.sku || ''))) return '';
  if (st.conn == null && !st.asked) { st.asked = true; status().then(redraw); }
  var mk = store().byProduct[p.id], set = settings(), admin = isAdmin(), q = queryFor(p);
  var links = '<span class="mp-acts">' + checkBtn(p.id).replace('Check market price', mk && mk.src === 'search' ? 'Check again' : 'Check market price') + '<a href="' + esc(shopLink(q)) + '" target="_blank" rel="noopener noreferrer">Open in Google Shopping</a></span>';
  if (!mk) return '<section class="mp-card mp-product"><header><h3>Market price</h3>' + links + '</header><p><small>Not checked yet. Check market price searches Google Shopping (UK) for “' + esc(q) + '”.</small></p></section>';
  var a = advise(num(p.rrp), costOf(p), mk.b, set);
  return '<section class="mp-card mp-product mp-' + a.state + '"><header><h3>Market price</h3>' + links + '</header><div class="mp-facts">' +
    '<div><span>Typical (before VAT)</span><b>' + gbp(mk.b) + '</b><small>' + esc(sourceNote(mk)) + '</small></div>' +
    '<div><span>Our RRP</span><b>' + gbp(a.our) + '</b><small><span class="mp-tag">' + esc(LABEL[a.state]) + (a.diff != null ? ' ' + pct(a.diff) : '') + '</span></small></div>' +
    '<div><span>Recommended RRP</span><b>' + (a.state === 'in-line' ? 'Keep ' + gbp(a.our) : gbp(a.suggested)) + '</b><small>' + (a.margin != null ? Math.round(a.state === 'in-line' ? (a.our - costOf(p)) / a.our * 100 : a.margin) + '% margin' : 'no cost recorded') + (a.limited ? ' · market is under your ' + set.minMargin + '% minimum' : '') + '</small>' + (admin && a.state !== 'in-line' && a.change ? '<span class="mp-acts"><button type="button" class="secondary" data-mp-rrp="' + esc(p.id) + '|' + a.suggested + '">Set RRP</button></span>' : '') + '</div></div>' +
    (mk.offers && mk.offers.length ? '<details><summary>Sellers (' + mk.offers.length + ')</summary><ul class="mp-sellers">' + mk.offers.map(function(o){ return '<li><span>' + (o.link ? '<a href="' + esc(o.link) + '" target="_blank" rel="noopener noreferrer">' + esc(o.seller || 'Seller') + '</a>' : esc(o.seller || 'Seller')) + '<small>' + esc(o.title) + '</small></span><b>' + gbp(o.price) + '</b></li>'; }).join('') + '</ul><small>Prices as listed, with VAT.</small></details>' : '') + '</section>';
}

// ---------- Reports › Market check ----------
function page(){
  var set = settings(), s = store(), all = rowsAll(), f = st.filter, admin = isAdmin();
  if (st.conn == null && !st.asked) { st.asked = true; status().then(function(c){ if (c && c.search) usage().then(redraw); else redraw(); }); }
  var count = function(k){ return all.filter(function(x){ return x.a.state === k; }).length; };
  var list = all.filter(function(x){ return f === 'all' || x.a.state === f; }).sort(function(a, b){ return Math.abs(num(b.a.diff)) - Math.abs(num(a.a.diff)); });
  var conn = st.conn == null ? 'Checking the connection…' : st.conn.error ? esc(st.conn.error) : (st.conn.search ? 'Market search connected' + (st.usage ? ': ' + st.usage.left + ' of ' + (st.usage.perMonth || 250) + ' searches left this month.' : '.') : 'Market search is not connected yet: the SerpApi key goes into Vercel (docs/MARKET-SEARCH-SETUP.md).') + (st.conn.connected ? ' Google Merchant Center connected (account ' + esc(st.conn.account) + ').' : '');
  return '<div class="mp-page"><header class="mp-head"><div><h2>Market check</h2><p>How your prices compare with what UK shops charge for the same item on Google Shopping. Press Check market price on a product, order line or below: Pool Shed searches Google Shopping (free plan, 250 searches a month), you tick the results that are the same item, and it keeps the typical and lowest price for 30 days. Prices are compared before VAT.</p></div>' +
    '<div class="mp-acts">' + (on() ? (st.conn && st.conn.connected ? '<button type="button" class="secondary" data-mp-refresh' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Checking…' : 'Update from Merchant Center') + '</button>' : '') + '<button type="button" class="secondary" data-mp-csv>Export CSV</button>' : '') + '</div></header>' +
    '<p class="mp-conn">' + conn + (s.at ? ' Last checked ' + esc(String(s.at).slice(0, 16).replace('T', ' ')) + ': ' + num(s.listings) + ' Google listings, ' + all.length + ' matched to products' + (s.unmatched ? ', ' + s.unmatched + ' not matched yet (link them below)' : '') + (s.noBenchmark ? ', ' + s.noBenchmark + ' with no market price from Google yet' : '') + '.' : '') + '</p>' +
    (on() ? '<form class="mp-find" data-mp-find><label>Check a product: SKU <input name="sku" placeholder="e.g. PB-CPC-PHMIN15" autocomplete="off"></label><button type="submit" class="secondary">Check market price</button></form>' : '') +
    '<section class="mp-settings"><h3>Settings</h3>' + (admin ? '' : '<p><small>An Admin can change these.</small></p>') +
      '<label><input type="checkbox" data-mp-set="on"' + (set.on ? ' checked' : '') + (admin ? '' : ' disabled') + '> Market price check on</label>' +
      '<label>Minimum margin <input type="number" min="0" max="90" step="1" data-mp-set="minMargin" value="' + esc(set.minMargin) + '"' + (admin ? '' : ' disabled') + '> %</label>' +
      '<label>Flag when more than <input type="number" min="1" max="50" step="1" data-mp-set="band" value="' + esc(set.band) + '"' + (admin ? '' : ' disabled') + '> % from the market</label>' +
      '<label>Aim <input type="number" min="0" max="20" step="0.5" data-mp-set="undercut" value="' + esc(set.undercut) + '"' + (admin ? '' : ' disabled') + '> % under the market</label>' +
      '<label><input type="checkbox" data-mp-set="incVat"' + (set.incVat ? ' checked' : '') + (admin ? '' : ' disabled') + '> Google Shopping prices include VAT at <input type="number" min="0" max="30" step="0.5" data-mp-set="vatRate" value="' + esc(set.vatRate) + '"' + (admin ? '' : ' disabled') + '> %</label></section>' +
    (on() ? '<nav class="mp-filter">' + [['above', 'Above the market', count('above')], ['below', 'Below the market', count('below')], ['in-line', 'In line', count('in-line')], ['all', 'All matched', all.length]].map(function(x){ return '<button type="button" class="' + (f === x[0] ? 'on' : 'secondary') + '" data-mp-filter="' + x[0] + '">' + x[1] + ' (' + x[2] + ')</button>'; }).join('') + '</nav>' +
      (list.length ? '<div class="mp-scroll"><table class="mp-table"><thead><tr><th>Product</th><th class="num">Our RRP</th><th class="num">Market</th><th>Compared</th><th class="num">Google suggests</th><th class="num">Recommended</th><th class="num">Margin</th><th></th></tr></thead><tbody>' + list.map(function(x){ var a = x.a, mk = x.mk;
        return '<tr class="mp-' + a.state + '"><td><b>' + esc(x.p.name || '') + '</b><small>' + esc(x.p.sku || '') + (mk.src === 'search' ? '' : ' · matched by ' + esc(mk.m)) + '</small></td><td class="num">' + gbp(a.our) + '</td><td class="num">' + gbp(mk.b) + '<small>' + esc(sourceNote(mk)) + '</small></td><td><span class="mp-tag">' + esc(LABEL[a.state]) + (a.diff != null ? ' ' + pct(a.diff) : '') + '</span>' + (a.limited ? '<small>Under your minimum margin</small>' : '') + '</td><td class="num">' + gbp(mk.s) + '</td><td class="num">' + (a.state === 'in-line' ? '—' : gbp(a.suggested)) + '</td><td class="num">' + (a.margin != null ? Math.round(a.margin) + '%' : '<small>no cost</small>') + '</td><td><span class="mp-acts">' + (admin && a.state !== 'in-line' && a.change ? '<button type="button" class="secondary" data-mp-rrp="' + esc(x.p.id) + '|' + a.suggested + '">Set RRP</button>' : '') + (mk.m === 'name' || mk.m === 'your link' ? '<button type="button" class="secondary" data-mp-link="' + esc(mk.k) + '">Change</button>' : '') + (mk.src === 'search' ? '<button type="button" class="secondary" data-mp-check="' + esc(x.p.id) + '">Check again</button>' : '') + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="mp-empty">' + (all.length ? 'Nothing here.' : 'No market prices yet. Use Check market price on a product or order.') + '</p>') + leftHtml(s) : '') + '</div>';
}
function leftHtml(s){
  var left = s.left || []; if (!left.length) return '';
  return '<section class="mp-left"><h3>Google listings not matched (' + num(s.unmatched) + ')</h3><p><small>These are on Google but Pool Shed could not tell which product they are (no barcode, SKU or name in common). Link each one once and it is remembered.' + (s.unmatched > left.length ? ' Showing the first ' + left.length + '.' : '') + '</small></p><div class="mp-scroll"><table class="mp-table"><thead><tr><th>Google listing</th><th class="num">Market</th><th></th></tr></thead><tbody>' +
    left.map(function(x){ return '<tr><td><b>' + esc(x.t || 'Untitled') + '</b><small>' + esc(x.k) + (x.off ? ' · set to never match' : '') + '</small></td><td class="num">' + gbp(x.b) + '</td><td><span class="mp-acts"><button type="button" class="secondary" data-mp-link="' + esc(x.k) + '">Link to a product</button></span></td></tr>'; }).join('') + '</tbody></table></div></section>';
}
function rematch(){ var s = store(), m = match(s.rows || []); s.byProduct = keepSearched(m.byProduct); s.unmatched = m.unmatched; s.noBenchmark = m.noBenchmark; s.otherCurrency = m.otherCurrency; s.left = m.left; }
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
    // v1.113: the Market prices card sits on the order's Items & Pricing and Cost & Margin tabs. Items & Pricing is
    // drawn by the order screen itself (below the items, above the Timeline); Cost & Margin through the tab content.
    if (typeof global.salesOrderDetail === 'function' && !global.salesOrderDetail._mp) {
      var baseD = global.salesOrderDetail;
      global.salesOrderDetail = function(o){ var h = baseD.apply(this, arguments);
        try { var tab = typeof salesOrderTab !== 'undefined' ? salesOrderTab : ''; if (o && o.id && tab === 'products' && h.indexOf('class="mp-card') < 0) { var c = orderCard(o), i = h.lastIndexOf('<section class="op-tl'); h = c && i >= 0 ? h.slice(0, i) + c + h.slice(i) : h + c; } } catch (e) { console.warn('Market prices card skipped', e); }
        return h; };
      global.salesOrderDetail._mp = true; try { salesOrderDetail = global.salesOrderDetail; } catch (_) {}
    }
    if (typeof global.salesOrderTabContent === 'function' && !global.salesOrderTabContent._mp) {
      var baseT = global.salesOrderTabContent;
      global.salesOrderTabContent = function(o){ var h = baseT.apply(this, arguments);
        try { var tab = typeof salesOrderTab !== 'undefined' ? salesOrderTab : ''; if (o && o.id && tab === 'cost') h = orderCard(o) + h; } catch (e) { console.warn('Market prices card skipped', e); }
        return h; };
      global.salesOrderTabContent._mp = true; try { salesOrderTabContent = global.salesOrderTabContent; } catch (_) {}
    }
    if (typeof global.productPricesTab === 'function' && !global.productPricesTab._mp) {
      var baseP = global.productPricesTab;
      global.productPricesTab = function(p){ var h = baseP.apply(this, arguments); try { h += productCard(p); } catch (e) { console.warn('Market price card skipped', e); } return h; };
      global.productPricesTab._mp = true; try { productPricesTab = global.productPricesTab; } catch (_) {}
    }
    // the product page (one-page editor): the market price card goes under Pricing
    if (typeof global.renderProducts === 'function' && !global.renderProducts._mp) {
      var baseR = global.renderProducts;
      global.renderProducts = function(){ var out = baseR.apply(this, arguments);
        try { var sid = typeof selectedProductId !== 'undefined' ? selectedProductId : '', scr = document.getElementById('screen-products');
          if (sid && scr && !scr.querySelector('.mp-product')) { var cards = [].slice.call(scr.querySelectorAll('.pe-card')), anchor = cards.filter(function(c){ var h = c.querySelector('h3'); return h && /^(Pricing|Price and code|Variants)/.test(h.textContent); }).pop();
            var html = anchor ? productCard(prod(sid)) : ''; if (html) anchor.insertAdjacentHTML('afterend', html); } } catch (e) { console.warn('Market price card skipped', e); }
        return out; };
      global.renderProducts._mp = true; try { renderProducts = global.renderProducts; } catch (_) {}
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
    var t = e.target.closest && e.target.closest('[data-mp-use],[data-mp-refresh],[data-mp-filter],[data-mp-csv],[data-mp-rrp],[data-mp-link],[data-mp-check],[data-mp-close],[data-mp-search],[data-mp-keep],[data-mp-checkall],[data-mp-skip]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); var d = t.dataset;
    if (d.mpCheck) { st.queue = null; st.queueTotal = 0; return startSearch(d.mpCheck); }
    if (d.mpCheckall) return checkAll(d.mpCheckall);
    if (t.hasAttribute('data-mp-skip')) { st.res = null; overlay(''); return next(); }
    if (t.hasAttribute('data-mp-close')) { st.res = null; st.queue = null; st.queueTotal = 0; overlay(''); return redraw(); }
    if (t.hasAttribute('data-mp-search')) return runSearch();
    if (t.hasAttribute('data-mp-keep')) { var rs = st.res; if (!rs) return; var kept = saveSearch(rs.pid, rs.q, rs.offers, rs.pick); st.res = null; overlay(''); if (kept) toast2('Market price saved: typical ' + gbp(kept.b) + ' before VAT from ' + kept.n + ' seller' + (kept.n === 1 ? '' : 's') + '.'); redraw(); return next(); }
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
    var pk = e.target.closest && e.target.closest('[data-mp-pick]');
    if (pk && st.res) { st.res.pick[Number(pk.dataset.mpPick)] = pk.checked; var sm = summarise(st.res.offers, st.res.pick), el = document.querySelector('#mp-overlay .mp-sum'), kb = document.querySelector('#mp-overlay [data-mp-keep]');
      if (el) el.textContent = sm ? sm.n + ' ticked · typical ' + gbp(sm.b) + ' · lowest ' + gbp(sm.lo) + ' (before VAT)' : 'Nothing ticked'; if (kb) kb.disabled = !sm; return; }
    var t = e.target.closest && e.target.closest('[data-mp-set]'); if (!t) return;
    if (!isAdmin()) return toast2('Only an Admin can change market price settings.');
    var k = t.dataset.mpSet, s = settings();
    s[k] = t.type === 'checkbox' ? t.checked : Math.max(0, num(t.value)); s.by = me().name || ''; s.at = new Date().toISOString(); save();
    if (k === 'on' && s.on && !(st.conn && st.conn.connected)) status().then(redraw); else redraw();
  }, true);
  document.addEventListener('submit', function(e){
    var f = e.target.closest && e.target.closest('[data-mp-find]'); if (!f) return; e.preventDefault();
    var want = skuKey(f.elements.sku.value), p = want && products().find(function(x){ return x && x.deleted !== true && skuKey(x.sku) === want; });
    if (!p) return toast2('No product with that SKU.'); startSearch(p.id);
  }, true);
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && st.res) { st.res = null; st.queue = null; st.queueTotal = 0; overlay(''); return; }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-mp-q]')) { e.preventDefault(); runSearch(); }
  }, true);
  // once a day, a little after Pool Shed opens
  global.addEventListener('pool-shed:app-visible', function(){ setTimeout(function(){ try { if (!on()) return; var at = Date.parse(store().at || 0) || 0; if (Date.now() - at < 20 * 36e5) return; status().then(function(c){ if (c && c.connected) refresh(true); }); } catch (_) {} }, 9000); });
}
global.PoolShedMarketPrices = { topThree: topThree, unpriced: unpriced, checkAll: checkAll, queryFor: queryFor, preselect: preselect, summarise: summarise, saveSearch: saveSearch, productCard: productCard, startSearch: startSearch, settings: settings, store: store, match: match, advise: advise, exVat: exVat, orderCard: orderCard, page: page, applyRows: applyRows, rematch: rematch, leftHtml: leftHtml, useOnLine: useOnLine, rowsAll: rowsAll, state: st };
})(typeof window !== 'undefined' ? window : globalThis);
