/* Pool Shed › Product Hub › Price Lists (from v1.173): upload a supplier's price matrix (.xlsx), see what it would
   change in the catalogue, apply it, undo it. Purchase orders still in draft point out lines whose cost is not the
   supplier's current price. Only people who can see supplier costs see this page. The engine is price-list-engine.js. */
(function (global) {
  'use strict';
  var PL = function () { return global.PoolShedPriceLists; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function gbp(v) { return v == null || v === '' ? '—' : '£' + Number(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function D() { return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
  function toast2(m) { try { (global.toast || console.log)(m); } catch (_) {} }
  function redraw() { if (typeof global.render === 'function') global.render(); }
  function canSee() { try { return typeof global.__POOL_SHED_CAN_FINANCIAL__ === 'function' ? !!global.__POOL_SHED_CAN_FINANCIAL__('supplierCosts') : true; } catch (_) { return true; } }
  function canEdit() { try { return canSee() && (typeof global.__POOL_SHED_CAN_ACCESS__ === 'function' ? !!global.__POOL_SHED_CAN_ACCESS__('products', 'edit') : true); } catch (_) { return canSee(); } }
  function when(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  function confirmBox(o) { return global.PoolShedDialog && global.PoolShedDialog.confirm ? global.PoolShedDialog.confirm(o) : Promise.resolve(global.confirm ? global.confirm(o.title + '\n\n' + o.message) : true); }
  var SECTION = 'Price Lists';
  var st = global.__poolShedPriceListState = global.__poolShedPriceListState || { open: '', filter: 'changes', q: '', ticks: null, addNew: false, busy: false };

  function margin(rrp, cost) { return rrp > 0 ? Math.round((rrp - cost) / rrp * 100) + '%' : '—'; }
  function arrow(before, after) { if (before == null) return '<b>' + gbp(after) + '</b>'; if (Math.abs(before - after) < 0.005) return gbp(after); return '<s>' + gbp(before) + '</s> <b>' + gbp(after) + '</b>'; }
  var FLAG = { 'rrp-down': ['warn', 'RRP would go down: check with the supplier'], 'rrp-up': ['info', 'RRP up'], 'cost-up': ['info', 'Cost up'], 'cost-down': ['good', 'Cost down'], 'offer': ['neutral', 'Supplier price updated'], 'sizing': ['neutral', 'Priced per m²'], 'name': ['neutral', 'm² fixed in the name'], 'name-differs': ['warn', 'Name differs'] };
  var STATUS = { same: ['good', 'Up to date'], changed: ['info', 'Price change'], update: ['neutral', 'Details to update'], 'new': ['warn', 'Not in the catalogue'], 'new-no-code': ['warn', 'Not in the catalogue · no code'] };
  function pill(t, label) { return '<span class="ph-pill ' + esc(t) + '">' + esc(label) + '</span>'; }

  function rowsFor(l) { var rows = PL().compare(l); if (!st.ticks || st.ticksFor !== l.id) { st.ticks = new Set(rows.filter(function (r) { return r.tick; }).map(function (r) { return r.item.key; })); st.ticksFor = l.id; } return rows; }
  function visible(rows) {
    var q = st.q.trim().toLowerCase();
    return rows.filter(function (r) {
      if (st.filter === 'changes' && !(r.status === 'changed' || r.status === 'update')) return false;
      if (st.filter === 'check' && !(r.flags.indexOf('rrp-down') >= 0 || r.flags.indexOf('name-differs') >= 0)) return false;
      if (st.filter === 'new' && r.status.indexOf('new') !== 0) return false;
      if (st.filter === 'same' && r.status !== 'same') return false;
      if (q && (r.item.code + ' ' + r.item.name + ' ' + (r.product ? r.product.name + ' ' + r.product.sku : '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  function listsPage() {
    var ls = PL().lists(), broken = PL().brokenNames().length, edit = canEdit();
    var body = '<section class="pl-card pl-upload"><div><h3>Upload a supplier’s price list</h3><p>The Excel file the supplier sends (.xlsx), as it is. Pool Shed reads it here, shows what would change, and changes nothing until you press Apply. Cost is worked out from each item’s RRP and its discount letter, so a discount change updates every cost at once.</p></div>' +
      (edit ? '<label class="pl-file"><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-pl-file><span>' + (st.busy ? 'Reading…' : 'Choose the .xlsx file') + '</span></label>' : '<p class="pl-muted">Only people who can edit products can upload a price list.</p>') + '</section>';
    if (broken && edit) body += '<section class="pl-card pl-tidy"><div><h3>' + broken + ' product name' + (broken === 1 ? ' shows' : 's show') + ' “m¬2” instead of “m²”</h3><p>A character was lost when the catalogue was first imported. Fixing it changes only those names.</p></div><button type="button" class="secondary" data-pl-fixnames>Fix the names</button></section>';
    body += '<section class="pl-card"><h3>Price lists</h3>' + (ls.length ? '<div class="pl-scroll"><table class="pl-table"><thead><tr><th>Price list</th><th>Supplier</th><th class="num">Items</th><th>Uploaded</th><th>Status</th><th></th></tr></thead><tbody>' + ls.map(function (l) {
      var tone = l.status === 'Applied' ? 'good' : l.status === 'Draft' ? 'warn' : 'neutral';
      return '<tr><td><b>' + esc(l.title) + '</b><small>' + esc(l.fileName || '') + '</small></td><td>' + esc(l.supplier) + '</td><td class="num">' + l.items.length + '</td><td>' + esc(when(l.importedAt)) + '<small>' + esc(l.importedBy || '') + '</small></td><td>' + pill(tone, l.status) + (l.appliedAt ? '<small>' + esc(when(l.appliedAt)) + '</small>' : '') + '</td><td class="num"><button type="button" class="secondary" data-pl-open="' + esc(l.id) + '">Open</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="pl-muted">No price lists yet. Upload one above.</p>') + '</section>';
    return shell('Supplier price lists', body, '');
  }

  function shell(title, body, actions) {
    return '<div class="product-hub-v111 pl-page"><header class="ph-page-head"><div><div class="ph-kicker">PRODUCT MASTER / PRICE LISTS</div><h1>' + esc(title) + '</h1><p>Supplier costs and RRPs, kept in step with the catalogue, sales orders, purchase orders and quotes.</p></div><div class="ph-head-actions">' + (actions || '') + '</div></header>' + body + '</div>';
  }

  function listPage(l) {
    var rows = rowsFor(l), sum = PL().summary(rows), edit = canEdit() && l.status !== 'Undone', shown = visible(rows), cap = 500;
    var ticked = rows.filter(function (r) { return st.ticks.has(r.item.key) && (r.product || st.addNew); }).length, news = rows.filter(function (r) { return !r.product && st.ticks.has(r.item.key); }).length;
    var kpi = function (label, n, sub, f) { return '<button type="button" class="pl-kpi' + (st.filter === f ? ' on' : '') + '" data-pl-filter="' + f + '"><small>' + esc(label) + '</small><strong>' + n + '</strong><span>' + esc(sub) + '</span></button>'; };
    var head = '<div class="pl-kpis">' + kpi('Changes', sum.changed + sum.update, sum.changed + ' price, ' + sum.update + ' details', 'changes') + kpi('To check', rows.filter(function (r) { return r.flags.indexOf('rrp-down') >= 0 || r.flags.indexOf('name-differs') >= 0; }).length, 'lower RRPs and names', 'check') + kpi('Not in the catalogue', sum['new'] + sum['new-no-code'], 'can be added', 'new') + kpi('Up to date', sum.same, 'no change', 'same') + kpi('All', sum.total, 'items on the list', 'all') + '</div>';
    var cats = Object.keys(l.categories || {}).sort();
    var disc = cats.length ? '<section class="pl-card"><h3>Discount letters</h3><p class="pl-muted">Cost = RRP less the discount for the item’s letter. Change one and every item with that letter is worked out again; Apply then updates the catalogue.</p><div class="pl-cats">' + cats.map(function (c) { var n = l.items.filter(function (i) { return i.category === c; }).length; return '<label class="pl-cat"><span>' + esc(c) + '</span><input type="number" min="0" max="99" step="0.5" value="' + esc(l.categories[c]) + '" data-pl-cat="' + esc(c) + '"' + (edit ? '' : ' disabled') + '><em>% off · ' + n + ' item' + (n === 1 ? '' : 's') + '</em></label>'; }).join('') + '</div></section>' : '';
    var issues = (l.issues || []).length ? '<section class="pl-card pl-issues"><h3>Things to know about this sheet</h3><ul>' + l.issues.filter(function (i) { return i.type !== 'no-code'; }).map(function (i) { return '<li class="pl-issue ' + esc(i.type) + '">' + esc(i.message) + '</li>'; }).join('') + (l.issues.some(function (i) { return i.type === 'no-code'; }) ? '<li class="pl-issue no-code">' + l.issues.filter(function (i) { return i.type === 'no-code'; }).length + ' items have no product code on the sheet (' + esc(l.items.filter(function (i) { return i.needsCode; }).map(function (i) { return i.name; }).slice(0, 4).join(', ')) + '). They can be added as products; add the supplier’s code to them before ordering.</li>' : '') + '</ul></section>' : '';
    var table = '<section class="pl-card"><div class="pl-toolbar"><input type="search" placeholder="Search code or name" value="' + esc(st.q) + '" data-pl-search><span class="pl-muted">' + shown.length + ' of ' + rows.length + '</span>' + (edit ? '<button type="button" class="secondary" data-pl-tickall>Tick all shown</button><button type="button" class="secondary" data-pl-untickall>Untick all shown</button>' : '') + '</div><div class="pl-scroll"><table class="pl-table pl-items"><thead><tr><th></th><th>Code</th><th>Item</th><th>Letter</th><th class="num">RRP (sell)</th><th class="num">Cost</th><th class="num">Margin</th><th>Priced</th><th>What changes</th></tr></thead><tbody>' +
      shown.slice(0, cap).map(function (r) {
        var it = r.item, p = r.product, b = r.before || {}, flags = r.flags.filter(function (f) { return f !== 'sizing'; }).map(function (f) { var x = FLAG[f]; return x ? pill(x[0], f === 'rrp-down' ? 'RRP ' + r.change + '%: check with the supplier' : x[1]) : ''; }).join(' ');
        var per = it.unit === 'm2' ? pill('info', 'per m²') + '<small>' + esc(PL().SIZING[it.sizing] || '') + (it.surcharge ? '; under ' + it.surcharge.under + ' m² + ' + gbp(it.surcharge.add) + ' nett' : '') + '</small>' : 'each';
        return '<tr class="pl-row ' + esc(r.status) + '"><td>' + (edit && r.status !== 'same' ? '<input type="checkbox" aria-label="Apply ' + esc(it.code || it.name) + '" data-pl-tick="' + esc(it.key) + '"' + (st.ticks.has(it.key) ? ' checked' : '') + '>' : '') + '</td><td><b>' + esc(it.code || '—') + '</b>' + (p ? '<small>' + esc(p.sku) + '</small>' : '') + '</td><td>' + esc(p ? p.name : it.name) + (p && PL().tidyName(p.name) !== p.name ? '' : '') + '<small>' + esc(it.section || it.sheet) + (it.note ? ' · ' + esc(it.note.slice(0, 120)) : '') + '</small>' + (r.nameNote ? '<small class="pl-warn">' + esc(r.nameNote) + '</small>' : '') + '</td><td>' + esc(it.category || '—') + '<small>' + esc(it.discount) + '% off</small></td><td class="num">' + arrow(p ? b.rrp : null, it.rrp) + '</td><td class="num">' + arrow(p ? b.cost : null, it.cost) + '</td><td class="num">' + margin(it.rrp, it.cost) + '</td><td>' + per + '</td><td>' + pill(STATUS[r.status][0], STATUS[r.status][1]) + ' ' + flags + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (shown.length > cap ? '<p class="pl-muted">Showing the first ' + cap + '. Search to find the rest.</p>' : '') + '</section>';
    var undoable = (l.history || []).some(function (h) { return h.action === 'apply' && !h.undone; });
    var foot = edit ? '<section class="pl-card pl-apply"><div><b>' + ticked + ' ticked</b><span class="pl-muted"> · applied to products, their ' + esc(l.supplier) + ' supplier price, and per-m² sizing. Orders, purchase orders and accepted quotes already made keep their prices. Draft quotes priced “From the price list” use the new prices next time they are opened.</span>' +
      (sum['new'] + sum['new-no-code'] ? '<label class="pl-check"><input type="checkbox" data-pl-addnew' + (st.addNew ? ' checked' : '') + '> Also add the ' + (news || 0) + ' ticked items that are not in the catalogue as new products</label>' : '') + '</div><div class="pl-acts">' + (undoable ? '<button type="button" class="secondary" data-pl-undo="' + esc(l.id) + '">Undo this price list</button>' : '') + (l.status === 'Draft' ? '<button type="button" class="secondary" data-pl-remove="' + esc(l.id) + '">Remove</button>' : '') + '<button type="button" class="primary" data-pl-apply="' + esc(l.id) + '"' + (ticked ? '' : ' disabled') + '>Apply ' + ticked + ' change' + (ticked === 1 ? '' : 's') + '</button></div></section>' : '';
    var status = '<p class="pl-status"><b>' + esc(l.title) + '</b> ' + pill(l.status === 'Applied' ? 'good' : l.status === 'Draft' ? 'warn' : 'neutral', l.status) + ' Uploaded ' + esc(when(l.importedAt)) + ' by ' + esc(l.importedBy || '') + (l.appliedAt ? ' · applied ' + esc(when(l.appliedAt)) + ' by ' + esc(l.appliedBy || '') : '') + (l.fileName ? ' · ' + esc(l.fileName) : '') + '</p>';
    return shell(l.title, status + head + foot + table + disc + issues, '<button type="button" class="secondary" data-pl-back>All price lists</button>');
  }

  function page() {
    if (!canSee()) return shell('Supplier price lists', '<section class="pl-card"><p>Supplier costs are hidden for your role. Ask an Admin if you need to see price lists.</p></section>', '');
    var l = st.open ? PL().getList(st.open) : null;
    return l ? listPage(l) : listsPage();
  }

  function draw() { var el = document.getElementById('screen-products'); if (!el) return; var f = document.activeElement; if (f && el.contains(f) && f.blur) f.blur(); el.innerHTML = page(); }
  function onPage() { try { return typeof active !== 'undefined' && active === 'products' && typeof activeSubPage !== 'undefined' && activeSubPage.products === SECTION; } catch (_) { return false; } }

  function upload(file) {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) return toast2('Choose an Excel .xlsx file. Older .xls files: open in Excel and save as .xlsx.');
    st.busy = true; draw();
    file.arrayBuffer().then(function (buf) { return global.PoolShedXlsx.read(buf); }).then(function (wb) {
      var parsed = PL().parseWorkbook(wb, { fileName: file.name });
      if (!parsed.items.length) throw new Error('No prices found in this file. Pool Shed reads sheets with a Code and RRP column, or a “Retail” row of per-m² prices.');
      var l = PL().addList(parsed); st.open = l.id; st.ticks = null; st.filter = 'changes'; st.q = '';
      toast2(parsed.items.length + ' prices read from ' + file.name + '. Nothing has changed yet.');
    }).catch(function (e) { toast2(e && e.message ? e.message : 'That file could not be read.'); }).then(function () { st.busy = false; if (onPage()) draw(); });
  }

  // ---- Wiring into Product Hub ---------------------------------------------------------------------------------
  function wrap() {
    if (wrap.done) return; wrap.done = true;
    if (typeof global.sidebarSubGroups === 'function') {
      var baseS = global.sidebarSubGroups;
      global.sidebarSubGroups = function (tabId) { var g = baseS.apply(this, arguments); if (tabId === 'products' && Array.isArray(g) && g.indexOf(SECTION) < 0 && canSee()) { g = g.slice(); var i = g.indexOf('Imports'); g.splice(i >= 0 ? i + 1 : g.length, 0, SECTION); } return g; };
      try { sidebarSubGroups = global.sidebarSubGroups; } catch (_) {}
    }
    if (typeof global.openSidebarSubGroup === 'function') {
      var baseO = global.openSidebarSubGroup;
      global.openSidebarSubGroup = function (tabId, sub) { if (tabId === 'products' && sub === SECTION) { active = 'products'; activeSubPage.products = SECTION; st.open = ''; redraw(); return; } return baseO.apply(this, arguments); };
      try { openSidebarSubGroup = global.openSidebarSubGroup; } catch (_) {}
    }
    if (typeof global.renderProducts === 'function') {
      var baseR = global.renderProducts;
      global.renderProducts = function () { if (onPage()) { var h = page(), el = document.getElementById('screen-products'); if (el) el.innerHTML = h; return h; } return baseR.apply(this, arguments); };
      try { renderProducts = global.renderProducts; } catch (_) {}
    }
    if (typeof global.purchaseOrderDetailPage === 'function') {
      var baseP = global.purchaseOrderDetailPage;
      global.purchaseOrderDetailPage = function (po) {
        var html = baseP.apply(this, arguments);
        try {
          var rows = po && canSee() ? PL().poCheck(po) : [];
          if (rows.length && typeof html === 'string') {
            var note = '<section class="pl-po-note" role="status"><div><b>' + rows.length + ' line' + (rows.length === 1 ? ' costs' : 's cost') + ' a different amount from ' + esc(po.supplier) + '’s current price list</b><small>' + rows.slice(0, 4).map(function (r) { return esc(r.sku) + ': ' + gbp(r.was) + ' here, ' + gbp(r.now) + ' now'; }).join(' · ') + (rows.length > 4 ? ' · …' : '') + '</small></div><button type="button" class="secondary" data-pl-po-use="' + esc(po.id) + '">Use the current prices</button></section>';
            var at = html.indexOf('</section>', Math.max(0, html.indexOf('pof-bar'))); var cut = html.indexOf('pof-bar') >= 0 && at >= 0 ? at + 10 : (html.indexOf('</header>') >= 0 ? html.indexOf('</header>') + 9 : 0);
            html = html.slice(0, cut) + note + html.slice(cut);
          }
        } catch (e) { console.warn('Price list check skipped', e); }
        return html;
      };
      try { purchaseOrderDetailPage = global.purchaseOrderDetailPage; } catch (_) {}
    }
  }
  if (document.readyState === 'complete') wrap(); else global.addEventListener('load', wrap);

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches && t.matches('[data-pl-file]')) { upload(t.files && t.files[0]); t.value = ''; return; }
    if (t.matches && t.matches('[data-pl-tick]')) { if (t.checked) st.ticks.add(t.dataset.plTick); else st.ticks.delete(t.dataset.plTick); draw(); return; }
    if (t.matches && t.matches('[data-pl-addnew]')) { st.addNew = t.checked; draw(); return; }
    if (t.matches && t.matches('[data-pl-cat]')) {
      try { var n = PL().setDiscount(st.open, t.dataset.plCat, t.value); st.ticks = null; toast2('Discount ' + t.dataset.plCat + ' is now ' + Number(t.value) + '%: ' + n + ' item' + (n === 1 ? '' : 's') + ' worked out again. Apply to update the catalogue.'); } catch (err) { toast2(err.message); }
      draw();
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.matches && e.target.matches('[data-pl-search]')) { st.q = e.target.value; clearTimeout(st.timer); st.timer = setTimeout(function () { draw(); var s = document.querySelector('[data-pl-search]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 200); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-pl-open],[data-pl-back],[data-pl-filter],[data-pl-apply],[data-pl-undo],[data-pl-remove],[data-pl-fixnames],[data-pl-tickall],[data-pl-untickall],[data-pl-po-use]');
    if (!t) return; var d = t.dataset;
    if (d.plOpen) { st.open = d.plOpen; st.ticks = null; st.filter = 'changes'; st.q = ''; return draw(); }
    if (t.hasAttribute('data-pl-back')) { st.open = ''; return draw(); }
    if (d.plFilter) { st.filter = d.plFilter; return draw(); }
    if (t.hasAttribute('data-pl-tickall') || t.hasAttribute('data-pl-untickall')) { var l0 = PL().getList(st.open); if (!l0) return; visible(rowsFor(l0)).forEach(function (r) { if (r.status === 'same') return; if (t.hasAttribute('data-pl-tickall')) st.ticks.add(r.item.key); else st.ticks.delete(r.item.key); }); return draw(); }
    if (d.plPoUse) { var po = (D().purchaseOrders || []).find(function (p) { return p.id === d.plPoUse; }); if (!po) return; var n = PL().poUseCurrent(po); toast2(n + ' line' + (n === 1 ? '' : 's') + ' now at the current price.'); return redraw(); }
    if (t.hasAttribute('data-pl-fixnames')) { var nb = PL().brokenNames().length; return confirmBox({ title: 'Fix ' + nb + ' product names?', message: '“m¬2” becomes “m²” in ' + nb + ' product names. Nothing else changes.', confirmLabel: 'Fix the names' }).then(function (y) { if (!y) return; var n2 = PL().fixNames(); toast2(n2 + ' names fixed.'); draw(); }); }
    if (d.plRemove) return confirmBox({ title: 'Remove this price list?', message: 'It has not been applied, so nothing in the catalogue changes.', confirmLabel: 'Remove' }).then(function (y) { if (!y) return; try { PL().removeList(d.plRemove); st.open = ''; } catch (err) { toast2(err.message); } draw(); });
    if (d.plUndo) return confirmBox({ title: 'Undo this price list?', message: 'Every product and supplier price it changed goes back to what it was. Products it added are removed, unless something already uses them. Orders and quotes are not touched.', confirmLabel: 'Undo', danger: true }).then(function (y) { if (!y) return; try { var r = PL().undo(d.plUndo); st.ticks = null; toast2(r.restored + ' products restored' + (r.kept ? '; ' + r.kept + ' added products kept because they are in use' : '') + '.'); } catch (err) { toast2(err.message); } draw(); });
    if (d.plApply) {
      var l = PL().getList(d.plApply); if (!l) return; var rows = rowsFor(l), keys = rows.filter(function (r) { return st.ticks.has(r.item.key) && (r.product || st.addNew); }).map(function (r) { return r.item.key; });
      var adds = rows.filter(function (r) { return !r.product && keys.indexOf(r.item.key) >= 0; }).length;
      return confirmBox({ title: 'Apply ' + keys.length + ' change' + (keys.length === 1 ? '' : 's') + '?', message: (keys.length - adds) + ' products get the list’s cost and RRP' + (adds ? ', and ' + adds + ' new products are added' : '') + '. You can undo this from this page.', confirmLabel: 'Apply' }).then(function (y) {
        if (!y) return; try { var r = PL().apply(l.id, { keys: keys, addNew: st.addNew }); st.ticks = null; toast2(r.updated + ' products updated' + (r.added ? ', ' + r.added + ' added' : '') + '.'); } catch (err) { toast2(err.message); } draw();
      });
    }
  });

  global.PoolShedPriceListsPage = { page: page, draw: draw, state: st };
})(typeof globalThis !== 'undefined' ? globalThis : window);
