-- Pool Shed 045 rollback: quote-media back to pictures and PDFs up to 12 MB.
-- Clip records are removed (the old rule cannot hold them); quotes then show the photo only. The files stay in storage.
begin;
delete from public.ps_quote_media where mime_type like 'video/%' or size_bytes > 12582912;
alter table public.ps_quote_media drop constraint if exists ps_quote_media_mime_type_check;
alter table public.ps_quote_media add constraint ps_quote_media_mime_type_check
  check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf'));
alter table public.ps_quote_media drop constraint if exists ps_quote_media_size_bytes_check;
alter table public.ps_quote_media add constraint ps_quote_media_size_bytes_check
  check (size_bytes > 0 and size_bytes <= 12582912);
update storage.buckets
   set file_size_limit = 12582912,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf']
 where id = 'quote-media';
commit;
