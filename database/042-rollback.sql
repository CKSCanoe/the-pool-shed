-- Pool Shed 042 rollback: remove UK pool industry news (the stored headlines are deleted; nothing else is touched).
begin;
drop function if exists public.ps_news_list(text, integer);
drop function if exists public.ps_news_last_run(text);
drop function if exists public.ps_news_store(text, jsonb, jsonb);
drop table if exists public.ps_industry_news_runs;
drop table if exists public.ps_industry_news;
commit;
