-- Rollback for 036-supplier-portal.sql: removes the supplier portal tables (links and replies). Nothing else changes.
begin;
drop table if exists public.ps_supplier_replies;
drop table if exists public.ps_supplier_links;
commit;
