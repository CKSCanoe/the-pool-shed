/* Pool Shed supplier portal, staff side (from v1.109). Off until an Admin switches it on (and the 036 database update
   has been applied). On a supplier's Overview: create a private link for them (shown once to copy; Pool Shed keeps only
   a fingerprint), see their links and switch any off. Suppliers use the link to see their open POs and confirm a
   delivery date or send a note. Their replies wait here, on the PO and in the bell, until someone applies them:
   applying a date sets the PO's expected date (the first date is kept) and marks it Confirmed; a note is added to the
   PO. Nothing is emailed: you send the link yourself. */
(function(global){
'use strict';
if (typeof document === 'undefined') return;
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function save(){ if (typeof saveAppData === 'function') saveAppData(); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function redraw(){ if (typeof global.render === 'function') global.render(); }
function me(){ try { return (global.__POOL_SHED_CURRENT_USER__ && global.__POOL_SHED_CURRENT_USER__()) || {}; } catch (_) { return {}; } }
function isAdmin(){ return String(me().role || '') === 'Admin'; }
function settings(){ var d = D(); d.settings = d.settings && typeof d.settings === 'object' ? d.settings : {}; d.settings.supplierPortal = d.settings.supplierPortal || { on: false }; return d.settings.supplierPortal; }
function on(){ return !!settings().on; }
var st = { links: {}, replies: null, status: '', loading: false };
function api(action, opts){
  opts = opts || {};
  return Promise.resolve(typeof global.__POOL_SHED_AUTH_TOKEN__ === 'function' ? global.__POOL_SHED_AUTH_TOKEN__() : '').then(function(tk){
    return fetch('/api/workspace-health?supplier-portal=' + action + (opts.query || ''), { method: opts.body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined }).catch(function(){ var e = new Error('Pool Shed could not reach its server for the supplier portal. Check the connection and try again.'); e.status = 0; throw e; });
  }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) { var e = new Error(j.error || 'The supplier portal did not answer.'); e.status = r.status; throw e; } return j; }); });
}
function po(id){ return (D().purchaseOrders || []).find(function(p){ return p && p.id === id; }) || null; }
function day(v){ return v ? String(v).slice(0, 10) : '—'; }

// replies: fetched when the portal is on, applied by staff
function loadReplies(){
  if (!on() || st.loading) return Promise.resolve();
  st.loading = true;
  return api('replies').then(function(j){ st.replies = j.replies || []; st.status = ''; notify(); }).catch(function(e){ st.status = e.message; st.replies = st.replies || []; }).then(function(){ st.loading = false; });
}
function notify(){ var nc = global.PoolShedNotificationsCommand; if (!nc || !nc.create) return;
  (st.replies || []).forEach(function(r){ nc.create({ category: 'Purchasing', title: r.supplier_name + (r.kind === 'confirm' ? ' confirmed ' + r.po_id + ' for ' + day(r.confirmed_date) : ' sent a note on ' + r.po_id), message: (r.note ? '“' + String(r.note).slice(0, 200) + '” ' : '') + 'Open the PO to apply it.', dedupeKey: 'supplier-reply:' + r.id, severity: 'info', sourceType: 'supplier-portal', sourceId: r.po_id }); }); }
function apply(id, dismiss){
  var r = (st.replies || []).find(function(x){ return x.id === id; }); if (!r) return;
  var p = po(r.po_id);
  if (!dismiss) {
    if (!p) return toast2(r.po_id + ' was not found in Pool Shed.');
    p.portalReplies = Array.isArray(p.portalReplies) ? p.portalReplies : [];
    p.portalReplies.push({ id: r.id, at: r.created_at, kind: r.kind, date: r.confirmed_date || '', note: r.note || '', appliedBy: me().name || '', appliedAt: new Date().toISOString() });
    if (r.kind === 'confirm' && r.confirmed_date) { if (!p.originalDue && p.due) p.originalDue = p.due; p.due = r.confirmed_date; p.supplierConfirmedDate = r.confirmed_date; if (/^Sent/i.test(String(p.status || ''))) p.status = 'Confirmed'; }
    if (r.note) p.supplierNotes = (p.supplierNotes ? p.supplierNotes + '\n' : '') + day(r.created_at) + ' ' + r.supplier_name + ': ' + r.note;
    save();
  }
  api('applied', { body: { id: id, dismiss: !!dismiss } }).then(function(){ st.replies = (st.replies || []).filter(function(x){ return x.id !== id; }); toast2(dismiss ? 'Reply dismissed.' : 'Applied to ' + r.po_id + '.'); redraw(); }).catch(function(e){ toast2(e.message); });
}
function replyRows(list){ return list.map(function(r){ return '<li><span><b>' + esc(r.po_id) + '</b> · ' + esc(r.kind === 'confirm' ? 'Delivery confirmed for ' + day(r.confirmed_date) : 'Note') + (r.note ? ': “' + esc(r.note) + '”' : '') + '<small>' + esc(r.supplier_name + ' · ' + String(r.created_at || '').slice(0, 16).replace('T', ' ')) + '</small></span><span class="spo-acts"><button type="button" data-spo-apply="' + esc(r.id) + '">Apply</button><button type="button" class="secondary" data-spo-dismiss="' + esc(r.id) + '">Dismiss</button></span></li>'; }).join(''); }

// supplier Overview box
function box(name){
  if (!on()) return '<section class="spo-box"><h3>Supplier portal</h3><p>Off. When it is on, you can give ' + esc(name) + ' a private link to see their open orders and confirm delivery dates; their replies wait here until you apply them.</p>' + (isAdmin() ? '<button type="button" class="secondary" data-spo-switch="on">Switch the supplier portal on</button>' : '<p><small>An Admin can switch it on.</small></p>') + '</section>';
  var links = st.links[name], mine = (st.replies || []).filter(function(r){ return r.supplier_name === name; });
  return '<section class="spo-box"><header><h3>Supplier portal</h3><span class="spo-acts"><button type="button" data-spo-new="' + esc(name) + '">Create a link</button>' + (isAdmin() ? '<button type="button" class="secondary" data-spo-switch="off">Switch off</button>' : '') + '</span></header>' +
    (st.status ? '<p class="spo-warn">' + esc(st.status) + '</p>' : '') +
    (mine.length ? '<h4>Replies to apply</h4><ul class="spo-list">' + replyRows(mine) + '</ul>' : '') +
    (links == null ? '<p><small>Loading links…</small></p>' : links.length ? '<h4>Links</h4><ul class="spo-list">' + links.map(function(l){ var live = l.status === 'live' && new Date(l.expires_at) > new Date();
      return '<li><span><b>' + esc(l.label || 'Link') + '</b> · ' + (live ? 'works until ' + day(l.expires_at) : l.status === 'revoked' ? 'switched off ' + day(l.revoked_at) : 'expired') + '<small>Made ' + day(l.created_at) + (l.last_seen_at ? ' · last opened ' + day(l.last_seen_at) + ' (' + l.views + ' visits)' : ' · not opened yet') + '</small></span>' + '<span class="spo-acts">' + (live ? '<button type="button" class="secondary" data-spo-revoke="' + esc(l.id) + '|' + esc(name) + '">Switch off</button>' : '') + '<button type="button" class="secondary danger" data-spo-delete="' + esc(l.id) + '|' + esc(name) + '">Delete</button></span>' + '</li>'; }).join('') + '</ul>' : '<p><small>No links yet.</small></p>') + '</section>';
}
function loadLinks(name){ if (!on()) return; api('links', { query: '&supplier=' + encodeURIComponent(name) }).then(function(j){ st.links[name] = j.links || []; st.status = ''; place(); }).catch(function(e){ st.links[name] = []; st.status = e.status === 503 ? 'The supplier portal needs a database update before links can be made. Ask for the 036 update to be applied.' : e.message; place(); }); }
function place(){
  var S = global.PoolShedSuppliers, sp = S && S.state; if (!sp || sp.tab !== 'overview' || !sp.sel) return;
  var host = document.querySelector('#screen-purchase .sp-two'); if (!host) return;
  var old = document.querySelector('#screen-purchase .spo-box'); var html = box(sp.sel);
  if (old) { if (old.outerHTML !== html) old.outerHTML = html; return; }
  var wrap = document.createElement('div'); wrap.innerHTML = html; host.parentNode.insertBefore(wrap.firstChild, host.nextSibling);
  if (on() && st.links[sp.sel] == null) loadLinks(sp.sel);
}
var mo = new MutationObserver(function(){ clearTimeout(mo._t); mo._t = setTimeout(place, 80); });
(function start(){ var sc = document.getElementById('screen-purchase'); if (sc) mo.observe(sc, { childList: true, subtree: true }); else setTimeout(start, 500); })();

// on the PO: replies for this PO
if (typeof global.purchaseOrderDetailPage === 'function') {
  var basePo = global.purchaseOrderDetailPage;
  global.purchaseOrderDetailPage = purchaseOrderDetailPage = function(p){
    var html = basePo.apply(this, arguments);
    try { var mine = p && (st.replies || []).filter(function(r){ return r.po_id === p.id; }); if (mine && mine.length) { var card = '<section class="spo-box spo-po"><h3>From ' + esc(p.supplier || 'the supplier') + ' (supplier portal)</h3><ul class="spo-list">' + replyRows(mine) + '</ul></section>', k = '<section class="poa-strip"', i = html.indexOf(k); html = i >= 0 ? html.slice(0, i) + card + html.slice(i) : card + html; } } catch (_) {}
    return html;
  };
}

function newLink(name){
  global.PoolShedDialog.ask({ title: 'Private link for ' + name, message: 'They will see only their own open purchase orders, and can confirm delivery dates or send a note. Nothing they send changes Pool Shed until you apply it.', confirmLabel: 'Create link',
    fields: [{ name: 'label', label: 'Who it is for', placeholder: 'e.g. Sales office', value: '' }, { name: 'days', label: 'Works for (days)', type: 'number', value: 180, step: 1 }] }).then(function(v){
    if (!v) return;
    api('create', { body: { supplier: name, label: v.label, days: v.days } }).then(function(j){
      var link = location.origin + '/supplier#t=' + j.token; st.links[name] = null; loadLinks(name);
      global.PoolShedDialog.ask({ title: 'Copy the link now', message: 'This is the only time the full link is shown: Pool Shed keeps only a fingerprint of it. Send it to ' + name + ' yourself (email or message). Anyone with the link can see their open orders, so switch it off if it is shared by mistake.', confirmLabel: 'Copy link', cancelLabel: 'Close', fields: [{ name: 'link', label: 'Link', type: 'textarea', rows: 3, value: link }] })
        .then(function(r){ if (r && navigator.clipboard) navigator.clipboard.writeText(link).then(function(){ toast2('Link copied.'); }, function(){}); });
    }).catch(function(e){ toast2(e.status === 503 ? 'The supplier portal needs its database update before links can be made.' : e.message); });
  });
}
document.addEventListener('click', function(e){
  var t = e.target.closest && e.target.closest('[data-spo-switch],[data-spo-new],[data-spo-revoke],[data-spo-delete],[data-spo-apply],[data-spo-dismiss]'); if (!t) return;
  e.preventDefault(); e.stopPropagation(); var d = t.dataset;
  if (d.spoSwitch) { if (!isAdmin()) return toast2('Only an Admin can switch the supplier portal on or off.'); settings().on = d.spoSwitch === 'on'; settings().by = me().name || ''; settings().at = new Date().toISOString(); save(); st.links = {}; if (on()) loadReplies(); toast2('Supplier portal ' + (on() ? 'on.' : 'off. Existing links keep working until you switch them off one by one.')); return redraw(); }
  if (d.spoNew) return newLink(d.spoNew);
  if (d.spoRevoke) { var p = d.spoRevoke.split('|'); return global.PoolShedDialog.confirm({ title: 'Switch this link off?', message: 'The supplier will no longer be able to open it.', confirmLabel: 'Switch off', danger: true }).then(function(yes){ if (!yes) return; api('revoke', { body: { id: p[0] } }).then(function(){ st.links[p[1]] = null; loadLinks(p[1]); toast2('Link switched off.'); }).catch(function(err){ toast2(err.message); }); }); }
  if (d.spoDelete) { var q = d.spoDelete.split('|'), waiting = (st.replies || []).filter(function(r){ return r.supplier_name === q[1]; }).length;
    return global.PoolShedDialog.confirm({ title: 'Delete this link?', message: 'The supplier will no longer be able to open it, and the link and its replies are removed from the list. Anything already applied to a PO stays on the PO.' + (waiting ? ' ' + q[1] + ' has ' + waiting + ' repl' + (waiting === 1 ? 'y' : 'ies') + ' waiting to apply; apply them first if you need them.' : ''), confirmLabel: 'Delete link', danger: true }).then(function(yes){ if (!yes) return; api('delete', { body: { id: q[0] } }).then(function(){ st.links[q[1]] = null; loadLinks(q[1]); loadReplies().then(place); toast2('Link deleted.'); }).catch(function(err){ toast2(err.message); }); }); }
  if (d.spoApply) return apply(d.spoApply, false);
  if (d.spoDismiss) return apply(d.spoDismiss, true);
}, true);
// replies are checked when Pool Shed opens and every 10 minutes while the portal is on
global.addEventListener('pool-shed:app-visible', function(){ setTimeout(function(){ if (on()) loadReplies().then(redraw); }, 7000); });
setInterval(function(){ if (on() && document.visibilityState !== 'hidden') loadReplies(); }, 10 * 60 * 1000);
global.PoolShedSupplierPortal = { box: box, apply: apply, loadReplies: loadReplies, settings: settings, state: st };
})(typeof window !== 'undefined' ? window : globalThis);
