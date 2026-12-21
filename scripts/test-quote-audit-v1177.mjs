// v1.177 Quote Studio audit: checks a person can act on (one line per group for unpriced choices, after the checks
// that matter more), standard terms written once and added to new quotes, the template placeholder never shown to a
// customer, no out-of-date Xero-contact warning, one table to price every choice, the section picker grouped by part,
// honest margin wording before anything is priced, and clearer small text on the customer page. Sample data only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const read=f=>fs.readFileSync(f,'utf8');
const sctx={};vm.createContext(sctx);vm.runInContext(read('public/quote-starter-templates.js'),sctx);const S=sctx.PoolShedQuoteStarters;
const data={customers:[{id:'C1',name:'Sample Client'}],users:[{id:'U1',name:'Sample Seller'}],products:[],quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},PoolShedQuoteStarters:S,
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>true,__POOL_SHED_CURRENT_USER__:()=>({id:'U1',name:'Sample Seller'}),__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token'};
vm.createContext(ctx);vm.runInContext(read('public/quote-studio-engine.js'),ctx);const E=ctx.PoolShedQuoteStudio;
const vals={customerId:'C1',projectName:'Sample pool',workflow:'project'};

// --- Checks: one line per group, the important ones first, no stale Xero warning
const q=E.fromTemplate('QTPL-STARTER-POOL-BUILD',vals);let w=E.validate(q).warnings;
assert.ok(w.length<30,'a fresh New pool build gives a readable list ('+w.length+')');
assert.ok(w.some(x=>/^Pool construction: 3 choices have no price yet \(/.test(x)),'unpriced choices are summed up per group');
assert.equal(w.filter(x=>/^Extras: /.test(x)&&/no price yet/.test(x)).length,1,'one line for a group, not one per choice');
assert.ok(!w.some(x=>/Xero contact/.test(x)),'no Xero-contact warning: the deposit invoice needs none');
const firstPrice=w.findIndex(x=>/no price yet/.test(x)),lastOther=w.map((x,i)=>/no price yet/.test(x)?-1:i).reduce((a,b)=>Math.max(a,b),-1);
assert.ok(lastOther<firstPrice,'size, terms and cost checks come before the price list');
assert.match(w[0],/^Terms: the page still has the template's placeholder/,'the placeholder is the first thing to fix');
// One unpriced choice keeps the short wording.
const bag=E.fromTemplate('QTPL-STARTER-BAG-LINER',vals),ft=bag.sections.find(s=>s.title==='Finishing touches');ft.options.slice(1).forEach(o=>o.unitPrice=100);
assert.ok(E.validate(bag).warnings.some(x=>x===`Finishing touches: ${ft.options[0].title} has no price yet.`));

// --- Standard terms: written once, added to new quotes; a written page is never replaced
E.settings().standardTerms='Sample terms: half on order, the rest on completion.';
const t1=E.fromTemplate('QTPL-STARTER-POOL-COVER',vals),tp=t1.pages.find(p=>p.type==='terms');
assert.equal(tp.settings.body,'Sample terms: half on order, the rest on completion.');
assert.ok(!E.validate(t1).warnings.some(x=>/^Terms:/.test(x)),'no placeholder warning once terms are written');
const merged=E.fromTemplates(['QTPL-STARTER-BAG-LINER','QTPL-STARTER-POOL-COVER'],vals);
assert.equal(merged.pages.filter(p=>p.type==='terms').length,1);assert.match(merged.pages.find(p=>p.type==='terms').settings.body,/^Sample terms/);
const own={pages:[{type:'terms',settings:{body:'Our own written terms.'}}]};assert.equal(E.applyStandardTerms(own),0);assert.equal(own.pages[0].settings.body,'Our own written terms.');
E.settings().standardTerms='';const t2=E.fromTemplate('QTPL-STARTER-POOL-COVER',vals);assert.match(t2.pages.find(p=>p.type==='terms').settings.body,/^Add your terms here/,'without standard terms the page is left for staff');

// --- Customer page: the placeholder never shows; small text reads clearly
const portal=read('public/quote-customer-portal.js');
assert.ok(portal.includes("if(pg.type==='terms'){if((!String(s.body||'').trim()||/^\\s*Add your terms here/i.test(String(s.body||'')))&&!editMode)return '';"));
const pcss=read('public/quote-customer-portal.css'),tail=pcss.slice(pcss.indexOf('/* v1.177'));
assert.ok(tail.length>200&&!/#[0-9a-f]{3,8}\b/i.test(tail),'tokens only');for(const m of tail.matchAll(/font-size:\s*(\d+)px/g))assert.ok(+m[1]>=12);
assert.match(tail,/\.pc-eyebrow \{ color: color-mix\(in srgb, var\(--color-action-primary\) 80%, var\(--color-text-primary\)\)/);

// --- Quote Studio: price every choice, settings, part groups, honest margin wording
const ws=read('public/quote-studio-workspace.js');
assert.match(ws,/function priceAllCard\(qt,locked\)/);assert.match(ws,/id="qsPriceAllForm"/);assert.ok(ws.includes("if(e.target.id==='qsPriceAllForm')"));
assert.match(ws,/<details class="qs-priceall-group"'\+\(open\?' open':''\)/,'groups needing prices start open');
assert.ok(ws.includes("engine.audit(qt,'prices_updated',{changed:n})"),'saving prices is recorded');
assert.ok(ws.includes("standardTerms:String(v.standardTerms||'').slice(0,100000)"));
assert.match(ws,/function sectionOptions\(sections,section\)/);assert.match(ws,/<optgroup label=/);
assert.ok(ws.includes("plural((section?.options||[]).length,'choice')"),'"1 choice", not "1 choices"');
assert.ok(ws.includes("noPrices=!(t.net>0)")&&ws.includes("'No prices yet'"),'no "Margin is fine" before anything is priced');
const css=read('public/assets/css/system/59-quote-studio.css'),qs=css.slice(css.indexOf('/* v1.177'));assert.ok(qs.length>200&&!/#[0-9a-f]{3,8}\b/i.test(qs),'tokens only');
console.log('PASS v1.177 Quote Studio audit: grouped checks, standard terms, price every choice, part picker, clearer customer text');
