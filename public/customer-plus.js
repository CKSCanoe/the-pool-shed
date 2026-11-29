/* Pool Shed customers plus (from v1.105), Shopify companies and Brightpearl account management.
   - Companies: a customer can hold several people (Accounts, Buyer, Site contact…) and several delivery sites, on the
     People and Locations tabs. On a sales order, pick the contact and deliver to a saved site.
   - Account manager and follow-ups: each customer can have an owner and a next contact date; "Log contact" records who
     spoke to whom and when. Customers › Follow-ups lists what is due.
   - Segments: Customers › Segments finds customers in plain words ("Trade customers who have not ordered in 90 days"),
     saved for the team and exportable.
   - Statements and chasing: Customers › Statements & chasing lists everyone who owes money on invoiced orders, prints a
     statement (one or all), and records each chase (stage, how, who, when) with a letter to print or copy.
     Nothing is emailed from here. */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var money = function(v){ return '£' + num(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function today(){ return new Date().toISOString().slice(0, 10); }
function addDays(iso, n){ var t = Date.parse(String(iso || '').slice(0, 10) + 'T12:00:00Z'); if (!isFinite(t)) return ''; return new Date(t + num(n) * 864e5).toISOString().slice(0, 10); }
function daysBetween(a, b){ var x = Date.parse(String(a).slice(0, 10) + 'T12:00:00Z'), y = Date.parse(String(b).slice(0, 10) + 'T12:00:00Z'); return isFinite(x) && isFinite(y) ? Math.round((y - x) / 864e5) : null; }
function me(){ try { var u = typeof global.__POOL_SHED_CURRENT_USER__ === 'function' ? global.__POOL_SHED_CURRENT_USER__() : null; return (u && (u.name || u.email)) || 'Someone'; } catch (_) { return 'Someone'; } }
function team(){ var out = []; try { (typeof global.__POOL_SHED_ALL_USERS__ === 'function' ? global.__POOL_SHED_ALL_USERS__() || [] : []).forEach(function(u){ var n = u && (u.name || u.email); if (n && out.indexOf(n) < 0 && u.active !== false) out.push(n); }); } catch (_) {}
  (D().customers || []).forEach(function(c){ if (c && c.accountManager && out.indexOf(c.accountManager) < 0) out.push(c.accountManager); }); return out.sort(); }
function save(){ if (typeof saveAppData === 'function') saveAppData(); }
function toast2(m){ try { (global.toast || console.log)(m); } catch (_) {} }
function redraw(){ if (typeof global.render === 'function') global.render(); }
function uid(p){ return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function cust(id){ return (D().customers || []).find(function(c){ return c && c.id === id; }) || null; }
function ask(o){ return global.PoolShedDialog ? global.PoolShedDialog.ask(o) : Promise.resolve(null); }
function addrText(a){ return a ? [a.line1, a.line2, a.city, a.postcode].filter(Boolean).join(', ') : ''; }
var ROLES = [['accounts', 'Accounts'], ['buyer', 'Buyer / orders'], ['site', 'Site contact'], ['owner', 'Owner / director'], ['other', 'Other']];
var roleLabel = function(r){ var x = ROLES.find(function(p){ return p[0] === r; }); return x ? x[1] : 'Other'; };

// ---------- facts about a customer, worked out once per page draw ----------
function totals(o){ try { return typeof salesOrderTotals === 'function' ? salesOrderTotals(o) : { gross: num(o.total) }; } catch (_) { return { gross: 0 }; } }
function facts(){
  var out = {};
  (D().salesOrders || []).forEach(function(o){ if (!o || !o.customerId || o.status === 'Cancelled') return;
    var f = out[o.customerId] || (out[o.customerId] = { orders: 0, spend: 0, last: '' });
    f.orders++; f.spend += num(totals(o).gross); var d = String(o.created || o.date || '').slice(0, 10); if (d > f.last) f.last = d; });
  return out;
}
function owed(id){ var C = global.PoolShedCustomerCredit; return C && C.account ? C.account(id) : { owed: 0, overdue: 0, orders: [] }; }

// ---------- segments ----------
var BUILT_IN = [
  { id: 'b-trade-lapsed', name: 'Trade customers who have not ordered in 90 days', rule: { type: 'Trade', last: 'over', days: 90 } },
  { id: 'b-overdue', name: 'Customers with invoices past their terms', rule: { money: 'overdue' } },
  { id: 'b-never', name: 'Customers who have never ordered', rule: { last: 'never' } },
  { id: 'b-best', name: 'Spent £5,000 or more', rule: { spend: 5000 } },
  { id: 'b-no-manager', name: 'Trade customers with no account manager', rule: { type: 'Trade', manager: '__none' } }
];
function saved(){ var s = D().settings || {}; return Array.isArray(s.customerSegments) ? s.customerSegments : []; }
function describe(r){
  r = r || {}; var bits = [];
  var who = r.type ? r.type + ' customers' : 'Customers';
  if (r.last === 'over') bits.push('who have not ordered in ' + num(r.days) + ' days');
  else if (r.last === 'within') bits.push('who ordered in the last ' + num(r.days) + ' days');
  else if (r.last === 'never') bits.push('who have never ordered');
  if (num(r.spend) > 0) bits.push('who have spent ' + money(r.spend) + ' or more');
  if (r.money === 'owes') bits.push('who owe money');
  else if (r.money === 'overdue') bits.push('with invoices past their terms');
  if (r.manager === '__none') bits.push('with no account manager');
  else if (r.manager) bits.push('looked after by ' + r.manager);
  if (r.postcode) bits.push('in postcodes starting ' + String(r.postcode).toUpperCase());
  if (r.tag) bits.push('tagged “' + r.tag + '”');
  return who + (bits.length ? ' ' + bits.join(', ') : '');
}
function postcodes(c){ var a = c.addresses && typeof c.addresses === 'object' ? c.addresses : {}; return ['primary', 'delivery', 'billing'].map(function(k){ return String((a[k] && a[k].postcode) || '').toUpperCase().replace(/\s+/g, ''); }).concat((c.sites || []).map(function(s){ return String(s.postcode || '').toUpperCase().replace(/\s+/g, ''); })).filter(Boolean); }
function match(c, r, f, now){
  r = r || {}; f = f || {};
  if (!c || /archived/i.test(String(c.status || ''))) return false;
  if (r.type && String(c.customerType || '') !== r.type) return false;
  var age = f.last ? daysBetween(f.last, now) : null;
  if (r.last === 'over' && (age === null || age < num(r.days))) return false;
  if (r.last === 'within' && (age === null || age > num(r.days))) return false;
  if (r.last === 'never' && f.orders) return false;
  if (num(r.spend) > 0 && num(f.spend) < num(r.spend)) return false;
  if (r.manager === '__none' && c.accountManager) return false;
  if (r.manager && r.manager !== '__none' && c.accountManager !== r.manager) return false;
  if (r.postcode) { var p = String(r.postcode).toUpperCase().replace(/\s+/g, ''); if (!postcodes(c).some(function(x){ return x.indexOf(p) === 0; })) return false; }
  if (r.tag) { var t = String(r.tag).toLowerCase(); if (!(c.tags || []).some(function(x){ return String(x).toLowerCase().indexOf(t) >= 0; })) return false; }
  if (r.money) { var a = owed(c.id); if (r.money === 'owes' && !(a.owed > 0)) return false; if (r.money === 'overdue' && !(a.overdue > 0)) return false; }
  return true;
}
function run(rule){ var f = facts(), now = today(); return (D().customers || []).filter(function(c){ return match(c, rule, f[c.id], now); }).map(function(c){ return { c: c, f: f[c.id] || { orders: 0, spend: 0, last: '' } }; })
  .sort(function(a, b){ return String(a.c.name || '').localeCompare(String(b.c.name || '')); }); }

// ---------- follow-ups ----------
function followUps(opts){
  opts = opts || {}; var now = today(), week = addDays(now, 7), who = opts.mine ? me() : '';
  return (D().customers || []).filter(function(c){ return c && c.nextContactDate && c.nextContactDate <= week && (!who || c.accountManager === who); })
    .map(function(c){ return { c: c, due: c.nextContactDate, when: c.nextContactDate < now ? 'Overdue' : c.nextContactDate === now ? 'Today' : 'This week' }; })
    .sort(function(a, b){ return a.due.localeCompare(b.due); });
}
function logContact(c, v){
  c.contactLog = Array.isArray(c.contactLog) ? c.contactLog : [];
  c.contactLog.unshift({ id: uid('CL'), at: new Date().toISOString(), by: me(), method: v.method || 'Call', who: v.who || '', note: String(v.note || '').trim() });
  if (c.contactLog.length > 200) c.contactLog.length = 200;
  c.nextContactDate = String(v.next || '').slice(0, 10);
  if (v.nextNote != null) c.nextContactNote = String(v.nextNote || '').trim();
}

// ---------- statements and chasing ----------
var STAGES = [['1', 'Friendly reminder'], ['2', 'Second reminder'], ['3', 'Final notice']];
function lastChase(c){ return (Array.isArray(c.chaseLog) && c.chaseLog[0]) || null; }
function debtors(){
  return (D().customers || []).map(function(c){ var a = owed(c.id); return { c: c, a: a, last: lastChase(c) }; }).filter(function(x){ return x.a.owed > 0.005; })
    .sort(function(a, b){ return (b.a.overdue - a.a.overdue) || (b.a.owed - a.a.owed); });
}
function nextStage(x){ var l = x.last; if (!l) return '1'; var since = daysBetween(String(l.at).slice(0, 10), today()); if (since !== null && since >= 7 && num(l.stage) < 3) return String(num(l.stage) + 1); return String(Math.min(3, num(l.stage) || 1)); }
function orderRows(c){ var out = []; (D().salesOrders || []).forEach(function(o){ if (!o || o.customerId !== c.id) return; var a = owed(c.id).orders.find(function(x){ return x.id === o.id; }); if (a) out.push({ o: o, bal: a.bal, due: a.due, late: a.late }); }); return out.sort(function(a, b){ return String(a.due).localeCompare(String(b.due)); }); }
function letter(c, stage, a){
  var name = [c.firstName, c.lastName].map(function(x){ return String(x || '').trim(); }).filter(Boolean).join(' ') || String(c.name || '').trim() || 'Sir or Madam', co = D().companySettings || {}, us = co.name || 'Pool Bros';
  var list = orderRows(c).map(function(r){ return '  ' + (r.o.xeroRef && r.o.xeroRef !== 'Draft' ? r.o.xeroRef + ' (' + r.o.id + ')' : r.o.id) + '  due ' + (r.due || '—') + '  ' + money(r.bal) + (r.late ? '  overdue' : ''); }).join('\n');
  var open = { '1': 'We hope all is well. Our records show the following is still open on your account:', '2': 'We wrote recently about the balance below, which is now past its due date and still unpaid:', '3': 'Despite our earlier reminders, the balance below remains unpaid. Please treat this as our final notice:' }[stage];
  var close = { '1': 'If you have already paid, thank you, and please ignore this. Otherwise we would be grateful for payment at your earliest convenience.', '2': 'Please arrange payment within 7 days, or let us know if there is a problem with any of these invoices.', '3': 'Unless payment is received within 7 days we will have to place your account on hold and may take further steps to recover the debt.' }[stage];
  return 'Dear ' + name + ',\n\n' + open + '\n\n' + list + '\n\n  Total owed ' + money(a.owed) + (a.overdue > 0 ? ' (' + money(a.overdue) + ' overdue)' : '') + '\n\n' + close + '\n\nKind regards,\n' + me() + '\n' + us;
}
function statementHtml(c){
  var co = D().companySettings || {}, a = owed(c.id), rows = orderRows(c), addr = c.addresses && c.addresses.billing && c.addresses.billing.line1 ? c.addresses.billing : (c.addresses && c.addresses.primary) || {};
  var age = { cur: 0, d30: 0, d60: 0, d90: 0 }; rows.forEach(function(r){ var late = r.due ? daysBetween(r.due, today()) : 0; if (late <= 0) age.cur += r.bal; else if (late <= 30) age.d30 += r.bal; else if (late <= 60) age.d60 += r.bal; else age.d90 += r.bal; });
  return '<section class="st"><div class="top"><div><h1>Statement</h1><div>' + esc(c.name) + (c.code ? ' · account ' + esc(c.code) : '') + '</div><small>' + esc(today()) + '</small></div><div class="box"><b>' + esc(co.name || 'Pool Bros') + '</b><br><small>' + esc([co.phone, co.email].filter(Boolean).join(' · ')) + '</small></div></div>' +
    '<div class="box">' + esc(c.name) + '<br>' + [addr.line1, addr.line2, addr.city, addr.postcode].filter(Boolean).map(esc).join('<br>') + '</div>' +
    '<table><thead><tr><th>Invoice / order</th><th>Date</th><th>Due</th><th class="n">Outstanding</th></tr></thead><tbody>' + rows.map(function(r){ return '<tr><td>' + esc(r.o.xeroRef && r.o.xeroRef !== 'Draft' ? r.o.xeroRef + ' · ' + r.o.id : r.o.id) + '</td><td>' + esc(String(r.o.invoicedAt || r.o.created || '').slice(0, 10)) + '</td><td>' + esc(r.due || '') + (r.late ? ' <b>overdue</b>' : '') + '</td><td class="n">' + money(r.bal) + '</td></tr>'; }).join('') + '</tbody></table>' +
    '<table class="age"><tr><th>Not due</th><th>1–30 days</th><th>31–60 days</th><th>Over 60 days</th><th>Total owed</th></tr><tr><td>' + money(age.cur) + '</td><td>' + money(age.d30) + '</td><td>' + money(age.d60) + '</td><td>' + money(age.d90) + '</td><td><b>' + money(a.owed) + '</b></td></tr></table>' +
    '<p><small>Please quote the invoice numbers with your payment. If anything here does not match your records, please get in touch.</small></p></section>';
}
function printStatements(list){
  if (!list.length) return toast2('Nobody owes anything on invoiced orders.');
  var css = 'body{font:14px/1.45 -apple-system,Segoe UI,Arial,sans-serif;color:#111;margin:32px}h1{font-size:22px;margin:0 0 4px}.top{display:flex;justify-content:space-between;gap:24px;margin-bottom:18px}.box{border:1px solid #ccc;border-radius:8px;padding:10px 14px;margin-bottom:14px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #ddd}.n{text-align:right}.age td,.age th{text-align:center}.st{page-break-after:always}.st:last-child{page-break-after:auto}';
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Statements ' + esc(today()) + '</title><style>' + css + '</style></head><body>' + list.map(statementHtml).join('') + '<script>window.onload=function(){window.print();}<\/script></body></html>';
  var w = global.open('', '_blank'); if (!w) return toast2('Allow pop-ups to print statements.');
  w.document.open(); w.document.write(html); w.document.close();
  var at = new Date().toISOString(), by = me(); list.forEach(function(c){ c.statementLog = Array.isArray(c.statementLog) ? c.statementLog : []; c.statementLog.unshift({ at: at, by: by, owed: owed(c.id).owed }); if (c.statementLog.length > 60) c.statementLog.length = 60; });
  save();
}
function chase(c){
  var a = owed(c.id), x = { c: c, a: a, last: lastChase(c) }, st = nextStage(x);
  ask({ title: 'Chase ' + (c.name || ''), message: money(a.owed) + ' owed' + (a.overdue > 0 ? ', ' + money(a.overdue) + ' past terms' : '') + (x.last ? '. Last chased ' + String(x.last.at).slice(0, 10) + ' (' + (STAGES[num(x.last.stage) - 1] || ['', ''])[1] + ', ' + x.last.method + ', by ' + x.last.by + ').' : '. Not chased yet.'), confirmLabel: 'Record and show letter',
    fields: [{ name: 'stage', label: 'Stage', type: 'choice', value: st, options: STAGES }, { name: 'method', label: 'How', type: 'choice', value: 'Email', options: [['Email', 'Email'], ['Phone', 'Phone'], ['Letter', 'Letter']] },
      { name: 'note', label: 'Note (who you spoke to, what they said, promised date)', type: 'textarea' }, { name: 'next', label: 'Chase again on', type: 'date', value: addDays(today(), 7) }] }).then(function(v){
    if (!v) return;
    c.chaseLog = Array.isArray(c.chaseLog) ? c.chaseLog : [];
    c.chaseLog.unshift({ id: uid('CH'), at: new Date().toISOString(), by: me(), stage: num(v.stage) || 1, method: v.method || 'Email', note: String(v.note || '').trim(), owed: a.owed, overdue: a.overdue });
    if (c.chaseLog.length > 100) c.chaseLog.length = 100;
    if (v.next) { c.nextContactDate = String(v.next).slice(0, 10); c.nextContactNote = 'Chase payment (' + STAGES[(num(v.stage) || 1) - 1][1].toLowerCase() + ' sent)'; }
    save(); redraw();
    var text = letter(c, String(num(v.stage) || 1), a);
    if (global.PoolShedDialog) global.PoolShedDialog.ask({ title: STAGES[(num(v.stage) || 1) - 1][1] + ' for ' + (c.name || ''), message: 'Recorded. Copy this into your email or print it. Pool Shed does not send it.', confirmLabel: 'Copy text', cancelLabel: 'Close', fields: [{ name: 'text', label: 'Letter', type: 'textarea', rows: 14, value: text }] })
      .then(function(r){ if (r && global.navigator && navigator.clipboard) navigator.clipboard.writeText(r.text || text).then(function(){ toast2('Letter copied.'); }, function(){}); });
  });
}

// ---------- customer page: people, sites, account manager ----------
function contactRow(c, p){ return '<div class="crm-location-row cp-row"><span><b>' + esc(p.name || 'No name') + '</b><small>' + esc([p.email, p.phone].filter(Boolean).join(' · ') || 'No contact details') + (p.note ? ' · ' + esc(p.note) : '') + '</small><span class="crm-rolebadges"><i>' + esc(roleLabel(p.role)) + '</i></span></span><span class="cp-acts"><button type="button" class="secondary" data-cp-person="' + esc(c.id) + '|' + esc(p.id) + '">Edit</button><button type="button" class="ghost" data-cp-person-del="' + esc(c.id) + '|' + esc(p.id) + '">Remove</button></span></div>'; }
function siteRow(c, s){ return '<div class="crm-location-row cp-row"><span><b>' + esc(s.label || 'Site') + '</b><small>' + esc(addrText(s) || 'No address') + (s.contact ? ' · ' + esc(s.contact) : '') + (s.access ? ' · ' + esc(s.access) : '') + '</small><span class="crm-rolebadges"><i>Site</i></span></span><span class="cp-acts"><button type="button" class="secondary" data-cp-site="' + esc(c.id) + '|' + esc(s.id) + '">Edit</button><button type="button" class="ghost" data-cp-site-del="' + esc(c.id) + '|' + esc(s.id) + '">Remove</button></span></div>'; }
function peopleBlock(c){ var list = c.contacts || []; return '<section class="crm-depth-card cp-block"><header><div><h3>More people at ' + esc(c.name || 'this customer') + '</h3><p>Accounts, buyers, site contacts. Pick one on a sales order.</p></div><button type="button" data-cp-person="' + esc(c.id) + '|">+ Add person</button></header><div class="crm-depth-body">' + (list.map(function(p){ return contactRow(c, p); }).join('') || '<div class="crm-empty-inline">Nobody else yet.</div>') + '</div></section>'; }
function sitesBlock(c){ var list = c.sites || []; return '<section class="crm-depth-card cp-block"><header><div><h3>Delivery sites</h3><p>Every place you deliver to or work at for this customer. Pick one on a sales order.</p></div><button type="button" data-cp-site="' + esc(c.id) + '|">+ Add site</button></header><div class="crm-depth-body">' + (list.map(function(s){ return siteRow(c, s); }).join('') || '<div class="crm-empty-inline">No extra sites yet.</div>') + '</div></section>'; }
function managerBlock(c){
  var due = c.nextContactDate, now = today(), tone = due ? (due < now ? 'late' : due === now ? 'today' : '') : '';
  var log = (c.contactLog || []).slice(0, 3).map(function(l){ return '<li><b>' + esc(String(l.at).slice(0, 10)) + '</b> ' + esc(l.method) + (l.who ? ' with ' + esc(l.who) : '') + ' · ' + esc(l.by) + (l.note ? '<small>' + esc(l.note) + '</small>' : '') + '</li>'; }).join('');
  var ch = lastChase(c);
  return '<section class="cp-manager"><div><span>Account manager</span><strong>' + esc(c.accountManager || 'Not set') + '</strong></div>' +
    '<div class="' + tone + '"><span>Next contact</span><strong>' + esc(due || 'Not set') + (tone === 'late' ? ' · overdue' : tone === 'today' ? ' · today' : '') + '</strong>' + (c.nextContactNote ? '<small>' + esc(c.nextContactNote) + '</small>' : '') + '</div>' +
    (ch ? '<div><span>Last chased</span><strong>' + esc(String(ch.at).slice(0, 10)) + '</strong><small>' + esc((STAGES[num(ch.stage) - 1] || ['', ''])[1] + ' · ' + ch.method + ' · ' + ch.by) + '</small></div>' : '') +
    '<div class="cp-manager-acts"><button type="button" class="secondary" data-cp-manager="' + esc(c.id) + '">Set manager & date</button><button type="button" data-cp-log="' + esc(c.id) + '">Log contact</button></div>' +
    (log ? '<ul class="cp-log">' + log + '</ul>' : '') + '</section>';
}
function insertInPage(html, page, block){
  // put a block at the end of one profile tab, just before that tab's closing tag
  var start = html.indexOf('data-crm-profile-page="' + page + '"'); if (start < 0) return html;
  var next = html.indexOf('<div class="crm-profile-page', start); if (next < 0) return html;
  if (html.slice(next - 6, next) !== '</div>') return html;
  return html.slice(0, next - 6) + block + html.slice(next - 6);
}
if (typeof global.customerMegaProfile === 'function') {
  var prevProfile = global.customerMegaProfile;
  global.customerMegaProfile = customerMegaProfile = function(c){
    var html = prevProfile.apply(this, arguments);
    try {
      if (!c) return html;
      var more = function(tab, n){ if (!n) return; html = html.replace(new RegExp('(data-crm-profile-tab="' + tab + '">[^<]*<i>)(\\d+)(</i>)'), function(m, a, k, z){ return a + (num(k) + n) + z; }); };
      more('people', (c.contacts || []).length); more('locations', (c.sites || []).length);   // the tab counts include the extra people and sites
      html = insertInPage(html, 'people', peopleBlock(c));
      html = insertInPage(html, 'locations', sitesBlock(c));
      var ov = '<div class="crm-profile-page active" data-crm-profile-page="overview">', i = html.indexOf(ov);
      if (i >= 0) html = html.slice(0, i + ov.length) + managerBlock(c) + html.slice(i + ov.length);
    } catch (e) { console.warn('Customer extras skipped', e); }
    return html;
  };
}
function editPerson(cid, pid){
  var c = cust(cid); if (!c) return; var p = (c.contacts || []).find(function(x){ return x.id === pid; }) || {};
  ask({ title: pid ? 'Edit ' + (p.name || 'person') : 'Add a person at ' + (c.name || ''), confirmLabel: 'Save', fields: [{ name: 'name', label: 'Name', required: true, value: p.name || '' }, { name: 'role', label: 'Role', type: 'select', value: p.role || 'accounts', options: ROLES },
    { name: 'email', label: 'Email', type: 'email', value: p.email || '' }, { name: 'phone', label: 'Phone', type: 'tel', value: p.phone || '' }, { name: 'note', label: 'Note', value: p.note || '' }] }).then(function(v){
    if (!v) return; if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return toast2('That email address does not look right.');
    c.contacts = Array.isArray(c.contacts) ? c.contacts : [];
    var rec = pid ? c.contacts.find(function(x){ return x.id === pid; }) : null; if (!rec) { rec = { id: uid('CP') }; c.contacts.push(rec); }
    Object.assign(rec, { name: v.name.trim(), role: v.role, email: v.email.trim(), phone: v.phone.trim(), note: v.note.trim() }); save(); redraw(); toast2('Saved.'); });
}
function editSite(cid, sid){
  var c = cust(cid); if (!c) return; var s = (c.sites || []).find(function(x){ return x.id === sid; }) || {};
  ask({ title: sid ? 'Edit ' + (s.label || 'site') : 'Add a delivery site', confirmLabel: 'Save', fields: [{ name: 'label', label: 'Site name', required: true, value: s.label || '', placeholder: 'e.g. Harrogate leisure centre' },
    { name: 'line1', label: 'Address line 1', required: true, value: s.line1 || '' }, { name: 'line2', label: 'Address line 2', value: s.line2 || '' }, { name: 'city', label: 'Town', value: s.city || '' }, { name: 'postcode', label: 'Postcode', value: s.postcode || '' },
    { name: 'contact', label: 'Site contact and phone', value: s.contact || '' }, { name: 'access', label: 'Access notes', value: s.access || '', placeholder: 'Gate code, opening hours, where to leave goods' }] }).then(function(v){
    if (!v) return; c.sites = Array.isArray(c.sites) ? c.sites : [];
    var rec = sid ? c.sites.find(function(x){ return x.id === sid; }) : null; if (!rec) { rec = { id: uid('ST') }; c.sites.push(rec); }
    Object.assign(rec, { label: v.label.trim(), line1: v.line1.trim(), line2: v.line2.trim(), city: v.city.trim(), postcode: v.postcode.trim().toUpperCase(), country: 'United Kingdom', contact: v.contact.trim(), access: v.access.trim() }); save(); redraw(); toast2('Site saved.'); });
}
function remove(kind, cid, id){
  var c = cust(cid); if (!c) return; var list = c[kind] || [], x = list.find(function(r){ return r.id === id; }); if (!x) return;
  var go = function(yes){ if (!yes) return; c[kind] = list.filter(function(r){ return r.id !== id; }); save(); redraw(); };
  if (global.PoolShedDialog) global.PoolShedDialog.confirm({ title: 'Remove ' + (x.name || x.label || ''), message: 'Orders that already used it keep their copy.', confirmLabel: 'Remove', danger: true }).then(go); else go(true);
}
function setManager(cid){
  var c = cust(cid); if (!c) return; var people = team();
  ask({ title: 'Account manager for ' + (c.name || ''), confirmLabel: 'Save', fields: [{ name: 'manager', label: 'Account manager', type: 'select', value: c.accountManager || '', options: [['', 'Nobody']].concat(people.map(function(n){ return [n, n]; })) },
    { name: 'next', label: 'Next contact date', type: 'date', value: c.nextContactDate || '' }, { name: 'nextNote', label: 'What for', value: c.nextContactNote || '', placeholder: 'e.g. Spring opening order' }] }).then(function(v){
    if (!v) return; c.accountManager = v.manager || ''; c.nextContactDate = String(v.next || '').slice(0, 10); c.nextContactNote = String(v.nextNote || '').trim(); save(); redraw(); });
}
function logFor(cid){
  var c = cust(cid); if (!c) return; var people = [['', 'Main contact']].concat((c.contacts || []).map(function(p){ return [p.name, p.name + ' (' + roleLabel(p.role) + ')']; }));
  ask({ title: 'Log contact with ' + (c.name || ''), confirmLabel: 'Save', fields: [{ name: 'method', label: 'How', type: 'choice', value: 'Call', options: [['Call', 'Call'], ['Email', 'Email'], ['Visit', 'Visit'], ['Other', 'Other']] },
    { name: 'who', label: 'Spoke to', type: 'select', value: '', options: people }, { name: 'note', label: 'What was said', type: 'textarea' },
    { name: 'next', label: 'Next contact date', type: 'date', value: addDays(today(), String(c.customerType) === 'Trade' ? 30 : 90) }, { name: 'nextNote', label: 'Next time, about', value: '' }] }).then(function(v){
    if (!v) return; logContact(c, v); save(); redraw(); toast2('Contact logged.'); });
}

// ---------- sales order: contact and site ----------
function orderPicker(order){
  var c = order && cust(order.customerId); if (!c || (!(c.contacts || []).length && !(c.sites || []).length)) return '';
  var people = (c.contacts || []), sites = (c.sites || []);
  return '<div class="cp-order">' + (people.length ? '<label>Contact for this order<select data-cp-order-contact="' + esc(order.id) + '"><option value="">Main contact (' + esc([c.firstName, c.lastName].filter(Boolean).join(' ') || c.name) + ')</option>' + people.map(function(p){ return '<option value="' + esc(p.id) + '"' + (order.contactId === p.id ? ' selected' : '') + '>' + esc(p.name + ' · ' + roleLabel(p.role)) + '</option>'; }).join('') + '</select></label>' : '') +
    (sites.length ? '<label>Deliver to a saved site<select data-cp-order-site="' + esc(order.id) + '"><option value="">Choose a site…</option>' + sites.map(function(s){ return '<option value="' + esc(s.id) + '"' + (order.siteId === s.id ? ' selected' : '') + '>' + esc(s.label + ' · ' + addrText(s)) + '</option>'; }).join('') + '</select></label>' : '') + '</div>';
}
function applySite(order, site){
  order.addresses = order.addresses || {}; order.addressCopy = order.addressCopy || {}; order.addressSource = order.addressSource || {};
  order.addresses.delivery = { line1: site.line1 || '', line2: site.line2 || '', city: site.city || '', postcode: site.postcode || '', country: site.country || 'United Kingdom', phone: (order.addresses.delivery && order.addresses.delivery.phone) || '' };
  order.addressCopy.delivery = false; order.addressSource.delivery = 'site'; order.siteId = site.id;
  if (site.access) order.deliveryNotes = order.deliveryNotes ? (order.deliveryNotes.indexOf(site.access) >= 0 ? order.deliveryNotes : order.deliveryNotes + ' · ' + site.access) : site.access;
  var c = cust(order.customerId);
  try { order.shipTo = typeof orderAddressText === 'function' ? orderAddressText(order, c, 'delivery') : addrText(order.addresses.delivery); } catch (_) { order.shipTo = addrText(order.addresses.delivery); }
}
if (typeof global.salesOrderDetail === 'function') {
  var prevDetail = global.salesOrderDetail;
  global.salesOrderDetail = salesOrderDetail = function(order){
    var html = prevDetail.apply(this, arguments);
    try { var box = orderPicker(order); if (box) { var k = '<div class="address-edit-grid so-address-grid">', i = html.indexOf(k); if (i >= 0) html = html.slice(0, i) + box + html.slice(i); } } catch (e) { console.warn('Order contact/site skipped', e); }
    return html;
  };
}

// ---------- Customers sub pages ----------
var st = { seg: 'b-trade-lapsed', rule: null, mine: false };
function ruleNow(){ if (st.rule) return st.rule; var s = BUILT_IN.concat(saved()).find(function(x){ return x.id === st.seg; }) || BUILT_IN[0]; return Object.assign({}, s.rule); }
function sel(name, v, opts){ return '<select data-cp-rule="' + name + '">' + opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (String(v || '') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
function head(title, sub, actions){ return '<header class="cl-head cp-head"><div><h2>' + esc(title) + '</h2><p>' + sub + '</p></div><div class="cl-head-actions">' + (actions || '') + '</div></header>'; }
function custCell(c){ return '<button type="button" class="cp-name" data-cp-open="' + esc(c.id) + '">' + esc(c.name || '—') + '</button><small>' + esc([c.customerType, [c.firstName, c.lastName].filter(Boolean).join(' ')].filter(Boolean).join(' · ')) + '</small>'; }
function segmentsPage(){
  var r = ruleNow(), rows = run(r), list = BUILT_IN.concat(saved()), people = team();
  var side = '<aside class="cp-segs"><strong>Segments</strong>' + list.map(function(s){ return '<button type="button" class="' + (st.seg === s.id && !st.rule ? 'on' : '') + '" data-cp-seg="' + esc(s.id) + '">' + esc(s.name) + (/^b-/.test(s.id) ? '' : '<em>saved</em>') + '</button>'; }).join('') + '</aside>';
  var builder = '<div class="cp-builder"><p class="cp-sentence">' + esc(describe(r)) + ' <b>' + rows.length + '</b></p><div class="cp-rules">' +
    '<label>Type' + sel('type', r.type, [['', 'Any'], ['Trade', 'Trade'], ['Retail', 'Retail'], ['Wholesale', 'Wholesale']]) + '</label>' +
    '<label>Last order' + sel('last', r.last, [['', 'Any time'], ['over', 'Not ordered in…'], ['within', 'Ordered in the last…'], ['never', 'Never ordered']]) + '</label>' +
    '<label>Days<input type="number" min="1" step="1" data-cp-rule="days" value="' + esc(r.days || 90) + '"' + (r.last === 'over' || r.last === 'within' ? '' : ' disabled') + '></label>' +
    '<label>Spent at least (£)<input type="number" min="0" step="100" data-cp-rule="spend" value="' + esc(r.spend || '') + '"></label>' +
    '<label>Money' + sel('money', r.money, [['', 'Any'], ['owes', 'Owes money'], ['overdue', 'Past terms']]) + '</label>' +
    '<label>Account manager' + sel('manager', r.manager, [['', 'Anyone'], ['__none', 'Nobody']].concat(people.map(function(n){ return [n, n]; }))) + '</label>' +
    '<label>Postcode starts<input data-cp-rule="postcode" value="' + esc(r.postcode || '') + '" placeholder="e.g. HG or LS6"></label>' +
    '<label>Tag contains<input data-cp-rule="tag" value="' + esc(r.tag || '') + '"></label></div></div>';
  var table = rows.length ? '<div class="cl-table-wrap"><table class="cl-table cp-table"><thead><tr><th>Customer</th><th>Last order</th><th class="num">Orders</th><th class="num">Spent</th><th class="num">Owed</th><th>Account manager</th><th>Next contact</th></tr></thead><tbody>' + rows.map(function(x){ var a = owed(x.c.id);
    return '<tr><td>' + custCell(x.c) + '</td><td>' + esc(x.f.last || 'Never') + '</td><td class="num">' + x.f.orders + '</td><td class="num">' + money(x.f.spend) + '</td><td class="num">' + (a.owed > 0 ? money(a.owed) : '—') + '</td><td>' + esc(x.c.accountManager || '—') + '</td><td>' + esc(x.c.nextContactDate || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="cp-empty">No customers match.</p>';
  var acts = '<button type="button" class="secondary" data-cp-seg-save>Save segment</button>' + (!/^b-/.test(st.seg) && !st.rule ? '<button type="button" class="ghost" data-cp-seg-del>Delete</button>' : '') + '<button type="button" class="secondary" data-cp-seg-export>Export CSV</button>';
  return '<div class="cp-page">' + head('Segments', 'Find customers in plain words, save the search for the team, export it for a mailing or a call list.', acts) + '<div class="cp-seg-layout">' + side + '<section class="cl-card">' + builder + table + '</section></div></div>';
}
function followPage(){
  var rows = followUps({ mine: st.mine }), none = (D().customers || []).filter(function(c){ return c && String(c.customerType) === 'Trade' && !c.nextContactDate; });
  var group = function(name){ var g = rows.filter(function(x){ return x.when === name; }); if (!g.length) return ''; return '<tr class="cp-group"><td colspan="5">' + esc(name) + ' · ' + g.length + '</td></tr>' + g.map(function(x){ var l = (x.c.contactLog || [])[0];
    return '<tr><td>' + custCell(x.c) + '</td><td>' + esc(x.due) + '</td><td>' + esc(x.c.nextContactNote || '—') + '</td><td>' + esc(x.c.accountManager || '—') + '<small>' + (l ? 'Last: ' + esc(String(l.at).slice(0, 10) + ' ' + l.method) : 'No contact logged') + '</small></td><td class="num"><button type="button" data-cp-log="' + esc(x.c.id) + '">Log contact</button></td></tr>'; }).join(''); };
  var body = group('Overdue') + group('Today') + group('This week');
  return '<div class="cp-page">' + head('Follow-ups', 'Customers to contact in the next 7 days, from each account’s next contact date.', '<label class="cp-toggle"><input type="checkbox" data-cp-mine' + (st.mine ? ' checked' : '') + '> Only mine</label>') +
    '<section class="cl-card">' + (body ? '<div class="cl-table-wrap"><table class="cl-table cp-table"><thead><tr><th>Customer</th><th>Due</th><th>About</th><th>Account manager</th><th></th></tr></thead><tbody>' + body + '</tbody></table></div>' : '<p class="cp-empty">Nothing due in the next 7 days' + (st.mine ? ' for you' : '') + '.</p>') +
    (none.length ? '<p class="cp-note">' + none.length + ' trade customer' + (none.length === 1 ? ' has' : 's have') + ' no next contact date. Open a customer and use <b>Set manager & date</b>, or use the segment “Trade customers with no account manager”.</p>' : '') + '</section></div>';
}
function chasePage(){
  var rows = debtors(), total = rows.reduce(function(t, x){ return t + x.a.owed; }, 0), late = rows.reduce(function(t, x){ return t + x.a.overdue; }, 0);
  var body = rows.map(function(x){ var l = x.last, s = lastStatement(x.c);
    return '<tr><td>' + custCell(x.c) + '</td><td class="num">' + money(x.a.owed) + '</td><td class="num">' + (x.a.overdue > 0 ? '<b class="cp-late">' + money(x.a.overdue) + '</b>' : '—') + '</td><td>' + esc(x.a.oldestDue || '—') + '</td><td>' + (l ? esc(String(l.at).slice(0, 10)) + '<small>' + esc((STAGES[num(l.stage) - 1] || ['', ''])[1] + ' · ' + l.method + ' · ' + l.by) + '</small>' : 'Not chased') + '</td><td>' + (s ? esc(String(s.at).slice(0, 10)) : '—') + '</td>' +
      '<td class="num"><span class="cp-acts"><button type="button" class="secondary" data-cp-statement="' + esc(x.c.id) + '">Statement</button>' + (x.a.overdue > 0 ? '<button type="button" data-cp-chase="' + esc(x.c.id) + '">Chase…</button>' : '') + '</span></td></tr>'; }).join('');
  return '<div class="cp-page">' + head('Statements & chasing', rows.length + ' customer' + (rows.length === 1 ? ' owes ' : 's owe ') + money(total) + ' on invoiced orders' + (late > 0 ? ', ' + money(late) + ' past terms' : '') + '. Print statements, chase what is late, and keep a record of who was chased and when. Nothing is emailed from here.', rows.length ? '<button type="button" class="secondary" data-cp-statement-all>Print all statements</button>' : '') +
    '<section class="cl-card">' + (body ? '<div class="cl-table-wrap"><table class="cl-table cp-table"><thead><tr><th>Customer</th><th class="num">Owed</th><th class="num">Past terms</th><th>Oldest due</th><th>Last chased</th><th>Last statement</th><th></th></tr></thead><tbody>' + body + '</tbody></table></div>' : '<p class="cp-empty">Nobody owes anything on invoiced orders.</p>') +
    '<p class="cp-note">Balances come from invoiced orders with no payment recorded in Pool Shed, the same as Credit control. Each customer’s Account tab shows the full ledger.</p></section></div>';
}
function lastStatement(c){ return (Array.isArray(c.statementLog) && c.statementLog[0]) || null; }
var PAGES = { 'Segments': segmentsPage, 'Follow-ups': followPage, 'Statements & chasing': chasePage };
if (typeof global.renderCrm === 'function') {
  var baseCrm = global.renderCrm;
  global.renderCrm = renderCrm = function(){
    try { var sub = typeof selectedSubPage === 'function' ? selectedSubPage('crm') : ''; if (PAGES[sub]) { var s = document.getElementById('screen-crm'), html = PAGES[sub](); if (s) s.innerHTML = html; return html; } } catch (e) { console.warn('Customer page fell back', e); }
    return baseCrm.apply(this, arguments);
  };
}
function csv(rows){
  var head = ['Customer', 'Code', 'Type', 'Contact', 'Email', 'Phone', 'Postcode', 'Last order', 'Orders', 'Spent', 'Owed', 'Account manager', 'Next contact'];
  var q = function(v){ v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return [head].concat(rows.map(function(x){ var c = x.c; return [c.name, c.code, c.customerType, [c.firstName, c.lastName].filter(Boolean).join(' '), c.email, c.phone || c.mobile, postcodes(c)[0] || '', x.f.last, x.f.orders, x.f.spend.toFixed(2), owed(c.id).owed.toFixed(2), c.accountManager || '', c.nextContactDate || '']; })).map(function(r){ return r.map(q).join(','); }).join('\n');
}
function download(name, text){ var b = new Blob([text], { type: 'text/csv' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function openCustomer(id){ try { selectedCrmCustomerId = id; activeSubPage.crm = 'All Customers'; active = 'crm'; } catch (_) {} redraw(); }

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-cp-person],[data-cp-person-del],[data-cp-site],[data-cp-site-del],[data-cp-manager],[data-cp-log],[data-cp-open],[data-cp-seg],[data-cp-seg-save],[data-cp-seg-del],[data-cp-seg-export],[data-cp-statement],[data-cp-statement-all],[data-cp-chase]');
    if (!t) return; e.preventDefault(); e.stopPropagation();
    var two = function(v){ var i = String(v).indexOf('|'); return [String(v).slice(0, i), String(v).slice(i + 1)]; }, d = t.dataset;
    if (d.cpPerson != null) { var p = two(d.cpPerson); return editPerson(p[0], p[1]); }
    if (d.cpPersonDel) { var q = two(d.cpPersonDel); return remove('contacts', q[0], q[1]); }
    if (d.cpSite != null) { var s = two(d.cpSite); return editSite(s[0], s[1]); }
    if (d.cpSiteDel) { var r = two(d.cpSiteDel); return remove('sites', r[0], r[1]); }
    if (d.cpManager) return setManager(d.cpManager);
    if (d.cpLog) return logFor(d.cpLog);
    if (d.cpOpen) return openCustomer(d.cpOpen);
    if (d.cpSeg) { st.seg = d.cpSeg; st.rule = null; return redraw(); }
    if (t.hasAttribute('data-cp-seg-export')) return download('customers-' + today() + '.csv', csv(run(ruleNow())));
    if (t.hasAttribute('data-cp-seg-save')) { var rule = ruleNow(); return ask({ title: 'Save this segment', message: describe(rule), confirmLabel: 'Save for the team', fields: [{ name: 'name', label: 'Name', required: true, value: describe(rule) }] }).then(function(v){
      if (!v) return; var dd = D(); dd.settings = dd.settings || {}; dd.settings.customerSegments = saved().concat([{ id: uid('SEG'), name: v.name.trim(), rule: rule, by: me(), at: new Date().toISOString() }]);
      st.seg = dd.settings.customerSegments[dd.settings.customerSegments.length - 1].id; st.rule = null; save(); redraw(); toast2('Segment saved.'); }); }
    if (t.hasAttribute('data-cp-seg-del')) { var dd2 = D(); dd2.settings = dd2.settings || {}; dd2.settings.customerSegments = saved().filter(function(x){ return x.id !== st.seg; }); st.seg = BUILT_IN[0].id; save(); return redraw(); }
    if (d.cpStatement) { var c1 = cust(d.cpStatement); if (c1) { printStatements([c1]); redraw(); } return; }
    if (t.hasAttribute('data-cp-statement-all')) { printStatements(debtors().map(function(x){ return x.c; })); return redraw(); }
    if (d.cpChase) { var c2 = cust(d.cpChase); if (c2) chase(c2); }
  }, true);
  document.addEventListener('change', function(e){
    var t = e.target; if (!t.matches) return;
    if (t.matches('[data-cp-rule]')) { var r = ruleNow(), k = t.dataset.cpRule; r[k] = t.type === 'number' ? (t.value === '' ? '' : num(t.value)) : t.value; if (k === 'last' && (r.last === 'over' || r.last === 'within') && !r.days) r.days = 90; st.rule = r; return redraw(); }
    if (t.matches('[data-cp-mine]')) { st.mine = t.checked; return redraw(); }
    var o, id = t.dataset.cpOrderContact || t.dataset.cpOrderSite; if (!id) return;
    o = (D().salesOrders || []).find(function(x){ return x.id === id; }); if (!o) return; var c = cust(o.customerId); if (!c) return;
    if (t.matches('[data-cp-order-contact]')) { var p = (c.contacts || []).find(function(x){ return x.id === t.value; }); o.contactId = p ? p.id : ''; o.contactName = p ? p.name : ''; o.contactEmail = p ? p.email : ''; o.contactPhone = p ? p.phone : ''; save(); toast2(p ? p.name + ' is the contact for ' + o.id + '.' : 'Main contact for ' + o.id + '.'); return; }
    if (t.matches('[data-cp-order-site]')) { var s = (c.sites || []).find(function(x){ return x.id === t.value; }); if (!s) return; applySite(o, s); save(); redraw(); toast2(o.id + ' now goes to ' + s.label + '.'); }
  });
}
global.PoolShedCustomersPlus = { describe: describe, match: match, run: run, facts: facts, followUps: followUps, logContact: logContact, debtors: debtors, nextStage: nextStage, letter: letter, statementHtml: statementHtml, applySite: applySite, orderPicker: orderPicker, insertInPage: insertInPage, BUILT_IN: BUILT_IN, STAGES: STAGES, state: st };
})(typeof window !== 'undefined' ? window : globalThis);
