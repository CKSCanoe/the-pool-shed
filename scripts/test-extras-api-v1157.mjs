// v1.157 Extras on the server, against an in-memory database: the customer asks for an extra at any time (also after
// signing), every request is recorded, staff move it on, a linked quote is published for it, and the customer opens and
// signs that quote from their own proposal link. Nobody can reach a quote that was not linked to their proposal.
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import handler from '../api/quote.js';
process.env.SUPABASE_URL = 'https://example.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only'; process.env.APP_ORIGIN = 'https://app.example.invalid';
const hash = t => createHash('sha256').update(String(t)).digest('hex');
const PARENT = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222', STRANGER = '33333333-3333-4333-8333-333333333333';
const pubs = [
  {id: PARENT, workspace_id: 'W', quote_id: 'Q1', version_number: 1, version_hash: 'h1', token_hash: 'PARENT', status: 'accepted', accepted_at: '2026-12-01T10:00:00Z', public_payload: {projectName: 'Garden pool', termsVersion: 'T1', vatRate: 20, sections: []}, commercial_payload: {}, customer_state: {selections: {}}, permissions: 'standard'},
  {id: OTHER, workspace_id: 'W', quote_id: 'Q9', version_number: 1, version_hash: 'h9', token_hash: 'OTHER', status: 'live', public_payload: {projectName: 'Someone else', termsVersion: 'T1', sections: []}, commercial_payload: {}, customer_state: {selections: {}}},
  {id: STRANGER, workspace_id: 'W', quote_id: 'Q8', version_number: 1, version_hash: 'h8', token_hash: 'X', status: 'live', public_payload: {projectName: 'Not linked', termsVersion: 'T1', sections: []}, commercial_payload: {}, customer_state: {}}
];
const messages = [], audits = [], events = [];
let tokenHashFn = null;
const filters = q => Object.fromEntries(q.split('&').filter(x => /=(eq|in)\./.test(x)).map(x => { const [k, v] = x.split('='); return [k, v]; }));
const match = (row, f) => Object.entries(f).every(([k, v]) => { const val = decodeURIComponent(v.slice(3)); if (v.startsWith('in.')) return val.replace(/^\(|\)$/g, '').split(',').includes(String(row[k])); return String(row[k]) === val; });
global.fetch = async (url, options = {}) => {
  const u = String(url);
  if (u.includes('/auth/v1/user')) return {ok: true, status: 200, json: async () => ({id: 'STAFF1', email: 'staff@example.invalid'})};
  const path = u.split('/rest/v1/')[1] || '', [table, q = ''] = path.split('?'), body = options.body ? JSON.parse(options.body) : null, method = options.method || 'GET';
  const ok = v => ({ok: true, status: 200, json: async () => v, text: async () => JSON.stringify(v)});
  if (table === 'ps_workspace_members') return ok([{user_id: 'STAFF1', workspace_id: 'W', role: 'admin', status: 'active'}]);
  if (table === 'user_profiles') return ok([{role: 'Admin', active: true}]);
  if (table === 'ps_quote_events') { events.push(body); return ok([]); }
  if (table === 'ps_audit_log' || table === 'audit_log' || table.includes('audit')) { audits.push(body); return ok([]); }
  if (table === 'ps_quote_messages') { if (method === 'POST') messages.push(body); else if (method === 'PATCH') messages.filter(m => match(m, filters(q))).forEach(m => Object.assign(m, body)); return ok([]); }
  if (table === 'ps_quote_publications') {
    if (method === 'POST') { pubs.push({...body}); return ok([]); }
    const f = filters(q);
    if (f.token_hash) { const t = decodeURIComponent(f.token_hash.slice(3)); return ok(pubs.filter(p => p.token_hash === t || tokenHashFn && p.token_hash === t)); }
    const rows = pubs.filter(p => match(p, f));
    if (method === 'PATCH') { rows.forEach(r => Object.assign(r, body)); return ok([]); }
    return ok(rows.map(r => ({...r})));
  }
  if (table === 'rpc/ps_quote_accept_atomic') { const p = pubs.find(x => x.id === body.p_publication); p.accepted_at = '2026-12-12T12:00:00Z'; p.status = 'accepted'; return ok([{acceptance_id: 'A1', accepted_at: p.accepted_at}]); }
  if (table === 'rpc/ps_quote_conversion_claim') return ok([{status: 'done', conversion: {salesOrderId: 'SO9', workflow: 'project'}}]);
  return ok([]);
};
// Tokens: map plain tokens to the stored hashes the server computes
const {tokenHash} = await import('../server/quote.js');
pubs[0].token_hash = tokenHash('parent-token-abcdefghijklmnop'); pubs[1].token_hash = tokenHash('other-token-abcdefghijklmnopq');
const call = async (action, {token = 'parent-token-abcdefghijklmnop', extra = '', method = 'GET', body, staff = false} = {}) => {
  const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  req.url = '/api/quote?action=' + action + (staff ? '&workspace=W' : '&token=' + token) + (extra ? '&extra=' + extra : ''); req.method = method;
  req.headers = staff ? {authorization: 'Bearer staff-token', origin: 'https://app.example.invalid', host: 'app.example.invalid'} : {};
  const res = {setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }}; await handler(req, res); return res;
};
// 1. After signing, the customer can still ask for extras
let r = await call('extra-request', {method: 'POST', body: {text: 'Add two more pool lights at the deep end'}});
assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(r.body.extras.length, 1); assert.equal(r.body.extras[0].status, 'requested');
const rid = r.body.extras[0].id;
assert.equal(messages.length, 1); assert.equal(messages[0].section_id, '__extra__'); assert.match(messages[0].body, /pool lights/);
assert.ok(events.some(e => e.event_type === 'extra_request'), 'logged in the proposal activity');
r = await call('extra-request', {method: 'POST', body: {text: 'Outdoor shower'}}); const rid2 = r.body.extras[1].id;
r = await call('extra-request', {method: 'POST', body: {text: 'x'}}); assert.equal(r.code, 400, 'too short is refused');
// 2. The customer withdraws one that is not yet priced
r = await call('extra-withdraw', {method: 'POST', body: {id: rid2}}); assert.equal(r.code, 200); assert.equal(r.body.extras.find(e => e.id === rid2).status, 'withdrawn');
// 3. The proposal shows every request with its status
r = await call('public'); assert.equal(r.code, 200); assert.deepEqual(r.body.extras.map(e => e.status), ['requested', 'withdrawn']);
// 4. Staff: being priced; a withdrawn request cannot be moved on; not possible needs a reason
r = await call('extra-update', {staff: true, method: 'POST', body: {publicationId: PARENT, requestId: rid, status: 'reviewing'}}); assert.equal(r.code, 200, JSON.stringify(r.body));
r = await call('extra-update', {staff: true, method: 'POST', body: {publicationId: PARENT, requestId: rid2, status: 'reviewing'}}); assert.equal(r.code, 400);
r = await call('extra-update', {staff: true, method: 'POST', body: {publicationId: PARENT, requestId: rid, status: 'not_possible'}}); assert.equal(r.code, 400, 'reason required');
r = await call('public'); assert.equal(r.body.extras[0].status, 'reviewing');
// 5. Staff publish a linked extra quote for the request
const version = {number: 1, hash: 'xh', publicSnapshot: {projectName: 'Garden pool · Extra', termsVersion: 'T1', validUntil: '2027-01-30', investment: {gross: 1440}, sections: []}, commercialSnapshot: {operationalLines: [{qty: 1, unitPrice: 1200}]}};
r = await call('publish', {staff: true, method: 'POST', body: {quoteId: 'Q1', version, extraLink: {publicationId: PARENT, requestId: rid}}}); assert.equal(r.code, 400, 'an extra must be its own quote');
r = await call('publish', {staff: true, method: 'POST', body: {quoteId: 'Q2', version, extraLink: {publicationId: PARENT, requestId: 'nope'}}}); assert.equal(r.code, 400, 'must answer a real request');
r = await call('publish', {staff: true, method: 'POST', body: {quoteId: 'Q2', version, extraLink: {publicationId: PARENT, requestId: rid}}}); assert.equal(r.code, 200, JSON.stringify(r.body));
const childId = r.body.publicationId;
r = await call('public'); const ex = r.body.extras[0];
assert.equal(ex.status, 'quoted'); assert.equal(ex.quote.publicationId, childId); assert.equal(ex.quote.gross, 1440); assert.equal(messages[0].status, 'resolved');
// 6. The customer opens the linked quote from their own link
r = await call('public', {extra: childId}); assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(r.body.publication.quoteId, 'Q2'); assert.equal(r.body.extraOf.requestId, rid); assert.equal(r.body.extras, undefined);
// …but not from someone else's link, and not a quote that was never linked
r = await call('public', {token: 'other-token-abcdefghijklmnopq', extra: childId}); assert.equal(r.code, 404);
r = await call('public', {extra: STRANGER}); assert.equal(r.code, 404);
r = await call('extra-request', {extra: childId, method: 'POST', body: {text: 'nested extra'}}); assert.equal(r.code, 400, 'extras are asked from the main proposal');
// 7. The customer signs the extra; the request shows as approved
r = await call('accept', {extra: childId, method: 'POST', body: {signer: 'Test Customer', signature: {method: 'typed', text: 'Test Customer'}, termsAccepted: true, termsVersion: 'T1', contact: {email: 'c@example.invalid', address: {line1: 'Test road', postcode: 'TEST'}}, selections: {}}});
assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(pubs.find(p => p.id === childId).accepted_at != null, true);
r = await call('public'); assert.equal(r.body.extras[0].status, 'approved');
// 8. A new version of a not-yet-signed proposal keeps its requests
r = await call('extra-request', {token: 'other-token-abcdefghijklmnopq', method: 'POST', body: {text: 'Heat pump upgrade'}}); assert.equal(r.code, 200);
r = await call('publish', {staff: true, method: 'POST', body: {quoteId: 'Q9', version: {...version, number: 2, publicSnapshot: {...version.publicSnapshot, projectName: 'Someone else'}}}}); assert.equal(r.code, 200, JSON.stringify(r.body));
const v2 = pubs.find(p => p.id === r.body.publicationId); assert.equal(Object.values(v2.customer_state.extras || {}).length, 1, 'requests carried onto the new version');
// 8b. …and so does a new version after the customer's link expired
v2.status = 'expired';
r = await call('publish', {staff: true, method: 'POST', body: {quoteId: 'Q9', version: {...version, number: 3, publicSnapshot: {...version.publicSnapshot, projectName: 'Someone else'}}}}); assert.equal(r.code, 200, JSON.stringify(r.body));
assert.equal(Object.values(pubs.find(p => p.id === r.body.publicationId).customer_state.extras || {}).length, 1, 'requests carried past an expired link');
// 9. Switched off for a proposal: refused
pubs[0].public_payload.presentation = {extras: 'off'}; r = await call('extra-request', {method: 'POST', body: {text: 'More'}}); assert.equal(r.code, 403); delete pubs[0].public_payload.presentation;
console.log('PASS v1.157 extras server: asked any time, every request recorded, staff move it on, linked quote opened and signed from the customer’s own link only');

// Source checks: Quote Studio sends the request link when publishing; the customer styles use design colours and readable text.
import fs from 'node:fs';
const engineSrc = fs.readFileSync('public/quote-studio-engine.js', 'utf8'), portalCss = fs.readFileSync('public/quote-customer-portal.css', 'utf8'), studio = fs.readFileSync('public/quote-studio-workspace.js', 'utf8');
assert.ok(/extraLink:q\.extraLink&&q\.extraLink\.publicationId\?\{publicationId:q\.extraLink\.publicationId,requestId:q\.extraLink\.requestId\}/.test(engineSrc), 'publish carries the request link');
assert.ok(/extra_request:'Extra asked for'/.test(engineSrc) && /'Customer asked for an extra'/.test(engineSrc), 'activity and notification for a new request');
assert.ok(/function extrasView\(qt\)/.test(studio) && /\['Extras','\+','Extras'/.test(studio), 'Quote Studio Extras tab');
const block = portalCss.slice(portalCss.indexOf('/* v1.157 Extras, any time'));
assert.ok(block.length > 2000 && !/#[0-9a-fA-F]{3,8}\b/.test(block), 'extras styles from the design tokens only');
for (const m of block.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 12, 'text 12px and up (' + m[1] + ')');
console.log('PASS v1.157 extras sources: publish carries the request, activity named, Extras tab, tokens only');
