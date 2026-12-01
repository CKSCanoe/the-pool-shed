-- Pool Shed 038 — the "is this person an active Admin?" check, written down (v1.117).
-- 018 (and the profile rules) use public.current_user_is_admin(), but it was only ever created by hand on the live
-- database, so a database rebuilt from these files refused every profile change. This is the live definition, word
-- for word, so running it on live changes nothing. Found by scripts/test-all-migrations-database-v1117.mjs.
-- Rollback: none needed (dropping it would break 018 on live).
begin;
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select exists (
    select 1 from public.user_profiles
    where id = auth.uid() and role = 'Admin' and active = true
  );
$function$;
commit;
