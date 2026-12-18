// v1.173 Supplier price lists: an Excel price matrix read in the browser, matched to the catalogue by the supplier's
// code, applied (cost = RRP less the discount for the item's letter) and undone; discount letters; per-m² products
// priced on quotes from the pool with the supplier's rounding; the check on draft purchase orders. The workbook here
// is made up in the same layout as the supplier's matrix: invented codes and prices, never a real price list.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const read=f=>fs.readFileSync(f,'utf8');
import {sampleMatrix} from './sample-price-matrix.mjs';
const book=sampleMatrix();

// ---- The app: data, engine, quote engine.
const data={products:[],supplierProducts:[],quotes:[],quoteTemplates:[],quoteSettings:{},customers:[{id:'C1',name:'Sample Client'}],users:[{id:'U1',name:'Sample Buyer'}],salesOrders:[],purchaseOrders:[],jobs:[],stock:[],allocations:[],movements:[]};
const mk=(code,name,cost,rrp,extra={})=>{const p=Object.assign({id:'P-'+code,sku:'PB-CERT-'+code,supplierSku:code,name,supplier:'Certikin',cost,rrp,trade:0,unit:'Each'},extra);data.products.push(p);data.supplierProducts.push({id:'SP-'+code,productId:p.id,supplier:'Certikin',supplierSku:code,cost});return p};
mk('QAFC1','Per m¬2 Sample bubble 400',4,10);           // same prices, broken m² in the name
mk('QAFC2','Per m¬2 Sample bubble 500',7,18);           // cost and RRP go up
mk('QATX6','Per m¬2 Sample foam 12mm',13.6,34);         // RRP would go DOWN and the name disagrees
mk('QARL1','Sample reel',250,500);                      // up to date
mk('LXXABABH30','30 thou liner - per m¬2',19,48);       // liner style by code
mk('WDMG','Per m¬2 - Maple Cover - Rectangular',8,20);  // winter, already right
data.products.push({id:'P-OTHER',sku:'CPC-1',supplierSku:'QARL2',name:'Another supplier’s item',supplier:'CPC',cost:1,rrp:2});
let user={id:'U1',name:'Sample Buyer',role:'Admin'},saves=0;
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,Uint8Array,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>{saves++;return true},__POOL_SHED_CURRENT_USER__:()=>user,__POOL_SHED_WORKSPACE_ID__:()=>'sample',__POOL_SHED_AUTH_TOKEN__:async()=>'t'};
vm.createContext(ctx);
for(const f of ['public/xlsx-reader.js','public/price-list-engine.js','public/quote-studio-engine.js'])vm.runInContext(read(f),ctx);
const X=ctx.PoolShedXlsx,PL=ctx.PoolShedPriceLists,E=ctx.PoolShedQuoteStudio,J=v=>JSON.parse(JSON.stringify(v));

// ---- Reading
const wb=await X.read(book);
assert.deepEqual(J(wb.sheets.map(s=>s.name)),['Acct, Info.','Covers, Rollers, Accessories','Liners','Winter','Walu Saftey Covers']);
assert.deepEqual(J(wb.sheets[1].cells.W13),{v:108,f:'W10*$H$12'},'values and formula text');
await assert.rejects(X.read(Buffer.from('not a zip at all, just text padding padding padding')),/not an Excel/);
const parsed=PL.parseWorkbook(wb,{fileName:'sample.xlsx'});
assert.equal(parsed.supplier,'Certikin');assert.equal(parsed.title,'Certikin price list 2026');
assert.deepEqual(J(parsed.categories),{D:40,N:60,P:50,T:60});
const by=k=>parsed.items.find(i=>i.key===k||i.code===k);
assert.equal(parsed.items.length,6+2+2+2,'6 coded, 2 liner styles, 2 winter covers, 2 size-table items');
assert.deepEqual([by('QAFC2').unit,by('QAFC2').sizing,by('QAFC2').cost,by('QAFC2').rrp],['m2','plan',8,20],'per m² from the ready-made sizes; cost = RRP less 60%');
assert.deepEqual([by('QARL1').unit,by('QARL1').cost,by('QARL1').note],['each',250,'Includes straps']);
assert.equal(by('QAACC').cost,60,'letter D, 40% off');assert.equal(by('QARL1').section,'SAMPLE ROLLERS');
assert.deepEqual(J(by('LXXABABH30')),Object.assign(J(by('LXXABABH30')),{code:'LXXABABH30',name:'Bag liner: Plain (30 thou), per m²',category:'T',discount:60,rrp:50,cost:20,unit:'m2',sizing:'plan',surcharge:{under:15,add:150}}));
assert.equal(by('LMOABABH30').rrp,60);assert.match(by('LXXABABH30').note,/Endless/);
assert.deepEqual([by('WDMG').sizing,by('WDMG').cost,by('WDXG').rrp],['overlap',8,25],'winter covers are 1 ft larger all round');
const star=parsed.items.find(i=>/Starlight/.test(i.name));assert.equal(star.sizing,'table');assert.equal(star.discount,50);
assert.deepEqual(J(star.sizes),[{label:'18 x 9 ft',l:18,w:9,m2:20},{label:'20 x 10 ft',l:20,w:10,m2:24}],'size table areas from the sheet');
assert.equal(parsed.items.find(i=>/Ladder/.test(i.name)).unit,'each');
const sizeIssue=parsed.issues.find(i=>i.type==='size-table');assert.equal(sizeIssue.code,'QAFC2');assert.match(sizeIssue.message,/24 x 12 ft shows £108\.00 but 27 m² at £8\.00 is £216\.00/);
assert.equal(parsed.issues.filter(i=>i.type==='size-table').length,1,'only the wrong row');
assert.ok(parsed.issues.some(i=>i.type==='info'&&/roman-end/.test(i.message)));
assert.equal(parsed.issues.filter(i=>i.type==='no-code').length,2,'the two size-table items have no code on the sheet');

// ---- Comparing with the catalogue
const list=PL.addList(parsed);assert.equal(list.status,'Draft');assert.equal(J(data.priceLists).length,1);
const rows=PL.compare(list),row=c=>rows.find(r=>r.item.code===c);
assert.equal(row('QAFC1').status,'update','same prices; the name and sizing need updating');assert.ok(row('QAFC1').flags.includes('name')&&row('QAFC1').flags.includes('sizing'));
assert.equal(row('QAFC2').status,'changed');assert.deepEqual(J(row('QAFC2').flags.filter(f=>/up/.test(f))),['rrp-up','cost-up']);assert.equal(row('QAFC2').tick,true);
assert.ok(row('QATX6').flags.includes('rrp-down'));assert.equal(row('QATX6').tick,false,'a lower RRP is never applied without a look');assert.equal(row('QATX6').change,-11.76);
assert.ok(row('QATX6').flags.includes('name-differs'));assert.match(row('QATX6').nameNote,/Named 12mm here; the price list says 6mm/);
assert.equal(row('QARL2').status,'new','another supplier’s product with the same code is not matched');
assert.equal(row('LXXABABH30').status,'changed');assert.equal(row('WDMG').status,'update');
assert.equal(rows.find(r=>/Starlight/.test(r.item.name)).status,'new-no-code');
const sum=J(PL.summary(rows));assert.equal(sum.check,1);assert.equal(sum.total,12);

// ---- Applying, with the new items added
const before=J(data.products.find(p=>p.id==='P-QATX6'));
const res=J(PL.apply(list.id,{addNew:true,keys:rows.filter(r=>r.tick||!r.product).map(r=>r.item.key)}));
assert.deepEqual(res,{updated:5,added:6},"QAFC1, QAFC2, the reel (linked to the list), the liner and the winter cover");
const P=id=>data.products.find(p=>p.id===id),O=id=>data.supplierProducts.find(o=>o.productId===id&&o.supplier==='Certikin');
assert.deepEqual([P('P-QAFC2').cost,P('P-QAFC2').rrp,O('P-QAFC2').cost],[8,20,8],'product cost and RRP, and the supplier price');
assert.deepEqual([P('P-QAFC2').pricedPer,P('P-QAFC2').sizing,P('P-QAFC2').unit,P('P-QAFC2').priceCategory],['m2','plan','m²','N']);
assert.equal(P('P-QAFC1').name,'Per m² Sample bubble 400','the broken m² is fixed');
assert.deepEqual(J(P('P-QATX6')),before,'unticked: untouched');
assert.deepEqual(J(P('P-LXXABABH30').priceSurcharge),{under:15,add:150});
const added=data.products.filter(p=>p.priceListId===list.id&&!/^P-(QA|LX|WD)/.test(p.id));
assert.equal(added.length,6);const reel2=added.find(p=>p.supplierSku==='QARL2');
assert.deepEqual([reel2.sku,reel2.supplier,reel2.cost,reel2.rrp,reel2.category],['PB-CERT-QARL2','Certikin',300,600,'SAMPLE ROLLERS']);
assert.ok(O(reel2.id),'new products get a supplier price too');assert.equal(new Set(data.products.map(p=>p.id)).size,data.products.length,'unique ids');
assert.equal(J(PL.getList(list.id)).status,'Applied');{const left=J(PL.compare(list).filter(r=>r.status!=='same'&&r.item.code!=='QATX6').map(r=>[r.item.code||r.item.name,r.status,r.flags]));assert.equal(left.length,0,'everything applied is now up to date '+JSON.stringify(left))}

// ---- A discount letter changes: every item with that letter is worked out again, Apply updates them
assert.throws(()=>PL.setDiscount(list.id,'N',120),/0 to 99/);
assert.equal(PL.setDiscount(list.id,'N',65),5,'QAFC1, QAFC2, QATX6, WDMG, WDXG');
assert.equal(list.items.find(i=>i.code==='QAFC2').cost,7);
const again=PL.compare(list);assert.equal(again.find(r=>r.item.code==='QAFC2').status,'changed');
PL.apply(list.id);assert.equal(P('P-QAFC2').cost,7);assert.equal(O('P-QAFC2').cost,7);

// ---- Sizing and quotes
assert.deepEqual(J(PL.measure(P('P-QAFC2'),{length:6.1,width:3.05})),{m2:19,how:'19 m²'},'6.1 x 3.05 = 18.6 m², rounded up');
assert.equal(PL.measure(P('P-QAFC2'),{length:5,width:4}).m2,20,'exactly 20 stays 20');
assert.equal(PL.measure(P('P-WDMG'),{length:6.1,width:3.05}).m2,25,'winter: (6.71 x 3.66) = 24.5, rounded up');
const starP=added.find(p=>/Starlight/.test(p.name));
assert.deepEqual(J(PL.measure(starP,{length:5.4,width:2.7})),{m2:20,how:'18 x 9 ft cover, 20 m²',size:'18 x 9 ft'});
assert.equal(PL.measure(starP,{length:5.6,width:2.7}).m2,24,'the next size up');
assert.match(PL.measure(starP,{length:9,width:5}).why,/bigger than the maker’s standard sizes/);
assert.match(PL.measure(P('P-QAFC2'),{}).why,/length and width/);
const small=J(PL.quoteLine(P('P-LXXABABH30'),{length:4,width:3}));
assert.deepEqual([small.qty,small.unitPrice,small.unitCost,small.surcharge],[12,50,32.5,150],'12 m² liner: (12 x £20 + £150) / 12');assert.match(small.staff,/Under 15 m², the supplier adds £150\.00 nett/);
assert.equal(PL.quoteLine(P('P-LXXABABH30'),{length:6,width:3}).surcharge,0);

const q=E.createQuote({customerId:'C1',projectName:'Sample cover',workflow:'project'});q.poolLayout.length=6.1;q.poolLayout.width=3.05;
const opt=E.optionFromProduct(P('P-QAFC2'));assert.equal(opt.priceBy,'list','per-m² products price from the list');
q.sections[0].options=[Object.assign(opt,{selected:true})];E.touch(q);
assert.deepEqual([opt.qty,opt.unitPrice,opt.costSnapshot],[19,20,7],'19 m² at the RRP, cost from the list');
assert.equal(J(E.totals(q)).net,380);
assert.equal(J(E.customerSnapshot(q)).sections[0].options[0].sizedFor,'Priced for your pool: 19 m²');
opt.priceRate=24;E.touch(q);assert.deepEqual([opt.qty,opt.unitPrice],[19,24],'a sell rate of your own per m²');
const lines=J(E.operationalLines?E.operationalLines(q):[]);if(lines.length)assert.deepEqual([lines[0].qty,lines[0].unitCost,lines[0].supplierSku,lines[0].supplier],[19,7,'QAFC2','Certikin'],'the order counts m² at cost, with the supplier code');
q.poolLayout.length=0;E.touch(q);assert.ok(E.validate(q).warnings.some(w=>/Add the pool’s length and width/.test(w)));assert.equal(opt.qty,19,'kept as last worked out');
const lq=E.createQuote({customerId:'C1',projectName:'Small liner',workflow:'project'});lq.poolLayout.length=4;lq.poolLayout.width=3;
const lo=E.optionFromProduct(P('P-LXXABABH30'));lq.sections[0].options=[Object.assign(lo,{selected:true})];E.touch(lq);
assert.ok(E.validate(lq).warnings.some(w=>/supplier adds £150\.00 nett/.test(w)));
const accepted=E.createQuote({customerId:'C1',projectName:'Accepted',workflow:'project'});accepted.poolLayout.length=10;accepted.poolLayout.width=5;
const ao=E.optionFromProduct(P('P-QAFC2'));accepted.sections[0].options=[Object.assign(ao,{selected:true,qty:3,unitPrice:99})];accepted.acceptance={at:'2026-12-01'};accepted.status='Accepted';E.touch(accepted);
assert.deepEqual([ao.qty,ao.unitPrice],[3,99],'accepted quotes are never repriced');

// ---- Purchase orders in draft point out out-of-date costs
const po={id:'PO-QA',supplier:'Certikin',status:'Draft - Review',lines:[{productId:'P-QAFC2',qty:19,unitCost:8},{productId:'P-QARL1',qty:1,unitCost:250},{productId:'P-OTHER',qty:1,unitCost:9}]};
const chk=J(PL.poCheck(po));assert.deepEqual(chk.map(r=>[r.sku,r.was,r.now]),[['PB-CERT-QAFC2',8,7]]);
assert.equal(J(PL.poCheck(Object.assign({},po,{status:'Sent'}))).length,0,'sent orders are left alone');
assert.equal(PL.poUseCurrent(po),1);assert.equal(po.lines[0].unitCost,7);

// ---- Undo: everything back as it was; added products in use are kept
data.salesOrders.push({id:'SO-QA',lines:[{productId:reel2.id,qty:1}]});
const u=J(PL.undo(list.id));assert.deepEqual(u,{restored:9,kept:1},"5 from the first Apply, 4 from the second (the letter-N items ticked)");
assert.deepEqual([P('P-QAFC2').cost,P('P-QAFC2').rrp,O('P-QAFC2').cost,P('P-QAFC2').pricedPer,P('P-QAFC2').unit],[7,18,7,undefined,'Each'],'cost and RRP as they were before the first Apply');
assert.equal(P('P-QAFC1').name,'Per m¬2 Sample bubble 400','names too');
assert.ok(P(reel2.id),'the added product on an order is kept');assert.ok(!data.products.some(p=>/Starlight/.test(p.name)),'unused added products are removed');
assert.equal(J(PL.getList(list.id)).status,'Undone');assert.throws(()=>PL.undo(list.id),/Nothing to undo/);

// ---- Fixing names across the catalogue
assert.equal(J(PL.brokenNames()).length,5);assert.equal(PL.fixNames(),5);assert.equal(PL.brokenNames().length,0);assert.equal(P('P-WDMG').name,'Per m² - Maple Cover - Rectangular');

// ---- Screens and wiring
const page=read('public/price-lists.js'),html=read('public/index.html'),css=read('public/assets/css/system/99-price-lists.css'),be=read('public/quote-brochure-editor.js'),ws=read('public/quote-studio-workspace.js');
for(const k of ["var SECTION = 'Price Lists'",'data-pl-file','data-pl-apply','data-pl-undo','data-pl-cat','data-pl-fixnames','data-pl-po-use',"__POOL_SHED_CAN_FINANCIAL__('supplierCosts')",'Nothing has changed yet'])assert.ok(page.includes(k),'page: '+k);
const order=['xlsx-reader.js','price-list-engine.js','price-lists.js'].map(f=>html.indexOf('./'+f+'?v='));assert.ok(order.every((i,n)=>i>0&&(n===0||i>order[n-1])),'scripts load in order');
assert.ok(read('scripts/css-modules.mjs').includes('system/99-price-lists.css'));assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css),'tokens only');
for(const m of css.matchAll(/font-size:\s*(\d+)px/g))assert.ok(Number(m[1])>=12,'text at least 12px');
assert.ok(be.includes("['list','From the price list (m² for this pool)']")&&ws.includes("{value:'list',label:'From the price list (m² for this pool)'}"));
// No real price list in the repository: this test's numbers are invented and no .xlsx is committed.
assert.ok(!fs.readdirSync('public',{recursive:true}).some(f=>/\.xlsx$/i.test(String(f))));
console.log('PASS v1.173 supplier price lists: read, compare, apply, discount letters, per-m² quotes, draft PO check, undo');
