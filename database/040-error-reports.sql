-- Pool Shed 040 — errors from people's browsers (v1.128).
-- When something breaks on a staff member's screen, the app sends a short report here: the error message, the file and
-- line, the page, the app version and who was signed in. The same error is counted, not stored again, so a repeating
-- error is one row with a count. Admins see them in Settings › Errors and can clear them.
-- Only signed-in, active staff can send reports; only Admins can read or clear them; nobody can read the table directly.
-- Limits: text is cut short, one person can add at most 30 new rows an hour, and rows older than 90 days are removed.
-- Rollback: database/040-rollback.sql.
begin;

create table if not exists public.ps_error_reports (
  id bigint generated always as identity primary key,
  workspace_id text not null,
  fingerprint text not null,
  app_version text not null default '',
  kind text not null default 'error' check (kind in ('error','promise','console')),
  message text not null,
  source text not null default '',
  stack text not null default '',
  page text not null default '',
  browser text not null default '',
  first_user uuid, last_user uuid,
  times integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (workspace_id, fingerprint, app_version));
create index if not exists ps_error_reports_recent on public.ps_error_reports(workspace_id, last_seen desc);
create index if not exists ps_error_reports_by_user on public.ps_error_reports(first_user, first_seen);

alter table public.ps_error_reports enable row level security;
revoke all on public.ps_error_reports from public, anon, authenticated;

-- r: {fingerprint, version, kind, message, source, stack, page, browser}
create or replace function public.ps_error_report(w text, r jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); fp text; ver text; k text; recent integer;
begin
  if me is null or not ps_workspace_can_read(w) then raise exception 'Workspace access denied'; end if;
  if jsonb_typeof(r) is distinct from 'object' then raise exception 'Invalid report'; end if;
  fp := left(coalesce(r->>'fingerprint', ''), 64);
  ver := left(coalesce(r->>'version', ''), 32);
  k := case when r->>'kind' in ('error','promise','console') then r->>'kind' else 'error' end;
  if fp = '' or coalesce(r->>'message', '') = '' then raise exception 'Invalid report'; end if;

  update ps_error_reports set times = times + 1, last_seen = now(), last_user = me
   where workspace_id = w and fingerprint = fp and app_version = ver;
  if found then return jsonb_build_object('ok', true, 'new', false); end if;

  select count(*) into recent from ps_error_reports where first_user = me and first_seen > now() - interval '1 hour';
  if recent >= 30 then return jsonb_build_object('ok', false, 'reason', 'limit'); end if;

  insert into ps_error_reports(workspace_id, fingerprint, app_version, kind, message, source, stack, page, browser, first_user, last_user)
  values (w, fp, ver, k, left(r->>'message', 500), left(coalesce(r->>'source', ''), 300), left(coalesce(r->>'stack', ''), 4000),
          left(coalesce(r->>'page', ''), 200), left(coalesce(r->>'browser', ''), 200), me, me)
  on conflict (workspace_id, fingerprint, app_version) do update set times = ps_error_reports.times + 1, last_seen = now(), last_user = me;

  delete from ps_error_reports where workspace_id = w and last_seen < now() - interval '90 days';
  return jsonb_build_object('ok', true, 'new', true);
end $$;
revoke all on function public.ps_error_report(text, jsonb) from public, anon;
grant execute on function public.ps_error_report(text, jsonb) to authenticated;

create or replace function public.ps_error_reports_list(w text, max_rows integer default 200)
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or not ps_workspace_can_read(w) or not current_user_is_admin() then raise exception 'Only an Admin can see error reports'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.last_seen desc) from (
    select e.id, e.app_version, e.kind, e.message, e.source, e.stack, e.page, e.browser, e.times, e.first_seen, e.last_seen,
           coalesce(nullif(fu.full_name, ''), fu.email, '') as first_user_name,
           coalesce(nullif(lu.full_name, ''), lu.email, '') as last_user_name
      from ps_error_reports e
      left join user_profiles fu on fu.id = e.first_user
      left join user_profiles lu on lu.id = e.last_user
     where e.workspace_id = w
     order by e.last_seen desc limit greatest(1, least(max_rows, 500))) x), '[]'::jsonb);
end $$;
revoke all on function public.ps_error_reports_list(text, integer) from public, anon;
grant execute on function public.ps_error_reports_list(text, integer) to authenticated;

-- ids null = clear all
create or replace function public.ps_error_reports_clear(w text, ids bigint[] default null)
returns integer language plpgsql security definer set search_path=public as $$
declare n integer;
begin
  if auth.uid() is null or not ps_workspace_can_read(w) or not current_user_is_admin() then raise exception 'Only an Admin can clear error reports'; end if;
  delete from ps_error_reports where workspace_id = w and (ids is null or id = any(ids));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.ps_error_reports_clear(text, bigint[]) from public, anon;
grant execute on function public.ps_error_reports_clear(text, bigint[]) to authenticated;

commit;
