// v1.119: one shared "who is signed in?" check (server/auth.js) instead of twelve copies. Supabase is faked here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
// start clean: on Vercel production the real Supabase settings are present (v1.119 first deploy failed on that)
for(const k of ['SUPABASE_URL','SUPABASE_SECRET_KEY','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_PUBLISHABLE_KEY','SUPABASE_ANON_KEY'])delete process.env[k];
process.env.SUPABASE_URL='https://example.invalid';process.env.SUPABASE_SECRET_KEY='sb_secret_test';
const profiles={admin:{id:'admin',role:'Admin',active:true},sales:{id:'sales',role:'Sales',active:true},off:{id:'off',role:'Admin',active:false},engineer:{id:'engineer',role:'Engineer',active:true},viewer:{id:'viewer',role:'Viewer',active:true}};
let members=[{user_id:'admin',role:'admin'},{user_id:'gone',role:'operator'}];const calls=[];
const json=(v,status=200)=>new Response(status===204?null:JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});
globalThis.fetch=async(url,opts={})=>{url=String(url);const method=opts.method||'GET';calls.push(method+' '+url.replace('https://example.invalid',''));
  if(url.endsWith('/auth/v1/user')){const t=String(opts.headers?.Authorization||'').replace('Bearer ','');return profiles[t]||t==='nobody'?json({id:t,email:t+'@example.invalid'}):json({msg:'bad jwt'},401);}
  if(url.includes('/rest/v1/user_profiles?id=eq.')){const id=decodeURIComponent(url.split('id=eq.')[1].split('&')[0]);return json(profiles[id]?[profiles[id]]:[]);}
  if(url.includes('/rest/v1/user_profiles?select'))return json(Object.values(profiles));
  if(url.includes('/rest/v1/ps_workspace_members?workspace_id')&&method==='GET')return json(members);
  if(url.includes('/rest/v1/ps_workspace_members')&&method==='POST')return json(JSON.parse(opts.body));
  if(url.includes('/rest/v1/ps_workspace_members')&&method==='DELETE'){const id=decodeURIComponent(url.split('user_id=eq.')[1]);members=members.filter(m=>m.user_id!==id);return json(null,204);}
  return json({},404);};
const auth=await import('../server/auth.js');
const req=t=>({headers:t===undefined?{}:{authorization:'Bearer '+t}});
const code=async(p,status,msg)=>{await assert.rejects(p,e=>e.statusCode===status&&(!msg||msg.test(e.message)));};

// signed in
await code(auth.signedInUser(req()),401,/Sign in first/);
await code(auth.signedInUser({headers:{authorization:'Basic x'}}),401);
await code(auth.signedInUser(req('forged')),401,/Sign in first/);
await code(auth.signedInUser(req(),{message:'Sign in to continue'}),401,/Sign in to continue/);
assert.equal((await auth.signedInUser(req('sales'))).id,'sales');
const key=process.env.SUPABASE_SECRET_KEY;delete process.env.SUPABASE_SECRET_KEY;
await code(auth.signedInUser(req('sales'),{notConfigured:'Media is not set up'}),503,/Media is not set up/);process.env.SUPABASE_SECRET_KEY=key;

// active Admin only
assert.equal((await auth.activeAdmin(req('admin'))).user.id,'admin');
await code(auth.activeAdmin(req('sales')),403,/Admin access is required/);
await code(auth.activeAdmin(req('off')),403,/Admin access is required/); // switched-off Admins are refused
await code(auth.activeAdmin(req('nobody'),{denied:'Admins only here'}),403,/Admins only here/);
await code(auth.activeAdmin(req()),401);

// one staff list, the same as the database's ps_workspace_can_read
assert.deepEqual([...auth.STAFF_ROLES].sort(),['Accounts','Admin','Engineer','Management','Office','Purchasing','Sales','Warehouse']);
assert.equal(auth.workspaceRoleFor('Admin'),'admin');assert.equal(auth.workspaceRoleFor('Sales'),'operator');
const sql=fs.readFileSync('database/038-admin-check-in-repo.sql','utf8')+fs.readdirSync('database').map(f=>fs.readFileSync('database/'+f,'utf8')).join('\n');
assert.ok(sql.includes("'Admin','Management','Accounts','Sales','Purchasing','Warehouse','Engineer','Office'"),'database and server agree on who is staff');

// membership sync: active staff in, anyone else out (Viewer is not staff; switched-off accounts are not)
const r=await auth.syncStaffMemberships('pool-bros-main');
assert.equal(r.active,3,'admin, sales and engineer');assert.equal(r.removed,1);assert.deepEqual(members.map(m=>m.user_id),['admin']);
const posted=calls.find(c=>c.startsWith('POST /rest/v1/ps_workspace_members'));assert.ok(posted);

// nobody keeps their own copy any more (Azzy has its own key handling and is left as it is)
const direct=[...fs.readdirSync('api').map(f=>'api/'+f),...fs.readdirSync('server').filter(f=>f.endsWith('.js')).map(f=>'server/'+f)].filter(f=>fs.statSync(f).isFile()&&fs.readFileSync(f,'utf8').includes('/auth/v1/user'));
assert.deepEqual(direct.sort(),['server/auth.js','server/azzy-pool-shed.js']);
for(const f of fs.readdirSync('api').map(f=>'api/'+f))assert.ok(!/const STAFF_ROLES\s*=/.test(fs.readFileSync(f,'utf8')),f+' keeps its own staff list');
console.log('one sign-in check v1.119: ok');
