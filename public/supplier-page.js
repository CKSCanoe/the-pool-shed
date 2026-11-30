/* Pool Shed v1.109 supplier portal page. The link's secret is in the address after '#', so it is never sent to a
   server in the address; it is sent only in a request header. Shows the supplier's open purchase orders and lets them
   confirm a delivery date or send a note. Nothing they send changes Pool Shed until our staff apply it. */
(function(){
'use strict';
var app = document.getElementById('spApp');
var token = (location.hash.match(/[#&]t=([A-Za-z0-9_-]{30,})/) || [])[1] || '';
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + Number(v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
var day = function(v){ if (!v) return '—'; var d = new Date(String(v).slice(0, 10) + 'T12:00:00'); return isNaN(d) ? esc(v) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
function api(action, opts){ opts = opts || {}; return fetch('/api/workspace-health?supplier-portal=' + action, { method: opts.body ? 'POST' : 'GET', headers: { 'X-Supplier-Token': token, 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'omit', referrerPolicy: 'no-referrer' })
  .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j; }); }); }
function error(msg){ app.innerHTML = '<p class="spp-error">' + esc(msg) + '</p>'; }
function draw(d){
  var replies = {}; (d.replies || []).forEach(function(r){ (replies[r.po_id] = replies[r.po_id] || []).push(r); });
  var who = d.company && d.company.name ? esc(d.company.name) : 'us';
  app.innerHTML = '<header><h1>' + esc(d.supplier) + ': open orders from ' + who + '</h1><p class="spp-sub">Confirm when each order will be delivered, or send us a note. ' + (d.company && (d.company.email || d.company.phone) ? 'Questions: ' + esc([d.company.email, d.company.phone].filter(Boolean).join(' · ')) + '.' : '') + '</p></header>' +
    ((d.orders || []).length ? d.orders.map(function(po){ var mine = replies[po.id] || [];
      return '<section class="spp-po"><header><div><h2>' + esc(po.id) + '</h2><span>Ordered ' + day(po.created) + ' · we expect it ' + day(po.expected) + '</span></div>' + (po.confirmed ? '<span class="spp-ok">You confirmed ' + day(po.confirmed) + '</span>' : '') + '</header>' +
        '<table><thead><tr><th>Item</th><th class="n">Ordered</th><th class="n">Received</th><th class="n">Price</th></tr></thead><tbody>' + po.lines.map(function(l){ return '<tr><td>' + esc(l.description) + '<small>' + esc([l.code ? 'Your code ' + l.code : '', l.ourCode ? 'Our code ' + l.ourCode : ''].filter(Boolean).join(' · ')) + '</small></td><td class="n">' + l.qty + '</td><td class="n">' + l.received + '</td><td class="n">' + money(l.unitCost) + '</td></tr>'; }).join('') + '</tbody></table>' +
        (po.deliverTo ? '<p class="spp-note"><b>Deliver straight to our customer:</b> ' + esc(po.deliverTo) + '</p>' : '') + (po.instructions ? '<p class="spp-note">' + esc(po.instructions) + '</p>' : '') +
        '<div class="spp-forms"><form data-po="' + esc(po.id) + '" data-kind="confirm"><label for="d-' + esc(po.id) + '">Delivery date</label><input id="d-' + esc(po.id) + '" type="date" name="date" value="' + esc(po.confirmed || po.expected || '') + '" required><button type="submit">Confirm date</button><p class="spp-msg" aria-live="polite"></p></form>' +
        '<form data-po="' + esc(po.id) + '" data-kind="note"><label for="n-' + esc(po.id) + '">Note</label><textarea id="n-' + esc(po.id) + '" name="note" rows="2" maxlength="1000" placeholder="e.g. 2 items on back order until next week"></textarea><button type="submit">Send note</button><p class="spp-msg" aria-live="polite"></p></form></div>' +
        (mine.length ? '<ul class="spp-hist">' + mine.slice(0, 5).map(function(r){ return '<li>' + day(r.created_at) + ': ' + (r.kind === 'confirm' ? 'confirmed delivery ' + day(r.confirmed_date) : esc(r.note)) + (r.applied_at ? ' · seen by us' : '') + '</li>'; }).join('') + '</ul>' : '') + '</section>'; }).join('')
      : '<p class="spp-wait">There are no open orders right now. Thank you.</p>') +
    '<p class="spp-foot">This page is private to you. Please do not forward the link.</p>';
}
function load(){ if (!token) return error('This link is not complete. Please open the full link we sent you.'); api('view').then(draw).catch(function(e){ error(e.message); }); }
app.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-po]'); if (!f) return; e.preventDefault();
  var msg = f.querySelector('.spp-msg'), btn = f.querySelector('button'), kind = f.dataset.kind;
  var bodyData = { poId: f.dataset.po, kind: kind, date: f.date ? f.date.value : '', note: f.note ? f.note.value : '' };
  btn.disabled = true; msg.className = 'spp-msg'; msg.textContent = 'Sending…';
  api('reply', { body: bodyData }).then(function(){ msg.className = 'spp-msg good'; msg.textContent = kind === 'confirm' ? 'Thank you, date sent.' : 'Thank you, note sent.'; if (f.note) f.note.value = ''; setTimeout(load, 1200); })
    .catch(function(err){ msg.className = 'spp-msg bad'; msg.textContent = err.message; }).then(function(){ btn.disabled = false; });
});
load();
})();
