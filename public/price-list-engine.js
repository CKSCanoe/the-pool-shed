/* Pool Shed supplier price lists (from v1.173): a supplier's price matrix, kept in Pool Shed, applied to the catalogue.
   - Reads the supplier's own spreadsheet (Certikin's account matrix: an account sheet of discount letters, then
     sheets of coded items, liner styles, winter covers and Walu safety covers). Cost = RRP less the discount for the
     item's letter, worked out from the RRP every time, never copied from the sheet's ready-made sizes, which are
     checked and any that disagree are pointed out.
   - Matches each item to a product by the supplier's code. Apply sets the product's cost and RRP (the retail price),
     the supplier's price on the product, and how per-m² items are sized; it keeps what each product was, so it can be
     undone. Change a discount letter and every item with that letter is worked out again.
   - Per-m² items price a quote from the pool: Certikin's own rounding (length x width, rounded up to a whole m²; winter
     covers 1 ft larger all round; Walu from its size table) and its small-liner surcharge.
   Price lists live in data.priceLists. Nothing here leaves the browser. */
(function (global) {
  'use strict';

  function D() { return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
  function me() { try { return (global.__POOL_SHED_CURRENT_USER__ && global.__POOL_SHED_CURRENT_USER__()) || {}; } catch (_) { return {}; } }
  function save() { try { if (typeof global.__POOL_SHED_SAVE_APP_DATA__ === 'function') return global.__POOL_SHED_SAVE_APP_DATA__(); if (typeof saveAppData === 'function') return saveAppData(); } catch (e) { console.warn('Price list save failed', e); } }
  function r2(v) { var n = Number(v); return isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0; }
  function num(v) { if (typeof v === 'number') return isFinite(v) ? v : null; var n = Number(String(v == null ? '' : v).replace(/[£,\s]/g, '')); return String(v == null ? '' : v).trim() !== '' && isFinite(n) ? n : null; }
  function txt(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function up(v) { return txt(v).toUpperCase(); }
  function now() { return new Date().toISOString(); }
  function uid(p) { return p + '-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function gbp(v) { return '£' + Number(v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function X() { return global.PoolShedXlsx; }
  function cell(s, c, r) { return X().cell(s, c, r); }
  function formula(s, c, r) { return X().formula(s, c, r); }
  function costOf(rrp, discount) { return r2(Number(rrp || 0) * (100 - Number(discount || 0)) / 100); }
  // Shows m² properly in names saved with a broken character ("Per m¬2" → "Per m²").
  function tidyName(n) { return String(n == null ? '' : n).replace(/([mM])¬2/g, 'm²').replace(/([mM])\u00c2\u00b2/g, 'm²'); }

  // Certikin's liner styles, by the words on the matrix, to its 30 thou per-m² liner codes.
  var CERTIKIN_LINERS = { 'plain': 'LXXABABH30', 'plain + tile': 'LMOABABH30', 'plain + tile + pattern': 'LMOABMOH30', 'full pattern': 'LXXMOMOH30', 'contemp.': 'LMCOMOMH30', 'contemporary': 'LMCOMOMH30' };
  var CERTIKIN_WINTER = { 'maple': 'WDMG', 'criss cross': 'WDXG' };
  var SIZING = {
    plan: 'Length x width, rounded up to a whole m²',
    overlap: 'Length x width plus 1 ft all round, rounded up to a whole m²',
    table: 'From the maker’s size table (the next standard size up)'
  };

  function texts(sheet) { var out = []; Object.keys(sheet.cells).forEach(function (k) { var v = sheet.cells[k].v; if (typeof v === 'string' && v.trim()) { var m = k.match(/^([A-Z]+)(\d+)$/); out.push({ col: X().colNumber(m[1]), row: Number(m[2]), text: txt(v) }); } }); return out; }
  function find(sheet, re) { return texts(sheet).filter(function (t) { return re.test(t.text); }).sort(function (a, b) { return a.row - b.row || a.col - b.col; }); }
  function letterIn(sheet) { var hit = texts(sheet).map(function (t) { return t.text.match(/(?:discount\s+)?(?:category|group|cat\.?)\s+([A-Z])\b/i); }).filter(Boolean)[0]; return hit ? hit[1].toUpperCase() : ''; }

  // The account sheet: a "Cat." label, then a letter and a discount on each row.
  function readCategories(wb) {
    var cats = {}, account = '', name = '';
    wb.sheets.forEach(function (s) {
      texts(s).forEach(function (t) {
        if (/^account\s*no\.?:?$/i.test(t.text)) { for (var c = t.col + 1; c <= t.col + 3; c++) { var v = cell(s, c, t.row); if (v != null && txt(v)) { account = account || txt(v); break; } } }
        if (/^(account\s*)?name:?$/i.test(t.text)) { for (var c2 = t.col + 1; c2 <= t.col + 3; c2++) { var v2 = cell(s, c2, t.row); if (v2 != null && txt(v2)) { name = name || txt(v2); break; } } }
        if (/^cat\.?$/i.test(t.text) && !Object.keys(cats).length) {
          for (var r = t.row; r < t.row + 40; r++) {
            var letter = txt(cell(s, t.col + 1, r)), pct = num(cell(s, t.col + 2, r));
            if (/^[A-Z]$/.test(letter) && pct != null && pct >= 0 && pct < 100) cats[letter] = pct; else if (r > t.row) break;
          }
        }
      });
    });
    return { categories: cats, account: account, accountName: name };
  }

  function item(o) {
    var it = Object.assign({ key: '', code: '', name: '', section: '', sheet: '', category: '', discount: 0, rrp: 0, unit: 'each', sizing: '', note: '' }, o);
    it.code = up(it.code); it.name = txt(it.name); it.rrp = r2(it.rrp); it.cost = costOf(it.rrp, it.discount);
    it.key = it.code || ('NAME:' + it.sheet + ':' + it.name).toUpperCase();
    return it;
  }

  // A sheet of coded rows (Code, Cat., Item, RRP, Disc., Trade), with ready-made sizes to the right of per-m² rows.
  function readCoded(s, ctx, out, issues) {
    var head = find(s, /^code$/i)[0]; if (!head) return false;
    var hr = head.row, cols = {};
    for (var c = 1; c <= s.maxCol; c++) {
      var h = txt(cell(s, c, hr)).toLowerCase(); if (!h) continue;
      if (/^code$/.test(h)) cols.code = c; else if (/^cat/.test(h)) cols.cat = c; else if (/^(item|description|name|product)/.test(h)) cols.name = c;
      else if (/^(rrp|retail)/.test(h)) { cols.rrp = c; cols.perM2 = /m²|m2|\/m/.test(h); } else if (/^disc/.test(h)) cols.disc = c; else if (/^(trade|nett|net)/.test(h)) cols.trade = c;
    }
    if (!cols.rrp) return false;
    var last = Math.max(cols.code, cols.cat || 0, cols.name || 0, cols.rrp, cols.disc || 0, cols.trade || 0), first = 0;
    for (var r = hr + 1; r <= s.maxRow; r++) if (txt(cell(s, cols.code, r)) && num(cell(s, cols.rrp, r)) != null) { first = r; break; }
    if (!first) return false;
    // The ready-made sizes: the row just above the items whose numbers (to the right of the columns above) are all whole m².
    var areaRow = 0, areas = {};
    for (var ar = first - 1; ar > hr; ar--) {
      var found = {}, n = 0, whole = true;
      for (var ac = last + 1; ac <= s.maxCol; ac++) { var av = num(cell(s, ac, ar)); if (av != null && av > 0) { found[ac] = av; n++; if (Math.abs(av - Math.round(av)) > 1e-9) whole = false; } }
      if (n >= 2 && whole) { areaRow = ar; areas = found; break; }
    }
    function sizeLabel(c) { var a = txt(cell(s, c, hr)), b = txt(cell(s, c + 2, hr)); return a && b ? a + ' x ' + b + ' ft' : (areas[c] + ' m²'); }
    var section = '';
    for (var rr = first; rr <= s.maxRow; rr++) {
      for (var sc = 1; sc < cols.code; sc++) { var st = txt(cell(s, sc, rr)); if (st && num(st) == null) section = st.replace(/\s*\(.*$/, '').trim(); }
      var code = txt(cell(s, cols.code, rr)), rrp = num(cell(s, cols.rrp, rr));
      if (!code || rrp == null) continue;
      var letter = cols.cat ? up(cell(s, cols.cat, rr)) : '', disc = letter && ctx.categories[letter] != null ? ctx.categories[letter] : num(cols.disc ? cell(s, cols.disc, rr) : null);
      if (disc == null) { disc = 0; issues.push({ type: 'no-discount', code: up(code), message: up(code) + ': no discount found for category “' + (letter || '?') + '”, so its cost is the full RRP. Check the account sheet.' }); }
      var sized = 0; Object.keys(areas).forEach(function (k) { var v = num(cell(s, Number(k), rr)); if (v != null && v > 0) sized++; });
      var notes = []; for (var nc = last + 1; nc <= s.maxCol; nc++) { var nv = cell(s, nc, rr); if (typeof nv === 'string' && txt(nv) && num(nv) == null) notes.push(txt(nv)); }
      var it = item({ code: code, name: cols.name ? cell(s, cols.name, rr) : code, section: section, sheet: s.name, category: letter, discount: disc, rrp: rrp, unit: sized >= 2 && cols.perM2 ? 'm2' : 'each', sizing: sized >= 2 && cols.perM2 ? 'plan' : '', note: notes.join(' ') });
      var trade = cols.trade ? num(cell(s, cols.trade, rr)) : null;
      if (trade != null && Math.abs(trade - (rrp * (100 - disc) / 100)) > 0.011) issues.push({ type: 'trade', code: it.code, message: it.code + ': the sheet’s trade price ' + gbp(trade) + ' is not ' + gbp(rrp) + ' less ' + disc + '% (' + gbp(it.cost) + '). Pool Shed uses ' + gbp(it.cost) + '.' });
      if (it.unit === 'm2') {
        var wrong = [];
        Object.keys(areas).map(Number).sort(function (a, b) { return a - b; }).forEach(function (c) { var v = num(cell(s, c, rr)); if (v == null || v <= 0) return; var want = areas[c] * (rrp * (100 - disc) / 100); if (Math.abs(v - want) > 0.02) wrong.push({ label: sizeLabel(c), shown: v, want: want, m2: areas[c] }); });
        if (wrong.length) { var w = wrong[0]; issues.push({ type: 'size-table', code: it.code, sizes: wrong.length, message: it.code + ' (' + it.name + '): ' + wrong.length + ' of the sheet’s ready-made sizes use a different rate, for example ' + w.label + ' shows ' + gbp(w.shown) + ' but ' + w.m2 + ' m² at ' + gbp(it.cost) + ' is ' + gbp(w.want) + '. Pool Shed works every size out from the per-m² rate.' }); }
      }
      out.push(it);
    }
    return true;
  }

  // Liner styles or winter covers: a "Retail" row of per-m² prices under a row of names.
  function readAcross(s, ctx, out, issues) {
    var label = find(s, /^retail(\s*\/\s*m2|\s*\/\s*m²)?$/i)[0]; if (!label) return false;
    var letter = letterIn(s), disc = letter && ctx.categories[letter] != null ? ctx.categories[letter] : null;
    var isLiner = /liner/i.test(s.name), isWinter = /winter/i.test(s.name), overlap = Object.keys(s.cells).some(function (k) { return /\+\s*2\)\s*\*\s*\(/.test(s.cells[k].f || ''); });
    var supplierIsCertikin = /certikin/i.test(ctx.supplier || '');
    var sur = null, endless = '';
    texts(s).forEach(function (t) {
      var m = t.text.match(/less than\s*(\d+(?:\.\d+)?)\s*m(?:2|²)\s*\+\s*£\s*([\d.,]+)/i); if (!m) return;
      if (/endless/i.test(t.text)) endless = t.text; else if (!sur) sur = { under: Number(m[1]), add: num(m[2]), text: t.text };
    });
    var n = 0;
    for (var c = label.col + 1; c <= s.maxCol; c++) {
      var rrp = num(cell(s, c, label.row)); if (rrp == null || rrp <= 0) continue;
      var name = '', thick = '';
      for (var r = label.row - 1; r >= Math.max(1, label.row - 4) && !name; r--) {
        [c, c - 1].forEach(function (cc) { var v = txt(cell(s, cc, r)); if (!v || name) return; if (/thou|micron|mm$/i.test(v)) { thick = thick || v; return; } if (num(v) == null && !/^(retail|disc|trade)/i.test(v)) name = v; });
      }
      if (!name) continue;
      var code = '';
      if (supplierIsCertikin && isLiner && (!thick || /30/.test(thick))) code = CERTIKIN_LINERS[name.toLowerCase()] || '';
      if (supplierIsCertikin && isWinter) code = CERTIKIN_WINTER[name.toLowerCase()] || '';
      var d = disc != null ? disc : 0;
      if (disc == null) issues.push({ type: 'no-discount', code: code || name, message: s.name + ' › ' + name + ': no discount letter found on the sheet, so its cost is the full RRP.' });
      var it = item({ code: code, name: isLiner ? 'Bag liner: ' + name + (thick ? ' (' + thick.replace(/thou/i, ' thou') + ')' : '') + ', per m²' : isWinter ? 'Winter debris cover: ' + name + ', per m² (rectangular)' : name + ', per m²', section: s.name, sheet: s.name, category: letter, discount: d, rrp: rrp, unit: 'm2', sizing: overlap ? 'overlap' : 'plan' });
      if (isLiner && sur) it.surcharge = { under: sur.under, add: sur.add };
      if (isLiner && endless) it.note = endless;
      if (!code) { it.needsCode = true; issues.push({ type: 'no-code', code: it.key, message: s.name + ' › ' + name + ': the sheet has no product code for this, so it can only be added as a new product. Add Certikin’s code to it before ordering.' }); }
      out.push(it); n++;
    }
    if (isWinter && find(s, /r\.?\s*end|radius/i).length) issues.push({ type: 'info', code: 'WINTER-RE', message: 'Winter covers: the roman-end and radius sections are not imported. Their prices stay as they are in the catalogue.' });
    return n > 0;
  }

  // Walu-style sheets: "Retail Per m²" with a name and price on each row below, and a size table of the maker's covers.
  function readDown(s, ctx, out, issues) {
    var label = find(s, /^retail\s+per\s+m(2|²)$/i)[0]; if (!label) return false;
    var letter = letterIn(s), disc = letter && ctx.categories[letter] != null ? ctx.categories[letter] : null;
    if (disc == null) { var pct = texts(s).map(function (t) { return t.text.match(/\((\d+(?:\.\d+)?)\s*%\)/); }).filter(Boolean)[0]; if (pct) disc = Number(pct[1]); }
    // The size table: a row of "18 x 9" labels, then a row per model with a price for each size.
    var sizeHead = 0, sizeCols = {};
    for (var r0 = 1; r0 < label.row && !sizeHead; r0++) { var n0 = 0, cs = {}; for (var c0 = 1; c0 <= s.maxCol; c0++) { var m0 = txt(cell(s, c0, r0)).match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)$/i); if (m0) { cs[c0] = { l: Number(m0[1]), w: Number(m0[2]) }; n0++; } } if (n0 >= 2) { sizeHead = r0; sizeCols = cs; } }
    var brand = /walu/i.test(s.name) ? 'Walu' : '';
    for (var r = label.row + 1; r <= s.maxRow; r++) {
      var name = txt(cell(s, label.col, r)), rrp = num(cell(s, label.col + 1, r));
      if (!name || rrp == null) { if (!name) continue; else continue; }
      var each = /pair|each|per\s+(?!m)/i.test(name), d = disc == null ? 0 : disc, it;
      if (each) it = item({ name: (brand ? brand + ' ' : '') + name, section: s.name, sheet: s.name, category: letter, discount: d, rrp: rrp, unit: 'each' });
      else {
        it = item({ name: (brand ? brand + ' safety cover: ' : '') + name + ', per m²', section: s.name, sheet: s.name, category: letter, discount: d, rrp: rrp, unit: 'm2', sizing: sizeHead ? 'table' : 'plan' });
        if (sizeHead) {
          var row = 0; for (var rr = sizeHead + 1; rr < label.row; rr++) if (txt(cell(s, label.col, rr)).toLowerCase() === name.toLowerCase()) { row = rr; break; }
          var trade = rrp * (100 - d) / 100, sizes = [];
          Object.keys(sizeCols).map(Number).sort(function (a, b) { return a - b; }).forEach(function (c) { var v = num(cell(s, c, row)); if (v != null && v > 0 && trade > 0) sizes.push({ label: sizeCols[c].l + ' x ' + sizeCols[c].w + ' ft', l: sizeCols[c].l, w: sizeCols[c].w, m2: r2(v / trade) }); });
          if (sizes.length) it.sizes = sizes; else it.sizing = 'plan';
        }
      }
      it.needsCode = true;
      issues.push({ type: 'no-code', code: it.key, message: s.name + ' › ' + name + ': the sheet has no product code for this, so it can only be added as a new product. Add the supplier’s code to it before ordering.' });
      out.push(it);
    }
    if (disc == null) issues.push({ type: 'no-discount', code: s.name, message: s.name + ': no discount found, so costs are the full RRP.' });
    return true;
  }

  function parseWorkbook(wb, opts) {
    opts = opts || {};
    var all = []; wb.sheets.forEach(function (s) { texts(s).slice(0, 400).forEach(function (t) { all.push(t.text); }); });
    var supplier = opts.supplier || (all.some(function (t) { return /certikin/i.test(t); }) ? 'Certikin' : '');
    var acct = readCategories(wb), ctx = { categories: acct.categories, supplier: supplier }, items = [], issues = [], read = [];
    wb.sheets.forEach(function (s) {
      if (readCoded(s, ctx, items, issues) || readAcross(s, ctx, items, issues) || readDown(s, ctx, items, issues)) read.push(s.name);
    });
    // The same code twice: keep the first and say so.
    var seen = {}, unique = [];
    items.forEach(function (it) { if (seen[it.key]) { issues.push({ type: 'duplicate', code: it.code, message: it.code + ' appears more than once; the first (' + seen[it.key].sheet + ') is used.' }); return; } seen[it.key] = it; unique.push(it); });
    var title = (supplier || 'Supplier') + ' price list' + (all.map(function (t) { var m = t.match(/\b(20\d\d)\b/); return m && m[1]; }).filter(Boolean)[0] ? ' ' + all.map(function (t) { var m = t.match(/\b(20\d\d)\b/); return m && m[1]; }).filter(Boolean)[0] : '');
    return { supplier: supplier, title: title, fileName: opts.fileName || '', account: acct.account, accountName: acct.accountName, categories: acct.categories, items: unique, issues: issues, sheets: read };
  }

  // ---- Matching against the catalogue --------------------------------------------------------------------------
  function products() { return (D().products || []).filter(function (p) { return p && !p.deleted; }); }
  function sameSupplier(a, b) { return up(a).replace(/\s+(INTERNATIONAL|LTD|LIMITED)\b.*$/, '') === up(b).replace(/\s+(INTERNATIONAL|LTD|LIMITED)\b.*$/, ''); }
  function productFor(list, it, byCode) {
    if (it.code) { var p = byCode[it.code]; if (p) return p; }
    if (it.productId) return products().find(function (x) { return x.id === it.productId; }) || null;
    return null;
  }
  function codeIndex(list) {
    var map = {};
    products().forEach(function (p) {
      var sup = p.preferredSupplier || p.supplier;
      if (list.supplier && sup && !sameSupplier(sup, list.supplier)) return;
      var a = up(p.supplierSku); if (a && !map[a]) map[a] = p;
      var b = up(p.sku).replace(/^PB-[A-Z]+-/, ''); if (b && !map[b]) map[b] = p;
    });
    return map;
  }
  function offerFor(productId, supplier) { return (D().supplierProducts || []).find(function (o) { return o && o.productId === productId && sameSupplier(o.supplier, supplier); }) || null; }

  // One row per item: what the catalogue has now and what the list says. tick: whether Apply changes it by default.
  function compare(list) {
    var byCode = codeIndex(list);
    return list.items.map(function (it) {
      var p = productFor(list, it, byCode), row = { item: it, product: p || null, status: 'new', flags: [], tick: false };
      if (!p) { row.status = it.needsCode ? 'new-no-code' : 'new'; row.tick = true; return row; } // added only when “Also add” is on
      var cost = r2(p.cost), rrp = r2(p.rrp), offer = offerFor(p.id, list.supplier);
      row.before = { cost: cost, rrp: rrp, offerCost: offer ? r2(offer.cost) : null, name: p.name, unit: p.unit };
      var costDiff = Math.abs(cost - it.cost) > 0.005, rrpDiff = Math.abs(rrp - it.rrp) > 0.005, offerDiff = offer && Math.abs(r2(offer.cost) - it.cost) > 0.005;
      var sizingDiff = it.unit === 'm2' && (p.pricedPer !== 'm2' || p.sizing !== it.sizing || JSON.stringify(p.priceSurcharge || null) !== JSON.stringify(it.surcharge || null) || JSON.stringify(p.priceSizes || null) !== JSON.stringify(it.sizes || null));
      var linkDiff = p.priceListId !== list.id || p.priceCategory !== (it.category || '');
      if (/¬/.test(p.name || '')) row.flags.push('name');
      // A size in the name that disagrees with the list (Thermalux 6mm named 12mm): pointed out, never changed.
      var mmP = String(p.name || '').match(/(\d+(?:\.\d+)?)\s*mm\b/i), mmL = String(it.name || '').match(/(\d+(?:\.\d+)?)\s*mm\b/i);
      if (mmP && mmL && mmP[1] !== mmL[1]) { row.flags.push('name-differs'); row.nameNote = 'Named ' + mmP[1] + 'mm here; the price list says ' + mmL[1] + 'mm (' + it.name + ').'; }
      if (rrpDiff && it.rrp < rrp) { row.flags.push('rrp-down'); row.change = r2((it.rrp - rrp) / (rrp || 1) * 100); }
      if (rrpDiff && it.rrp > rrp) row.flags.push('rrp-up');
      if (costDiff) row.flags.push(it.cost > cost ? 'cost-up' : 'cost-down');
      if (offerDiff || !offer) row.flags.push('offer');
      if (sizingDiff) row.flags.push('sizing');
      row.status = costDiff || rrpDiff ? 'changed' : (offerDiff || !offer || sizingDiff || linkDiff || row.flags.indexOf('name') >= 0 ? 'update' : 'same');
      // A lower RRP than the catalogue is not taken without a look: one of the two lists is out of date.
      row.tick = row.status !== 'same' && row.flags.indexOf('rrp-down') < 0;
      return row;
    });
  }
  function summary(rows) {
    var s = { total: rows.length, same: 0, changed: 0, update: 0, 'new': 0, 'new-no-code': 0, check: 0 };
    rows.forEach(function (r) { s[r.status] = (s[r.status] || 0) + 1; if (r.flags.indexOf('rrp-down') >= 0) s.check++; });
    return s;
  }

  // ---- Keeping lists --------------------------------------------------------------------------------------------
  function lists() { var d = D(); if (!Array.isArray(d.priceLists)) d.priceLists = []; return d.priceLists; }
  function getList(id) { return lists().find(function (l) { return l.id === id; }) || null; }
  function addList(parsed) {
    var u = me(), l = { id: uid('PL'), supplier: parsed.supplier || 'Supplier', title: parsed.title || 'Price list', fileName: parsed.fileName || '', account: parsed.account || '', categories: Object.assign({}, parsed.categories), items: parsed.items.map(function (i) { return Object.assign({}, i); }), issues: (parsed.issues || []).slice(), sheets: (parsed.sheets || []).slice(), status: 'Draft', importedAt: now(), importedBy: u.name || u.email || 'Pool Bros', history: [] };
    lists().unshift(l); save(); return l;
  }
  function removeList(id) { var l = getList(id); if (!l) return false; if (l.status === 'Applied') throw new Error('Undo this price list before removing it.'); var a = lists(); a.splice(a.indexOf(l), 1); save(); return true; }

  // A discount letter changes: every item with that letter is worked out again. Apply then updates the products.
  function setDiscount(id, letter, pct) {
    var l = getList(id); if (!l) throw new Error('Price list not found');
    var n = Number(pct); if (!isFinite(n) || n < 0 || n >= 100) throw new Error('Enter a discount from 0 to 99%.');
    letter = up(letter); var before = l.categories[letter]; l.categories[letter] = n;
    var changed = 0; l.items.forEach(function (it) { if (it.category === letter) { it.discount = n; it.cost = costOf(it.rrp, n); changed++; } });
    l.history.push({ at: now(), by: me().name || 'Pool Bros', action: 'discount', letter: letter, from: before, to: n, items: changed });
    save(); return changed;
  }

  function newProductId(d) { var ids = new Set((d.products || []).map(function (p) { return p && p.id; })), n = 1001 + (d.products || []).length; while (ids.has('P-' + n)) n++; return 'P-' + n; }
  function newOfferId(d) { var ids = new Set((d.supplierProducts || []).map(function (o) { return o && o.id; })), n = (d.supplierProducts || []).length + 1; while (ids.has('SP-' + String(n).padStart(5, '0'))) n++; return 'SP-' + String(n).padStart(5, '0'); }
  var KEPT = ['cost', 'rrp', 'name', 'unit', 'pricedPer', 'sizing', 'priceSizes', 'priceSurcharge', 'priceListId', 'priceCategory', 'priceListCode', 'costUpdatedAt'];

  // Apply: keys = the item keys to apply (default: the ticked rows). addNew adds items with no product as new products.
  function apply(id, opts) {
    opts = opts || {};
    var d = D(), l = getList(id); if (!l) throw new Error('Price list not found');
    var rows = compare(l), keys = opts.keys ? new Set(opts.keys) : null, stamp = now(), u = me(), changes = [];
    if (!Array.isArray(d.supplierProducts)) d.supplierProducts = [];
    rows.forEach(function (row) {
      var it = row.item, want = keys ? keys.has(it.key) : row.tick;
      if (!want) return;
      var p = row.product, created = false;
      if (!p) {
        if (!opts.addNew) return;
        var pid = newProductId(d);
        p = { id: pid, sku: it.code ? 'PB-' + up(l.supplier).slice(0, 4) + '-' + it.code : pid, supplierSku: it.code || '', name: it.name, category: it.section || 'Price list', supplier: l.supplier, preferredSupplier: l.supplier, barcode: 'PB' + pid.replace('P-', ''), cost: 0, rrp: 0, trade: 0, wholesale: 0, special: 0, reorder: 0, restockTo: 0, replenishmentEnabled: false, minimumOrderQuantity: 1, orderMultiple: 1, leadTimeDays: 0, unit: 'Each', stockTracked: false, productType: 'Default', status: 'Live', warranty: 'N/A', notes: it.note || '', createdAt: stamp, updatedAt: stamp };
        d.products.push(p); created = true;
        if (!it.code) it.productId = p.id; // no supplier code: the list remembers which product this item became
      }
      var before = {}; KEPT.forEach(function (k) { before[k] = p[k] === undefined ? null : JSON.parse(JSON.stringify(p[k])); });
      var offer = offerFor(p.id, l.supplier), offerBefore = offer ? { id: offer.id, cost: offer.cost, supplierSku: offer.supplierSku, lastUpdated: offer.lastUpdated || null } : null;
      p.cost = it.cost; p.rrp = it.rrp; p.priceListId = l.id; p.priceCategory = it.category || ''; p.priceListCode = it.code || ''; p.costUpdatedAt = stamp;
      if (/¬/.test(p.name || '')) p.name = tidyName(p.name);
      if (it.unit === 'm2') { p.pricedPer = 'm2'; p.sizing = it.sizing || 'plan'; p.unit = 'm²'; if (it.sizes) p.priceSizes = it.sizes.map(function (s) { return Object.assign({}, s); }); else delete p.priceSizes; if (it.surcharge) p.priceSurcharge = Object.assign({}, it.surcharge); else delete p.priceSurcharge; }
      else if (p.pricedPer === 'm2' && before.priceListId) { delete p.pricedPer; delete p.sizing; delete p.priceSizes; delete p.priceSurcharge; }
      p.updatedAt = stamp;
      if (offer) { offer.cost = it.cost; offer.lastUpdated = stamp.slice(0, 10); if (!offer.supplierSku && it.code) offer.supplierSku = it.code; }
      else { offer = { id: newOfferId(d), productId: p.id, supplier: l.supplier, supplierSku: it.code || p.supplierSku || '', cost: it.cost, leadTimeDays: Number(p.leadTimeDays || 0), minQty: 1, packQty: 1, available: true, lastUpdated: stamp.slice(0, 10), notes: 'From ' + l.title }; d.supplierProducts.push(offer); }
      changes.push({ productId: p.id, key: it.key, created: created, before: before, offerId: offer.id, offerBefore: offerBefore, offerCreated: !offerBefore });
    });
    lists().forEach(function (o) { if (o !== l && o.status === 'Applied' && sameSupplier(o.supplier, l.supplier)) o.status = 'Replaced'; });
    l.status = 'Applied'; l.appliedAt = stamp; l.appliedBy = u.name || u.email || 'Pool Bros';
    l.history.push({ at: stamp, by: l.appliedBy, action: 'apply', changes: changes, added: changes.filter(function (c) { return c.created; }).length });
    try { if (global.PoolShedAudit && global.PoolShedAudit.record) global.PoolShedAudit.record({ action: 'Price list applied', category: 'Products', severity: 'info', message: l.title + ': ' + changes.length + ' products updated', entityType: 'priceList', entityId: l.id }); } catch (_) {}
    save();
    return { updated: changes.filter(function (c) { return !c.created; }).length, added: changes.filter(function (c) { return c.created; }).length };
  }

  function referenced(d, productId) {
    var hit = false;
    (d.salesOrders || []).some(function (o) { return (o.lines || []).some(function (x) { return x.productId === productId && (hit = true); }); });
    if (!hit) (d.purchaseOrders || []).some(function (o) { return (o.lines || []).some(function (x) { return x.productId === productId && (hit = true); }); });
    if (!hit) (d.quotes || []).some(function (q) { return (q.sections || []).some(function (s) { return (s.options || []).some(function (o) { return o.productId === productId && (hit = true); }); }); });
    return hit;
  }
  // Undo every Apply of this list, newest first: products and supplier prices go back to what they were.
  // Products the list added are removed unless something already uses them, in which case they stay.
  function undo(id) {
    var d = D(), l = getList(id); if (!l) throw new Error('Price list not found');
    var applies = (l.history || []).filter(function (h) { return h.action === 'apply' && !h.undone; });
    if (!applies.length) throw new Error('Nothing to undo.');
    var kept = 0, restored = 0;
    applies.slice().reverse().forEach(function (h) {
      h.changes.slice().reverse().forEach(function (c) {
        var p = (d.products || []).find(function (x) { return x && x.id === c.productId; });
        if (c.created) { if (p && !referenced(d, p.id)) { l.items.forEach(function (i) { if (i.productId === p.id) delete i.productId; }); d.products.splice(d.products.indexOf(p), 1); d.supplierProducts = (d.supplierProducts || []).filter(function (o) { return o.productId !== c.productId; }); } else kept++; return; }
        if (p) { KEPT.forEach(function (k) { if (c.before[k] === null || c.before[k] === undefined) delete p[k]; else p[k] = c.before[k]; }); p.updatedAt = now(); restored++; }
        var offer = (d.supplierProducts || []).find(function (o) { return o.id === c.offerId; });
        if (offer) { if (c.offerCreated) d.supplierProducts.splice(d.supplierProducts.indexOf(offer), 1); else { offer.cost = c.offerBefore.cost; offer.lastUpdated = c.offerBefore.lastUpdated; } }
      });
      h.undone = now();
    });
    l.status = 'Undone'; l.history.push({ at: now(), by: me().name || 'Pool Bros', action: 'undo', restored: restored, kept: kept });
    var prev = lists().find(function (o) { return o !== l && o.status === 'Replaced' && sameSupplier(o.supplier, l.supplier); }); if (prev) prev.status = 'Applied';
    save();
    return { restored: restored, kept: kept };
  }

  // Fix "m¬2" in product names across the catalogue (a character lost when the catalogue was first imported).
  function brokenNames() { return products().filter(function (p) { return /¬/.test(p.name || ''); }); }
  function fixNames() { var n = 0, stamp = now(); brokenNames().forEach(function (p) { var t = tidyName(p.name); if (t !== p.name) { p.name = t; p.updatedAt = stamp; n++; } }); if (n) save(); return n; }

  // ---- Sizing per-m² products for a pool -----------------------------------------------------------------------
  // layout: the quote's pool (metres). Returns { m2, how } or { m2: 0, why } when it can't be worked out.
  function measure(p, layout) {
    var L = Math.max(0, Number(layout && layout.length) || 0), W = Math.max(0, Number(layout && layout.width) || 0);
    if (!L || !W) return { m2: 0, why: 'Add the pool’s length and width to price this.' };
    var sizing = p && p.sizing || 'plan';
    if (sizing === 'table') {
      var ft = 0.3048, fits = (p.priceSizes || []).filter(function (s) { return s.l * ft >= L - 0.01 && s.w * ft >= W - 0.01; }).sort(function (a, b) { return a.m2 - b.m2; })[0];
      if (!fits) return { m2: 0, why: 'This pool is bigger than the maker’s standard sizes: ask them for a made-to-measure price.' };
      return { m2: fits.m2, how: fits.label + ' cover, ' + fits.m2 + ' m²', size: fits.label };
    }
    var area = sizing === 'overlap' ? (L + 0.6096) * (W + 0.6096) : L * W;
    var m2 = Math.ceil(area - 1e-9);
    return { m2: m2, how: (sizing === 'overlap' ? 'the pool plus 1 ft all round, ' : '') + m2 + ' m²' };
  }
  // The line a per-m² product puts on a quote: qty in m², the price and cost per m² (any small-size surcharge spread
  // over the m² so the order and the purchase order still count m²).
  function quoteLine(p, layout) {
    if (!p || p.pricedPer !== 'm2') return null;
    var m = measure(p, layout); if (!m.m2) return { qty: 0, why: m.why };
    var cost = r2(p.cost), extra = 0, staff = '';
    if (p.priceSurcharge && m.m2 < Number(p.priceSurcharge.under || 0)) { extra = Number(p.priceSurcharge.add || 0); staff = 'Under ' + p.priceSurcharge.under + ' m², the supplier adds ' + gbp(extra) + ' nett. It is in the cost, so the margin is lower; raise the price if you want to pass it on.'; }
    return { qty: m.m2, unitPrice: r2(p.rrp), unitCost: r2((cost * m.m2 + extra) / m.m2), surcharge: extra, how: m.how, note: 'Priced for your pool: ' + m.m2 + ' m²', staff: staff };
  }

  // ---- Purchase orders ------------------------------------------------------------------------------------------
  var OPEN_PO = ['Draft', 'Draft - Review', 'Approved', 'Awaiting Approval', ''];
  function poCheck(po) {
    if (!po || OPEN_PO.indexOf(String(po.status || '')) < 0) return [];
    var byId = {}; products().forEach(function (p) { byId[p.id] = p; });
    return (po.lines || []).map(function (line, i) {
      var p = byId[line.productId]; if (!p || !p.priceListId || line.unitCost == null) return null;
      var offer = offerFor(p.id, po.supplier); if (!offer) return null;
      var now2 = r2(offer.cost), was = r2(line.unitCost); if (Math.abs(now2 - was) < 0.005) return null;
      return { index: i, productId: p.id, sku: p.sku, name: p.name, was: was, now: now2 };
    }).filter(Boolean);
  }
  function poUseCurrent(po) { var rows = poCheck(po); rows.forEach(function (r) { po.lines[r.index].unitCost = r.now; }); if (rows.length) { po.updatedAt = now(); save(); } return rows.length; }

  global.PoolShedPriceLists = {
    parseWorkbook: parseWorkbook, compare: compare, summary: summary, lists: lists, getList: getList, addList: addList, removeList: removeList,
    setDiscount: setDiscount, apply: apply, undo: undo, brokenNames: brokenNames, fixNames: fixNames, tidyName: tidyName,
    measure: measure, quoteLine: quoteLine, poCheck: poCheck, poUseCurrent: poUseCurrent, costOf: costOf, SIZING: SIZING
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
