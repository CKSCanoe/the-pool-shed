-- Rollback for 037-new-accounts-start-off.sql: new accounts start active again (the old behaviour).
-- Accounts created while 037 was in place keep whatever an Admin set.
begin;
alter table public.user_profiles alter column active set default true;
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  insert into public.user_profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.email, ''),
    'Engineer'
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;
commit;
