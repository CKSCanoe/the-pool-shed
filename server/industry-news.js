// Pool Shed v1.138 UK pool industry news (server). Reads a few free public feeds once a day, keeps the stories about
// pools, spas and leisure, and stores headline, source, date, topic and link (database/042). Never the article itself.
// Routed from api/workspace-health.js (?industry-news=…) so the function count stays the same. Runs:
//   • from the existing daily 7am cron (after the van report reminders), and
//   • when a signed-in member of staff presses Refresh (or opens their hub and the news is over 12 hours old);
//     the server then reads the feeds at most once every 30 minutes.
// No keys, no accounts, nothing paid.
import {db} from './accounting.js';
import {staff} from './supplier-portal.js';
import {STAFF_ROLES} from './auth.js';
import {appOriginAllowed} from './origin-policy.js';
const send=(res,status,value)=>res.status(status).json(value);
const W=()=>process.env.FINANCE_WORKSPACE_ID||'pool-bros-main';
const MAX_AGE_DAYS=60, MIN_GAP_MS=30*60*1000;

// trade: every story counts; the rest only when the headline is about pools, spas or leisure water
export const FEEDS=[
  {name:'Pool & Spa Scene',url:'https://www.poolandspascene.com/feed/',trade:true},
  {name:'Leisure Opportunities',url:'https://www.leisureopportunities.co.uk/rss'},
  {name:'GOV.UK',url:'https://www.gov.uk/search/news-and-communications.atom?keywords=swimming%20pool&order=updated-newest',topic:'Regulation'},
  {name:'GOV.UK',url:'https://www.gov.uk/search/news-and-communications.atom?keywords=legionella&order=updated-newest',topic:'Regulation'},
  {name:'News search',url:'https://www.bing.com/news/search?q=%22swimming+pool%22+UK&format=rss&setlang=en-gb&cc=GB'},
  {name:'News search',url:'https://www.bing.com/news/search?q=%22leisure+centre%22+pool&format=rss&setlang=en-gb&cc=GB'},
  {name:'News search',url:'https://www.bing.com/news/search?q=%22hot+tub%22+OR+%22swim+spa%22+UK&format=rss&setlang=en-gb&cc=GB'}
];
export const RELEVANT=/\b(pools?|swim(ming|mers?|s)?|spas?|lidos?|aquatic|hot ?tubs?|swim ?spas?|leisure (centre|center)s?|water ?parks?|saunas?|hydrotherapy|splash|legionella|PWTAG|SPATA|SPATEX|BSPF)\b/i;
const NOT_NEWS=/^(job opportunity|jobs?:|vacancy|win |competition|sponsored|advert)|is now available to view online/i;
// first match wins; the trade feed's own categories count too
export const TOPICS=[
  ['Events & trade',/\b(SPATEX|SPATA|BSPF|BISHTA|trade show|exhibition|expo|awards?|conference|seminar|show)\b/i],
  ['Regulation',/\b(regulat\w*|legislat\w*|law|HSE|legionella|PWTAG|standards?|BS ?EN|British Standard|government|council tax|VAT|energy (price|bill|cost)s?|policy|consultation|ban)\b/i],
  ['Commercial',/\b(commercial|leisure (centre|center)|lido|council|hotel|school|aquatic cent\w*|water ?park|public pool|operator|refurb\w*|reopen\w*|closure|closes?)\b/i],
  ['Residential & hot tubs',/\b(residential|hot ?tubs?|swim ?spas?|garden|home|domestic|homeowners?|backyard)\b/i],
  ['Products & water care',/\b(chemicals?|filters?|filtration|pumps?|heat pumps?|water (treatment|care|quality|testing)|chlorine|UV|covers?|launch\w*|products?|dosing|robot\w*|cleaners?)\b/i]
];

const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',pound:'£',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…'};
export function decode(s){
  return String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,'')
    .replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi,(m,n)=>ENT[n.toLowerCase()]??m).replace(/\s+/g,' ').trim();
}
const tag=(x,name)=>{const m=x.match(new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+name+'>','i'));return m?decode(m[1]):'';};
// "NEW HEAT PUMP RANGE LAUNCHED" → "New heat pump range launched" (only when the whole headline is in capitals)
export function tidyTitle(t){t=decode(t);const letters=t.replace(/[^A-Za-z]/g,'');if(letters.length>6&&letters===letters.toUpperCase()){t=t.toLowerCase().replace(/^./,c=>c.toUpperCase()).replace(/\b(uk|spata|spatex|bspf|bishta|pwtag|hse|uv|vat|bs|en)\b/g,w=>w.toUpperCase());}return t.slice(0,300);}
export function realLink(href){
  href=decode(href);
  try{const u=new URL(href);if(/(^|\.)bing\.com$/i.test(u.hostname)&&u.searchParams.get('url'))return u.searchParams.get('url');return u.href;}catch(_){return '';}
}
function when(s){
  s=decode(s).replace(/HH:(\d\d):ss/,'12:$1:00');let d=new Date(s);
  if(isNaN(d)){const m=s.match(/(\d{1,2}) (\w{3}) (\d{4})/);if(m)d=new Date(m[1]+' '+m[2]+' '+m[3]+' 12:00 UTC');}
  return isNaN(d)?null:d;
}
// the headline decides first; the trade feed's own categories only when the headline says nothing
export function topicFor(title,cats,fallback){for(const text of [title,(cats||[]).join(' ')])for(const [name,re] of TOPICS)if(re.test(text))return name;return fallback||'Business';}

// RSS <item> and Atom <entry>; returns [{url,title,source,topic,published_at}]
export function parseFeed(xml,feed,now=Date.now()){
  const out=[],blocks=String(xml||'').match(/<(item|entry)\b[\s\S]*?<\/\1>/gi)||[];
  for(const b of blocks){
    const title=tidyTitle(tag(b,'title'));
    let link=tag(b,'link');if(!link){const m=b.match(/<link[^>]*href=["']([^"']+)["']/i);link=m?m[1]:'';}
    const url=realLink(link),d=when(tag(b,'pubDate')||tag(b,'published')||tag(b,'updated')||tag(b,'dc:date'));
    if(!title||!/^https?:\/\//i.test(url)||NOT_NEWS.test(title))continue;
    if(!feed.trade&&!RELEVANT.test(title))continue;
    if(d&&now-d.getTime()>MAX_AGE_DAYS*864e5)continue;
    if(d&&d.getTime()-now>2*864e5)continue;
    const cats=(b.match(/<category[^>]*>([\s\S]*?)<\/category>/gi)||[]).map(c=>decode(c.replace(/<\/?category[^>]*>/gi,'')));
    let source=feed.name;if(feed.name==='News search'){const s=tag(b,'News:Source')||tag(b,'source');source=s||(()=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch(_){return 'News';}})();}
    out.push({url,title,source:source.slice(0,80),topic:feed.topic&&!/hot ?tub|swim ?spa/i.test(title)?feed.topic:topicFor(title,cats),published_at:d?d.toISOString():null});
  }
  return out;
}
// the same story from two places: keep the first (feeds are listed trade press first)
export function dedupe(items){const seenUrl=new Set(),seenTitle=new Set(),key=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(' ').slice(0,10).join(' ');
  return items.filter(i=>{const u=i.url.replace(/[?#].*$/,'').replace(/\/$/,'').toLowerCase(),k=key(i.title);if(seenUrl.has(u)||seenTitle.has(k))return false;seenUrl.add(u);seenTitle.add(k);return true;});}

export async function collect({fetchImpl=fetch,feeds=FEEDS,now=Date.now()}={}){
  const items=[],failed=[];
  await Promise.all(feeds.map(async(f,i)=>{
    try{const r=await fetchImpl(f.url,{headers:{'User-Agent':'PoolShed-News/1.0 (+news reader)','Accept':'application/rss+xml, application/atom+xml, application/xml, text/xml'},signal:AbortSignal.timeout(15000)});
      if(!r.ok)throw Error('HTTP '+r.status);items.push(...parseFeed(await r.text(),f,now).map(x=>Object.assign(x,{_order:i})));}
    catch(e){failed.push({feed:f.name,error:String(e.message||e).slice(0,120)});}
  }));
  items.sort((a,b)=>a._order-b._order);
  return {items:dedupe(items).map(({_order,...x})=>x),failed};
}
export async function run({database=db,w=W(),fetchImpl=fetch}={}){
  const {items,failed}=await collect({fetchImpl});
  const r=await database('rpc/ps_news_store',{method:'POST',body:{w,items,failed}});
  return {found:items.length,added:r&&r.added||0,failed};
}

export default async function industryNews(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  try{
    if(req.method!=='POST')return send(res,405,{error:'POST required'});
    if(!appOriginAllowed(req,process.env))return send(res,403,{error:'Invalid origin'});
    await staff(req,STAFF_ROLES,'Only signed-in staff can refresh the news');
    const last=await db('rpc/ps_news_last_run',{method:'POST',body:{w:W()}});
    if(last&&Date.now()-new Date(last).getTime()<MIN_GAP_MS)return send(res,200,{skipped:'fresh',ran_at:last});
    return send(res,200,await run());
  }catch(error){return send(res,error.statusCode||500,{error:error.message||'News refresh failed'});}
}
