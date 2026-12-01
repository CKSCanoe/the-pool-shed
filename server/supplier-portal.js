// Pool Shed v1.109 supplier portal (server). Routed from api/workspace-health.js so the function count stays the same.
// Staff (signed in, Admin / Management / Purchasing / Accounts): create a link, revoke or delete it, list links and replies,
// mark a reply applied or dismissed. Supplier (link secret in the X-Supplier-Token header, never in a URL a server
// logs): view their open POs; confirm a delivery date or leave a note. Nothing in the workspace is changed here.
import {randomBytes,createHash} from 'node:crypto';
import {db,eq} from './accounting.js';
import {supabaseServerKey} from './supabase-keys.js';
import {appOriginAllowed} from './origin-policy.js';
const W=()=>process.env.FINANCE_WORKSPACE_ID||'pool-bros-main';
const send=(res,status,value)=>res.status(status).json(value);
const hash=v=>createHash('sha256').update(String(v||'')).digest('hex');
const STAFF=new Set(['Admin','Management','Manager','Purchasing','Accounts']);
const OPEN=/^(sent|confirmed|part received|part-received|approved - sent|awaiting delivery)/i;
const fail=(code,msg)=>Object.assign(Error(msg),{statusCode:code});
// Vercel may already have read and parsed the request body (req.body); only read the stream when it has not.
export async function body(req,max=20000){
  const pre=req.body;if(pre&&typeof pre==='object'&&!Buffer.isBuffer(pre))return pre;
  if(typeof pre==='string'||Buffer.isBuffer(pre)){const t=String(pre);if(t.length>max)throw fail(413,'Request too large');return t?JSON.parse(t):{};}
  if(req.readableEnded)return {};
  let n=0,chunks=[];for await(const b of req){n+=b.length;if(n>max)throw fail(413,'Request too large');chunks.push(b);}const t=Buffer.concat(chunks).toString();return t?JSON.parse(t):{};}
export async function staff(req,roles=STAFF,denied='Only Admin, Management, Purchasing or Accounts can manage supplier links'){
  const auth=req.headers.authorization||'';if(!auth.startsWith('Bearer '))throw fail(401,'Sign in first');
  const r=await fetch(process.env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:supabaseServerKey(process.env),Authorization:auth},signal:AbortSignal.timeout(10000)});if(!r.ok)throw fail(401,'Sign in first');
  const u=await r.json(),[member]=await db('ps_workspace_members?workspace_id=eq.'+eq(W())+'&user_id=eq.'+eq(u.id));
  const [prof]=await db('user_profiles?id=eq.'+eq(u.id)+'&select=role,active,full_name');
  if(!member||!prof||prof.active===false||!roles.has(prof.role))throw fail(403,denied);
  return {id:u.id,name:prof.full_name||u.email||'Staff',role:prof.role};
}
async function snapshot(){const [row]=await db('workspace_snapshots?workspace_id=eq.'+eq(W())+'&select=pos:data->purchaseOrders,suppliers:data->suppliers,company:data->companySettings,products:data->products');if(!row)throw fail(503,'Workspace not ready');return row;}
function sameSupplier(a,b){return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();}
// what the supplier sees: their own placed POs that are not fully received. No other supplier, no costs of other lines.
export function supplierView(snap,supplier){
  const products=new Map((snap.products||[]).map(p=>[p.id,p]));
  const pos=(snap.pos||[]).filter(po=>po&&sameSupplier(po.supplier,supplier)&&OPEN.test(String(po.status||''))&&(po.lines||[]).some(l=>Number(l.qty||0)>Number(l.received||0)));
  return pos.map(po=>({id:po.id,created:String(po.created||'').slice(0,10),expected:String(po.due||'').slice(0,10),confirmed:String(po.supplierConfirmedDate||'').slice(0,10),status:po.status,
    deliverTo:po.deliveryMethod==='Drop Ship to Customer'?String(po.customerShipTo||''):'',instructions:String(po.deliveryInstructions||'').slice(0,500),
    lines:(po.lines||[]).filter(l=>Number(l.qty||0)>0).map(l=>{const p=products.get(l.productId)||{};const internal=c=>/^(PO)?CUSTOM/i.test(String(c||''));return {code:[l.supplierSku,p.supplierSku].find(c=>c&&!internal(c))||'',ourCode:p.sku&&!/^CUSTOM/i.test(p.sku)?p.sku:'',description:l.customProductName||p.name||l.description||'Item',qty:Number(l.qty||0),received:Number(l.received||0),unitCost:Number(l.unitCost||0)};})}));
}
async function linkByToken(req){
  const t=String(req.headers['x-supplier-token']||'');if(t.length<30)throw fail(404,'This link is not valid.');
  const [link]=await db('ps_supplier_links?token_hash=eq.'+eq(hash(t))+'&select=*');
  if(!link||link.status!=='live')throw fail(404,'This link is not valid or has been switched off. Ask us for a new one.');
  if(new Date(link.expires_at)<new Date())throw fail(410,'This link has expired. Ask us for a new one.');
  return link;
}
export default async function supplierPortal(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  const url=new URL(req.url,process.env.APP_ORIGIN||'http://localhost'),action=String(url.searchParams.get('supplier-portal')||'');
  try{
    if(!process.env.SUPABASE_URL||!supabaseServerKey(process.env))throw fail(503,'Supplier portal is not set up');
    // ----- supplier side -----
    if(action==='view'){ if(req.method!=='GET')return send(res,405,{error:'GET required'});
      const link=await linkByToken(req),snap=await snapshot(),s=(snap.suppliers||[]).find(x=>sameSupplier(x&&x.name,link.supplier_name))||{};
      await db('ps_supplier_links?id=eq.'+eq(link.id),{method:'PATCH',body:{last_seen_at:new Date().toISOString(),views:Number(link.views||0)+1}});
      const replies=await db('ps_supplier_replies?link_id=eq.'+eq(link.id)+'&select=po_id,kind,confirmed_date,note,created_at,applied_at&order=created_at.desc&limit=50');
      return send(res,200,{supplier:link.supplier_name,company:{name:(snap.company||{}).name||'',email:(snap.company||{}).email||'',phone:(snap.company||{}).phone||''},contact:s.contact||'',orders:supplierView(snap,link.supplier_name),replies}); }
    if(action==='reply'){ if(req.method!=='POST')return send(res,405,{error:'POST required'});
      const link=await linkByToken(req),b=await body(req),snap=await snapshot(),open=supplierView(snap,link.supplier_name),po=open.find(x=>x.id===String(b.poId||''));
      if(!po)throw fail(400,'That order is not open on this link.');
      const kind=b.kind==='confirm'?'confirm':'note',note=String(b.note||'').trim().slice(0,1000),date=String(b.date||'').slice(0,10);
      if(kind==='confirm'){const d=Date.parse(date+'T12:00:00Z'),now=Date.now();if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!isFinite(d)||d<now-30*864e5||d>now+730*864e5)throw fail(400,'Choose a delivery date.');}
      else if(!note)throw fail(400,'Write a note first.');
      const since=new Date(Date.now()-864e5).toISOString(),recent=await db('ps_supplier_replies?link_id=eq.'+eq(link.id)+'&created_at=gte.'+eq(since)+'&select=id');
      if(recent.length>=100)throw fail(429,'Too many replies today. Please contact us directly.');
      const fwd=String(req.headers['x-forwarded-for']||'').split(',')[0].trim();
      await db('ps_supplier_replies',{method:'POST',body:{link_id:link.id,workspace_id:link.workspace_id,supplier_name:link.supplier_name,po_id:po.id,kind,confirmed_date:kind==='confirm'?date:null,note:note||null,ip_hash:fwd?hash(fwd).slice(0,24):null}});
      return send(res,200,{ok:true}); }
    // ----- staff side -----
    if(req.method==='POST'&&!appOriginAllowed(req,process.env))return send(res,403,{error:'Invalid origin'});
    const u=await staff(req);
    if(action==='links'){ const sup=String(url.searchParams.get('supplier')||''); let q='ps_supplier_links?workspace_id=eq.'+eq(W())+'&select=id,supplier_name,label,status,created_at,expires_at,revoked_at,last_seen_at,views&order=created_at.desc&limit=100'; if(sup)q+='&supplier_name=eq.'+eq(sup); return send(res,200,{links:await db(q)}); }
    if(action==='create'){ if(req.method!=='POST')return send(res,405,{error:'POST required'}); const b=await body(req),sup=String(b.supplier||'').trim();
      const snap=await snapshot();if(!(snap.suppliers||[]).some(x=>sameSupplier(x&&x.name,sup)))throw fail(400,'Supplier not found.');
      const days=Math.min(365,Math.max(7,Math.floor(Number(b.days)||180))),token=randomBytes(32).toString('base64url');
      const [row]=await db('ps_supplier_links',{method:'POST',prefer:'return=representation',body:{workspace_id:W(),supplier_name:sup,token_hash:hash(token),label:String(b.label||'').slice(0,120)||null,created_by:u.id,expires_at:new Date(Date.now()+days*864e5).toISOString()}});
      return send(res,200,{id:row&&row.id,token,expires_at:row&&row.expires_at}); }
    if(action==='revoke'){ if(req.method!=='POST')return send(res,405,{error:'POST required'}); const b=await body(req);
      await db('ps_supplier_links?id=eq.'+eq(String(b.id||''))+'&workspace_id=eq.'+eq(W()),{method:'PATCH',body:{status:'revoked',revoked_by:u.id,revoked_at:new Date().toISOString()}}); return send(res,200,{ok:true}); }
    if(action==='delete'){ if(req.method!=='POST')return send(res,405,{error:'POST required'}); const b=await body(req),id=String(b.id||'');if(!id)throw fail(400,'Choose a link to delete.');
      // deleting a link also removes its replies (the database cascades); the supplier's page stops working at once
      await db('ps_supplier_links?id=eq.'+eq(id)+'&workspace_id=eq.'+eq(W()),{method:'DELETE',prefer:'return=minimal'}); return send(res,200,{ok:true}); }
    if(action==='replies'){ return send(res,200,{replies:await db('ps_supplier_replies?workspace_id=eq.'+eq(W())+'&applied_at=is.null&dismissed=eq.false&select=id,supplier_name,po_id,kind,confirmed_date,note,created_at&order=created_at.asc&limit=200')}); }
    if(action==='applied'){ if(req.method!=='POST')return send(res,405,{error:'POST required'}); const b=await body(req),patch=b.dismiss?{dismissed:true}:{applied_by:u.id,applied_at:new Date().toISOString()};
      await db('ps_supplier_replies?id=eq.'+eq(String(b.id||''))+'&workspace_id=eq.'+eq(W()),{method:'PATCH',body:patch}); return send(res,200,{ok:true}); }
    return send(res,404,{error:'Unknown action'});
  }catch(error){
    // a missing table answers 404 from the database API: the 036 update has not been applied yet
    const missing=!error.statusCode&&/Database operation failed \(404\)/.test(String(error.message)),code=error.statusCode||(missing?503:500);
    return send(res,code,{error:missing?'Supplier portal is not set up yet (the database update has not been applied).':code===500?'Something went wrong. Please try again.':error.message});
  }
}
