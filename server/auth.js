// Pool Shed v1.119: one place for "who is signed in?" and the staff role list. Before this, twelve server files each
// had their own copy, and the copies had drifted apart (one had no time limit). Each endpoint still decides what that
// person may do (finance, quotes, Admin-only tools); only the shared checks live here.
import {db,eq} from './accounting.js';
import {supabaseServerKey} from './supabase-keys.js';

// Roles that count as Pool Shed staff for the shared workspace (the database function ps_workspace_can_read uses the
// same list). Admins are workspace admins; everyone else is an operator.
export const STAFF_ROLES=new Set(['Admin','Management','Accounts','Sales','Purchasing','Warehouse','Engineer','Office']);
export const workspaceRoleFor=role=>role==='Admin'?'admin':'operator';

const fail=(statusCode,message)=>Object.assign(new Error(message),{statusCode});

// The signed-in person, checked with Supabase from the request's "Authorization: Bearer <token>".
// 401 when there is no token or Supabase does not accept it; 503 when the server is not set up.
export async function signedInUser(req,{message='Sign in first',notConfigured='Pool Shed sign-in is not configured on the server'}={}){
  const authorization=String(req?.headers?.authorization||'');
  if(!authorization.startsWith('Bearer '))throw fail(401,message);
  const key=supabaseServerKey(process.env);
  if(!process.env.SUPABASE_URL||!key)throw fail(503,notConfigured);
  const r=await fetch(process.env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:key,Authorization:authorization},signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw fail(401,message);
  const user=await r.json();
  if(!user||!user.id)throw fail(401,message);
  return user;
}

// Signed in, and an active Admin. Returns {user, profile, authorization}.
export async function activeAdmin(req,{denied='Admin access is required',notConfigured}={}){
  const user=await signedInUser(req,{notConfigured});
  const [profile]=await db('user_profiles?id=eq.'+eq(user.id)+'&select=id,email,full_name,role,active');
  if(!profile||profile.active!==true||profile.role!=='Admin')throw fail(403,denied);
  return {user,profile,authorization:String(req.headers.authorization)};
}

// Make the workspace's member list match the active staff: add or update each one, remove anyone no longer active.
export async function syncStaffMemberships(workspaceId){
  const profiles=await db('user_profiles?select=id,role,active');
  const active=profiles.filter(profile=>profile.active===true&&STAFF_ROLES.has(profile.role));
  if(active.length){
    await db('ps_workspace_members',{method:'POST',prefer:'resolution=merge-duplicates,return=representation',body:active.map(profile=>({workspace_id:workspaceId,user_id:profile.id,role:workspaceRoleFor(profile.role)}))});
  }
  const activeIds=new Set(active.map(profile=>String(profile.id)));
  const members=await db('ps_workspace_members?workspace_id=eq.'+eq(workspaceId)+'&select=user_id,role');
  const stale=members.filter(member=>!activeIds.has(String(member.user_id)));
  for(const member of stale){
    await db('ps_workspace_members?workspace_id=eq.'+eq(workspaceId)+'&user_id=eq.'+eq(member.user_id),{method:'DELETE',prefer:'return=minimal'});
  }
  return {active:active.length,removed:stale.length};
}
