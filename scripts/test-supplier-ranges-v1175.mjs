// v1.175 Real equipment from Certikin, Golden Coast and Lighthouse Pools in the New pool build: water care and energy
// upgrades, a heater choice for each way of heating (heat pump, electric, gas), real lights, automation, swim jet and
// cleaners. Catalogue items link to the Product Hub by supplier code when a quote is made; supplier names stay with staff;
// no prices are shipped. Sample data and invented numbers only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {hiddenSectionIds} from '../server/quote.js';

const read=f=>fs.readFileSync(f,'utf8');
const sctx={};vm.createContext(sctx);vm.runInContext(read('public/quote-starter-templates.js'),sctx);
const S=sctx.PoolShedQuoteStarters,t=S.list().find(x=>x.id==='QTPL-STARTER-POOL-BUILD');
const sec=title=>t.sections.find(s=>s.title===title);

// --- The template
const heating=sec('Heating'),hp=sec('Your heat pump'),el=sec('Your electric heater'),gas=sec('Your gas heating'),wc=sec('Water care and energy upgrades');
assert.ok(heating&&hp&&el&&gas&&wc,'the new groups are there');
assert.deepEqual([...heating.options.map(o=>o.tier||'')],['heat-pump','heat-electric','heat-gas',''],'each way of heating opens its own heater choice');
assert.equal(heating.priceMode,'full','a typed price on the heating choice is shown and charged, never hidden as "Included"');assert.equal(heating.pricedBelow,true,'the price sits on the heater chosen');
assert.equal(hp.when,'heat-pump');assert.equal(el.when,'heat-electric');assert.equal(gas.when,'heat-gas');
assert.equal(hp.options.length,8,'eight heat pumps');
assert.deepEqual([...new Set(hp.options.map(o=>o.supplierSnapshot))],['Certikin','Golden Coast','Lighthouse Pools'],'from all three suppliers');
assert.ok(hp.options.every(o=>/heat pump/i.test(o.title)&&o.compare&&o.compare.split('\n').length>=3&&o.models),'each heat pump compares and lists its sizes');
assert.equal(hp.options.filter(o=>o.selected).length,1);
const certikin=t.sections.flatMap(s=>s.options).filter(o=>o.supplierSnapshot==='Certikin');
assert.ok(certikin.length>=9&&certikin.every(o=>o.catalogueSku),'every Certikin choice names its catalogue code');
assert.ok(t.sections.flatMap(s=>s.options).filter(o=>o.supplierSnapshot&&o.supplierSnapshot!=='Certikin').every(o=>!o.catalogueSku),'items not in the catalogue are not linked');
assert.ok(wc.options.length>=8&&wc.rule==='multi');
for(const want of ['HeatForm Velocity swim jet','Wybot S2 cordless robotic cleaner','Dolphin Liberty 400 cordless robotic cleaner'])assert.ok(sec('Extras').options.some(o=>o.title===want),want);
assert.ok(sec('Lighting').options.some(o=>/^PAL TREO/.test(o.title))&&sec('Control and automation').options.some(o=>/^Bayrol Pool Manager/.test(o.title)));
assert.ok(t.sections.flatMap(s=>s.options).every(o=>o.unitPrice===0),'no prices are shipped');
const customerText=JSON.stringify([t.pages,t.sections.map(s=>[s.title,s.intro,s.options.map(o=>[o.title,o.subtitle,o.description,o.benefits,o.compare,o.badge])])]);
assert.ok(!/certikin|golden coast|lighthouse|fluidra/i.test(customerText),'suppliers are never named to the customer');
assert.ok(!/£\s?\d/.test(JSON.stringify(t)),'no prices anywhere');

// The 3D pool reads the right things from the new titles, and nothing new is drawn as lights.
const pctx={};vm.createContext(pctx);vm.runInContext(read('public/quote-pool-sketch.js'),pctx);const P=pctx.PoolShedPoolSketch;
const pickOf=title=>{const r=P.interpret([title]).picked;return Object.values(r).map(x=>x.key).join(',')};
hp.options.forEach(o=>assert.equal(pickOf(o.title),'heat-pump',o.title+' draws a heat pump'));
assert.equal(pickOf('Electric heater'),'');assert.equal(pickOf(gas.options[0].title),'heat-boiler');
['Wybot S2 cordless robotic cleaner','Dolphin Liberty 400 cordless robotic cleaner'].forEach(x=>assert.equal(pickOf(x),'cleaner'));
assert.equal(pickOf('HeatForm Velocity swim jet'),'swim-jet');assert.equal(pickOf('Bayrol Pool Manager automation'),'automation');
[...wc.options,...hp.options,...el.options,...gas.options,...sec('Control and automation').options].forEach(o=>assert.ok(!/lights/.test(pickOf(o.title)),o.title+' is not drawn as lights'));

// --- The engine links catalogue items when a quote is made
const products=[
  {id:'P-HP',sku:'PB-CERT-IPRO16A',supplierSku:'IPRO16A',supplier:'Certikin',name:'Sample inverter heat pump',rrp:4000,cost:2500},
  {id:'P-HP-OTHER',sku:'X-IPRO16A',supplierSku:'IPRO16A',supplier:'Another Supplier',name:'Same code elsewhere',rrp:1,cost:1},
  {id:'P-UV',sku:'PB-CERT-HR-55-UK',supplierSku:'HR-55-UK',supplier:'Certikin',name:'Sample UV',rrp:900,cost:500},
  {id:'P-LED',sku:'PB-CERT-IG0502WPR',supplierSku:'IG0502WPR',supplier:'Certikin',name:'Sample light',rrp:300,cost:150},
  {id:'P-OLD',sku:'PB-CERT-ACS16',supplierSku:'ACS16',supplier:'Certikin',name:'Deleted',rrp:10,cost:5,deleted:true}];
const data={customers:[{id:'C1',name:'Sample Client'}],users:[{id:'U1',name:'Sample Seller'}],products,quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},PoolShedQuoteStarters:S,
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>true,__POOL_SHED_CURRENT_USER__:()=>({id:'U1',name:'Sample Seller'}),__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token'};
vm.createContext(ctx);vm.runInContext(read('public/quote-studio-engine.js'),ctx);const E=ctx.PoolShedQuoteStudio;
const q=E.fromTemplate('QTPL-STARTER-POOL-BUILD',{customerId:'C1',projectName:'Sample pool',workflow:'project'});
const qs=title=>q.sections.find(s=>s.title===title),ipac=qs('Your heat pump').options.find(o=>o.catalogueSku==='IPRO16A');
assert.equal(ipac.productId,'P-HP','linked by supplier code, preferring the named supplier');
assert.equal(ipac.unitPrice,4000);assert.equal(ipac.costSnapshot,2500);assert.equal(ipac.skuSnapshot,'PB-CERT-IPRO16A');assert.equal(ipac.kind,'product');
assert.equal(ipac.title,'I-PAC PRO inverter heat pump','the customer still sees the template wording');
const led=qs('Lighting').options.find(o=>o.catalogueSku==='IG0502WPR');assert.equal(led.productId,'P-LED');assert.equal(led.qty,2,'two lights');
assert.equal(qs('Water care and energy upgrades').options.find(o=>o.catalogueSku==='ACS16').productId,'','a deleted item is not linked');
assert.equal(qs('Your heat pump').options.find(o=>/Fairland X20/.test(o.title)).productId,'','items not in the catalogue stay as they are');
assert.equal(q.audit.find(a=>a.action==='quote_created_from_template').detail.linked,3,'the audit records how many were linked');
const before=E.fromTemplate('QTPL-STARTER-POOL-BUILD',{customerId:'C1',projectName:'Linked once',workflow:'project'});assert.equal(E.linkCatalogue(before),0,'linking twice changes nothing');

// Operational lines carry the real item, so the sales order and purchase order do too.
const lines=E.operationalLines(q).filter(l=>l.productId==='P-HP');
assert.equal(lines.length,1);assert.equal(lines[0].supplier,'Certikin');assert.equal(lines[0].supplierSku,'IPRO16A');assert.equal(lines[0].unitCost,2500);

// The size reminder, with the pool's water
q.poolLayout.length=10;q.poolLayout.width=4;q.poolLayout.shallowDepth=1;q.poolLayout.deepDepth=2;q.poolLayout.shape='rectangle';
assert.equal(E.poolVolume(q),60);
const w=E.validate(q).warnings.filter(x=>/choose the right/.test(x));
assert.ok(!E.validate(q).warnings.some(x=>/^Heating: .*has no price yet/.test(x)),'the heating choice is not flagged for having no price of its own');
assert.ok(w.some(x=>/^Your heat pump: choose the right I-PAC PRO inverter heat pump for this pool \(about 60 m³ of water\).*IPRO10A/.test(x)),'heat pump size reminder');
assert.ok(!w.some(x=>/Pahlen|Elecro|gas boiler/i.test(x)),'hidden heater choices give no reminder');
qs('Heating').options.forEach(o=>o.selected=o.tier==='heat-electric');
const w2=E.validate(q).warnings.filter(x=>/choose the right/.test(x));
assert.ok(w2.some(x=>/^Your electric heater: choose the right Elecro/.test(x))&&!w2.some(x=>/I-PAC PRO/.test(x)),'only the chosen way of heating is checked');

// The customer copy carries none of the staff fields, and the server hides the same heater groups.
const snap=JSON.parse(JSON.stringify(E.customerSnapshot(q)));
assert.ok(!/catalogueSku|"models"|IPRO10A|supplierSnapshot|Golden Coast|Lighthouse/.test(JSON.stringify(snap)),'staff fields stay off the customer copy');
const sh=title=>snap.sections.find(s=>s.title===title),pick=(s,title)=>s.options.find(o=>o.title.startsWith(title)).id,st=(...p)=>({selections:Object.fromEntries(p)});
assert.equal(sh('Heating').pricedBelow,true,'the heating choice says its price is below');assert.equal(sh('Lighting').pricedBelow,false);
const portal=read('public/quote-customer-portal.js');
assert.match(portal,/function belowLabel\(section,o\)\{return section\.liner==='type'\|\|o\.tier\?'Priced below':'No charge'\}/,'Heat pump, Electric and Gas say "Priced below"; No heating says "No charge"');
assert.match(portal,/function pricedBelow\(section,o\)\{return \(section\.liner==='type'\|\|!!section\.pricedBelow\)&&!\(o&&Number\(o\.unitPrice\)>0\)\}/,'a heating choice given its own price shows it, so what is charged is listed');
assert.match(portal,/function optionPrice\(section,o\)\{if\(pricedBelow\(section,o\)\)return '';/);
let h=hiddenSectionIds(snap,st([sh('Heating').id,[pick(sh('Heating'),'Heat pump')]]));
assert.ok(!h.has(sh('Your heat pump').id)&&h.has(sh('Your electric heater').id)&&h.has(sh('Your gas heating').id));
h=hiddenSectionIds(snap,st([sh('Heating').id,[pick(sh('Heating'),'No heating')]]));
assert.ok(h.has(sh('Your heat pump').id)&&h.has(sh('Your electric heater').id)&&h.has(sh('Your gas heating').id),'no heating hides every heater');

// Nothing here is committed that should not be: no prices, no customer data.
assert.ok(!/£\s?\d/.test(read('public/quote-starter-templates.js')));
console.log('PASS v1.175 supplier ranges: '+hp.options.length+' heat pumps, '+wc.options.length+' water care and energy upgrades, '+certikin.length+' catalogue-linked choices, suppliers kept with staff');
