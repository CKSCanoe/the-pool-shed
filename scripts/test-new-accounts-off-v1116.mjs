// v1.116: new accounts start switched off, so a stranger who signs up cannot see the workspace until an Admin turns them on.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(f, 'utf8');
const up = read('database/037-new-accounts-start-off.sql'), down = read('database/037-rollback.sql');
assert.match(up, /alter column active set default false/, 'new profiles default to switched off');
assert.match(up, /insert into public\.user_profiles \(id, full_name, email, role, active\)[\s\S]*'Engineer',\s*false\s*\)/, 'the sign-up trigger creates them switched off');
assert.match(up, /security definer/i); assert.match(up, /set search_path to ''/);
assert.ok(!/update public\.user_profiles|delete from/i.test(up), 'existing accounts are not changed');
assert.match(up, /^begin;[\s\S]*commit;\s*$/m);
assert.match(down, /alter column active set default true/); assert.match(down, /create or replace function public\.handle_new_user/);
// the app already refuses switched-off accounts: signed out with a message, and the server refuses them
const legacy = read('public/assets/js/01-legacy-01.js');
assert.ok(legacy.includes('profile && profile.active === false') && legacy.includes('This account is currently inactive'), 'app signs out inactive accounts');
assert.ok(/profile\.active!==true\)return send\(res,403/.test(read('api/workspace-access.js')), 'workspace access refuses inactive accounts');
console.log('new accounts off v1.116: ok');
