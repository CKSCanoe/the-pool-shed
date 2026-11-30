-- Pool Shed 036 — supplier portal (v1.109). Suppliers open a private link to see their open purchase orders and
-- confirm delivery dates or leave a note. Server code only: no staff or public client can read these tables directly.
-- 1. ps_supplier_links: one row per link. Only a SHA-256 hash of the link's secret is stored, never the secret.
--    Links expire (180 days by default) and can be revoked at any time.
-- 2. ps_supplier_replies: what the supplier sent (confirm a date, or a note), waiting for staff to apply it to the PO in
--    Pool Shed. Pool Shed records are never changed from the portal; staff choose to apply each reply.
-- Nothing changes existing records. Rollback: database/036-rollback.sql drops both tables.
begin;
create table if not exists public.ps_supplier_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  supplier_name text not null,
  token_hash text not null unique,
  label text,
  status text not null default 'live' check (status in ('live','revoked')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '180 days'),
  revoked_by uuid references auth.users(id),
  revoked_at timestamptz,
  last_seen_at timestamptz,
  views integer not null default 0);
create index if not exists ps_supplier_links_supplier on public.ps_supplier_links (workspace_id, supplier_name);
create table if not exists public.ps_supplier_replies (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.ps_supplier_links(id) on delete cascade,
  workspace_id text not null,
  supplier_name text not null,
  po_id text not null,
  kind text not null check (kind in ('confirm','note')),
  confirmed_date date,
  note text check (note is null or length(note) <= 1000),
  ip_hash text,
  created_at timestamptz not null default now(),
  applied_by uuid references auth.users(id),
  applied_at timestamptz,
  dismissed boolean not null default false);
create index if not exists ps_supplier_replies_open on public.ps_supplier_replies (workspace_id, applied_at, created_at);
alter table public.ps_supplier_links enable row level security;
alter table public.ps_supplier_replies enable row level security;
revoke all on public.ps_supplier_links, public.ps_supplier_replies from anon, authenticated;
commit;
