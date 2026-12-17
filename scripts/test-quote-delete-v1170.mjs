// v1.170 Delete a quote made by mistake: drafts and sent quotes can be deleted (a sent quote's customer link is switched
// off on the server first), accepted or converted quotes can't; deleted quotes wait 30 days in Deleted quotes, where they
// can be restored or deleted for good; quote numbers are never reused; other pages never see a deleted quote.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const engineSource=fs.readFileSync('public/quote-studio-engine.js','utf8');
const workspace=fs.readFileSync('public/quote-studio-workspace.js','utf8');
const api=fs.readFileSync('api/quote.js','utf8');
const css=fs.readFileSync('public/assets/css/system/59-quote-studio.css','utf8');
const roles=fs.readFileSync('database/019-role-visibility.sql','utf8');

const data={customers:[{id:'C1',name:'Sample Client'}],products:[],quotes:[],quoteTemplates:[],quoteSettings:{},jobs:[],salesOrders:[],purchaseOrders:[],stock:[],allocations:[],movements:[]};
let saves=0,calls=[],reply={ok:true,status:200,body:{ok:true,withdrawn:1,links:1}};
const ctx={console,crypto:webcrypto,TextEncoder,TextDecoder,Date,Math,Intl,URLSearchParams,navigator:{onLine:true},sessionStorage:{setItem(){},getItem(){return null}},
  __POOL_SHED_GET_DATA__:()=>data,__POOL_SHED_SAVE_APP_DATA__:()=>{saves++;return true},__POOL_SHED_CURRENT_USER__:()=>({id:'U1',name:'Sample user'}),__POOL_SHED_WORKSPACE_ID__:()=>'sample-workspace',__POOL_SHED_AUTH_TOKEN__:async()=>'sample-token',
  fetch:async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body||'{}')});return {ok:reply.ok,status:reply.status,json:async()=>reply.body}}};
vm.createContext(ctx);vm.runInContext(engineSource,ctx);const qs=ctx.PoolShedQuoteStudio;
for(const f of ['canDeleteQuote','deleteQuote','deletedQuotes','restoreQuote','purgeQuote'])assert.equal(typeof qs[f],'function',`engine exports ${f}`);

const make=name=>qs.createQuote({customerId:'C1',projectName:name,workflow:'quick'});
const a=make('Draft made by mistake'),b=make('Sent quote'),c=make('Accepted quote'),d=make('Converted quote');
assert.deepEqual([a.id,b.id,c.id,d.id].map(x=>+x.slice(-4)),[1,2,3,4]);

// A draft deletes without the server, with a reason, and leaves every other page.
assert.deepEqual(JSON.parse(JSON.stringify(qs.canDeleteQuote(a))),{ok:true,sent:false});
const r1=await qs.deleteQuote(a.id,'  Wrong customer  ');
assert.equal(r1.sent,false);assert.equal(calls.length,0,'a draft needs no server call');
assert(!data.quotes.some(x=>x.id===a.id),'gone from the quote list every page reads');
assert.equal(qs.listQuotes().length,3);assert.equal(qs.getQuote(a.id),null);
let bin=qs.deletedQuotes();assert.equal(bin.length,1);assert.equal(bin[0].id,a.id);assert.equal(bin[0].reason,'Wrong customer');assert.equal(bin[0].deletedBy,'Sample user');assert.equal(bin[0].customerId,'C1');
assert.equal(Date.parse(bin[0].clearsOn)-Date.parse(bin[0].deletedAt),30*864e5,'kept 30 days');
assert(data.quoteSettings.deletedQuotes[0].quote.audit.some(e=>e.action==='quote_deleted'),'deletion is in the quote history');

// Its number is not reused while it waits, nor after it is deleted for good.
const e=make('Next quote');assert.equal(+e.id.slice(-4),5,'a deleted number is not reused');
assert.equal(qs.restoreQuote(a.id).id,a.id);assert(qs.getQuote(a.id),'restored');assert(qs.getQuote(a.id).audit.some(x=>x.action==='quote_restored'));assert.equal(qs.deletedQuotes().length,0);
await qs.deleteQuote(e.id);assert.equal(qs.purgeQuote(e.id),true);assert.equal(qs.deletedQuotes().length,0);
assert.equal(data.quoteSettings.quoteNumberFloor,5);const f=make('After a purge');assert.equal(+f.id.slice(-4),6,'a number deleted for good is never reused');

// A sent quote: the customer link is switched off on the server first; restored, it comes back as a draft.
b.deliveries.push({id:'DEL-1',version:1,publicationId:'11111111-1111-4111-8111-111111111111',status:'Published · Link ready'});b.versions.push({id:'V1',number:1,status:'Published'});b.status='Sent';
assert.equal(qs.canDeleteQuote(b).sent,true);
ctx.navigator.onLine=false;await assert.rejects(qs.deleteQuote(b.id),/Connect to the internet/);assert(qs.getQuote(b.id),'offline: not deleted');ctx.navigator.onLine=true;
reply={ok:false,status:409,body:{error:'The customer has accepted this quote, so it is kept as the record and cannot be deleted.'}};
await assert.rejects(qs.deleteQuote(b.id),/accepted this quote/);assert(qs.getQuote(b.id),'server refused: not deleted');
reply={ok:true,status:200,body:{ok:true,withdrawn:1,links:1}};
const r2=await qs.deleteQuote(b.id,'Sent to the wrong person');assert.equal(r2.sent,true);assert.equal(r2.withdrawn,1);
assert.match(calls.at(-1).url,/^\/api\/quote\?action=withdraw&workspace=sample-workspace$/);assert.equal(calls.at(-1).body.quoteId,b.id);
assert.equal(qs.deletedQuotes().find(x=>x.id===b.id).linkWithdrawn,true);
const r3=qs.restoreQuote(b.id);assert.equal(r3.linkWithdrawn,true);const back=qs.getQuote(b.id);
assert.equal(back.status,'Draft');assert.equal(back.versions[0].status,'Withdrawn');assert.equal(back.deliveries[0].status,'Link withdrawn');

// A preview-only quote never went to a customer, so it needs no server call.
const p=make('Preview only');p.deliveries.push({publicationId:'preview-QV1',status:'Preview only'});assert.equal(qs.canDeleteQuote(p).sent,false);const before=calls.length;await qs.deleteQuote(p.id);assert.equal(calls.length,before);

// Accepted or converted quotes are the record.
c.acceptance={at:'2026-12-01'};c.status='Accepted';d.conversion={status:'Converted'};
assert.match(qs.canDeleteQuote(c).reason,/accepted this quote/);assert.match(qs.canDeleteQuote(d).reason,/turned into an order/);
await assert.rejects(qs.deleteQuote(c.id),/accepted/);await assert.rejects(qs.deleteQuote(d.id),/order/);
const won=make('Won');won.status='Won';assert.equal(qs.canDeleteQuote(won).ok,false);

// After 30 days a deleted quote clears itself, and its number stays retired.
await qs.deleteQuote(f.id);data.quoteSettings.deletedQuotes.find(x=>x.quote.id===f.id).deletedAt=new Date(Date.now()-31*864e5).toISOString();
assert(!qs.deletedQuotes().some(x=>x.id===f.id),'cleared after 30 days');assert.equal(data.quoteSettings.quoteNumberFloor,6);
assert.throws(()=>qs.restoreQuote(f.id),/no longer in Deleted quotes/);
const g=make('Later');assert.equal(+g.id.slice(-4),9,'numbers keep rising');

// Deleted quotes sit in the quote settings, which roles without quotes never see; the customer copy never includes them.
assert.match(roles,/'quotes','quoteSettings'/);
const snap=JSON.stringify(qs.customerSnapshot(back));assert(!snap.includes('deletedQuotes')&&!snap.includes('quoteNumberFloor'));

// Server: staff with write access only; an accepted link refuses; only live links are switched off; audited.
const w=api.slice(api.indexOf("if(action==='withdraw')"),api.indexOf("if(action==='publish')"));
assert(w.includes('identity(req,w,true)'),'write access needed');assert(w.includes('appOriginAllowed'),'same-site only');
assert(/accepted_at\|\|x\.status==='accepted'/.test(w)&&w.includes('statusCode:409'),'accepted refuses');
assert(w.includes("&status=eq.live',{method:'PATCH',body:{status:'revoked'}}"),'only live links are withdrawn');assert(w.includes("'quote_withdrawn'"));
assert(api.includes("if(p.status==='revoked')throw Object.assign(Error('This proposal link has been withdrawn')"),'customer is told it was withdrawn');

// Quote Studio: Delete in the header and on each row, the confirm dialog, and Deleted quotes with restore.
for(const t of ['deleteDialog()','qsDeleteForm','Delete quote','Why are you deleting it?','Deleted quotes','restore-quote','purge-quote','delete-quote','show-deleted','deleteButton(qt)','qs-row-actions','This quote has been sent','Its number is never used again'])assert(workspace.includes(t),`workspace has ${t}`);
for(const t of ['.qs-delete-modal','.qs-row-actions'])assert(css.includes(t),`css has ${t}`);
assert(fs.readFileSync('public/assets/css/app.css','utf8').includes('.qs-delete-modal'),'app.css rebuilt');
console.log('PASS v1.170 delete a quote: drafts and sent quotes (link switched off first), accepted kept, 30-day restore, numbers never reused');
