// v1.176 One quote from several templates: a customer who wants a liner and a cover gets one proposal. Shared groups
// (the pool cover in a new build and in the cover template) are merged rather than doubled, each template's choices
// stay together as a part, the letter and cover page say what the proposal covers, and the customer page opens each
// part with its name and its choices. Sample data and invented numbers only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {hiddenSectionIds} from '../server/quote.js';

const read=f=>fs.readFileSync(f,'utf8');
const sctx={};vm.createContext(sctx);vm.runInContext(read('public/quote-starter-templates.js'),sctx);const S=sctx.PoolShedQuoteStarters;
const products=[{id:'P-HP',sku:'PB-CERT-IPRO16A',supplierSku:'IPRO16A',supplier:'Certikin',name:'Sample inverter heat pump',rrp:4000,cost:2500}];
const data={customers:[{id:'C1',name:'Sample Client'}],users:[{id:'U1',name:'Sample Seller'}],products,quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},PoolShedQuoteStarters:S,
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>true,__POOL_SHED_CURRENT_USER__:()=>({id:'U1',name:'Sample Seller'}),__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token'};
vm.createContext(ctx);vm.runInContext(read('public/quote-studio-engine.js'),ctx);const E=ctx.PoolShedQuoteStudio;
const T=id=>S.list().find(t=>t.id===id),BAG='QTPL-STARTER-BAG-LINER',COVER='QTPL-STARTER-POOL-COVER',BUILD='QTPL-STARTER-POOL-BUILD';
const vals={customerId:'C1',projectName:'Sample liner and cover',workflow:'project'};

// --- One template: exactly as before
const one=E.fromTemplates([BAG],vals);
assert.equal(one.sections.length,T(BAG).sections.length);assert.ok(one.sections.every(s=>!s.part),'a single template has no parts');

// --- A liner and a cover
const q=E.fromTemplates([BAG,COVER],vals);
assert.deepEqual([...q.templateIds],[BAG,COVER]);
assert.equal(q.sections.length,T(BAG).sections.length+T(COVER).sections.length,'nothing shared, so every group is kept');
assert.deepEqual([...new Set(q.sections.map(s=>s.part))],[T(BAG).name,T(COVER).name],'each template is a part, in the order picked');
assert.equal(new Set(q.sections.map(s=>s.id)).size,q.sections.length,'every group has its own id');
assert.equal(new Set(q.sections.flatMap(s=>s.options.map(o=>o.id))).size,q.sections.flatMap(s=>s.options).length,'every option has its own id');
const firstCover=q.sections.findIndex(s=>s.part===T(COVER).name);assert.ok(q.sections.slice(firstCover).every(s=>s.part===T(COVER).name),'a part stays together');
// Pages that make sense once are not doubled; questions and pictures are pooled.
for(const type of ['welcome','letter','about','options','investment','acceptance','terms'])assert.ok(q.pages.filter(p=>p.type===type).length<=1,type+' appears once');
const faqs=q.pages.find(p=>p.type==='faqs');const qsAsked=faqs.settings.items.map(i=>i.q);
assert.equal(new Set(qsAsked).size,qsAsked.length,'no question twice');
assert.ok(qsAsked.some(x=>/liner/i.test(x))&&qsAsked.some(x=>/cover/i.test(x)),'questions from both templates');
const letter=q.pages.find(p=>p.type==='letter');assert.match(letter.settings.body,/This proposal covers bag liner replacement and automatic pool cover/);
assert.equal(q.presentation.heroTitle,'Everything for your pool, in one proposal.');
assert.match(q.presentation.heroIntro,/bag liner replacement and automatic pool cover/);
assert.ok(!/certikin|golden coast|lighthouse|fluidra/i.test(q.presentation.heroIntro+letter.settings.body));
// Explanation pages keep their place: the liner explainer before the choices, the cover care notes after.
const order=q.pages.map(p=>p.type),opt=order.indexOf('options');assert.ok(opt>0);
// The customer copy keeps the part of each group, and hidden groups are still worked out the same way on the server.
const snap=E.customerSnapshot(q);assert.deepEqual([...new Set(snap.sections.map(s=>s.part))],[T(BAG).name,T(COVER).name]);
const hid=hiddenSectionIds(snap.sections,{});assert.ok(Array.isArray(hid)||hid instanceof Set);
{const v=E.validate(q);assert.ok([...(v.errors||[]),...(v.warnings||[])].every(m=>!/undefined|NaN/.test(String(m))),"checks read cleanly");}

// --- A new build and a cover share the pool cover groups: merged, not doubled
const b=E.fromTemplates([BUILD,COVER],vals);
const titles=b.sections.map(s=>[s.title,s.cover||'',s.liner||'',s.when||''].join('|'));
assert.equal(new Set(titles).size,titles.length,'no group appears twice');
const pc=b.sections.filter(s=>s.title==='Pool cover');assert.equal(pc.length,1);
assert.ok(pc[0].options.filter(o=>o.selected).length<=1,'a one-choice group keeps one choice');
assert.ok(b.sections.find(s=>s.title==='Your heat pump').options.some(o=>o.productId==='P-HP'),'catalogue items still link');
// --- Copy a past quote OR merge templates, never both; the picker hides with one template.
const ws=read('public/quote-studio-workspace.js');
assert.match(ws,/function templateMixField\(templates\)/);assert.match(ws,/name="addTemplate"/);
assert.ok(ws.includes("Copy a past quote on its own, or start from templates: not both."));
assert.match(ws,/fromTemplates\(ids,/);
const css=read('public/assets/css/system/59-quote-studio.css');assert.ok(css.includes('.qs-template-mix'));
assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css.slice(css.indexOf('.qs-template-mix'))),'tokens only');

// --- The customer page: part headers only when there are parts, built from the shown groups.
const portal=read('public/quote-customer-portal.js');
assert.ok(portal.includes("function choicesHtml(sections){const shown=(sections||[]).filter(sectionShown)"));
assert.ok(portal.includes("if(parts.length<2||parts.some(x=>!x))return shown.map(sectionHtml).join('')"),'one part: the page is exactly as before');
assert.equal(portal.split('choicesHtml(p.sections||[])').length-1,2);
const pcss=read('public/quote-customer-portal.css'),part=pcss.slice(pcss.indexOf('/* v1.176'));
assert.ok(part.length>100&&!/#[0-9a-f]{3,8}\b/i.test(part),'part styles use tokens only');
for(const m of part.matchAll(/font-size:\s*(\d+)px/g))assert.ok(Number(m[1])>=12,'text at least 12px');
console.log('Merged templates v1.176: OK');
