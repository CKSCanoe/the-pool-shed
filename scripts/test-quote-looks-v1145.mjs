// v1.145: gradient backgrounds and short clips on quote choices. Checks the shared names and link reading, what the
// editor and customer page are wired to, the server's clip upload checks (storage stood in for) and the database change.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// ---- shared names and link reading
const box = {}; vm.runInNewContext(read('public/quote-looks.js'), { globalThis: box, window: box, URL });
const L = box.PoolShedQuoteLooks;
assert.ok(L && Object.isFrozen(L), 'quote looks load');
assert.deepEqual([...L.GRADIENTS].map(g => g.key).join(), ['aurora', 'wash', 'pool', 'sunset', 'lagoon', 'midnight', 'brand'].join());
assert.equal(L.gradientKey('aurora'), 'aurora');
assert.equal(L.gradientKey('none'), 'none');
assert.equal(L.gradientKey(''), '');
assert.equal(L.gradientKey('red;background:url(x)'), '', 'typed CSS is never a look');
assert.equal(L.gradientKey('__proto__'), '');
assert.equal(L.gradient('none'), null);
assert.equal(L.gradient('aurora').ink, 'dark');
assert.equal(L.gradient('midnight').ink, 'light');
assert.ok(L.gradient('brand', '#123abc').css.includes('#123abc'), 'brand colour used');
assert.ok(!L.gradient('brand', 'red;}').css.includes('red'), 'only a checked #rrggbb brand colour is used');
assert.equal(L.resolve('', '', 'wash'), 'wash', 'quote default');
assert.equal(L.resolve('', 'pool', 'wash'), 'pool', 'group beats the quote');
assert.equal(L.resolve('sunset', 'pool', 'wash'), 'sunset', 'card beats the group');
assert.equal(L.resolve('', 'none', 'wash'), 'none', 'a group can switch it off');
assert.equal(L.resolve('', '', ''), 'none');

const yt = L.clip('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10');
assert.equal(yt.kind, 'youtube'); assert.equal(yt.id, 'dQw4w9WgXcQ');
assert.ok(yt.embed.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?'), 'privacy-enhanced player');
assert.equal(L.clip('https://youtu.be/dQw4w9WgXcQ').id, 'dQw4w9WgXcQ');
assert.equal(L.clip('https://www.youtube.com/shorts/dQw4w9WgXcQ').id, 'dQw4w9WgXcQ');
assert.equal(L.clip('https://m.youtube.com/watch?v=dQw4w9WgXcQ').id, 'dQw4w9WgXcQ');
const vim = L.clip('https://vimeo.com/123456789/abcdef1234');
assert.equal(vim.kind, 'vimeo'); assert.ok(vim.embed.includes('/video/123456789?') && vim.embed.includes('h=abcdef1234'), 'unlisted Vimeo link keeps its key');
assert.equal(L.clip('https://player.vimeo.com/video/123456789').id, '123456789');
assert.equal(L.clip('javascript:alert(1)'), null);
assert.equal(L.clip('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
assert.equal(L.clip('https://www.youtube.com/watch?v=short'), null);
assert.equal(L.clip('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'), null);
assert.equal(L.clip('quote-media:0b7c2a8e-3f4d-4b1a-9c2e-1f2a3b4c5d6e').kind, 'upload');
assert.equal(L.clip('https://x.supabase.co/storage/v1/object/sign/quote-media/w/q/0b7c2a8e-3f4d-4b1a-9c2e-1f2a3b4c5d6e.mp4?token=abc').kind, 'upload', 'a signed clip address plays');
assert.equal(L.clip('https://x.supabase.co/storage/v1/object/sign/quote-media/w/q/a.jpg?token=abc'), null, 'a picture is not a clip');
assert.equal(L.clipFileProblem({ type: 'video/mp4', size: 5e6 }), '');
assert.match(L.clipFileProblem({ type: 'image/gif', size: 5e6 }), /MP4, WebM or MOV/);
assert.match(L.clipFileProblem({ type: 'video/mp4', size: 21e6 }), /20 MB/);

// ---- what the customer page receives
const eng = read('public/quote-studio-engine.js');
assert.ok(eng.includes("style:s.style,gradient:s.gradient||'',blocks:"), 'group look goes to the customer page');
assert.ok(eng.includes("brochure:o.brochure,gradient:o.gradient||'',clip:o.clip||''}"), 'card look and clip go to the customer page');

// ---- editor
const ed = read('public/quote-brochure-editor.js');
assert.ok(ed.includes("'supplierSnapshot','benefits','gradient','clip'];")||ed.includes("'supplierSnapshot','benefits','gradient','clip','priceBy'")) // v1.172 adds price-by-size and compare keys after these;
assert.ok(ed.includes("const GROUP_KEYS=['title','intro','eyebrow','rule','priceMode','layout','columns','gradient'];")||ed.includes("const GROUP_KEYS=['title','intro','eyebrow','rule','priceMode','layout','columns','gradient','leadTime','samples'];")) // v1.172 adds the delivery note and samples;
assert.ok(ed.includes("['style','brandColour','headingFont','gradient'].includes(k[1])"), 'quote-wide default');
assert.ok(ed.includes('String(value)!==L.gradientKey(value))return false'), 'only known looks are saved');
assert.ok(ed.includes("if(String(value).trim()&&!(L&&L.clip(value)))return false"), 'only YouTube, Vimeo or uploaded clips are saved');
assert.ok(ed.includes("gradientPicker(qt,'Card background',ob+'.gradient','Same as the group')"), 'chosen per choice');
assert.ok(ed.includes("gradientPicker(qt,'Group background',base+'.gradient','Same as the theme')"), 'chosen per group');
assert.ok(ed.includes("gradientPicker(qt,'Background for choices','theme.gradient')"));
assert.ok(ed.includes("picture(qt,'Photo',ob+'.image')+clipField(qt,ob+'.clip')"), 'clip next to the photo');
assert.ok(ed.includes('data-be-clip-upload') && ed.includes('ws.uploadClip(cu.files[0])'));
const css = read('public/assets/css/system/69-quote-brochure-editor.css');
assert.ok(css.includes('.be-swatch.on i{'), 'editor swatch styles');

// ---- upload from the browser
const ws = read('public/quote-studio-workspace.js');
assert.ok(ws.includes('uploadClip:function(file){return storeQuoteClip(file)}'));
assert.ok(ws.includes("call('clip-start',info)") && ws.includes("call('clip-finish',{...info,id:start.id})"));
assert.ok(ws.includes("method:'PUT'") && ws.includes("'x-upsert':'false'"), 'never overwrites a file');
assert.ok(ws.includes('L.CLIP_MAX_SECONDS'), 'length checked before upload');

// ---- customer page
const portal = read('public/quote-customer-portal.js'), pcss = read('public/quote-customer-portal.css');
assert.ok(portal.includes("L.resolve('',section.gradient,themeLook().gradient)"), 'group background from the group or the quote');
assert.ok(portal.includes("muted loop playsinline preload=\"metadata\" data-clip-loop"), 'uploaded clips loop silently');
assert.ok(portal.includes("referrerpolicy=\"strict-origin-when-cross-origin\""), 'YouTube gets the referrer it needs');
assert.ok(portal.includes('/^https:\\/\\/(www\\.youtube-nocookie\\.com\\/embed\\/|player\\.vimeo\\.com\\/video\\/)/'), 'only the two players open');
assert.ok(portal.includes("prefers-reduced-motion: reduce"), 'no autoplay when motion is reduced');
assert.ok(pcss.includes('.pc-clip-modal.show{display:flex}') && pcss.includes('@media print{.pc-clip-play'));
for (const f of ['public/index.html', 'public/proposal.html']) assert.ok(read(f).includes('quote-looks.js?v='), f + ' loads quote looks');
assert.ok(read('public/proposal.html').indexOf('quote-looks.js') < read('public/proposal.html').indexOf('quote-customer-portal.js'));
assert.ok(read('public/service-worker.js').includes('./quote-looks.js?v='), 'offline copy');

// ---- proposal page security: only the two players may be framed; media may come from storage
const vercel = JSON.parse(read('vercel.json'));
const csps = vercel.headers.filter(h => ['/proposal', '/proposal.html'].includes(h.source)).map(h => h.headers.find(x => x.key === 'Content-Security-Policy').value);
assert.equal(csps.length, 2);
for (const c of csps) {
  assert.ok(c.includes("frame-src https://www.youtube-nocookie.com https://player.vimeo.com;"));
  assert.ok(c.includes("media-src 'self' blob: https:;"));
  assert.ok(c.includes("script-src 'self';") && c.includes("frame-ancestors 'self'") && c.includes("object-src 'none'"), 'other rules unchanged');
}

// ---- server: clip upload checks, with storage and the database stood in for
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SECRET_KEY = 'test-key';
const calls = [];
let listed = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), method: opts.method || 'GET', body: opts.body });
  const u = String(url), ok = body => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
  if (u.includes('/storage/v1/object/upload/sign/')) return ok({ url: '/object/upload/sign/quote-media/' + u.split('/quote-media/')[1] + '?token=tok123' });
  if (u.includes('/storage/v1/object/list/quote-media')) return ok(listed);
  if (u.includes('/storage/v1/object/sign/')) return ok({ signedURL: '/storage/v1/object/sign/quote-media/x.mp4?token=s' });
  if (u.includes('/rest/v1/ps_quote_media')) return { ok: true, status: 201, json: async () => [], text: async () => '[]' };
  return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
};
const srv = await import('../server/quote.js');
assert.throws(() => srv.quoteClipPlan({ workspaceId: 'w', quoteId: 'Q-1', mimeType: 'image/png', size: 10 }), /MP4, WebM or MOV/);
assert.throws(() => srv.quoteClipPlan({ workspaceId: 'w', quoteId: 'Q-1', mimeType: 'video/mp4', size: 20971521 }), /20 MB/);
assert.throws(() => srv.quoteClipPlan({ workspaceId: 'w', quoteId: '', mimeType: 'video/mp4', size: 10 }), /Quote ID/);
assert.throws(() => srv.quoteClipPlan({ workspaceId: 'w', quoteId: 'Q-1', mimeType: 'video/mp4', size: 10, id: '../../etc' }), /Invalid clip/);
const plan = srv.quoteClipPlan({ workspaceId: 'pool-bros-main', quoteId: 'Q/../2026', mimeType: 'video/mp4', size: 10 });
assert.match(plan.storagePath, /^pool-bros-main\/Q_\.\._2026\/[0-9a-f-]{36}\.mp4$/, 'the server picks the path; a quote id cannot climb folders');
const start = await srv.startQuoteClip({ workspaceId: 'pool-bros-main', quoteId: 'Q-2026-0001', mimeType: 'video/mp4', size: 4e6, fileName: 'pump.mp4' });
assert.match(start.uploadUrl, /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/upload\/sign\/quote-media\/pool-bros-main\/Q-2026-0001\/[0-9a-f-]{36}\.mp4\?token=tok123$/);
assert.ok(!calls.some(c => c.url.includes('/rest/v1/')), 'nothing is recorded until the upload is checked');
listed = [];
await assert.rejects(srv.finishQuoteClip({ workspaceId: 'pool-bros-main', quoteId: 'Q-2026-0001', userId: 'u1', id: start.id, mimeType: 'video/mp4', fileName: 'pump.mp4' }), /did not finish uploading/);
listed = [{ name: start.id + '.mp4', metadata: { size: 25e6, mimetype: 'video/mp4' } }];
await assert.rejects(srv.finishQuoteClip({ workspaceId: 'pool-bros-main', quoteId: 'Q-2026-0001', userId: 'u1', id: start.id, mimeType: 'video/mp4', fileName: 'pump.mp4' }), /not a clip/, 'an oversized file is refused');
listed = [{ name: start.id + '.mp4', metadata: { size: 4e6, mimetype: 'video/mp4' } }];
const media = await srv.finishQuoteClip({ workspaceId: 'pool-bros-main', quoteId: 'Q-2026-0001', userId: 'u1', id: start.id, mimeType: 'video/mp4', fileName: 'pump.mp4' });
assert.equal(media.ref, 'quote-media:' + start.id);
assert.equal(media.size, 4e6);
const insert = calls.find(c => c.url.includes('/rest/v1/ps_quote_media') && c.method === 'POST');
assert.ok(insert && JSON.parse(insert.body).mime_type === 'video/mp4' && JSON.parse(insert.body).size_bytes === 4e6, 'recorded with the size storage reports');
const api = read('api/quote.js');
assert.ok(api.includes("if(action==='clip-start'||action==='clip-finish'){"));
assert.ok(/clip-finish'\)\{[\s\S]{0,300}appOriginAllowed[\s\S]{0,120}identity\(req,w,true\)/.test(api), 'staff with write access only, from Pool Shed only');
assert.ok(srv.uploadQuoteMedia.toString().includes("new Set(['image/jpeg','image/png','image/webp','application/pdf'])"), 'pictures keep their own path and limit');

// ---- database change
const sql = read('database/045-quote-clips.sql'), back = read('database/045-rollback.sql');
assert.ok(sql.includes("'video/mp4','video/webm','video/quicktime'") && sql.includes('size_bytes <= 20971520') && sql.includes("where id = 'quote-media'"));
assert.ok(!/drop table|delete from|truncate/i.test(sql), '045 only widens two rules');
assert.ok(back.includes('size_bytes <= 12582912') && back.includes("array['image/jpeg','image/png','image/webp','application/pdf']"));
console.log('v1.145 quote looks: gradients, clips, editor, customer page, server checks and database change ok');
