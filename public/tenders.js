/* Pool Shed v1.156.0 — Tenders (Sales › Tenders), database 043 + 044 (prices and success rate).
   Public contracts that match Pool Bros' work arrive once a day from Contracts Finder and Find a Tender (the server
   reads them; see server/tenders.js). Jobs from Constructionline, or anywhere else, are added by hand here; the same
   job is never added twice. Each tender moves New → Watching → Bidding → Submitted → Won / Lost (or Not for us), with
   an owner, notes and the quote or project it became. Accreditations (Constructionline, CHAS, SafeContractor,
   insurance…) sit at the top with their renewal dates. Closing dates and renewals also become reminders in My work. */
(function(global){
  'use strict';
  var STATUSES = ['New', 'Watching', 'Bidding', 'Submitted', 'Won', 'Lost', 'Not for us'];
  var OPEN = ['New', 'Watching', 'Bidding', 'Submitted'];
  var FILTERS = ['Open', 'New', 'Watching', 'Bidding', 'Submitted', 'Won', 'Lost', 'Not for us', 'All'];
  var EDIT_TENDERS = ['Admin', 'Management', 'Sales', 'Office'], EDIT_ACCS = ['Admin', 'Management', 'Office'];
  var CONSTRUCTIONLINE = 'https://www.constructionline.co.uk/';
  var st = { rows: null, accs: [], ranAt: null, failed: [], state: 'idle', filter: 'Open', q: '', open: {}, adding: false, accEdit: null, msg: null, busy: false, focus: null };

  var esc = function(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); };
  var ico = function(n){ return global.PoolShedIcon ? global.PoolShedIcon(n) : ''; };
  function dbc(){ try { return global.__POOL_SHED_DB__ ? global.__POOL_SHED_DB__() : null; } catch (_) { return null; } }
  function W(){ try { return global.__POOL_SHED_WORKSPACE_ID__ ? global.__POOL_SHED_WORKSPACE_ID__() : 'pool-bros-main'; } catch (_) { return 'pool-bros-main'; } }
  function me(){ try { return (global.__POOL_SHED_CURRENT_USER__ && global.__POOL_SHED_CURRENT_USER__()) || {}; } catch (_) { return {}; } }
  function myRole(){ var r = me().role; try { if (global.PoolShedIdentity && global.PoolShedIdentity.normalizeRole) return global.PoolShedIdentity.normalizeRole(r); } catch (_) {} return r || 'Office'; }
  function can(list){ return list.indexOf(myRole()) >= 0; }
  function users(){ try { return ((global.__POOL_SHED_ALL_USERS__ && global.__POOL_SHED_ALL_USERS__()) || []).filter(function(u){ return u && u.active !== false && /^[0-9a-f-]{36}$/i.test(String(u.id || '')); }); } catch (_) { return []; } }
  function notify(m){ try { if (typeof global.toast === 'function') global.toast(m); } catch (_) {} }
  function money(v){ var n = Number(v); if (!isFinite(n) || n <= 0) return ''; return n >= 1e6 ? '£' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'm' : n >= 1e4 ? '£' + Math.round(n / 1e3) + 'k' : '£' + Math.round(n).toLocaleString('en-GB'); }
  function value(t){ var lo = money(t.value_low), hi = money(t.value_high); return lo && hi && lo !== hi ? lo + '–' + hi : hi || lo || ''; }
  function pounds(v){ var n = Number(v); return isFinite(n) && n > 0 ? '£' + n.toLocaleString('en-GB', { maximumFractionDigits: 0 }) : ''; }
  function num(v){ var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  // what the job is worth: the published value, otherwise our estimate
  function worth(t){ return num(t.value_high) || num(t.value_low) || num(t.value_estimate); }
  function priceLine(t){ var pub = value(t), est = money(t.value_estimate), bid = pounds(t.bid_value), out = [];
    out.push(pub ? 'Value ' + pub : est ? 'Estimated ' + est : 'Value not published');
    if (bid) out.push('Our price ' + bid);
    else if (['Bidding', 'Submitted', 'Won', 'Lost'].indexOf(t.status) >= 0) out.push('Our price not entered');
    return out.join(' · '); }
  // a quote or sales order named in "Quote or project": its total ex VAT, to offer as our price
  function quoteTotal(ref){ ref = String(ref || '').trim().toLowerCase(); if (!ref) return 0;
    try { var qs = global.PoolShedQuoteStudio; if (qs && qs.listQuotes) { var q = qs.listQuotes().find(function(x){ return String(x.id || '').toLowerCase() === ref || String(x.number || '').toLowerCase() === ref; });
      if (q) { var tt = qs.totals ? qs.totals(q) || {} : {}; if (num(tt.net)) return num(tt.net); } } } catch (_) {}
    try { var so = ((typeof data !== 'undefined' && data && data.salesOrders) || []).find(function(o){ return String(o.id || '').toLowerCase() === ref; });
      if (so) return (so.lines || []).reduce(function(n, l){ return n + Number(l.qty || l.quantity || 0) * Number(l.unitPrice || l.price || 0); }, 0); } catch (_) {}
    return 0; }
  // Pool Bros' success rate: tenders marked Won or Lost in the last 12 months
  function stats(){ var since = Date.now() - 365 * 864e5, rows = st.rows || [];
    var dec = rows.filter(function(t){ return (t.status === 'Won' || t.status === 'Lost') && (Date.parse(t.decided_at || t.updated_at || t.created_at || '') || 0) >= since; });
    var won = dec.filter(function(t){ return t.status === 'Won'; }), priced = dec.filter(function(t){ return num(t.bid_value); });
    var sum = function(list, f){ return list.reduce(function(n, t){ return n + f(t); }, 0); }, bid = function(t){ return num(t.bid_value); };
    var pub = dec.filter(function(t){ return t.source === 'Contracts Finder' || t.source === 'Find a Tender'; }), hand = dec.filter(function(t){ return pub.indexOf(t) < 0; });
    var play = rows.filter(function(t){ return t.status === 'Bidding' || t.status === 'Submitted'; });
    var pricedWon = sum(priced.filter(function(t){ return t.status === 'Won'; }), bid), pricedValue = sum(priced, bid);
    return { decided: dec.length, won: won.length, lost: dec.length - won.length, rate: dec.length ? Math.round(won.length / dec.length * 100) : null,
      wonValue: sum(won, function(t){ return bid(t) || worth(t); }), pricedValue: pricedValue, pricedWon: pricedWon,
      valueRate: pricedValue ? Math.round(pricedWon / pricedValue * 100) : null,
      avgBid: priced.length ? pricedValue / priced.length : 0, unpriced: dec.length - priced.length,
      pub: { n: pub.length, won: pub.filter(function(t){ return t.status === 'Won'; }).length }, hand: { n: hand.length, won: hand.filter(function(t){ return t.status === 'Won'; }).length },
      play: play.length, playValue: sum(play, function(t){ return bid(t) || worth(t); }) }; }
  function successPanel(){ var s = stats(), pct = function(g){ return g.n ? Math.round(g.won / g.n * 100) + '% (' + g.won + ' of ' + g.n + ')' : 'none decided'; };
    var tile = function(label, val, sub){ return '<li><span>' + esc(label) + '</span><b>' + esc(val) + '</b><small>' + esc(sub) + '</small></li>'; };
    return '<section class="panel td-success"><div class="panel-head"><div><h2>Pool Bros success rate</h2><p>Tenders marked Won or Lost in the last 12 months. Enter our price on each bid so the figures by value are right.</p></div></div>' +
      (s.decided ? '<ul class="td-stats">' +
        tile('WIN RATE', s.rate + '%', s.won + ' won · ' + s.lost + ' lost') +
        tile('WIN RATE BY VALUE', s.valueRate == null ? '—' : s.valueRate + '%', s.valueRate == null ? 'enter our price on decided bids' : pounds(s.pricedWon) + ' won of ' + pounds(s.pricedValue) + ' bid') +
        tile('WORK WON', pounds(s.wonValue) || '£0', 'our price, or the tender value') +
        tile('AVERAGE BID', pounds(s.avgBid) || '—', s.unpriced ? s.unpriced + ' decided bid' + (s.unpriced === 1 ? '' : 's') + ' without a price' : 'all decided bids priced') +
        tile('IN PLAY', String(s.play), s.playValue ? pounds(s.playValue) + ' bidding or submitted' : 'bidding or submitted') + '</ul>' +
        '<p class="td-split">Public tenders: ' + esc(pct(s.pub)) + ' · Constructionline and other: ' + esc(pct(s.hand)) + '</p>'
        : '<p class="muted">No decided bids yet. When a tender is won or lost, set its status and enter our price to see how Pool Bros is doing.' + (s.play ? ' ' + s.play + ' in play now' + (s.playValue ? ', ' + pounds(s.playValue) : '') + '.' : '') + '</p>') + '</section>'; }
  function day(v){ if (!v) return ''; var d = new Date(String(v).length <= 10 ? v + 'T12:00:00' : v); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }); }
  function daysTo(v){ if (!v) return null; var ms = Date.parse(v) - Date.now(); return isFinite(ms) ? Math.ceil(ms / 864e5) : null; }
  function closing(t){ var d = daysTo(t.closes_at); if (d == null) return { text: t.source === 'Contracts Finder' || t.source === 'Find a Tender' ? 'Coming up · no closing date yet' : 'No closing date', tone: '' };
    if (d < 0) return { text: 'Closed ' + day(t.closes_at), tone: 'muted' }; if (d === 0) return { text: 'Closes today', tone: 'warn' };
    return { text: 'Closes ' + day(t.closes_at) + ' · ' + d + (d === 1 ? ' day' : ' days'), tone: d <= 7 ? 'warn' : '' }; }
  function accState(a){ var d = daysTo(a.expires_on ? a.expires_on + 'T23:59:59' : null); if (d == null) return { text: 'No renewal date', tone: '' };
    if (d < 0) return { text: 'Expired ' + day(a.expires_on), tone: 'bad' }; if (d <= 60) return { text: 'Renew by ' + day(a.expires_on) + ' · ' + d + (d === 1 ? ' day' : ' days'), tone: 'warn' };
    return { text: 'Valid to ' + day(a.expires_on), tone: 'good' }; }
  function safeUrl(u){ return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }

  // ---------- data ----------
  function rpc(name, args){ var c = dbc(); if (!c || typeof c.rpc !== 'function') return Promise.reject(Object.assign(new Error('Pool Shed is not connected to the database.'), { off: true }));
    return Promise.resolve(c.rpc(name, args)).then(function(r){ if (r && r.error) { var e = new Error(r.error.message || 'The database did not answer.'); if (/function|schema cache|does not exist/i.test(r.error.message || '')) e.off = true; throw e; } return r ? r.data : null; }); }
  function load(){
    st.state = st.rows ? 'refreshing' : 'loading';
    return rpc('ps_tenders_list', { w: W() }).then(function(d){ d = d || {}; st.rows = Array.isArray(d.tenders) ? d.tenders : []; st.accs = Array.isArray(d.accreditations) ? d.accreditations : [];
        st.ranAt = d.ran_at || null; st.failed = Array.isArray(d.failed) ? d.failed : []; st.state = 'ready';
        try { if (global.PoolShedActionAuthority && global.PoolShedActionAuthority.refreshSources) global.PoolShedActionAuthority.refreshSources(); } catch (_) {}
        if (!st.checked && (!st.ranAt || Date.now() - Date.parse(st.ranAt) > 12 * 36e5)) { st.checked = true; return check(true); } })
      .catch(function(e){ st.state = e.off ? 'off' : 'error'; st.err = e.message; })
      .then(redraw);
  }
  function ensure(){ if (st.state === 'idle') { st.state = 'loading'; setTimeout(load, 0); } }
  function check(quiet){
    st.busy = true; if (!quiet) { st.msg = null; redraw(); }
    return Promise.resolve(typeof global.__POOL_SHED_AUTH_TOKEN__ === 'function' ? global.__POOL_SHED_AUTH_TOKEN__() : '').then(function(tk){
      return fetch('/api/workspace-health?tenders=refresh', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: '{}' }); })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw new Error(j.error || 'The tender services could not be checked.');
        if (!quiet) st.msg = { ok: true, text: j.skipped ? 'Checked in the last 30 minutes; nothing new to fetch yet.' : (j.added ? j.added + ' new tender' + (j.added === 1 ? '' : 's') + ' found' : 'No new matching tenders') + ' (' + (j.read || 0) + ' public notices read).' }; }); })
      .catch(function(e){ if (!quiet) st.msg = { ok: false, text: e.message }; })
      .then(function(){ st.busy = false; st.checked = true; return load(); });
  }
  function update(id, patch){ return rpc('ps_tender_update', { w: W(), p: Object.assign({ id: id }, patch) }).then(load).catch(function(e){ st.msg = { ok: false, text: e.message }; redraw(); }); }

  // ---------- page ----------
  function counts(){ var c = {}; (st.rows || []).forEach(function(t){ c[t.status] = (c[t.status] || 0) + 1; }); c.Open = OPEN.reduce(function(n, s){ return n + (c[s] || 0); }, 0); c.All = (st.rows || []).length; return c; }
  function shown(){ var q = st.q.trim().toLowerCase();
    return (st.rows || []).filter(function(t){ return st.filter === 'All' ? true : st.filter === 'Open' ? OPEN.indexOf(t.status) >= 0 : t.status === st.filter; })
      .filter(function(t){ return !q || [t.title, t.buyer, t.region, t.source, t.matched, t.notes, t.linked_ref].join(' ').toLowerCase().indexOf(q) >= 0; }); }
  function kpi(label, val, sub){ return '<div class="so-list-kpi"><span>' + esc(label) + '</span><strong>' + esc(val) + '</strong><small>' + esc(sub) + '</small></div>'; }
  function accCard(a){ var s = accState(a), editing = String(st.accEdit) === String(a.id);
    if (editing) return accForm(a);
    return '<li class="td-acc ' + s.tone + '"><div><b>' + esc(a.name) + (a.level ? ' · ' + esc(a.level) : '') + '</b><small>' + esc(s.text) + (a.reference ? ' · ' + esc(a.reference) : '') + '</small></div>' +
      (can(EDIT_ACCS) ? '<button type="button" class="link" data-td-acc-edit="' + esc(a.id) + '">Edit</button>' : '') + '</li>'; }
  function accForm(a){ a = a || {};
    return '<li class="td-acc td-acc-form"><form data-td-acc-form><input type="hidden" name="id" value="' + esc(a.id || '') + '">' +
      '<label>Name<input name="name" required maxlength="120" value="' + esc(a.name || '') + '" placeholder="e.g. Constructionline, CHAS, Public liability"></label>' +
      '<label>Level / cover<input name="level" maxlength="80" value="' + esc(a.level || '') + '" placeholder="e.g. Gold, £10m"></label>' +
      '<label>Reference<input name="reference" maxlength="120" value="' + esc(a.reference || '') + '"></label>' +
      '<label>Renewal date<input type="date" name="expires_on" value="' + esc(a.expires_on || '') + '"></label>' +
      '<div class="td-form-actions"><button type="submit" class="primary">Save</button><button type="button" class="secondary" data-td-acc-cancel>Cancel</button>' +
      (a.id ? '<button type="button" class="link danger" data-td-acc-remove="' + esc(a.id) + '">Remove</button>' : '') + '</div></form></li>'; }
  function accPanel(){
    var list = st.accs.slice(), soon = list.filter(function(a){ var s = accState(a); return s.tone === 'warn' || s.tone === 'bad'; }).length;
    return '<section class="panel td-accs"><div class="panel-head"><div><h2>Accreditations</h2><p>What buyers ask for when you bid. Reminders appear in My work 30 days before a renewal.' + (soon ? ' <b>' + soon + ' need' + (soon === 1 ? 's' : '') + ' renewing.</b>' : '') + '</p></div>' +
      '<div class="td-head-actions"><a class="secondary td-btn" href="' + CONSTRUCTIONLINE + '" target="_blank" rel="noopener noreferrer">Open Constructionline ' + ico('arrow') + '</a>' +
      (can(EDIT_ACCS) && st.accEdit !== 'new' ? '<button type="button" class="secondary" data-td-acc-new>Add accreditation</button>' : '') + '</div></div>' +
      '<ul class="td-acc-list">' + list.map(accCard).join('') + (st.accEdit === 'new' ? accForm() : '') + '</ul>' +
      (!list.length && st.accEdit !== 'new' ? '<p class="muted">None yet. Add Constructionline, CHAS or SafeContractor and your insurance renewals so nothing lapses before a bid.</p>' : '') + '</section>'; }
  function addForm(){
    return '<section class="panel td-add" id="td-add"><div class="panel-head"><div><h2>Add a job</h2><p>From Constructionline, a buyer’s portal or an email. Paste the link and the main details; the same job is never added twice.</p></div></div>' +
      '<form data-td-add-form><div class="td-grid">' +
      '<label>From<select name="source"><option>Constructionline</option><option>Other</option></select></label>' +
      '<label class="td-wide">Job title<input name="title" required maxlength="400" placeholder="e.g. Hotel spa pool refurbishment"></label>' +
      '<label>Buyer<input name="buyer" maxlength="200" placeholder="Who is buying"></label>' +
      '<label class="td-wide">Link<input name="url" type="url" maxlength="1000" placeholder="https://…"></label>' +
      '<label>Their reference<input name="reference" maxlength="200"></label>' +
      '<label>Value or estimate (£)<input name="value" inputmode="decimal" placeholder="e.g. 80000"></label>' +
      '<label>Our price (£)<input name="bid_value" inputmode="decimal" placeholder="If you have priced it"></label>' +
      '<label>Closing date<input name="closes_at" type="date"></label>' +
      '<label>Region<input name="region" maxlength="80" placeholder="e.g. South West"></label>' +
      '<label class="td-wide">Notes<textarea name="notes" rows="2" maxlength="4000"></textarea></label></div>' +
      '<div class="td-form-actions"><button type="submit" class="primary">Add to tenders</button><button type="button" class="secondary" data-td-add-cancel>Cancel</button></div></form></section>'; }
  function row(t){
    var c = closing(t), editable = can(EDIT_TENDERS), open = !!st.open[t.id], link = safeUrl(t.url), people = users();
    var statusSel = editable ? '<select data-td-status="' + esc(t.id) + '" aria-label="Status of ' + esc(t.title) + '">' + STATUSES.map(function(s){ return '<option' + (s === t.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' : '<span class="td-pill">' + esc(t.status) + '</span>';
    var ownerSel = editable ? '<select data-td-owner="' + esc(t.id) + '" aria-label="Owner of ' + esc(t.title) + '"><option value="">No owner</option>' + people.map(function(u){ return '<option value="' + esc(u.id) + '"' + (String(u.id) === String(t.owner_id || '') ? ' selected' : '') + '>' + esc(u.name || u.email) + '</option>'; }).join('') +
      (t.owner_id && !people.some(function(u){ return String(u.id) === String(t.owner_id); }) ? '<option value="' + esc(t.owner_id) + '" selected>' + esc(t.owner_name || 'Owner') + '</option>' : '') + '</select>' : '<span class="muted">' + esc(t.owner_name || 'No owner') + '</span>';
    var meta = [t.buyer, t.region, t.source + (t.matched && (t.source === 'Contracts Finder' || t.source === 'Find a Tender') ? ' · matched “' + t.matched + '”' : '')].filter(Boolean).join(' · ');
    return '<li class="td-row' + (t.status === 'New' ? ' new' : '') + (st.focus === t.id ? ' focus' : '') + '" id="td-' + esc(t.id) + '">' +
      '<div class="td-main"><div class="td-title">' + (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(t.title) + '</a>' : '<b>' + esc(t.title) + '</b>') + '</div>' +
        '<small class="td-meta">' + esc(meta) + '</small>' +
        '<small class="td-when ' + c.tone + '">' + esc(c.text) + (t.linked_ref ? ' · ' + esc(t.linked_ref) : '') + '</small>' +
        '<small class="td-price">' + esc(priceLine(t)) + '</small></div>' +
      '<div class="td-controls">' + statusSel + ownerSel + '<button type="button" class="link" data-td-toggle="' + esc(t.id) + '" aria-expanded="' + open + '">' + (open ? 'Close' : 'Details') + '</button></div>' +
      (open ? details(t, editable) : '') + '</li>'; }
  function details(t, editable){
    return '<div class="td-details">' + (t.summary ? '<p class="td-summary">' + esc(t.summary) + '</p>' : '') +
      (editable ? '<form data-td-notes-form="' + esc(t.id) + '"><div class="td-grid"><label class="td-wide">Notes<textarea name="notes" rows="3" maxlength="4000" placeholder="Site visit, questions to the buyer, who is pricing…">' + esc(t.notes || '') + '</textarea></label>' +
        '<label>Quote or project<input name="linked_ref" maxlength="60" value="' + esc(t.linked_ref || '') + '" placeholder="e.g. Q-1042 or a project name"></label>' +
        '<label>' + (value(t) ? 'Our estimate (£)' : 'Estimated value (£)') + '<input name="value_estimate" inputmode="decimal" value="' + esc(num(t.value_estimate) ? Number(t.value_estimate) : '') + '" placeholder="' + esc(value(t) ? 'Published ' + value(t) : 'What the job is worth') + '"></label>' +
        '<label>Our price (£)<input name="bid_value" inputmode="decimal" value="' + esc(num(t.bid_value) ? Number(t.bid_value) : '') + '" placeholder="What Pool Bros bid"></label></div>' +
        (quoteTotal(t.linked_ref) && !num(t.bid_value) ? '<p class="td-hint">' + esc(t.linked_ref) + ' totals ' + esc(pounds(quoteTotal(t.linked_ref))) + ' ex VAT. <button type="button" class="link" data-td-use-quote="' + esc(Math.round(quoteTotal(t.linked_ref) * 100) / 100) + '">Use as our price</button></p>' : '') +
        '<div class="td-form-actions"><button type="submit" class="primary">Save</button>' +
        '<button type="button" class="secondary" data-td-create="quote">Start a quote</button><button type="button" class="secondary" data-td-create="project">Start a project</button>' +
        (t.source === 'Constructionline' || t.source === 'Other' ? '<button type="button" class="link danger" data-td-remove="' + esc(t.id) + '">Remove</button>' : '') + '</div></form>'
        : (t.notes ? '<p class="td-summary">' + esc(t.notes) + '</p>' : '')) +
      '<small class="muted">' + (t.updated_by_name ? 'Last changed by ' + esc(t.updated_by_name) + ' · ' : '') + 'Added ' + esc(day(t.created_at)) + (t.cpv ? ' · CPV ' + esc(t.cpv) : '') + '</small></div>'; }
  function page(){
    ensure();
    var head = '<div class="so-list-commandbar"><div class="so-list-command-copy"><span>PUBLIC AND PRIVATE WORK</span><strong>Tenders</strong><small>Pool, spa and water-treatment contracts from Contracts Finder and Find a Tender, checked every morning, plus jobs you add from Constructionline.</small></div>' +
      '<div class="td-head-actions">' + (can(EDIT_TENDERS) && !st.adding ? '<button type="button" class="primary" data-td-add>Add from Constructionline</button>' : '') +
      '<button type="button" class="secondary" data-td-check' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Checking…' : 'Check for new tenders') + '</button></div></div>';
    var msg = st.msg ? '<p class="td-msg ' + (st.msg.ok ? 'ok' : 'bad') + '" role="status">' + esc(st.msg.text) + '</p>' : '';
    if (st.state === 'off') return '<section class="so-list-page td-page" aria-label="Tenders">' + head + '<div class="panel"><p class="muted">Tenders start once the database update for them is in place.</p></div></section>';
    if (!st.rows) return '<section class="so-list-page td-page" aria-label="Tenders">' + head + msg + '<div class="panel"><p class="muted">' + (st.state === 'error' ? 'Tenders could not be loaded just now: ' + esc(st.err || '') + '. Try again shortly.' : 'Loading tenders…') + '</p></div></section>';
    var c = counts(), list = shown(), soon = (st.rows || []).filter(function(t){ var d = daysTo(t.closes_at); return OPEN.indexOf(t.status) >= 0 && d != null && d >= 0 && d <= 7; }).length;
    var sr = stats();
    var checked = st.ranAt ? 'Public services last checked ' + new Date(st.ranAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Public services not checked yet';
    var failed = st.failed && st.failed.length ? ' · could not reach ' + st.failed.map(function(f){ return f.service || f.feed; }).filter(Boolean).join(', ') + ' last time' : '';
    return '<section class="so-list-page td-page" aria-label="Tenders">' + head + msg +
      '<div class="so-list-kpis">' + kpi('NEW', String(c.New || 0), 'to look at') + kpi('BIDDING', String((c.Bidding || 0) + (c.Submitted || 0)), sr.playValue ? pounds(sr.playValue) + ' bidding or submitted' : 'bidding or submitted') +
        kpi('CLOSING SOON', String(soon), 'in the next 7 days') + kpi('SUCCESS RATE', sr.decided ? sr.rate + '%' : '—', sr.decided ? sr.won + ' won of ' + sr.decided + ' decided, last 12 months' : 'no decisions yet') + '</div>' +
      (st.adding ? addForm() : '') + successPanel() + accPanel() +
      '<section class="panel td-list"><div class="panel-head"><div><h2>Tenders</h2><p>' + esc(checked + failed) + '. Public notices are kept 14 days after they close unless you are working on them.</p></div>' +
        '<input type="search" class="td-search" data-td-search value="' + esc(st.q) + '" placeholder="Search title, buyer, notes…" aria-label="Search tenders"></div>' +
        '<div class="td-filters" role="group" aria-label="Show">' + FILTERS.map(function(f){ return '<button type="button" class="td-chip' + (st.filter === f ? ' on' : '') + '" data-td-filter="' + esc(f) + '" aria-pressed="' + (st.filter === f) + '">' + esc(f) + ' <span>' + (c[f] || 0) + '</span></button>'; }).join('') + '</div>' +
        (list.length ? '<ul class="td-rows">' + list.map(row).join('') + '</ul>'
          : '<p class="muted td-empty">' + (st.rows.length ? 'Nothing here. Try another filter.' : 'No matching tenders yet. Public pool, spa and water-treatment notices appear here as they are published; they are not common, so expect a few a month. Add Constructionline jobs with “Add from Constructionline”.') + '</p>') +
      '</section></section>';
  }
  function redraw(){ try { if (typeof active !== 'undefined' && active === 'salesorders' && typeof activeSubPage !== 'undefined' && activeSubPage.salesorders === 'Tenders') { var el = document.getElementById('screen-salesorders'); if (el) el.innerHTML = page(); } } catch (_) {}
    try { if (global.PoolShedHomeToday && global.PoolShedHomeToday.paint) global.PoolShedHomeToday.paint(); } catch (_) {} }

  // ---------- hub card and My work reminders ----------
  function upcoming(){ return (st.rows || []).filter(function(t){ return ['Watching', 'Bidding', 'Submitted', 'New'].indexOf(t.status) >= 0; })
    .sort(function(a, b){ return String(a.closes_at || '9999').localeCompare(String(b.closes_at || '9999')); }); }
  function hubCard(){
    ensure();
    var link = '<button type="button" class="ht-link" data-home-go="salesorders|Tenders">All tenders ' + ico('arrow') + '</button>';
    if (st.state === 'off') return '<section class="ht-card" data-card="tenders"><header class="ht-card-head"><div><h3>Tenders</h3><p>Starts once the database update is in place</p></div>' + link + '</header></section>';
    if (!st.rows) return '<section class="ht-card" data-card="tenders"><header class="ht-card-head"><div><h3>Tenders</h3><p>Loading…</p></div>' + link + '</header></section>';
    var list = upcoming(), fresh = list.filter(function(t){ return t.status === 'New'; }).length, accs = st.accs.filter(function(a){ var s = accState(a); return s.tone === 'warn' || s.tone === 'bad'; });
    return '<section class="ht-card ht-list" data-card="tenders"><header class="ht-card-head"><div><h3>Tenders</h3><p>' + esc(fresh ? fresh + ' new to look at' : 'Nothing new') + ' · ' + esc(list.length + ' open') + (function(){ var x = stats(); return x.rate == null ? '' : ' · ' + x.rate + '% success, last 12 months'; })() + '</p></div>' + link + '</header>' +
      (accs.length ? '<p class="ht-empty small">' + ico('alert') + '<span><b>' + esc(accs.map(function(a){ return a.name; }).join(', ')) + '</b> ' + (accs.length === 1 ? 'needs' : 'need') + ' renewing.</span></p>' : '') +
      (list.length ? '<ul class="ht-rows">' + list.slice(0, 5).map(function(t){ var c = closing(t);
        return '<li><button type="button" class="ht-recent" data-td-hub-open="' + esc(t.id) + '"><span class="ht-thumb">' + esc(t.source === 'Constructionline' ? 'CL' : t.source === 'Other' ? 'T' : 'GOV') + '</span><span class="ht-row-text"><b>' + esc(t.title) + '</b><small>' + esc([t.buyer, c.text].filter(Boolean).join(' · ')) + '</small></span><span class="ht-pill' + (t.status === 'New' ? ' warn' : '') + '">' + esc(t.status) + '</span></button></li>'; }).join('') + '</ul>'
        : '<p class="ht-empty small">' + ico('check') + '<span>No open tenders. New public notices are checked every morning.</span></p>') + '</section>';
  }
  function reminders(){ var out = [];
    (st.rows || []).forEach(function(t){ var d = daysTo(t.closes_at); if (['Watching', 'Bidding'].indexOf(t.status) < 0 || d == null || d < 0 || d > 7) return;
      out.push({ dedupeKey: 'tender:' + t.id + ':closing', kind: 'follow_up', category: 'sales', title: 'Tender closes ' + (d === 0 ? 'today' : 'in ' + d + (d === 1 ? ' day' : ' days')) + ': ' + String(t.title).slice(0, 80),
        summary: [t.buyer, t.status === 'Bidding' ? 'Bid not submitted yet' : 'Still on watch: bid or mark it Not for us'].filter(Boolean).join(' · '), priority: d <= 2 ? 'high' : 'normal', ownerRole: 'Sales', dueAt: t.closes_at,
        source: { module: 'salesorders', type: 'tender', id: String(t.id), route: '' } }); });
    st.accs.forEach(function(a){ var d = daysTo(a.expires_on ? a.expires_on + 'T23:59:59' : null); if (d == null || d > 30) return;
      out.push({ dedupeKey: 'accreditation:' + a.id + ':' + a.expires_on, kind: 'follow_up', category: 'compliance', title: (d < 0 ? 'Expired: ' : 'Renew ') + a.name + (a.level ? ' (' + a.level + ')' : ''),
        summary: d < 0 ? 'Expired ' + day(a.expires_on) + '. Buyers may reject bids without it.' : 'Runs out ' + day(a.expires_on) + '.', priority: d <= 7 ? 'high' : 'normal', ownerRole: 'Management', dueAt: a.expires_on + 'T09:00:00',
        source: { module: 'salesorders', type: 'accreditation', id: String(a.id), route: '' } }); });
    return out; }
  try { if (global.PoolShedActionAuthority && global.PoolShedActionAuthority.registerSourceAdapter) global.PoolShedActionAuthority.registerSourceAdapter('tenders', reminders); } catch (_) {}

  function openPage(id){ st.filter = 'All'; st.open = {}; if (id) { st.open[id] = true; st.focus = Number(id); }
    try { if (global.PoolShedFrame && global.PoolShedFrame.openPage) global.PoolShedFrame.openPage('salesorders', 'Tenders'); else if (global.__POOL_SHED_OPEN_SUBPAGE__) global.__POOL_SHED_OPEN_SUBPAGE__('salesorders', 'Tenders'); } catch (_) {}
    setTimeout(function(){ var el = id && document.getElementById('td-' + id); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, 120); }

  // ---------- events ----------
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function(e){
      var t = e.target && e.target.closest ? e.target : null; if (!t) return; var b;
      if ((b = t.closest('[data-td-hub-open]'))) { openPage(b.dataset.tdHubOpen); return; }
      if (!t.closest('.td-page')) return;
      if ((b = t.closest('[data-td-filter]'))) { st.filter = b.dataset.tdFilter; redraw(); return; }
      if ((b = t.closest('[data-td-toggle]'))) { var id = b.dataset.tdToggle; st.open[id] = !st.open[id]; redraw(); return; }
      if (t.closest('[data-td-check]')) { if (!st.busy) check(false); return; }
      if (t.closest('[data-td-add]')) { st.adding = true; st.msg = null; redraw(); setTimeout(function(){ var f = document.querySelector('[data-td-add-form] input[name="title"]'); if (f) f.focus(); }, 0); return; }
      if (t.closest('[data-td-add-cancel]')) { st.adding = false; redraw(); return; }
      if (t.closest('[data-td-acc-new]')) { st.accEdit = 'new'; redraw(); return; }
      if ((b = t.closest('[data-td-acc-edit]'))) { st.accEdit = b.dataset.tdAccEdit; redraw(); return; }
      if (t.closest('[data-td-acc-cancel]')) { st.accEdit = null; redraw(); return; }
      if ((b = t.closest('[data-td-acc-remove]'))) { if (global.confirm && !global.confirm('Remove this accreditation?')) return;
        rpc('ps_accreditation_remove', { w: W(), accreditation_id: Number(b.dataset.tdAccRemove) }).then(function(){ st.accEdit = null; return load(); }).catch(function(err){ st.msg = { ok: false, text: err.message }; redraw(); }); return; }
      if ((b = t.closest('[data-td-remove]'))) { if (global.confirm && !global.confirm('Remove this job from tenders?')) return;
        rpc('ps_tender_remove', { w: W(), tender_id: Number(b.dataset.tdRemove) }).then(load).catch(function(err){ st.msg = { ok: false, text: err.message }; redraw(); }); return; }
      if ((b = t.closest('[data-td-use-quote]'))) { var fm = b.closest('form'), inp = fm && fm.elements && fm.elements.bid_value; if (inp) { inp.value = b.dataset.tdUseQuote; if (inp.focus) inp.focus(); } return; }
      if ((b = t.closest('[data-td-create]'))) { var f = global.PoolShedFrame; if (f && f.create) f.create(b.dataset.tdCreate); notify('Put the quote or project reference in the tender’s notes once it is saved.'); return; }
    });
    document.addEventListener('change', function(e){ var t = e.target; if (!t || !t.closest || !t.closest('.td-page')) return;
      if (t.matches('[data-td-status]')) { update(Number(t.dataset.tdStatus), { status: t.value }); return; }
      if (t.matches('[data-td-owner]')) { update(Number(t.dataset.tdOwner), { owner_id: t.value }); return; } });
    document.addEventListener('input', function(e){ var t = e.target; if (!t || !t.matches || !t.matches('.td-page [data-td-search]')) return; st.q = t.value;
      var pos = t.selectionStart; redraw(); var box = document.querySelector('.td-page [data-td-search]'); if (box) { box.focus(); try { box.setSelectionRange(pos, pos); } catch (_) {} } });
    document.addEventListener('submit', function(e){ var f = e.target; if (!f || !f.closest || !f.closest('.td-page')) return; var v = function(n){ var x = f.elements[n]; return x ? String(x.value || '').trim() : ''; };
      if (f.matches('[data-td-add-form]')) { e.preventDefault();
        rpc('ps_tender_add', { w: W(), p: { source: v('source'), title: v('title'), buyer: v('buyer'), url: v('url'), reference: v('reference'), value: v('value').replace(/[£,\s]/g, ''), bid_value: v('bid_value').replace(/[£,\s]/g, ''), closes_at: v('closes_at'), region: v('region'), notes: v('notes') } })
          .then(function(r){ st.adding = false; st.filter = 'All'; st.open = {}; if (r && r.id) { st.open[r.id] = true; st.focus = r.id; }
            st.msg = { ok: true, text: r && r.duplicate ? 'That job is already on the list, so it was not added again. It is open below.' : 'Added. It starts as Watching.' }; return load(); })
          .catch(function(err){ st.msg = { ok: false, text: err.message }; redraw(); }); return; }
      if (f.matches('[data-td-notes-form]')) { e.preventDefault(); update(Number(f.dataset.tdNotesForm), { notes: v('notes'), linked_ref: v('linked_ref'), value_estimate: v('value_estimate').replace(/[£,\s]/g, ''), bid_value: v('bid_value').replace(/[£,\s]/g, '') }).then(function(){ notify('Saved.'); }); return; }
      if (f.matches('[data-td-acc-form]')) { e.preventDefault();
        rpc('ps_accreditation_save', { w: W(), p: { id: v('id'), name: v('name'), level: v('level'), reference: v('reference'), expires_on: v('expires_on') } })
          .then(function(){ st.accEdit = null; return load(); }).catch(function(err){ st.msg = { ok: false, text: err.message }; redraw(); }); }
    });
  }
  // Take over Sales › Tenders after each draw (as Web orders does).
  if (typeof global.render === 'function' || typeof render === 'function') {
    var originalRender = typeof render === 'function' ? render : global.render;
    var wrappedRender = function(){ var out = originalRender.apply(this, arguments);
      try { if (typeof active !== 'undefined' && active === 'salesorders' && typeof activeSubPage !== 'undefined' && activeSubPage.salesorders === 'Tenders') { var el = document.getElementById('screen-salesorders'); if (el) el.innerHTML = page(); } } catch (_) {}
      return out; };
    try { render = wrappedRender; } catch (_) {} global.render = wrappedRender;
  }
  global.PoolShedTenders = { page: page, hubCard: hubCard, reminders: reminders, load: load, openPage: openPage, _state: st, _closing: closing, _accState: accState, _stats: stats, _priceLine: priceLine };
})(typeof window !== 'undefined' ? window : globalThis);
