/* Pool Shed v1.145 · Quote looks: the gradient backgrounds and short clips that a quote's choice groups and choice cards
   can carry. Shared by the brochure editor (swatches, clip field) and the customer's proposal page (rendering), so both
   always agree on what each name means. Only names from this list ever reach a page; nothing typed is used as CSS. */
(function(global){'use strict';
// ink: the text colour that reads on the gradient ('dark' text on light gradients, 'light' text on deep ones)
const GRADIENTS=[
 {key:'aurora',label:'Aurora',ink:'dark',css:'radial-gradient(120% 90% at 0% 0%, rgba(20,163,181,.30), transparent 58%), radial-gradient(110% 90% at 100% 10%, rgba(37,99,235,.24), transparent 60%), radial-gradient(120% 100% at 60% 110%, rgba(124,92,230,.18), transparent 60%), #F3F6FA'},
 {key:'wash',label:'Soft wash',ink:'dark',css:'linear-gradient(135deg, #E3F5F7 0%, #EEF2FB 55%, #F6F4FD 100%)'},
 {key:'pool',label:'Pool blue',ink:'dark',css:'linear-gradient(160deg, #E6FAFB 0%, #C4EEF3 50%, #A9D8F5 100%)'},
 {key:'sunset',label:'Sunset',ink:'dark',css:'linear-gradient(135deg, #FDE7D2 0%, #F9CFD8 55%, #DCD5FB 100%)'},
 {key:'lagoon',label:'Lagoon',ink:'light',css:'linear-gradient(135deg, #0E7C86 0%, #0F5F86 50%, #1D4ED8 100%)'},
 {key:'midnight',label:'Midnight',ink:'light',css:'linear-gradient(160deg, #0F1B24 0%, #0B3A4A 55%, #1E3A8A 100%)'},
 {key:'brand',label:'Brand colour',ink:'light',css:''}
];
const BY_KEY=Object.assign(Object.create(null),Object.fromEntries(GRADIENTS.map(g=>[g.key,g])));
function hex(v){return /^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):''}
// '' = not set (use the default above it); 'none' = plain; otherwise a preset name
function gradientKey(v){const k=String(v||'').trim();return k==='none'||BY_KEY[k]?k:''}
function gradient(v,brand){const k=gradientKey(v);if(!k||k==='none')return null;const g=BY_KEY[k],b=hex(brand)||'#0F1B24';
 return {key:k,label:g.label,ink:g.ink,css:k==='brand'?'linear-gradient(135deg, '+b+' 0%, color-mix(in srgb, '+b+' 55%, #2563EB) 100%)':g.css}}
// the look that applies: the card's own, else its group's, else the quote's default
function resolve(own,group,theme){for(const v of [own,group,theme]){const k=gradientKey(v);if(k)return k}return 'none'}

const CLIP_TYPES={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
const CLIP_MAX_BYTES=20971520, CLIP_MAX_SECONDS=30;
// A clip is either an uploaded file (a quote-media reference, or the signed address it becomes on the page)
// or a YouTube / Vimeo link. Anything else is ignored.
function clip(v){const raw=String(v||'').trim();if(!raw)return null;
 if(/^quote-media:[0-9a-f-]{36}$/i.test(raw))return {kind:'upload',ref:raw};
 let u;try{u=new URL(raw)}catch(_){return null}if(u.protocol!=='https:'&&u.protocol!=='http:')return null;
 const host=u.hostname.replace(/^www\.|^m\./,'').toLowerCase(),id11=s=>/^[A-Za-z0-9_-]{11}$/.test(s||'')?s:'';
 let yt='';if(host==='youtu.be')yt=id11(u.pathname.slice(1).split('/')[0]);
 else if(host==='youtube.com'||host==='youtube-nocookie.com'){yt=u.pathname==='/watch'?id11(u.searchParams.get('v')):id11((u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)||[])[1])}
 if(yt)return {kind:'youtube',id:yt,embed:'https://www.youtube-nocookie.com/embed/'+yt+'?autoplay=1&rel=0&playsinline=1',thumb:'https://i.ytimg.com/vi/'+yt+'/hqdefault.jpg'};
 if(host==='vimeo.com'||host==='player.vimeo.com'){const m=u.pathname.match(/^\/(?:video\/)?(\d{5,12})(?:\/([0-9a-f]{6,20}))?/i);if(m){const h=m[2]||(/^[0-9a-f]{6,20}$/i.test(u.searchParams.get('h')||'')?u.searchParams.get('h'):'');return {kind:'vimeo',id:m[1],embed:'https://player.vimeo.com/video/'+m[1]+'?autoplay=1&dnt=1'+(h?'&h='+h:''),thumb:''}}}
 // a signed address for an uploaded clip, on the customer's page
 if(u.protocol==='https:'&&/\/object\/sign\/quote-media\//.test(u.pathname)&&/\.(mp4|webm|mov)$/i.test(u.pathname))return {kind:'upload',src:u.href};
 return null}
function clipFileProblem(file){if(!file)return 'Choose a clip first.';if(!CLIP_TYPES[String(file.type||'').toLowerCase()])return 'Clips must be MP4, WebM or MOV video files.';if(!(file.size>0))return 'That clip is empty.';if(file.size>CLIP_MAX_BYTES)return 'Clips can be up to 20 MB. Trim it to under 30 seconds or lower the quality, then try again.';return ''}
global.PoolShedQuoteLooks=Object.freeze({GRADIENTS:GRADIENTS.map(g=>Object.freeze({...g})),gradientKey,gradient,resolve,clip,clipFileProblem,CLIP_TYPES:Object.freeze({...CLIP_TYPES}),CLIP_MAX_BYTES,CLIP_MAX_SECONDS});
})(typeof window!=='undefined'?window:globalThis);
