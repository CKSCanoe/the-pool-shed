/* Pool Shed customer search (from v1.100): the Customers directory search now actually narrows the list (before,
   a style kept every card visible), and it uses the smart search: any words in any order, start of words, phones and
   postcodes without spaces, one typo forgiven, best matches first. It looks at names, company, contacts, every
   address (billing, primary, delivery, sites), emails, phones, codes, tags and type. The filter chips still apply. */
(function(global){
'use strict';
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function strings(v, out){ out = out || []; if (v == null) return out; if (typeof v === 'string' || typeof v === 'number') { out.push(String(v)); return out; } if (Array.isArray(v)) { v.forEach(function(x){ strings(x, out); }); return out; } if (typeof v === 'object') Object.keys(v).forEach(function(k){ if (!/id$|^id|url|ref$|xero|shopify|brightpearl|media/i.test(k)) strings(v[k], out); }); return out; }
function fields(c){
  return [{ text: [c.name, c.companyName], weight: 3 },
    { text: [c.firstName, c.lastName, c.code, c.email, c.email2, c.email3, c.phone, c.mobile].concat(strings(c.contacts)), weight: 2 },
    { text: strings(c.addresses).concat(strings(c.sites), [c.customerType, c.priceList, c.vatNumber, c.website, c.owner]).concat(strings(c.tags)), weight: 1 }];
}
function apply(){
  var input = document.getElementById('crmDirectorySearch'), list = document.querySelector('.crm-directory-list'); if (!input || !list) return;
  var S = global.PoolShedSmartSearch; if (!S) return;
  var q = input.value.trim(), chip = document.querySelector('[data-crm-filter].active'), filter = chip ? chip.dataset.crmFilter : 'all';
  var byId = {}; (D().customers || []).forEach(function(c){ if (c) byId[c.id] = c; });
  var cards = Array.prototype.slice.call(list.querySelectorAll('.crm-customer-card'));
  cards.forEach(function(card, i){ if (card.dataset.order == null) card.dataset.order = i; });
  var scored = cards.map(function(card){
    var c = byId[card.dataset.openCrmCustomer], text = card.textContent.toLowerCase();
    var okFilter = filter === 'all' || (filter === 'trade' && /trade|wholesale/.test(text)) || (filter === 'retail' && /retail/.test(text)) || (filter === 'attention' && card.dataset.crmAttention === 'true');
    var s = !q ? 1 : c ? S.score(q, S.prepare(fields(c))) : S.score(q, S.prepare([{ text: card.dataset.crmSearch || text }]));
    card.hidden = !(okFilter && s > 0);
    return { card: card, s: s };
  });
  scored.sort(function(a, b){ return q ? (b.s - a.s) || (a.card.dataset.order - b.card.dataset.order) : a.card.dataset.order - b.card.dataset.order; }).forEach(function(x){ list.appendChild(x.card); });
  var shown = scored.filter(function(x){ return !x.card.hidden; }).length, note = list.querySelector('.cs-none');
  if (!shown && (q || filter !== 'all')) { if (!note) { note = document.createElement('div'); note.className = 'cs-none'; list.appendChild(note); } note.textContent = 'No customers match' + (q ? ' “' + q + '”' : ' this filter') + '. Try fewer words or part of a name, postcode or phone number.'; }
  else if (note) note.remove();
  var head = document.querySelector('.crm-directory-head'), count = head && head.querySelector('.cs-count');
  if (head) { if (!count) { count = document.createElement('small'); count.className = 'cs-count'; head.appendChild(count); } count.textContent = q || filter !== 'all' ? shown + ' of ' + cards.length + ' customers' : cards.length + ' customers'; }
}
if (typeof document !== 'undefined' && document.addEventListener) {
  // run after the page's own handlers so the smarter result wins
  document.addEventListener('input', function(e){ if (e.target && e.target.id === 'crmDirectorySearch') setTimeout(apply, 0); });
  document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('[data-crm-filter]')) setTimeout(apply, 0); });
}
global.PoolShedCustomerSearch = { apply: apply, fields: fields };
})(typeof window !== 'undefined' ? window : globalThis);
