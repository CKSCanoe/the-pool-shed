// Pool Shed v1.111 market prices (server). Reads Google Merchant Center's free price reports for the products Pool Bros
// lists on Google: the benchmark price (what other retailers charge for the same item, by GTIN) and, where Google has
// one, its suggested price. Routed from api/workspace-health.js (?market-prices=…) so the function count stays the same.
// Credentials live only in Vercel: GOOGLE_MERCHANT_ACCOUNT_ID and GOOGLE_MERCHANT_SERVICE_ACCOUNT (the service
// account's JSON key, as JSON or base64). Nothing is written anywhere by this file; the app keeps the results.
import {createSign} from 'node:crypto';
import {staff} from './supplier-portal.js';
import {appOriginAllowed} from './origin-policy.js';
const send=(res,status,value)=>res.status(status).json(value);
const fail=(code,msg)=>Object.assign(Error(msg),{statusCode:code});
const ROLES=new Set(['Admin','Management','Manager','Sales','Purchasing','Accounts']);
const API='https://merchantapi.googleapis.com/reports/v1/accounts/';
const SCOPE='https://www.googleapis.com/auth/content';
const MAX_PAGES=20;

export function credentials(env=process.env){
  const account=String(env.GOOGLE_MERCHANT_ACCOUNT_ID||'').trim();let raw=String(env.GOOGLE_MERCHANT_SERVICE_ACCOUNT||'').trim();
  if(!account||!raw)return null;
  if(!raw.startsWith('{'))try{raw=Buffer.from(raw,'base64').toString('utf8');}catch(_){return null;}
  try{const k=JSON.parse(raw);return k.client_email&&k.private_key?{account,email:k.client_email,key:k.private_key}:null;}catch(_){return null;}
}
const b64=v=>Buffer.from(typeof v==='string'?v:JSON.stringify(v)).toString('base64url');
async function accessToken(c){
  const now=Math.floor(Date.now()/1000),head=b64({alg:'RS256',typ:'JWT'}),claim=b64({iss:c.email,scope:SCOPE,aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
  const sig=createSign('RSA-SHA256').update(head+'.'+claim).sign(c.key).toString('base64url');
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+claim+'.'+sig})});
  const j=await r.json().catch(()=>({}));if(!r.ok||!j.access_token)throw fail(502,'Google did not accept the Merchant Center key ('+(j.error||r.status)+'). Check the service account key in Vercel.');
  return j.access_token;
}
async function search(c,token,query,{optional=false}={}){
  const out=[];let pageToken='';
  for(let i=0;i<MAX_PAGES;i++){
    const r=await fetch(API+encodeURIComponent(c.account)+'/reports:search',{method:'POST',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(pageToken?{query,pageSize:1000,pageToken}:{query,pageSize:1000})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok){if(optional)return out;const m=String((j.error&&j.error.message)||r.status);throw fail(r.status===403?403:502,r.status===403?'Merchant Center refused access: add the service account as a user with reporting access ('+m+').':'Merchant Center report failed: '+m);}
    (j.results||[]).forEach(x=>out.push(x));if(!j.nextPageToken)break;pageToken=j.nextPageToken;
  }
  return out;
}
// Google prices are {amountMicros:"12340000",currencyCode:"GBP"}
export function money(p){if(!p||p.amountMicros==null)return null;const v=Number(p.amountMicros)/1e6;return isFinite(v)?{v:Math.round(v*100)/100,c:String(p.currencyCode||'')}:null;}
// one row per Google listing: benchmark (price competitiveness), barcodes (product view), suggestion (price insights)
export function combine(comp,products,insights){
  const rows=new Map(),row=(id,o)=>{const r=rows.get(id)||{id,offerId:'',title:'',brand:'',gtin:[],price:null,benchmark:null,suggested:null,effectiveness:'',country:''};rows.set(id,Object.assign(r,o));return r;};
  comp.forEach(x=>{const v=x.priceCompetitivenessProductView;if(!v||!v.id)return;row(v.id,{offerId:v.offerId||'',title:v.title||'',brand:v.brand||'',price:money(v.price),benchmark:money(v.benchmarkPrice),country:v.reportCountryCode||''});});
  products.forEach(x=>{const v=x.productView;if(!v||!v.id)return;const r=rows.get(v.id);if(r){r.gtin=(v.gtin||[]).map(String);if(!r.offerId)r.offerId=v.offerId||'';}else row(v.id,{offerId:v.offerId||'',title:v.title||'',gtin:(v.gtin||[]).map(String),price:money(v.price)});});
  insights.forEach(x=>{const v=x.priceInsightsProductView;if(!v||!v.id)return;const r=rows.get(v.id);if(r){r.suggested=money(v.suggestedPrice);r.effectiveness=v.effectiveness||'';}});
  return [...rows.values()];
}
export default async function marketPrices(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const action=String(new URL(req.url,process.env.APP_ORIGIN||'http://localhost').searchParams.get('market-prices')||'');
  try{
    if(req.method==='POST'&&!appOriginAllowed(req,process.env))return send(res,403,{error:'Invalid origin'});
    await staff(req,ROLES,'Your role cannot read market prices');
    const c=credentials();
    if(action==='status')return send(res,200,{connected:!!c,account:c?'…'+c.account.slice(-4):''});
    if(action==='refresh'){ if(req.method!=='POST')return send(res,405,{error:'POST required'});
      if(!c)throw fail(503,'Google Merchant Center is not connected yet.');
      const token=await accessToken(c);
      const comp=await search(c,token,'SELECT id, offer_id, title, brand, price, benchmark_price, report_country_code FROM price_competitiveness_product_view');
      const products=await search(c,token,'SELECT id, offer_id, gtin, price FROM product_view');
      const insights=await search(c,token,'SELECT id, offer_id, suggested_price, effectiveness FROM price_insights_product_view',{optional:true});
      return send(res,200,{at:new Date().toISOString(),rows:combine(comp,products,insights)}); }
    return send(res,404,{error:'Unknown action'});
  }catch(error){const code=error.statusCode||500;return send(res,code,{error:code===500?'Something went wrong. Please try again.':error.message});}
}
