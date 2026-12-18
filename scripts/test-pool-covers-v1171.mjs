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
assert.deepEqual(type.options.map(o=>[o.title,o.tier,o.cover]),[['Coverstar automatic safety cover','cover-safety','safety'],['Roldeck automatic slatted cover','cover-slatted','slatted'],['Aquadeck automatic slatted cover','cover-aquadeck','slatted'],['HeatForm automatic slatted cover','cover-heatform','slatted']]); // v1.174 adds Aquadeck and HeatForm
assert.deepEqual(type.options.map(o=>o.supplierSnapshot),['Coverstar','Roldeck','Aquadeck','Lighthouse Pools'],'staff see who to order from (HeatForm comes from Lighthouse Pools)');
const parts=cover.sections.slice(1);
assert.ok(parts.every(s=>/^cover-(safety|slatted|aquadeck|heatform)( lid-deck| aq-edge| hf-wave)?$/.test(s.when)),'every other cover section shows only with its cover');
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
assert.deepEqual(bt.options.map(o=>o.tier),['cover-manual','cover-safety','cover-slatted','cover-aquadeck','cover-heatform']);assert.equal(bt.options[0].selected,true);
assert.equal(build.sections.filter(s=>s.cover).length,22,"v1.174: the cover choice and 21 groups");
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
qt.options.forEach(o=>o.selected=o.tier==='cover-slatted');E.touch(q);assert.equal(E.totals(q).net,7000,'with a Roldeck, only its price counts');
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

// ---- v1.174 Aquadeck and HeatForm (HF Tidal and Wave merged as one maker), on the same cover choice.
{
const aqType=type.options.find(o=>o.tier==='cover-aquadeck'),hfType=type.options.find(o=>o.tier==='cover-heatform');
assert.ok(aqType&&hfType&&aqType.cover==='slatted'&&hfType.cover==='slatted','both are slatted covers, so the 3D pool and the painting treat them as one');
assert.ok(/slat/i.test(aqType.title)&&/slat/i.test(hfType.title),'the painting reads them as slatted covers');
assert.equal(of('colour','cover-aquadeck').options.length,10,'ten Aquadeck colours (8 polycarbonate, 2 PVC)');
assert.equal(of('colour','cover-heatform').options.length,8,'eight HeatForm slats');
assert.deepEqual(of('fit','cover-aquadeck').options.map(o=>o.cover),['fit:aq-top','fit:aq-edge','fit:aq-corner','fit:aq-niche','fit:aq-wall','fit:aq-floor','fit:aq-lounger','fit:aq-terrace'],'eight Aquadeck fittings');
assert.deepEqual(of('fit','cover-heatform').options.map(o=>o.title),['Tidal Simple','Tidal Bench','Tidal Beach','Tidal Classic','Tidal Cave','Wave, freestanding','Wave Solar, freestanding'],'one HeatForm range: five Tidal fittings and the Wave');
assert.deepEqual(of('panel','cover-aquadeck aq-edge').options.map(o=>o.title),['Black','Silver','Umber grey'],'The Edge colours only with The Edge');
assert.deepEqual(of('panel','cover-heatform hf-wave').options.map(o=>o.title),['White','Anthracite','Light grey','Sand'],'end stand colours only with the Wave');
assert.ok(of('included','cover-aquadeck')&&of('included','cover-heatform')&&of('extras','cover-aquadeck')&&of('extras','cover-heatform'));
assert.ok(!of('extras','cover-aquadeck').options.some(o=>o.cover==='extra:straps')&&!of('extras','cover-heatform').options.some(o=>o.cover==='extra:straps'),'straps are offered for Roldeck only');
for(const k of ['cover-aquadeck','cover-heatform']){const g=cover.sections.filter(s=>s.when&&s.when.split(' ')[0]===k);assert.ok(g.every(s=>s.options.every(o=>!o.supplierSnapshot||o.supplierSnapshot===(k==='cover-aquadeck'?'Aquadeck':'Lighthouse Pools'))),k+' orders from its own supplier')}
assert.ok(/5 year warranty on the equipment and slats/.test(JSON.stringify(of('included','cover-aquadeck')))&&/3 year system warranty/.test(JSON.stringify(of('included','cover-heatform')))&&/Made in Britain/.test(JSON.stringify(of('included','cover-heatform'))),'each maker\'s own warranty');
assert.ok(/Warranty: Equipment and slats 5 years/.test(aqType.compare)&&/Made: In Britain/.test(hfType.compare)&&/13 slat colours/.test(type.options.find(o=>o.tier==='cover-slatted').compare),'each maker has its own comparison row');
assert.ok(/Aquadeck automatic slatted cover/.test(JSON.stringify(cover.pages))&&/HeatForm automatic slatted cover/.test(JSON.stringify(cover.pages)),'the brochure pages describe both');
assert.ok(!/lighthouse/i.test(JSON.stringify(list,(k,v)=>/^supplier/.test(k)?undefined:v)),'the supplier is never named to the customer');
// No cover choice's title is read as pool lights by the painting (cover groups come before Lighting in the pool build).
const lightsRe=/\blights?\b(?! ?(blue|grey|gray|green|sand|beige|stone|turquoise|teal|cream|ivory))|\bled\b/;
assert.deepEqual(build.sections.filter(s=>s.cover).flatMap(s=>s.options.map(o=>o.title)).filter(t=>lightsRe.test(t.toLowerCase())),[],'no cover title paints as pool lights');
// Showing and hiding: an Aquadeck hides every Roldeck and HeatForm section; The Edge colours need The Edge; Wave stand colours need the Wave.
const q2=E.fromTemplate('QTPL-STARTER-POOL-COVER',{customerId:'C1',projectName:'Sample slatted cover',workflow:'project'});
const t2=q2.sections.find(s=>s.cover==='type');
const shown=()=>q2.sections.filter(s=>E.sectionShown?E.sectionShown(q2,s):true).map(s=>s.cover+'@'+(s.when||''));
const sel=(s,f)=>{s.options.forEach(o=>o.selected=f(o));E.touch(q2)};
const sec=(c,w)=>q2.sections.find(s=>s.cover===c&&s.when===w);
const s2=JSON.parse(JSON.stringify(E.customerSnapshot(q2))),id=(c,w)=>s2.sections.find(s=>s.cover===c&&(s.when||'')===(w||'')).id,oid=(c,w,f)=>s2.sections.find(s=>s.cover===c&&(s.when||'')===(w||'')).options.find(f).id;
let hh=hiddenSectionIds(s2,st([t2.id,[oid('type',undefined,o=>o.tier==='cover-aquadeck')]],[id('fit','cover-aquadeck'),[oid('fit','cover-aquadeck',o=>o.cover==='fit:aq-top')]]));
assert.ok(!hh.has(id('colour','cover-aquadeck'))&&!hh.has(id('fit','cover-aquadeck'))&&hh.has(id('panel','cover-aquadeck aq-edge'))&&hh.has(id('colour','cover-slatted'))&&hh.has(id('colour','cover-heatform'))&&hh.has(id('fit','cover-heatform')),'an Aquadeck on top mount: its own sections, no Edge colours, nothing from the others');
hh=hiddenSectionIds(s2,st([t2.id,[oid('type',undefined,o=>o.tier==='cover-aquadeck')]],[id('fit','cover-aquadeck'),[oid('fit','cover-aquadeck',o=>o.cover==='fit:aq-edge')]]));
assert.ok(!hh.has(id('panel','cover-aquadeck aq-edge')),'The Edge shows its colours');
hh=hiddenSectionIds(s2,st([t2.id,[oid('type',undefined,o=>o.tier==='cover-heatform')]],[id('fit','cover-heatform'),[oid('fit','cover-heatform',o=>o.cover==='fit:tidal-bench')]]));
assert.ok(hh.has(id('panel','cover-heatform hf-wave'))&&!hh.has(id('included','cover-heatform'))&&hh.has(id('included','cover-aquadeck')),'a Tidal has no end stands');
hh=hiddenSectionIds(s2,st([t2.id,[oid('type',undefined,o=>o.tier==='cover-heatform')]],[id('fit','cover-heatform'),[oid('fit','cover-heatform',o=>o.cover==='fit:wave-solar')]]));
assert.ok(!hh.has(id('panel','cover-heatform hf-wave')),'the Wave Solar shows its end stand colours');
// Staff checks: each maker's own size limits, and the straps warning only where straps are offered.
sel(t2,o=>o.tier==='cover-heatform');sel(sec('fit','cover-heatform'),o=>o.cover==='fit:wave');q2.poolLayout.length=13;q2.poolLayout.width=6;E.touch(q2);
let w=E.validate(q2).warnings.filter(x=>!/no price yet/.test(x)).join(' | ');
assert.ok(/the freestanding Wave suits pools up to 12 x 6 m; this pool is 13 x 6 m/.test(w)&&!/without straps/.test(w)&&!/Easy Cover/.test(w),w);
sel(t2,o=>o.tier==='cover-aquadeck');sel(sec('fit','cover-aquadeck'),o=>o.cover==='fit:aq-edge');q2.poolLayout.length=16;q2.poolLayout.width=7.5;E.touch(q2);
w=E.validate(q2).warnings.filter(x=>!/no price yet/.test(x)).join(' | ');
assert.ok(/The Edge suits pools up to 15 x 6 m/.test(w)&&/Aquadeck slats suit covers up to 7 m wide/.test(w),w);
sel(sec('extras','cover-aquadeck'),o=>o.cover==='extra:edge-light');sel(sec('fit','cover-aquadeck'),o=>o.cover==='fit:aq-top');w=E.validate(q2).warnings.filter(x=>!/no price yet/.test(x)).join(' | ');
assert.ok(/lighting for The Edge is chosen without The Edge/.test(w),w);
sel(t2,o=>o.tier==='cover-slatted');E.touch(q2);w=E.validate(q2).warnings.filter(x=>!/no price yet/.test(x)).join(' | ');
assert.ok(/not a safety cover without straps/.test(w),'Roldeck still asks about straps');
// The customer page draws each fitting like the nearest one, checks each maker's limits, and gives plain safety advice where straps are not offered.
for(const k of ["'tidal-bench':'bench'","'aq-wall':'cave'","'wave-solar':'above-solar'","'aq-edge':'above'","x.draw==='above-solar'","coverOffered('straps')",'The freestanding Wave suits pools up to 12 x 6 m','The Edge suits pools up to 15 x 6 m','Aquadeck slats suit covers up to 7 m wide','Keep children and pets away from the pool when it is closed'])assert.ok(portal.includes(k),'portal: '+k);
}
console.log('PASS v1.171 pool covers (and v1.174 Aquadeck and HeatForm): starter, pictures, pricing, customer copy and server rules');
