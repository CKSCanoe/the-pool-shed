// v1.172 Quotes that close: prices that follow the pool's size, cover clashes in Quote checks, lost quotes with a reason,
// the quote report (win rate, value, days to accept, by template and person, why lost, what customers choose), follow-up
// nudges across all quotes with extend-the-prices, starting from a past quote, and on the customer page: compare side by
// side, samples, a cover savings calculator, a delivery note and "prices held until". Sample data only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const read=f=>fs.readFileSync(f,'utf8');
const sctx={};vm.createContext(sctx);vm.runInContext(read('public/quote-starter-templates.js'),sctx);
const data={customers:[{id:'C1',name:'Sample Client'},{id:'C2',name:'Second Sample'}],users:[{id:'U1',name:'Sample Seller'},{id:'U2',name:'Other Seller'}],products:[],quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
let user={id:'U1',name:'Sample Seller'};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},PoolShedQuoteStarters:sctx.PoolShedQuoteStarters,
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>true,__POOL_SHED_CURRENT_USER__:()=>user,__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token'};
vm.createContext(ctx);vm.runInContext(read('public/quote-studio-engine.js'),ctx);const E=ctx.PoolShedQuoteStudio;
const J=v=>JSON.parse(JSON.stringify(v));
for(const f of ['poolMeasures','sizedPrice','applyPriceRules','compareRows','coverChecks','lostReasons','markLost','reopenQuote','quoteReport','engagementWords','nudges','extendValidity','copyQuote'])assert.equal(typeof E[f],'function','engine exports '+f);

// --- Prices that follow the pool's size
const q=E.fromTemplate('QTPL-STARTER-POOL-COVER',{customerId:'C1',projectName:'Sample cover',workflow:'project'});
assert.equal(q.templateId,'QTPL-STARTER-POOL-COVER','a quote remembers its template');
q.poolLayout.length=10;q.poolLayout.width=4;q.poolLayout.shape='rectangle';
assert.deepEqual(J(E.poolMeasures(q)),{length:10,width:4,area:40,perimeter:28});
const type=q.sections.find(s=>s.cover==='type'),cs=type.options.find(o=>o.cover==='safety'),rd=type.options.find(o=>o.cover==='slatted');
assert.equal(cs.priceBy,'area','covers start priced per m²');assert.equal(cs.unitPrice||0,0,'no rate yet, so nothing changes');
cs.unitPrice=1234;E.touch(q);assert.equal(cs.unitPrice,1234,'a rule with no rate leaves a typed price alone');
cs.priceRate=150;cs.priceBase=2500;E.touch(q);assert.equal(cs.unitPrice,8500,'£2,500 + 40 m² x £150');
q.poolLayout.length=12;E.touch(q);assert.equal(cs.unitPrice,9700,'follows the pool when it changes');
rd.priceBy='perimeter';rd.priceRate=100;E.touch(q);assert.equal(rd.unitPrice,3200,'per metre round: 32 m');
const snap=J(E.customerSnapshot(q)),scs=snap.sections.find(s=>s.cover==='type').options.find(o=>o.cover==='safety');
assert.equal(scs.unitPrice,9700);assert.equal(scs.sizedFor,'Priced for your pool: 48 m² of water');
assert.ok(!/priceRate|priceBase|"priceBy"/.test(JSON.stringify(snap)),'the rate itself stays with staff');
// accepted quotes are never repriced
const frozen=E.createQuote({customerId:'C1',projectName:'Accepted sample',workflow:'project'});frozen.sections[0].options=[{id:'O1',title:'Cover',priceBy:'area',priceRate:100,unitPrice:5000,selected:true,qty:1}];frozen.poolLayout.length=10;frozen.poolLayout.width=4;frozen.acceptance={at:'2026-12-01T10:00:00.000Z'};frozen.status='Accepted';E.touch(frozen);assert.equal(frozen.sections[0].options[0].unitPrice,5000);

// --- Compare, delivery note and samples reach the customer's copy
const st=snap.sections.find(s=>s.cover==='type');
assert.equal(st.leadTime,'Made to measure for your pool, after we measure it.');
assert.ok(st.options.every(o=>Array.isArray(o.compare)&&o.compare.length>=5),'both covers have comparison rows');
assert.deepEqual(st.options[0].compare[1],['Safety cover','Yes: keeps children and pets out when closed (NF P90-308)']);
assert.ok(snap.sections.filter(s=>s.cover==='colour').every(s=>s.samples===true),'colour groups offer samples');
assert.deepEqual(J(E.compareRows('A: 1\nno colon\n: blank\nB:2')),[['A','1'],['B','2']]);

// --- Cover clashes show in Quote checks
type.options.forEach(o=>o.selected=o.cover==='slatted');E.touch(q);
let v=E.validate(q);assert.ok(v.warnings.some(w=>/slatted cover is not a safety cover/.test(w)),v.warnings.join(' | '));
const straps=q.sections.find(s=>s.cover==='extras'&&s.when==='cover-slatted').options.find(o=>o.cover==='extra:straps');straps.selected=true;E.touch(q);
v=E.validate(q);assert.ok(!v.warnings.some(w=>/slatted cover is not a safety cover/.test(w)),'straps clear it');
q.poolLayout.length=13;E.touch(q);v=E.validate(q);assert.ok(v.warnings.some(w=>/Easy Cover suits pools up to 12 x 6 m/.test(w)));

// --- Lost, reopened, report, nudges
const day=86400000,iso=ms=>new Date(ms).toISOString(),now=Date.now();
const mk=(name,o={})=>{user=o.user||{id:'U1',name:'Sample Seller'};const x=o.template?E.fromTemplate(o.template,{customerId:'C1',projectName:name,workflow:'project'}):E.createQuote({customerId:'C1',projectName:name,workflow:'project'});x.sections=[{id:'S-'+name,title:'Finish',rule:'single',options:[{id:'A-'+name,title:'Navy',unitPrice:1000,qty:1,selected:o.pick!=='B'},{id:'B-'+name,title:'Grey',unitPrice:1000,qty:1,selected:o.pick==='B'}]}];if(o.sent!=null)x.deliveries=[{id:'D-'+name,at:iso(now-o.sent*day),status:'Published · Link ready'}];Object.assign(x,o.set||{});E.touch(x);return x};
const won=mk('won',{template:'QTPL-STARTER-BAG-LINER',sent:20,set:{status:'Accepted',acceptance:{at:iso(now-14*day)}}});
const won2=mk('won2',{sent:12,pick:'B',user:{id:'U2',name:'Other Seller'},set:{status:'Won',acceptance:{at:iso(now-10*day)}}});
const lost=mk('lost',{sent:30});assert.throws(()=>E.markLost(lost.id,'',''),/Choose why/);
E.markLost(lost.id,'Price','Went cheaper');assert.equal(lost.status,'Lost');assert.equal(lost.lost.reason,'Price');
assert.throws(()=>E.markLost(won.id,'Price'),/accepted/);
const back=mk('back',{sent:5,set:{status:'Opened'}});E.markLost(back.id,'Timing: not this year');E.reopenQuote(back.id);assert.equal(back.status,'Opened','reopen restores the status');assert.equal(back.lost,null);
const declined=mk('declined',{sent:9,set:{status:'Declined'}});const expired=mk('expired',{sent:60,set:{status:'Expired'}});
const draft=mk('draft');const old=mk('old',{sent:400,set:{status:'Accepted',acceptance:{at:iso(now-390*day)}}});
const r=J(E.quoteReport({days:90}));
assert.equal(r.sent,6,'sent in 90 days: won, won2, lost, back, declined, expired (not the draft or the old one)');
assert.equal(r.won,2);assert.equal(r.lost,3);assert.equal(r.open,1);assert.equal(r.winRate,40);
assert.equal(r.daysToAccept,4,'(6 + 2) / 2 days from sending to signing');
assert.equal(r.valueWon,2400,'two £1,000 quotes plus VAT');
assert.deepEqual(r.lostReasons,{'Price':1,'Customer declined':1,'Expired':1});
assert.equal(r.byTemplate['Bag liner replacement'].won,1);assert.equal(r.byPerson['Other Seller'].won,1);assert.equal(r.byPerson['Sample Seller'].lost,3);
assert.deepEqual(r.choices.Finish,{Navy:1,Grey:1});
assert.equal(J(E.quoteReport({days:0})).sent,7,'all time includes the old quote');

user={id:'U1',name:'Sample Seller'};
const ask=mk('ask',{sent:3,set:{status:'Customer Question',messages:[{id:'M1',status:'open',text:'Sample question'}],engagement:{visits:2,investmentViews:1,sectionTime:{}}}});
const soon=mk('soon',{sent:10,set:{status:'Opened',validUntil:iso(now+3*day).slice(0,10),engagement:{visits:1}}});
const unopened=mk('unopened',{sent:4,set:{status:'Sent'}});
const keen=mk('keen',{sent:6,set:{status:'Opened',engagement:{visits:4,investmentViews:3,optionChanges:2,sectionTime:{}}}});
const n=J(E.nudges());const of=id=>n.find(x=>x.quoteId===id);
assert.equal(of(ask.id).tone,'hot');assert.match(of(ask.id).reason,/1 question waiting/);
assert.equal(of(soon.id).tone,'warm');assert.equal(of(soon.id).extend,true);assert.match(of(soon.id).reason,/3 more days/);
assert.match(of(unopened.id).reason,/Not opened 4 days after sending/);
assert.match(of(keen.id).reason,/price 3 times/);assert.match(of(keen.id).words,/Opened 4 times, looked at the price 3 times, changed 2 choices/);
assert.ok(!of(won.id)&&!of(lost.id)&&!of(draft.id),'no nudges for won, lost or unsent quotes');
assert.equal(n[0].tone,'hot','most urgent first');
const before=soon.validUntil;E.extendValidity(soon.id,14);assert.equal((Date.parse(soon.validUntil)-Date.parse(before))/day,14);
assert.throws(()=>E.extendValidity(won.id,14),/accepted/);

// --- Start from a past quote
const copy=E.copyQuote(won.id,{customerId:'C2',projectName:'Copied sample'});
assert.notEqual(copy.id,won.id);assert.equal(copy.customerId,'C2');assert.equal(copy.copiedFrom,won.id);assert.equal(copy.templateId,'QTPL-STARTER-BAG-LINER');
assert.equal(copy.status,'Draft');assert.ok(!copy.acceptance&&!(copy.deliveries||[]).length&&!(copy.engagement?.visits));
assert.equal(copy.sections[0].options[0].title,'Navy');assert.notEqual(copy.sections[0].id,won.sections[0].id,'new ids');

// --- Screens
const ws=read('public/quote-studio-workspace.js'),be=read('public/quote-brochure-editor.js'),portal=read('public/quote-customer-portal.js'),legacy=read('public/assets/js/01-legacy-01.js'),css=read('public/quote-customer-portal.css');
for(const k of ['function lostDialog(','function nudgeCard(','function reportView(','function pastQuotes(',"'Report'","a==='extend-quote'","engine.copyQuote(past,v)",'Price by the pool size','Compare side by side'])assert.ok(ws.includes(k),'Quote Studio: '+k);
assert.ok(legacy.includes('quotes: ["Quotes", "Templates", "Engagement", "Report", "Approvals", "Settings"]'));
for(const k of ['function sizeFields(','function lostItem(',"'priceBy','priceRate','priceBase','compare'","'leadTime','samples'"])assert.ok(be.includes(k),'Design editor: '+k);
for(const k of ['function compareHtml(','function samplesHtml(','function savingsHtml(','function expiryNote(','function leadTimeHtml(','pc-sized','data-samples','up to <b>'])assert.ok(portal.includes(k),'customer page: '+k);
const after=css.slice(css.indexOf('/* v1.172'));assert.ok(after.length>100&&!/#[0-9a-f]{3,8}\b/i.test(after),'new customer styles use tokens only');
for(const m of after.matchAll(/font-size:\s*(\d+)px/g))assert.ok(Number(m[1])>=12,'text at least 12px');
// Starters: no maker name a customer shouldn't see, in the new comparison text either.
assert.ok(!/certikin|fluidra/i.test(JSON.stringify(J(sctx.PoolShedQuoteStarters.list()),(k,v)=>/^supplier/.test(k)?undefined:v)));
console.log('PASS v1.172 quotes that close: size pricing, checks, lost, report, nudges, copy, compare, samples, savings');
