-- איש קשר ("לידי") בהצעות מחיר
alter table public.ngs_quotes add column if not exists contact text;
