// v1.166: the customer can ask for a change or an extra just before the price breakdown, before signing or during the
// build; each request says which it is, from the proposal through the server to Quote Studio, and is priced as a
// follow-up quote linked to the proposal.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const portal = fs.readFileSync('public/quote-customer-portal.js', 'utf8');
const api = fs.readFileSync('api/quote.js', 'utf8');
const engine = fs.readFileSync('public/quote-studio-engine.js', 'utf8');
const studio = fs.readFileSync('public/quote-studio-workspace.js', 'utf8');
const css = fs.readFileSync('public/quote-customer-portal.css', 'utf8');
const studioCss = fs.readFileSync('public/assets/css/system/59-quote-studio.css', 'utf8');

// Placed just before the price breakdown; at the end only when there is no price page to sit in front of.
assert.match(portal, /investment:investmentHtml\?extrasHtml\(\)\+investmentHtml:investmentHtml\}\)\)\)/);
assert.match(portal, /function withExtras\(body\)\{return body\.includes\('id="pcExtras"'\)\?body:body\+extrasHtml\(\)\}/);
assert.ok(!portal.includes('investment:investmentHtml})+extrasHtml()'), 'no longer only at the bottom');
// The menu lists it before Investment; the accepted banner points to it, so it is there during the build.
assert.match(portal, /'<a href="#pcExtras">Changes & extras<\/a>':''\)\+\(pageVisible\('investment'\)/);
assert.match(portal, /'<a href="#pcExtras">Ask for a change or extra<\/a>'/);
assert.ok(!/canAskExtras\(\)\{[^}]*accepted/.test(portal), 'still open after signing');

// Change or extra, chosen by the customer and kept with the request.
assert.match(portal, /\[\['extra','Something extra','Add to the work'\],\['change','A change','Change what is planned'\]\]/);
assert.match(portal, /data-extra-kind="'\+k\+'" aria-pressed="'\+\(extraKind===k\)\+'"/);
assert.match(portal, /api\('extra-request','POST',\{text,kind:extraKind\}\)/);
assert.match(portal, /<small class="pc-extra-kind">'\+\(e\.kind==='change'\?'Change':'Extra'\)\+'<\/small>/);
assert.match(portal, /alters the scope of the work, so we price each request as a follow-up quote, linked to this proposal/);
assert.match(portal, /const typed=document\.getElementById\('pcExtraText'\)\?\.value\|\|'';extraKind=/, 'switching keeps what was typed');

// Server: only "change" or "extra" is stored and sent back; the office message says so.
assert.match(api, /kind=body\.kind==='change'\?'change':'extra'/);
assert.match(api, /extras\[id\]=\{id,text,at,status:'requested',updatedAt:at,kind\}/);
assert.match(api, /body:\(kind==='change'\?'Change: ':''\)\+text/);
assert.match(api, /kind:e\.kind==='change'\?'change':'extra',at:e\.at/);

// Quote Studio shows which it is.
assert.match(engine, /return \{kind:e\.kind==='change'\?'change':'extra',id:String\(e\.id\)/);
assert.match(studio, /qs-extra-kind'\+\(e\.kind==='change'\?' is-change':''\)/);
assert.match(studio, /card\('Customer changes and extras'/);

// Styles: tokens only and text at least 12px in the new rules.
const portalRules = css.slice(css.indexOf('/* v1.166'), css.indexOf('html body .pc-shell .pc-extra-ideas { margin-top'));
const studioRules = studioCss.slice(studioCss.indexOf('/* v1.166'), studioCss.indexOf('/* v1.166') + 600);
for (const rules of [portalRules, studioRules]) {
  assert.ok(rules.length > 100, 'new rules present');
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(rules), 'no hex colours');
  for (const m of rules.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 12, 'text at least 12px');
}

console.log('PASS v1.166 changes and extras: before the price breakdown, open during the build, change or extra kept from proposal to Quote Studio');
