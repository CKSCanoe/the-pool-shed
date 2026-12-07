// Pool Shed v1.139 tenders (server). Reads the two official UK public contract services once a day (Contracts Finder
// and Find a Tender: free, no key, Open Government Licence) and keeps the open notices that match Pool Bros' work:
// swimming pools, leisure pools, spas, hydrotherapy, pool plant, filtration, water treatment and water hygiene.
// Routed from api/workspace-health.js (?tenders=…) so the function count stays the same. Runs with the existing daily
// 7am job, and when signed-in staff press Refresh (at most every 30 minutes). Status, owner and notes are never touched
// here: those belong to the people working the tender (database 043).
import {db} from './accounting.js';
import {staff} from './supplier-portal.js';
import {STAFF_ROLES} from './auth.js';
import {appOriginAllowed} from './origin-policy.js';
const send=(res,status,value)=>res.status(status).json(value);
const W=()=>process.env.FINANCE_WORKSPACE_ID||'pool-bros-main';
const MIN_GAP_MS=30*60*1000, MAX_PAGES=15, FIRST_RUN_DAYS=14;

// open tenders, plus early notices of work coming up (planning / market engagement), from both services
const CF=stage=>from=>'https://www.contractsfinder.service.gov.uk/Published/Notices/OCDS/Search?'+new URLSearchParams({publishedFrom:from.slice(0,10),stages:stage,limit:'100'});
const FTS=stage=>from=>'https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages?'+new URLSearchParams({updatedFrom:from.slice(0,19),stages:stage,limit:'100'});
export const SERVICES=[
  {name:'Contracts Finder',url:CF('tender')},{name:'Find a Tender',url:FTS('tender')},
  {name:'Contracts Finder',url:CF('planning')},{name:'Find a Tender',url:FTS('planning')}
];
// Phrases that mean "our kind of work". Car pools, talent pools and supplier pools are taken out first.
const NOT_OURS=/\b(car ?pools?|pool cars?|pool vehicles?|pool fleet|talent pools?|supplier pools?|resource pools?|framework pools?|pools? of (suppliers|providers|contractors|consultants|staff)|bank (staff|nurses?) pools?|pool staff|staff pools?|risk pool|insurance pool)\b/gi;
export const OURS=[
  /\bswimming\b[\w\s-]{0,30}?\bpools?\b|\bswimming\b/i,
  /\b(leisure|learner|teaching|training|hydrotherapy|therapy|plunge|spa|outdoor|indoor|school|competition|diving|lap) pools?\b/i,
  /\bpools? (plant|hall|halls|tank|tanks|cover|covers|filtration|filters?|refurb\w*|lining|liners?|water|heating|chemicals?|side|surrounds?|hoists?|tiling|pumps?|lighting|ventilation|dehumidif\w*|changing)\b/i,
  /\b(lido|lidos|hydrotherapy|aquatics?|splash ?pads?|splash parks?|saunas?|steam rooms?|jacuzzis?|hot ?tubs?|thermal suites?|health spa|spa facilit\w*|wet side|wetside)\b/i,
  /\b(water treatment|chlorin\w*|legionella|water hygiene|water quality testing|ozone treatment|uv treatment)\b/i
];
// CPV codes that are pool work whatever the wording: swimming-pool construction, water-treatment work, water filtering apparatus
export const CPV=['45212212','45232430','42912300','42912310'];

export function match(text,cpvs){
  const clean=String(text||'').replace(NOT_OURS,' ');
  for(const re of OURS){const m=clean.match(re);if(m)return m[0].replace(/\s+/g,' ').trim().toLowerCase();}
  const c=(cpvs||[]).find(x=>CPV.some(p=>String(x).startsWith(p)));
  return c?'CPV '+c:'';
}
const NUTS={UKC:'North East',UKD:'North West',UKE:'Yorkshire and the Humber',UKF:'East Midlands',UKG:'West Midlands',UKH:'East of England',UKI:'London',UKJ:'South East',UKK:'South West',UKL:'Wales',UKM:'Scotland',UKN:'Northern Ireland'};
function region(rel){
  const buyerId=rel.buyer&&rel.buyer.id,p=(rel.parties||[]).find(x=>x.id===buyerId)||(rel.parties||[]).find(x=>(x.roles||[]).includes('buyer'))||{},a=p.address||{};
  const r=String(a.region||'').toUpperCase();if(NUTS[r.slice(0,3)])return NUTS[r.slice(0,3)];
  return [a.locality,String(a.postalCode||'').split(' ')[0]].filter(Boolean).join(' ').slice(0,80);
}
function amount(v){const n=Number(v&&v.amount);return Number.isFinite(n)&&n>0?Math.round(n*100)/100:null;}
function noticeUrl(source,rel){
  if(source==='Contracts Finder'){const doc=((rel.tender||{}).documents||[]).map(d=>d.url).find(u=>/^https:\/\/www\.contractsfinder\.service\.gov\.uk\/Notice\//i.test(u||''));
    if(doc)return doc;const g=String(rel.id||'').match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);return g?'https://www.contractsfinder.service.gov.uk/Notice/'+g[0]:'';}
  return rel.id?'https://www.find-tender.service.gov.uk/Notice/'+encodeURIComponent(rel.id):'';
}
// one OCDS release → one row, or null when it is not ours, not open, or not usable
export function fromRelease(rel,source,now=Date.now()){
  const t=rel&&rel.tender||{};const title=String(t.title||'').replace(/\s+/g,' ').trim();if(!title)return null;
  const desc=String(t.description||'').replace(/\s+/g,' ').trim();
  const cpvs=[t.classification&&t.classification.id,...(t.additionalClassifications||[]).map(c=>c.id),...(t.items||[]).flatMap(i=>[i.classification&&i.classification.id,...(i.additionalClassifications||[]).map(c=>c.id)])].filter(Boolean).map(String);
  const why=match(title+' . '+desc,cpvs);if(!why)return null;
  const closes=(t.tenderPeriod&&t.tenderPeriod.endDate)||null;if(closes&&Date.parse(closes)<now)return null;
  if(t.status&&!/^(active|planned|planning)$/i.test(t.status))return null;
  const url=noticeUrl(source,rel);if(!/^https:\/\//.test(url))return null;
  const lots=(t.lots||[]).map(l=>amount(l.value)).filter(Boolean);
  const high=amount(t.value)||(lots.length?lots.reduce((a,b)=>a+b,0):null),low=amount(t.minValue)||null;
  return {source,source_id:String(rel.ocid||rel.id),url,title:title.slice(0,400),buyer:String((rel.buyer&&rel.buyer.name)||'').slice(0,200),summary:desc.slice(0,800),region:region(rel),
    value_low:low,value_high:high,published_at:t.datePublished||rel.date||null,closes_at:closes,cpv:[...new Set(cpvs)].slice(0,8).join(' '),matched:why.slice(0,120)};
}
function nextLink(d){const l=d&&d.links;if(!l)return '';if(typeof l.next==='string')return l.next;if(Array.isArray(l)){const n=l.find(x=>x.rel==='next');return n&&n.href||'';}return '';}

export async function collect({fetchImpl=fetch,since,now=Date.now(),services=SERVICES}={}){
  const from=new Date(since||now-FIRST_RUN_DAYS*864e5).toISOString(),rows=[],failed=[];let read=0;
  await Promise.all(services.map(async s=>{
    try{let url=s.url(from);
      for(let page=0;url&&page<MAX_PAGES;page++){
        const r=await fetchImpl(url,{headers:{Accept:'application/json','User-Agent':'PoolShed-Tenders/1.0'},signal:AbortSignal.timeout(20000)});
        if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();
        (d.releases||[]).forEach(rel=>{read++;const x=fromRelease(rel,s.name,now);if(x)rows.push(x);});
        const next=nextLink(d);url=next&&/^https:\/\//.test(next)?next:'';}
    }catch(e){if(!failed.some(f=>f.service===s.name))failed.push({service:s.name,error:String(e.message||e).slice(0,120)});}
  }));
  const seen=new Set();
  return {read,items:rows.filter(x=>{const k=x.source+'|'+x.source_id;if(seen.has(k))return false;seen.add(k);return true;}),failed};
}
export async function run({database=db,w=W(),fetchImpl=fetch,now=Date.now()}={}){
  const last=await database('rpc/ps_tenders_last_run',{method:'POST',body:{w}});
  // read again from a day before the last run (notices are often updated), never more than two weeks back
  const since=last?Math.max(Date.parse(last)-864e5,now-FIRST_RUN_DAYS*864e5):null;
  const {read,items,failed}=await collect({fetchImpl,since,now});
  const r=await database('rpc/ps_tenders_store',{method:'POST',body:{w,items,failed}});
  return {read,matched:items.length,added:r&&r.added||0,failed};
}

export default async function tenders(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  try{
    if(req.method!=='POST')return send(res,405,{error:'POST required'});
    if(!appOriginAllowed(req,process.env))return send(res,403,{error:'Invalid origin'});
    await staff(req,STAFF_ROLES,'Only signed-in staff can check for tenders');
    const last=await db('rpc/ps_tenders_last_run',{method:'POST',body:{w:W()}});
    if(last&&Date.now()-new Date(last).getTime()<MIN_GAP_MS)return send(res,200,{skipped:'fresh',ran_at:last});
    return send(res,200,await run());
  }catch(error){return send(res,error.statusCode||500,{error:error.message||'Tender check failed'});}
}
