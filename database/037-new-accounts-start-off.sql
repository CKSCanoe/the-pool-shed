-- Pool Shed 037 — new accounts start switched off (v1.116).
-- Sign-up on the sign-in service is open, and until now every new account was created as an active Engineer, which
-- Pool Shed treats as staff: a stranger who signed up could read the workspace. From now on a new account is created
-- switched off (active = false). Pool Shed signs it out with "This account is currently inactive" until an Admin sets
-- it to Active in Settings › Users (and picks its role). Existing accounts are not changed.
-- Rollback: database/037-rollback.sql.
begin;
alter table public.user_profiles alter column active set default false;
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.user_profiles (id, full_name, email, role, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, ''),
    'Engineer',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;
commit;
