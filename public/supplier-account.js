/* Pool Shed supplier accounts (from v1.100): one place that works out where you stand with each supplier.
   Two kinds of account, like Brightpearl's supplier terms but monitored for you:
   - Proforma: you pay before the supplier releases the goods. Each sent PO moves through
     Waiting for proforma → To pay → Paid, waiting for goods → Done. Shows what must be paid now and money paid
     out for goods not yet in.
   - Credit: the supplier invoices you and you pay within terms (for example 30 days). Shows what you owe (billed,
     or received but not billed yet), what is on order, credit used against the limit, what is overdue and when the
     next payment is due, with ageing.
   Drafts and approved-but-not-sent POs are not commitments yet and are listed separately.
   Reads only existing records (POs, their payments, supplier invoice details, goods-in movements). */
(function(global){
'use strict';
var num = function(v){ var n = Number(v); return isFinite(n) ? n : 0; };
var r2 = function(v){ return Math.round(num(v) * 100) / 100; };
function D(){ return typeof global.__POOL_SHED_GET_DATA__ === 'function' ? global.__POOL_SHED_GET_DATA__() : (typeof data !== 'undefined' ? data : {}); }
function today(){ return new Date().toISOString().slice(0, 10); }
function addDays(iso, days){ if (!/^\d{4}-\d{2}-\d{2}/.test(String(iso || ''))) return ''; var d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + num(days)); return d.toISOString().slice(0, 10); }
function daysBetween(a, b){ return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5); }
function supplierByName(name){ var k = String(name || '').trim().toLowerCase(); return (D().suppliers || []).find(function(s){ return s && String(s.name || '').trim().toLowerCase() === k; }) || null; }

function type(s){ return /pro\s*-?\s*forma/i.test(String((s && (s.accountType || s.terms)) || '')) ? 'Proforma' : 'Credit'; }
function termsDays(s){
  if (type(s) === 'Proforma') return 0;
  if (s && s.termsDays != null && s.termsDays !== '' && isFinite(Number(s.termsDays))) return Math.max(0, Number(s.termsDays));
  var m = String(s && s.terms || '').match(/(\d+)/); return m ? Number(m[1]) : 30;
}
function termsLabel(s){ return type(s) === 'Proforma' ? 'Pay before release' : (termsDays(s) ? termsDays(s) + ' days' : 'On receipt'); }

// ---------- one PO ----------
function totals(po){ return typeof purchaseOrderFinancials === 'function' ? purchaseOrderFinancials(po) : { gross: 0, net: 0, paid: (po.payments || []).reduce(function(t, p){ return t + num(p.amount); }, 0) }; }
function receivedGross(po){
  if (typeof purchaseOrderTotals !== 'function') return 0;
  return r2(purchaseOrderTotals({ lines: (po.lines || []).map(function(l){ var c = Object.assign({}, l); c.qty = Math.min(num(l.received), num(l.qty) || num(l.received)); return c; }), payments: [] }).gross);
}
function qty(po){ return (po.lines || []).reduce(function(s, l){ s.ordered += num(l.qty); s.received += Math.min(num(l.received), num(l.qty)); return s; }, { ordered: 0, received: 0 }); }
function stageKey(po){ try { if (global.PoolShedPoList) return global.PoolShedPoList.stage(po).key; } catch (_) {} var st = String(po.status || ''); return st === 'Cancelled' ? 'cancelled' : /Sent|Confirmed|Received/.test(st) ? 'sent' : 'draft'; }
function lastReceivedDate(po){
  var best = ''; (D().movements || []).forEach(function(m){ if (m && m.type === 'Goods In' && String(m.note || '').indexOf(po.id + ' ') === 0 && String(m.date || '') > best) best = String(m.date).slice(0, 10); });
  return best || String(po.receivedAt || po.lastReceivedAt || '').slice(0, 10);
}
function poAccount(po, s){
  s = s || supplierByName(po.supplier); var t = totals(po), q = qty(po), key = stageKey(po), kind = type(s);
  var gross = r2(t.gross), paid = r2(t.paid), recv = receivedGross(po), allIn = q.ordered > 0 && q.received >= q.ordered;
  var placed = ['sent', 'confirmed', 'part', 'received', 'closed', 'hold'].indexOf(key) >= 0;
  var out = { id: po.id, po: po, kind: kind, stage: key, placed: placed, gross: gross, paid: paid, receivedGross: recv, allReceived: allIn, ordered: q.ordered, received: q.received, created: po.created || '', expected: po.due || '' };
  if (key === 'cancelled') { out.state = 'cancelled'; return out; }
  if (!placed) { out.state = 'not-sent'; out.label = 'Not sent yet'; return out; }
  if (kind === 'Proforma') {
    out.outstanding = r2(Math.max(0, gross - paid));
    out.prepaidAwaiting = r2(Math.max(0, Math.min(paid, gross) - recv));
    out.overpaid = r2(Math.max(0, paid - gross));
    out.proformaRef = po.proformaRef || ''; out.proformaDue = po.proformaDueDate || '';
    if (gross > 0 && out.outstanding <= 0.005) { out.state = allIn ? 'done' : 'paid-awaiting'; out.label = allIn ? 'Paid and received' : 'Paid, waiting for goods'; }
    else if (paid > 0) { out.state = 'part-paid'; out.label = 'Part paid'; }
    else if (out.proformaRef) { out.state = 'to-pay'; out.label = 'Proforma received: pay now'; }
    else { out.state = 'awaiting-proforma'; out.label = 'Waiting for proforma invoice'; }
    out.overdue = !!(out.proformaDue && out.outstanding > 0 && out.proformaDue < today());
  } else {
    var billed = r2(num(po.supplierInvoiceTotal)), basis = billed > 0 ? billed : recv;
    out.billed = billed; out.billRef = po.supplierInvoiceRef || '';
    out.owed = r2(Math.max(0, basis - paid));
    out.onOrder = r2(Math.max(0, gross - recv));
    out.overpaid = r2(Math.max(0, paid - Math.max(basis, gross)));
    var from = String(po.supplierInvoiceDate || '').slice(0, 10) || lastReceivedDate(po) || String(po.due || po.created || '').slice(0, 10);
    out.dueDate = out.owed > 0 ? (String(po.supplierInvoiceDueDate || '').slice(0, 10) || addDays(from, termsDays(s))) : '';
    out.daysOverdue = out.dueDate && out.dueDate < today() ? daysBetween(out.dueDate, today()) : 0;
    out.overdue = out.daysOverdue > 0;
    if (out.owed > 0) { out.state = out.overdue ? 'overdue' : 'owed'; out.label = out.overdue ? out.daysOverdue + ' days overdue' : (billed > 0 ? 'Invoice due ' + out.dueDate : 'Received, not billed yet'); }
    else if (out.onOrder > 0) { out.state = 'on-order'; out.label = 'On order'; }
    else { out.state = 'done'; out.label = 'Paid'; }
  }
  return out;
}

// ---------- one supplier ----------
function summary(nameOrSupplier){
  var s = typeof nameOrSupplier === 'object' && nameOrSupplier ? nameOrSupplier : supplierByName(nameOrSupplier);
  var name = s ? s.name : String(nameOrSupplier || ''), kind = type(s), key = name.trim().toLowerCase();
  var rows = (D().purchaseOrders || []).filter(function(po){ return po && String(po.supplier || '').trim().toLowerCase() === key; }).map(function(po){ return poAccount(po, s); }).filter(function(r){ return r.state !== 'cancelled'; });
  rows.sort(function(a, b){ return String(b.created).localeCompare(String(a.created)); });
  var live = rows.filter(function(r){ return r.placed; }), notSent = rows.filter(function(r){ return !r.placed; });
  var sum = function(list, k){ return r2(list.reduce(function(t, r){ return t + num(r[k]); }, 0)); };
  var out = { name: name, supplier: s, kind: kind, termsDays: termsDays(s), termsLabel: termsLabel(s), rows: rows, live: live, notSent: notSent, notSentValue: sum(notSent, 'gross'), attention: [] };
  if (kind === 'Proforma') {
    var toPay = live.filter(function(r){ return r.state === 'to-pay' || r.state === 'part-paid'; }), waiting = live.filter(function(r){ return r.state === 'awaiting-proforma'; }), prepaid = live.filter(function(r){ return r.state === 'paid-awaiting'; });
    out.toPay = sum(toPay, 'outstanding'); out.toPayCount = toPay.length;
    out.awaitingProforma = sum(waiting, 'outstanding'); out.awaitingCount = waiting.length;
    out.prepaid = sum(live, 'prepaidAwaiting'); out.prepaidCount = prepaid.length;
    out.overpaid = sum(live, 'overpaid');
    toPay.forEach(function(r){ out.attention.push({ tone: r.overdue ? 'bad' : 'warn', poId: r.id, text: r.id + ': pay £' + r.outstanding.toFixed(2) + ' so the supplier releases the goods' + (r.overdue ? ' (proforma due ' + r.proformaDue + ')' : '') }); });
    waiting.forEach(function(r){ out.attention.push({ tone: 'info', poId: r.id, text: r.id + ': ask for the proforma invoice (£' + r.outstanding.toFixed(2) + ')' }); });
    prepaid.filter(function(r){ return r.expected && r.expected < today(); }).forEach(function(r){ out.attention.push({ tone: 'warn', poId: r.id, text: r.id + ': paid but goods are late (expected ' + r.expected + ')' }); });
    out.status = out.toPayCount ? { tone: live.some(function(r){ return r.overdue; }) ? 'bad' : 'warn', label: 'Payment needed' } : out.awaitingCount ? { tone: 'info', label: 'Waiting for proforma' } : { tone: 'good', label: 'Up to date' };
  } else {
    var limit = r2(num(s && s.creditLimit));
    out.owed = sum(live, 'owed'); out.onOrder = sum(live, 'onOrder'); out.overpaid = sum(live, 'overpaid');
    out.limit = limit; out.used = r2(out.owed + out.onOrder); out.available = limit > 0 ? r2(limit - out.used) : null;
    out.usedPct = limit > 0 ? Math.round(out.used / limit * 100) : null;
    var aged = { current: 0, d30: 0, d60: 0, d90: 0 };
    live.forEach(function(r){ if (!(r.owed > 0)) return; var d = r.daysOverdue; if (d <= 0) aged.current += r.owed; else if (d <= 30) aged.d30 += r.owed; else if (d <= 60) aged.d60 += r.owed; else aged.d90 += r.owed; });
    Object.keys(aged).forEach(function(k){ aged[k] = r2(aged[k]); }); out.ageing = aged;
    out.overdue = r2(aged.d30 + aged.d60 + aged.d90);
    var due = live.filter(function(r){ return r.owed > 0 && r.dueDate; }).sort(function(a, b){ return a.dueDate.localeCompare(b.dueDate); });
    out.nextDue = due[0] ? { date: due[0].dueDate, amount: due[0].owed, poId: due[0].id } : null;
    due.filter(function(r){ return r.overdue; }).forEach(function(r){ out.attention.push({ tone: 'bad', poId: r.id, text: r.id + ': £' + r.owed.toFixed(2) + ' is ' + r.daysOverdue + ' days overdue' }); });
    live.filter(function(r){ return r.owed > 0 && !r.billed; }).forEach(function(r){ out.attention.push({ tone: 'info', poId: r.id, text: r.id + ': goods received, no supplier invoice recorded yet' }); });
    if (limit > 0 && out.used > limit) out.attention.unshift({ tone: 'bad', text: 'Over the £' + limit.toFixed(2) + ' credit limit by £' + (out.used - limit).toFixed(2) });
    out.status = out.overdue > 0 ? { tone: 'bad', label: 'Overdue' } : limit > 0 && out.used > limit ? { tone: 'bad', label: 'Over limit' } : limit > 0 && out.usedPct >= 80 ? { tone: 'warn', label: 'Near limit' } : !limit ? { tone: 'info', label: 'No credit limit set' } : { tone: 'good', label: 'In terms' };
  }
  if (out.overpaid > 0) out.attention.push({ tone: 'info', text: 'Overpaid by £' + out.overpaid.toFixed(2) + ': ask for a credit or use it on the next order' });
  return out;
}
// what this PO does to the account if it is sent (for the PO page and before sending)
function impact(po){
  var s = supplierByName(po.supplier), sm = summary(s || po.supplier), row = poAccount(po, s);
  if (sm.kind === 'Proforma') return { kind: 'Proforma', row: row, summary: sm };
  var extra = row.placed ? 0 : r2(row.gross);
  return { kind: 'Credit', row: row, summary: sm, afterUsed: r2(sm.used + extra), overLimit: sm.limit > 0 && sm.used + extra > sm.limit, extra: extra };
}

// ---------- recording ----------
function who(){ try { return (currentUser() || {}).name || 'Office'; } catch (_) { return 'Office'; } }
function poById(id){ return (D().purchaseOrders || []).find(function(p){ return p && p.id === id; }) || null; }
function log(po, text){ po.activity = Array.isArray(po.activity) ? po.activity : []; po.activity.push({ at: new Date().toISOString(), by: who(), text: text }); }
function recordProforma(poId, v){
  var po = poById(poId); if (!po) return { ok: false, error: 'Purchase order not found.' };
  var ref = String(v && v.ref || '').trim(), amount = r2(v && v.amount); if (!ref) return { ok: false, error: 'Enter the proforma invoice number.' };
  po.proformaRef = ref; po.proformaAmount = amount > 0 ? amount : r2(totals(po).gross); po.proformaDate = String(v.date || today()).slice(0, 10); po.proformaDueDate = String(v.dueDate || '').slice(0, 10);
  log(po, 'Proforma ' + ref + ' received for £' + po.proformaAmount.toFixed(2));
  if (typeof saveAppData === 'function') saveAppData(); return { ok: true };
}
function recordBill(poId, v){
  var po = poById(poId); if (!po) return { ok: false, error: 'Purchase order not found.' };
  var ref = String(v && v.ref || '').trim(), total = r2(v && v.total); if (!ref) return { ok: false, error: 'Enter the supplier invoice number.' }; if (!(total > 0)) return { ok: false, error: 'Enter the invoice total.' };
  var s = supplierByName(po.supplier), date = String(v.date || today()).slice(0, 10);
  po.supplierInvoiceRef = ref; po.supplierInvoiceTotal = total; po.supplierInvoiceDate = date; po.supplierInvoiceDueDate = String(v.dueDate || '').slice(0, 10) || addDays(date, termsDays(s));
  log(po, 'Supplier invoice ' + ref + ' recorded: £' + total.toFixed(2) + ', due ' + po.supplierInvoiceDueDate);
  if (typeof saveAppData === 'function') saveAppData(); return { ok: true };
}
function recordPayment(poId, v){
  var po = poById(poId); if (!po) return { ok: false, error: 'Purchase order not found.' };
  var amount = r2(v && v.amount), date = String(v && v.date || today()).slice(0, 10), reference = String(v && v.reference || '').trim();
  if (!(amount > 0)) return { ok: false, error: 'Enter a payment above zero.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today()) return { ok: false, error: 'Choose a payment date that is not in the future.' };
  if (type(supplierByName(po.supplier)) === 'Proforma' && !reference) return { ok: false, error: 'Enter the bank or card reference for a proforma payment.' };
  if ((po.payments || []).some(function(p){ return reference && String(p.reference || '').trim().toLowerCase() === reference.toLowerCase() && num(p.amount) === amount && p.date === date; })) return { ok: false, error: 'That payment is already recorded.' };
  po.payments = Array.isArray(po.payments) ? po.payments : [];
  po.payments.push({ id: 'POPAY-' + String(po.id).replace(/[^A-Za-z0-9_-]/g, '') + '-' + Date.now(), amount: amount, type: v.method || 'BACS', reference: reference, date: date, recordedAt: new Date().toISOString(), recordedBy: who() });
  log(po, 'Payment of £' + amount.toFixed(2) + ' recorded' + (reference ? ' (' + reference + ')' : ''));
  if (typeof saveAppData === 'function') saveAppData(); return { ok: true };
}
global.PoolShedSupplierAccount = { type: type, termsDays: termsDays, termsLabel: termsLabel, poAccount: poAccount, summary: summary, impact: impact, recordProforma: recordProforma, recordBill: recordBill, recordPayment: recordPayment, supplierByName: supplierByName, _addDays: addDays };
})(typeof window !== 'undefined' ? window : globalThis);
