-- Photo uploads: a private bucket, one folder per account (<auth uid>/...).
-- A person may add, read, replace and remove files only in their own folder, and only while approved and not blocked.
-- The page keeps a long-lived signed link to each file (the app stores links, not file names).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

create policy uploads_select_own on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy uploads_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy uploads_update_own on storage.objects for update to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()))
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy uploads_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
