// v1.178 Standard terms: a full contract fits in Quote Studio settings (up to 100,000 characters, was 20,000), new quotes
// get all of it, and the customer page shows long terms as a document with clause headings. Invented sample text only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const read=f=>fs.readFileSync(f,'utf8');

// A long invented contract: numbered clauses with sub-clauses, an appendix with parts, about 60,000 characters.
function sampleTerms(){const out=['Sample Company – Sample Conditions','Version 1.0','','These sample conditions are invented for testing.',''];let n=1;
  while(out.join('\n').length<60000){out.push(n+'. Sample Heading Number '+n);for(let i=1;i<=6;i++)out.push(n+'.'+i+' The sample party shall do sample thing '+i+' within 14 days of the sample date, and the other party shall not.');out.push('(a) A sample list item;','(b) Another sample list item.','');n++}
  out.push('APPENDIX – SAMPLE PERIODS','Part A - Sample Part','1. Sample item: 2 years.','Exclusions','(a) Sample exclusion.');return {text:out.join('\n'),clauses:n-1}}
const {text:LONG,clauses}=sampleTerms();
assert.ok(LONG.length>50000&&LONG.length<100000,'sample is contract-sized ('+LONG.length+')');

// --- Settings keep the whole contract (the save handler used to cut it at 20,000)
const ws=read('public/quote-studio-workspace.js');
assert.ok(ws.includes("standardTerms:String(v.standardTerms||'').slice(0,100000)"),'settings keep up to 100,000 characters');
assert.ok(!ws.includes("standardTerms:String(v.standardTerms||'').slice(0,20000)"),'the old 20,000 cap is gone');

// --- New quotes get every character
const sctx={};vm.createContext(sctx);vm.runInContext(read('public/quote-starter-templates.js'),sctx);
const data={customers:[{id:'C1',name:'Sample Client'}],users:[{id:'U1',name:'Sample Seller'}],products:[],quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},PoolShedQuoteStarters:sctx.PoolShedQuoteStarters,
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>true,__POOL_SHED_CURRENT_USER__:()=>({id:'U1',name:'Sample Seller'}),__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token'};
vm.createContext(ctx);vm.runInContext(read('public/quote-studio-engine.js'),ctx);const E=ctx.PoolShedQuoteStudio;
E.settings().standardTerms=LONG;
const vals={customerId:'C1',projectName:'Sample pool',workflow:'project'};
for(const id of ['QTPL-STARTER-POOL-BUILD','QTPL-STARTER-BAG-LINER','QTPL-STARTER-POOL-COVER']){const qt=E.fromTemplate(id,vals);assert.equal(qt.pages.find(p=>p.type==='terms').settings.body,LONG.trim(),id+' gets the whole contract');assert.ok(!E.validate(qt).warnings.some(x=>/^Terms:/.test(x)))}
const merged=E.fromTemplates(['QTPL-STARTER-BAG-LINER','QTPL-STARTER-POOL-COVER'],vals);
assert.equal(merged.pages.filter(p=>p.type==='terms').length,1,'a merged quote has one terms page');assert.equal(merged.pages.find(p=>p.type==='terms').settings.body,LONG.trim());

// --- Customer page: headings for clauses, appendix, parts and exclusions; all text kept and escaped
const portal=read('public/quote-customer-portal.js');
assert.ok(portal.includes("+head+(editMode?paras(k('body'),s.body):termsBody(s.body))+"),'staff editing keep plain text; customers get the document view');
const escSrc=portal.match(/const esc=v=>[^\n]*?;\n/)[0],headSrc=portal.match(/const TERMS_HEADING=[^\n]*\n/)[0],fnSrc=portal.match(/function termsBody\(text\)\{[^\n]*\n/)[0];
const pctx={};vm.createContext(pctx);vm.runInContext(escSrc+headSrc+fnSrc+'globalThis.termsBody=termsBody;',pctx);
const html=pctx.termsBody(LONG);
const heads=[...html.matchAll(/<h3>(.*?)<\/h3>/g)].map(m=>m[1]);
assert.equal(heads.length,clauses+3,'every clause heading, the appendix, its part and Exclusions become headings');
assert.equal(heads[0],'1. Sample Heading Number 1');assert.ok(heads.includes('APPENDIX – SAMPLE PERIODS'));assert.ok(heads.includes('Part A - Sample Part'));assert.ok(heads.includes('Exclusions'));
assert.ok(!heads.some(h=>/^\d+\.\d+/.test(h)||/2 years\.$/.test(h)),'sub-clauses and appendix items stay as text');
const unesc=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
const shown=unesc(html.replace(/<\/?(div|p|h3)[^>]*>/g,'\n')).split('\n').filter(l=>l.trim());
assert.deepEqual(shown,LONG.split('\n').filter(l=>l.trim()).map(l=>l),'every line is shown, in order, with nothing added');
const nasty=pctx.termsBody('1. Heading <b>bold</b>\nA line with <script>alert(1)</script> & "quotes"');
assert.ok(!/<script>|<b>/.test(nasty)&&nasty.includes('&lt;script&gt;'),'text is escaped');
assert.equal(pctx.termsBody(''),'<div class="pc-rich pc-terms-body"></div>');
// The placeholder rule from v1.177 still hides an unwritten page.
assert.ok(portal.includes("if(pg.type==='terms'){if((!String(s.body||'').trim()||/^\\s*Add your terms here/i.test(String(s.body||'')))&&!editMode)return '';"));

// --- Portal CSS for the document view: tokens only, text at least 12px
const pcss=read('public/quote-customer-portal.css'),tail=pcss.slice(pcss.indexOf('/* v1.178'));
assert.ok(tail.includes('.pc-terms-body h3')&&tail.includes('.pc-terms-body p'));
assert.ok(!/#[0-9a-f]{3,8}\b/i.test(tail),'no hex colours');
for(const m of tail.matchAll(/font-size:\s*(\d+)px/g))assert.ok(Number(m[1])>=12,'text at least 12px');

console.log('PASS v1.178 standard terms: a '+LONG.length.toLocaleString('en-GB')+'-character contract is kept whole, reaches new and merged quotes, and reads as a document with '+heads.length+' headings');
