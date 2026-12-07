import {db,eq} from '../server/accounting.js';
import {appOriginAllowed} from '../server/origin-policy.js';
import {activeAdmin,syncStaffMemberships} from '../server/auth.js';
import auditDeviceRecovery from '../server/audit-device-recovery.js';
import {runFleetReminders,resendEmail} from '../server/fleet-reminders.js';
import supplierPortal from '../server/supplier-portal.js';
import marketPrices from '../server/market-prices.js';
import industryNews,{run as runIndustryNews} from '../server/industry-news.js';
import tenders,{run as runTenders} from '../server/tenders.js';

const send=(res,status,value)=>res.status(status).json(value);
const WORKSPACE_ID='pool-bros-main';
const REQUIRED_ARRAYS=['jobs','salesOrders','purchaseOrders','customers','products','suppliers','stock','receiptEvents','putawayTransfers'];
const arr=value=>Array.isArray(value)?value:[];

function counts(data){
  data=data&&typeof data==='object'?data:{};
  return {
    projects:arr(data.jobs).length||arr(data.projects).length,
    salesOrders:arr(data.salesOrders).length,
    purchaseOrders:arr(data.purchaseOrders).length,
    customers:arr(data.customers).length,
    products:arr(data.products).length,
    suppliers:arr(data.suppliers).length,
    stockRows:arr(data.stock).length,
    receipts:arr(data.receiptEvents).length,
    putawayTransfers:arr(data.putawayTransfers).length
  };
}

async function authenticatedAdmin(req){
  const {user,profile}=await activeAdmin(req,{denied:'Admin access is required for the shared workspace audit',notConfigured:'Shared workspace backend is not configured'});
  return {user,profile};
}

async function repairMemberships(){
  return syncStaffMemberships(WORKSPACE_ID);
}

async function status(){
  const [profiles,members,snapshots,revisions]=await Promise.all([
    db('user_profiles?select=id,email,full_name,role,active&order=email.asc'),
    db('ps_workspace_members?workspace_id=eq.'+eq(WORKSPACE_ID)+'&select=user_id,role'),
    db('workspace_snapshots?workspace_id=eq.'+eq(WORKSPACE_ID)+'&select=data,updated_at,updated_by&limit=1'),
    db('ps_workspace_revisions?workspace_id=eq.'+eq(WORKSPACE_ID)+'&select=id,updated_at,updated_by&order=updated_at.desc&limit=25')
  ]);
  const memberMap=new Map(members.map(member=>[String(member.user_id),member.role]));
  const team=profiles.map(profile=>({
    name:profile.full_name||profile.email||'User',
    email:profile.email||'',
    role:profile.role,
    active:profile.active===true,
    workspaceRole:memberMap.get(String(profile.id))||'',
    connected:profile.active===true?memberMap.has(String(profile.id)):false
  }));
  const activeTeam=team.filter(user=>user.active);
  const snapshot=snapshots[0]||null;
  const snapshotData=snapshot&&snapshot.data&&typeof snapshot.data==='object'?snapshot.data:null;
  const missingArrays=snapshotData?REQUIRED_ARRAYS.filter(key=>!Array.isArray(snapshotData[key])):REQUIRED_ARRAYS.slice();
  return {
    ok:true,
    workspaceId:WORKSPACE_ID,
    master:{
      exists:!!snapshotData,
      updatedAt:snapshot?.updated_at||null,
      updatedBy:snapshot?.updated_by||null,
      counts:counts(snapshotData||{}),
      requiredArraysOk:missingArrays.length===0,
      missingArrays
    },
    team:{
      active:activeTeam.length,
      connected:activeTeam.filter(user=>user.connected).length,
      allActiveConnected:activeTeam.length>0&&activeTeam.every(user=>user.connected),
      users:team
    },
    revisions:{
      recentCount:revisions.length,
      latest:revisions[0]?.updated_at||null
    }
  };
}

export default async function handler(req,res){
  // v1.53: daily monthly-van-report reminders (Vercel cron). Needs CRON_SECRET; sends only if 'fleet_email_reminders' is on.
  if(req.method==='GET'&&new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.get('fleet-reminders')==='1'){
    res.setHeader('Cache-Control','no-store');
    if(!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)return send(res,401,{error:'Unauthorised'});
    // v1.138: the same daily run also reads the UK pool industry news; one failing never stops the other
    // v1.139: and checks the public tender services, side by side so the run stays well inside the time limit
    const [news,tenderCheck]=await Promise.all([runIndustryNews().catch(error=>({error:error.message||'News failed'})),runTenders().catch(error=>({error:error.message||'Tender check failed'}))]);
    try{return send(res,200,Object.assign(await runFleetReminders({db,send:resendEmail,w:process.env.FINANCE_WORKSPACE_ID||'pool-bros-main'}),{news,tenders:tenderCheck}));}
    catch(error){return send(res,500,{error:error.message||'Van report reminders failed',news,tenders:tenderCheck});}
  }
  if(req.method==='GET'&&new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.get('device-recovery')==='1')return auditDeviceRecovery(req,res);
  // v1.109: supplier portal (links, supplier view and replies) shares this function so the function count stays the same
  if(new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.has('supplier-portal'))return supplierPortal(req,res);
  // v1.111: Google Merchant Center market prices, same function
  if(new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.has('market-prices'))return marketPrices(req,res);
  // v1.138: UK pool industry news refresh (signed-in staff; at most every 30 minutes), same function
  if(new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.has('industry-news'))return industryNews(req,res);
  // v1.139: public tenders check (signed-in staff; at most every 30 minutes), same function
  if(new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.has('tenders'))return tenders(req,res);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  try{
    if(req.method!=='POST')return send(res,405,{error:'POST required'});
    if(!appOriginAllowed(req,process.env))return send(res,403,{error:'Invalid origin'});
    await authenticatedAdmin(req);
    const url=new URL(req.url,process.env.APP_ORIGIN||'http://localhost');
    const action=String(url.searchParams.get('action')||'status');
    if(action==='repair-members')await repairMemberships();
    else if(action!=='status')return send(res,400,{error:'Unknown workspace health action'});
    return send(res,200,await status());
  }catch(error){
    return send(res,error.statusCode||500,{error:error.message||'Shared workspace audit failed'});
  }
}
