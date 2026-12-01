// v1.115: a tidier sales order. Timeline on the More tab; payment before release and the proforma on Activity & Payments,
// explained; the deposit warning still shows on every tab. (Behaviour is also checked in test-orders-plus-v1106.)
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync('public/order-plus.js', 'utf8');
const tools = src.slice(src.indexOf('function toolsHtml('), src.indexOf('}', src.indexOf("return '<section class=\"op-tools\">")));
assert.ok(!/data-op-pay=|data-op-proforma=/.test(tools), 'no loose payment buttons above the order');
assert.ok(/if \(tab === 'notes'\) html \+= payHtml\(o\);/.test(src) && /if \(tab === 'custom'\) html \+= timelineHtml\(o\);/.test(src), 'payment box on Activity & Payments, Timeline on More');
assert.ok(/Payment before goods go out/.test(src) && /not a VAT invoice/.test(src), 'each explained in plain words');
assert.ok(/s\.met \? \(s\.rule\.mode/.test(tools), 'the deposit warning stays at the top');
assert.ok(/\.op-paybox/.test(fs.readFileSync('public/assets/css/system/90-orders-plus.css', 'utf8')));
console.log('order tidy v1.115: ok');
