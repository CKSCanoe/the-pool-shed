// v1.117: loads the full install and every database change (001 onwards, in order) into a throwaway PostgreSQL, so a
// change that breaks on a fresh database, or undoes an earlier safety rule, fails here before it reaches live.
// Then checks the account rules that keep strangers out (037) and staff in their lane (018, 013).
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const pg=new PGlite({extensions:{pgcrypto}});
// what Supabase provides: the auth and storage schemas and the API roles
await pg.exec(`create schema auth; create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
create role anon; create role authenticated; create role service_role bypassrls;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.role',true),''),'anon')$$;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
alter table storage.objects enable row level security; create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth, storage to anon, authenticated, service_role;
create function public.next_document_number(p_sequence_key text) returns text language sql security definer as $$select 'X-'||p_sequence_key$$;`); // made by hand on live, like this (039)
const files=['supabase-setup/Pool-Shed-v1.34-FRESH-SUPABASE-FULL-INSTALL.sql',...(await readdir(new URL('database/',root))).filter(f=>/^\d{3}-.*\.sql$/.test(f)&&!/rollback/.test(f)).sort().map(f=>'database/'+f)];
assert.ok(files.includes('database/037-new-accounts-start-off.sql'),'every change is loaded');
for(const f of files){try{await pg.exec(await readFile(new URL(f,root),'utf8'));}catch(e){assert.fail(f+' does not load on a fresh database: '+e.message);}}

// live still has the original "users can update own profile" rule from before these files; 018's guard is what stops
// people changing their own role or switching themselves on, so add that rule here and prove the guard holds
await pg.exec(`create policy "users can update own profile" on public.user_profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id)`);
const as=async id=>{await pg.exec('reset role');await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);if(id)await pg.exec('set role authenticated');};
const W='pool-bros-main',admin='aaaaaaaa-0000-4000-8000-000000000001',staff='bbbbbbbb-0000-4000-8000-000000000002',stranger='cccccccc-0000-4000-8000-000000000003';
// sign-ups go through the trigger, as on Supabase
await as(null);
for(const [id,email] of [[admin,'admin@example.invalid'],[staff,'staff@example.invalid'],[stranger,'stranger@example.invalid']])await pg.query('insert into auth.users(id,email) values ($1,$2)',[id,email]);
const prof=async id=>(await pg.query('select role,active from public.user_profiles where id=$1',[id])).rows[0];
assert.deepEqual({...await prof(stranger)},{role:'Engineer',active:false},'037: a new sign-up starts switched off');
// the first Admin and one staff member are switched on by the server (as enrolment does)
await pg.query("update public.user_profiles set role='Admin',active=true where id=$1",[admin]);
await pg.query("update public.user_profiles set role='Sales',active=true where id=$1",[staff]);
for(const [id,r] of [[admin,'admin'],[staff,'operator'],[stranger,'operator']])await pg.query('insert into public.ps_workspace_members(workspace_id,user_id,role) values ($1,$2,$3) on conflict do nothing',[W,id,r]);
const canRead=async id=>{await as(id);const v=(await pg.query('select public.ps_workspace_can_read($1) as ok',[W])).rows[0].ok;await as(null);return v;};
assert.equal(await canRead(stranger),false,'a switched-off account cannot read the workspace, even if it was made a member');
assert.equal(await canRead(staff),true,'active staff can read');
// nobody can switch themselves on or promote themselves (018)
await as(stranger);await assert.rejects(()=>pg.query('update public.user_profiles set active=true where id=$1',[stranger]),/Only an administrator/,'cannot switch yourself on');
await as(staff);await assert.rejects(()=>pg.query("update public.user_profiles set role='Admin' where id=$1",[staff]),/Only an administrator/,'cannot make yourself Admin');
// an Admin switches the new account on
await as(admin);await pg.query('update public.user_profiles set active=true where id=$1',[stranger]);await as(null);
assert.equal((await prof(stranger)).active,true,'an Admin can switch a new account on');
assert.equal(await canRead(stranger),true,'once switched on, it can read');
// 039: anonymous callers cannot run the two owner-rights functions; signed-in staff still can
await pg.exec('reset role');await pg.query("select set_config('request.jwt.claim.sub','',false)");await pg.exec('set role anon');
await assert.rejects(()=>pg.query("select public.ps_engineer_job_ids('x','{}'::jsonb)"),/permission denied/,'039: anonymous cannot list job ids');
await assert.rejects(()=>pg.query("select public.next_document_number('quote')"),/permission denied/,'039: anonymous cannot move a number counter');
await as(staff);assert.ok(Array.isArray((await pg.query("select public.ps_engineer_job_ids('x','{}'::jsonb) as ids")).rows[0].ids),'039: signed-in staff still can');await as(null);
// 040: staff can send an error report; the same error is counted, not stored twice; only Admins can read or clear;
// anonymous callers and the table itself are shut; one person cannot flood it
const rep=(fp,extra)=>JSON.stringify(Object.assign({fingerprint:fp,version:'1.154.0',kind:'error',message:'TypeError: x is undefined',source:'sales-workspace.js:10:5',stack:'at a (sales-workspace.js:10:5)',page:'/',browser:'test'},extra||{}));
await as(staff);
assert.equal((await pg.query('select public.ps_error_report($1,$2::jsonb) as r',[W,rep('fp1')])).rows[0].r.new,true,'040: staff can report an error');
assert.equal((await pg.query('select public.ps_error_report($1,$2::jsonb) as r',[W,rep('fp1')])).rows[0].r.new,false,'040: the same error is counted');
await pg.query('select public.ps_error_report($1,$2::jsonb)',[W,rep('fp2',{message:'y'.repeat(2000)})]);
await assert.rejects(()=>pg.query('select public.ps_error_reports_list($1)',[W]),/Only an Admin/,'040: staff cannot read reports');
await assert.rejects(()=>pg.query('select public.ps_error_reports_clear($1)',[W]),/Only an Admin/,'040: staff cannot clear reports');
await assert.rejects(()=>pg.query('select * from public.ps_error_reports'),/permission denied/,'040: nobody reads the table directly');
for(let i=0;i<40;i+=1)await pg.query('select public.ps_error_report($1,$2::jsonb)',[W,rep('flood'+i,{message:'flood '+i})]);
await as(admin);
let list=(await pg.query('select public.ps_error_reports_list($1) as l',[W])).rows[0].l;
assert.equal(list.length,30,'040: one person adds at most 30 new errors an hour');
const one=list.find(x=>x.message==='TypeError: x is undefined');
assert.equal(one.times,2);assert.equal(one.first_user_name,'staff@example.invalid');
assert.equal(list.find(x=>x.message.startsWith('yyy')).message.length,500,'040: long text is cut short');
assert.equal((await pg.query('select public.ps_error_reports_clear($1,$2::bigint[]) as n',[W,[one.id]])).rows[0].n,1,'040: an Admin can clear one');
assert.equal((await pg.query('select public.ps_error_reports_clear($1) as n',[W])).rows[0].n,29,'040: an Admin can clear all');
await pg.exec('reset role');await pg.query("select set_config('request.jwt.claim.sub','',false)");await pg.exec('set role anon');
await assert.rejects(()=>pg.query('select public.ps_error_report($1,$2::jsonb)',[W,rep('anon')]),/permission denied/,'040: anonymous cannot send reports');
await as(null);
await pg.close();
console.log('All database changes: fresh install through '+files.at(-1).slice(9,12)+' loads; new accounts start off; no self-activation or self-promotion; Admin can switch accounts on; anonymous callers cannot run owner-rights functions; error reports: staff send, Admins read and clear, limited.');
