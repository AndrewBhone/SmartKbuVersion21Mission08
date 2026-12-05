-- SMART KBU — Point photo + chat link (v31)
-- Additive and safe to run more than once. Run in Supabase Dashboard -> SQL Editor.
-- Does NOT drop or change existing rows, policies, authentication or Realtime settings.

alter table public.safety_markers
  add column if not exists image_url text,
  add column if not exists image_path text,
  add column if not exists contact_type text,
  add column if not exists contact_url text;

alter table public.safety_markers drop constraint if exists safety_markers_contact_type_check;
alter table public.safety_markers
  add constraint safety_markers_contact_type_check
  check (contact_type is null or contact_type in ('line', 'messenger', 'telegram'));

-- Public bucket for point photos (anyone can view; only admins can change).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marker-images', 'marker-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Anyone can view point photos" on storage.objects;
create policy "Anyone can view point photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'marker-images');

drop policy if exists "Only admins can upload point photos" on storage.objects;
create policy "Only admins can upload point photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'marker-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Only admins can update point photos" on storage.objects;
create policy "Only admins can update point photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'marker-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check (bucket_id = 'marker-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Only admins can delete point photos" on storage.objects;
create policy "Only admins can delete point photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'marker-images' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
