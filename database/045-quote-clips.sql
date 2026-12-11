-- Pool Shed 045 — short video clips on quote choices (v1.145).
-- The private quote-media store (008) took pictures and PDFs up to 12 MB. Quote choices can now carry a short clip
-- (MP4, WebM or MOV, up to 20 MB, about 30 seconds), uploaded straight from the browser with a one-time address the
-- Quote API hands out and then checked by the Quote API before it is recorded.
-- Additive: the allowed file types gain three video types and the size limit rises to 20 MB. Pictures and PDFs keep
-- their 12 MB limit in the Quote API. No existing row or file is changed. Rollback: database/045-rollback.sql.
begin;

alter table public.ps_quote_media drop constraint if exists ps_quote_media_mime_type_check;
alter table public.ps_quote_media add constraint ps_quote_media_mime_type_check
  check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf','video/mp4','video/webm','video/quicktime'));
alter table public.ps_quote_media drop constraint if exists ps_quote_media_size_bytes_check;
alter table public.ps_quote_media add constraint ps_quote_media_size_bytes_check
  check (size_bytes > 0 and size_bytes <= 20971520);

update storage.buckets
   set file_size_limit = 20971520,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf','video/mp4','video/webm','video/quicktime']
 where id = 'quote-media';

commit;
