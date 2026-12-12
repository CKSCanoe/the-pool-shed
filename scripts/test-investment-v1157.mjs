// v1.157: Your project investment in the brochure's own style: the cover's pool water behind a white statement card,
// teal labels, the total with before-VAT and VAT lines, what is included (names only when a section hides its prices),
// how the payments fall as numbered stages with a proportion bar, and the way on to signing. Tokens only, readable text.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const js = fs.readFileSync('public/quote-customer-portal.js', 'utf8'), css = fs.readFileSync('public/quote-customer-portal.css', 'utf8');
const block = css.slice(css.indexOf('/* v1.157 Your project investment'));
assert.ok(block.length > 2000, 'investment styles present');
assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), 'colours from the design tokens only');
for (const m of block.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 12, 'text 12px and up (' + m[1] + ')');
assert.ok(/\.pc-investment\{background:var\(--color-text-primary\)/.test(css), 'older investment rule kept for saved looks');
assert.ok(/pc-investment" id="pcInvestment" data-track-section="investment"><div class="pc-hero-bg pc-invest-bg"/.test(js), 'the cover water and its look behind the section');
assert.ok(/<strong id="pcGross">/.test(js), 'the total keeps its id');
assert.ok(/<dl class="pc-invest-sums"><div><dt>Before VAT<\/dt>/.test(js) && /VAT at '\+esc\(vatRate\)\+'%/.test(js), 'before VAT and VAT shown');
assert.ok(/function investmentLines\(\)/.test(js) && /s\.priceMode==='hide'\)\{showPrices=false/.test(js) && /s\.visible===false\)return/.test(js), 'hidden prices stay hidden; hidden sections not listed');
assert.ok(/function milestoneRows\(i\)/.test(js) && /function planBar\(i\)/.test(js) && /pc-step-n s'\+\(idx%4\)/.test(js), 'numbered stages and proportion bar');
assert.ok(/This proposal has been accepted\. Thank you\./.test(js) && /href="#acceptance">Review and sign/.test(js) && /pc-invest-ask" data-ask-general/.test(js), 'signing, asking, and the accepted state');
assert.ok(/@media print \{[\s\S]*pc-invest-water[\s\S]*display: none !important/.test(block), 'prints as a plain card');
console.log('PASS v1.157 project investment: brochure style, total with VAT, what is included, how you pay, signing; tokens only');
