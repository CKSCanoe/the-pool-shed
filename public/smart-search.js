/* Pool Shed smart search (from v1.100): one way of searching people and companies that forgives how you type.
   - Every word you type must match something, in any order: "aaron pool", "leeds tree", "ls6 grounds".
   - Words match the start of any word in any field (name, company, contacts, emails, phones, addresses, postcodes,
     codes, categories, areas), so "tre" finds "Tree surgeon" and "bro" finds "Pool Bros".
   - Phone numbers and postcodes match without spaces or symbols ("07700900" finds "07700 900123", "ls61ab" finds "LS6 1AB").
   - One wrong, missing or extra letter, or two swapped letters, is forgiven in longer words ("surgen", "aquaflx", "boyre").
   - Results are ranked: name matches first, then contacts, then everything else. */
(function(global){
'use strict';
function fold(v){ return String(v == null ? '' : v).normalize ? String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '') : String(v == null ? '' : v); }
function norm(v){ return fold(v).toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9@.+]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function compact(v){ return fold(v).toLowerCase().replace(/[^a-z0-9]/g, ''); }
function near(a, b){ // one letter wrong, missing, extra, or two letters swapped
  if (a === b) return true; var la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  if (la === lb) { var d = []; for (var k = 0; k < la; k++) if (a[k] !== b[k]) d.push(k); if (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]) return true; }
  var i = 0, j = 0, edits = 0;
  while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++edits > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
  return edits + (la - i) + (lb - j) <= 1;
}
// fields: [{ text, weight }] — weight 3 for the name, 2 for contacts/codes, 1 for the rest
function prepare(fields){
  var out = [], all = [];
  fields.forEach(function(f){ if (!f || f.text == null || f.text === '') return; var t = Array.isArray(f.text) ? f.text.join(' ') : String(f.text); var n = norm(t);
    out.push({ words: n.split(' ').filter(Boolean).concat(n.split(/[ @.]/).filter(Boolean)), compact: compact(t), weight: f.weight || 1, starts: n }); all.push(n); });
  return { fields: out, all: all.join(' ') };
}
function scoreToken(tok, prep){
  var best = 0, ct = tok.replace(/[^a-z0-9]/g, '');
  prep.fields.forEach(function(f){
    var s = 0;
    if (f.starts.indexOf(tok) === 0) s = 6;
    else if (f.words.some(function(w){ return w.indexOf(tok) === 0; })) s = 4;
    else if (ct.length >= 3 && f.compact.indexOf(ct) >= 0) s = 3;          // phones, postcodes, codes without spaces
    else if (tok.length >= 4 && f.words.some(function(w){ return w.length >= 4 && (near(tok, w) || (w.length > tok.length && near(tok, w.slice(0, tok.length)))); })) s = 1.5;
    if (s) best = Math.max(best, s * f.weight);
  });
  return best;
}
// returns 0 when it does not match; higher is better
function score(query, prep){
  var toks = norm(query).split(' ').filter(Boolean); if (!toks.length) return 1;
  var total = 0;
  for (var i = 0; i < toks.length; i++) { var s = scoreToken(toks[i], prep); if (!s) return 0; total += s; }
  return total;
}
function rank(query, items, fieldsOf){
  return items.map(function(it){ return { it: it, s: score(query, prepare(fieldsOf(it))) }; }).filter(function(x){ return x.s > 0; })
    .sort(function(a, b){ return b.s - a.s; }).map(function(x){ return x.it; });
}
global.PoolShedSmartSearch = { norm: norm, compact: compact, near: near, prepare: prepare, score: score, rank: rank };
})(typeof window !== 'undefined' ? window : globalThis);
