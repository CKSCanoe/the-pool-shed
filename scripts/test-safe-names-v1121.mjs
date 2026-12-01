// v1.121: text from outside Pool Bros can never become HTML on a staff screen.
// 1. It is stored as plain text ("<" ">" become "‹" "›") when it arrives: proposals, web shop, supplier links.
// 2. Staff screens escape customer, product, supplier and address fields when they show them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=f=>fs.readFileSync(f,'utf8');
const {plain}=await import('../server/plain-text.js');
const attack='<img src=x onerror=alert(1)>';
assert.equal(plain(attack),'‹img src=x onerror=alert(1)›');assert.equal(plain(null),'');assert.equal(plain('  Jo Bloggs '),'Jo Bloggs');
assert.equal(plain('Pump <1HP> & filter'),'Pump ‹1HP› & filter','ordinary text stays readable');

// web shop orders (Shopify, WooCommerce, any other site)
const shop=await import('../server/shop-orders.js');
const sh=shop.fromShopify({id:1,name:'#1001',email:'a@example.invalid',customer:{first_name:attack,last_name:'X'},billing_address:{first_name:attack,address1:attack,zip:'HU1 1AA'},line_items:[{sku:'S1',title:attack,quantity:1,price:'10.00'}]});
const woo=shop.fromWooCommerce({id:2,billing:{first_name:attack,last_name:'Y',address_1:attack,email:'b@example.invalid'},line_items:[{sku:'S2',name:attack,quantity:1,total:'10.00',total_tax:'2.00'}]});
const other=shop.fromOther({id:'3',customer:{name:attack,email:'c@example.invalid'},billing_address:{line1:attack},lines:[{sku:'S3',name:attack,qty:1,net:10,vat:2}]});
for(const o of [sh,woo,other])assert.ok(!/[<>]/.test(JSON.stringify(o)),'web-shop order text has no < or >: '+JSON.stringify(o).slice(0,120));

// proposal acceptance, questions, decline reasons, supplier notes: cleaned on arrival
const quote=read('api/quote.js');
for(const s of ['signer=plain(body.signer)','text=plain(body.text)','reason=plain(body.reason)','plain(rawContact.email','plain(rawContact.phone','plain(rawAddress.line1','plain(rawAddress.postcode'])assert.ok(quote.includes(s),'proposal: '+s);
assert.ok(!/String\(raw(Contact|Address)\.\w+\|\|/.test(quote),'every proposal contact and address field is cleaned');
assert.ok(read('server/supplier-portal.js').includes('note=plain(b.note)'),'supplier notes are cleaned');

// staff screens: no customer/product/supplier/address field pasted into HTML unescaped in the main screen script
const legacy=read('public/assets/js/01-legacy-01.js');
const fields='name|companyName|company|email|phone|mobile|notes|note|line1|line2|city|county|postcode|country|reference|ref|reason|signer|supplier|supplierSku|sku|barcode|trackingRef|tracking|owner|carrier|xeroRef';
const raw=new RegExp(`\\+\\s*\\(?\\s*(c|customer|p|product|po|loc|row|i|credit|order|note|move|company|address|item(?:\\.product)?|j)\\.(${fields})(\\s*\\|\\|\\s*("[^"]*"|'[^']*'))?\\s*\\)?\\s*\\+`); // no 'g': test() must not carry its position from line to line
const left=legacy.split('\n').map((l,i)=>[i+1,l]).filter(([,l])=>/<\/?[a-zA-Z]/.test(l)&&!/console\.|throw |Error\(/.test(l)&&raw.test(l.replace(/escapeHtml\([^)]*\)/g,'')));
assert.deepEqual(left.map(([n])=>n),[],'unescaped fields left on lines');
// escapeHtml is a top-level function, so every line in the script can use it
const ctx=vm.createContext({});vm.runInContext(legacy.match(/function escapeHtml\(value\) \{[\s\S]*?\n      \}/)[0],ctx);
assert.equal(ctx.escapeHtml(attack),'&lt;img src=x onerror=alert(1)&gt;');assert.equal(ctx.escapeHtml('Tom & "Jo"'),'Tom &amp; &quot;Jo&quot;');

// project labour: release version and in the offline copy; the unused Quote Studio copy is gone
const v=JSON.parse(read('package.json')).version;
assert.ok(read('public/project-design-parity.js').includes(`project-labour.js?v=${v}`));
assert.ok(read('public/service-worker.js').includes(`"./project-labour.js?v=${v}"`));
assert.ok(!fs.existsSync('public/quote-studio.css')&&!read('public/service-worker.js').includes('quote-studio.css'));
console.log('safe names v1.121: ok');
