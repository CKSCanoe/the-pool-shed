// v1.171 Automatic pool covers. The "Automatic pool cover" starter (and the New pool build) offer a Coverstar automatic
// safety cover and a Roldeck slatted cover by name; choosing one shows only that cover's colours, ways of fitting, finish
// over the roller, extras and what is included, and only its price counts. The customer's copy carries each section's
// and choice's `cover` so the 3D pool can draw it; the server hides the same sections when it checks a customer's choices.
// Pictures come from the makers' brochures (no photos the brochures credit to other pool companies), diagrams are ours,
// and every file is free of camera and location data. Certikin is never named to the customer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {hiddenSectionIds} from '../server/quote.js';

const starters=fs.readFileSync('public/quote-starter-templates.js','utf8');
const engineSource=fs.readFileSync('public/quote-studio-engine.js','utf8');
const portal=fs.readFileSync('public/quote-customer-portal.js','utf8');
const workspace=fs.readFileSync('public/quote-studio-workspace.js','utf8');
const DIR='public/assets/quote-library/covers/';

const sctx={};vm.createContext(sctx);vm.runInContext(starters,sctx);
const list=JSON.parse(JSON.stringify(sctx.PoolShedQuoteStarters.list())),byId=id=>list.find(t=>t.id===id);
const cover=byId('QTPL-STARTER-POOL-COVER'),build=byId('QTPL-STARTER-POOL-BUILD');
assert.ok(cover&&cover.builtIn,'the Automatic pool cover starter exists');
assert.equal(cover.name,'Automatic pool cover');assert.equal(cover.projectType,'Pool Cover');
assert.deepEqual(list.map(t=>t.id),['QTPL-STARTER-POOL-BUILD','QTPL-STARTER-BAG-LINER','QTPL-STARTER-SITE-LINER','QTPL-STARTER-LINER-CHOICE','QTPL-STARTER-POOL-COVER'],'every earlier starter is kept, in order');

// Ids are unique within each starter.
for(const t of list){const ids=[];t.sections.forEach(s=>{ids.push(s.id);s.options.forEach(o=>ids.push(o.id))});assert.equal(new Set(ids).size,ids.length,t.id+' ids are unique')}

// The cover choice drives everything else.
const type=cover.sections[0];
assert.equal(type.cover,'type');assert.equal(type.rule,'single');
assert.deepEqual(type.options.map(o=>[o.title,o.tier,o.cover]),[['Coverstar automatic safety cover','cover-safety','safety'],['Roldeck automatic slatted cover','cover-slatted','slatted']]);
assert.deepEqual(type.options.map(o=>o.supplierSnapshot),['Coverstar','Roldeck'],'staff see who to order from');
const parts=cover.sections.slice(1);
assert.ok(parts.every(s=>/^cover-(safety|slatted)( lid-deck)?$/.test(s.when)),'every other cover section shows only with its cover');
const of=(part,when)=>cover.sections.find(s=>s.cover===part&&s.when===when);
assert.equal(of('colour','cover-safety').options.length,10,'ten Coverstar fabric colours');
assert.equal(of('colour','cover-slatted').options.length,13,'thirteen Roldeck slat colours');
assert.equal(of('fit','cover-safety').options.length,4);assert.equal(of('fit','cover-slatted').options.length,6);
assert.equal(of('lid','cover-safety').options.length,4);assert.equal(of('deck','cover-safety lid-deck').options.length,8,'eight decking colours, only with a decking lid');
assert.equal(of('panel','cover-slatted').options.length,4);
for(const s of cover.sections)if(s.rule==='single')assert.equal(s.options.filter(o=>o.selected).length,1,s.title+' starts with one choice');
assert.ok(cover.sections.filter(s=>s.cover==='colour').every(s=>s.options.every(o=>/^(fabric|slat|clear|solar):#[0-9a-f]{6}(:(pc|pvc|pvcx))?$/.test(o.cover))),'every colour says how to draw it');
assert.ok(cover.sections.filter(s=>s.cover==='fit').every(s=>s.options.every(o=>/^fit:[a-z-]+$/.test(o.cover))));
assert.ok(of('panel','cover-slatted').options.every(o=>/^panel:#[0-9a-f]{6}$/.test(o.cover)));
assert.ok(cover.sections.filter(s=>s.cover==='included').every(s=>s.rule==='locked'&&s.priceMode==='included'),'what is included costs nothing extra');
// The slatted cover is never sold as a safety cover; the safety option is offered.
assert.ok(/not a safety cover/.test(JSON.stringify(cover.pages))&&of('extras','cover-slatted').options.some(o=>o.cover==='extra:straps'));
assert.ok(cover.pages.map(p=>p.type).join(' ').startsWith('welcome letter gallery text text options timeline text faqs documents terms investment acceptance'));

// The pool build swaps its generic cover for the real ones, keeping a simple floating cover as the first choice.
const bt=build.sections.find(s=>s.cover==='type');
assert.deepEqual(bt.options.map(o=>o.tier),['cover-manual','cover-safety','cover-slatted']);assert.equal(bt.options[0].selected,true);
assert.equal(build.sections.filter(s=>s.cover).length,12);
assert.ok(build.sections.some(s=>s.title==='Lighting')&&build.sections.some(s=>s.title==='Heating'),'the pool build keeps its other sections');

// Pictures: every one exists, nothing unused, no camera or location data, and none of the credited photos.
const used=new Set();JSON.stringify(list).replace(/\/assets\/quote-library\/covers\/([a-z0-9-]+\.(jpg|svg))/g,(m,f)=>used.add(f));
const files=fs.readdirSync(DIR);
assert.deepEqual([...used].filter(f=>!files.includes(f)),[],'every picture used exists');
assert.deepEqual(files.filter(f=>!used.has(f)),[],'no unused pictures');
for(const f of files){const b=fs.readFileSync(DIR+f);assert.ok(b.length<260000,f+' is small');
  if(f.endsWith('.jpg')){assert.equal(b.indexOf(Buffer.from('Exif')),-1,f+' has no camera data');assert.equal(b.indexOf(Buffer.from('http://ns.adobe.com/xap')),-1,f+' has no XMP');assert.equal(b.indexOf(Buffer.from('Photoshop 3.0')),-1,f+' has no Photoshop block')}
  else{const s=b.toString();assert.ok(!/<script|<text|href=|xlink/i.test(s),f+' is a plain drawing')}}

// Nothing in the customer's words names Certikin or Fluidra.
assert.ok(!/certikin|fluidra/i.test(JSON.stringify(list,(k,v)=>/^supplier/.test(k)?undefined:v)),'Certikin is never named outside the staff-only ordering fields');

// The customer's copy keeps `cover`, and staff-only ordering fields stay out of it.
const data={customers:[{id:'C1',name:'Sample Client'}],products:[],quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},PoolShedQuoteStarters:sctx.PoolShedQuoteStarters,
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>true,__POOL_SHED_CURRENT_USER__:()=>({id:'U1',name:'Sample user'}),__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token'};
vm.createContext(ctx);vm.runInContext(engineSource,ctx);const E=ctx.PoolShedQuoteStudio;
const q=E.fromTemplate('QTPL-STARTER-POOL-COVER',{customerId:'C1',projectName:'Sample cover',workflow:'project'});
const qt=q.sections.find(s=>s.cover==='type');qt.options.forEach(o=>o.unitPrice=o.cover==='safety'?9000:7000);
q.sections.find(s=>s.cover==='fit'&&s.when==='cover-slatted').options.forEach(o=>o.unitPrice=o.cover==='fit:floor'?2000:0);
E.touch(q);
assert.equal(E.totals(q).net,9000,'with a Coverstar, only its price counts');
qt.options.forEach(o=>o.selected=o.cover==='slatted');E.touch(q);assert.equal(E.totals(q).net,7000,'with a Roldeck, only its price counts');
const snap=JSON.parse(JSON.stringify(E.customerSnapshot(q)));
assert.ok(snap.sections.every((s,i)=>s.cover===q.sections[i].cover),'sections keep cover');
assert.equal(snap.sections[1].options[0].cover,'fabric:#34445c','choices keep cover');
assert.ok(!/supplierSnapshot|supplierSkuSnapshot|Ultra Guard III fabric –|PVC50 White/.test(JSON.stringify(snap)),'ordering fields stay off the customer copy');

// The server hides the same sections: decking colours only with a Coverstar and a decking lid.
const pick=(sec,title)=>sec.options.find(o=>o.title.startsWith(title)).id;
const lid=snap.sections.find(s=>s.cover==='lid'),deck=snap.sections.find(s=>s.cover==='deck'),slat=snap.sections.find(s=>s.cover==='colour'&&s.when==='cover-slatted');
const st=(...p)=>({selections:Object.fromEntries(p)});
let h=hiddenSectionIds(snap,st([qt.id,[pick(qt,'Coverstar')]],[lid.id,[pick(lid,'Aluminium')]]));
assert.ok(h.has(deck.id)&&h.has(slat.id)&&!h.has(lid.id));
h=hiddenSectionIds(snap,st([qt.id,[pick(qt,'Coverstar')]],[lid.id,[pick(lid,'Composite')]]));assert.ok(!h.has(deck.id),'decking colours show with a decking lid');
h=hiddenSectionIds(snap,st([qt.id,[pick(qt,'Roldeck')]],[lid.id,[pick(lid,'Composite')]]));assert.ok(h.has(deck.id)&&h.has(lid.id)&&!h.has(slat.id),'a Roldeck hides every Coverstar section');

// The customer page draws the cover and points out choices that don't go together; staff can use the cover choice in "Show this section".
for(const k of ['function coverWrap(','function coverPreview(','function coverFaces(','function coverHints(','data-cover-state','(section.cover?coverWrap:linerWrap)(section,'])assert.ok(portal.includes(k),'portal has '+k);
for(const k of ['not a safety cover on its own','Easy Cover comes with white, grey or cream','suits pools up to 12 x 6 m','need a rectangular pool','white housings rather than a pit lid'])assert.ok(portal.includes(k),'hint: '+k);
assert.ok(workspace.includes("x.cover==='type'")&&workspace.includes('Only with the choices set by the template'));
console.log('PASS v1.171 pool covers: starter, pictures, pricing, customer copy and server rules');
