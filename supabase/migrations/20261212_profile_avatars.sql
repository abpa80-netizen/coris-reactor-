-- CORIS REACTOR — stockage public des photos de profil.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('coris-avatars', 'coris-avatars', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = true, file_size_limit = 3145728,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists coris_avatars_public_read on storage.objects;
create policy coris_avatars_public_read
on storage.objects for select to public
using (bucket_id = 'coris-avatars');

drop policy if exists coris_avatars_owner_insert on storage.objects;
create policy coris_avatars_owner_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'coris-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists coris_avatars_owner_update on storage.objects;
create policy coris_avatars_owner_update
on storage.objects for update to authenticated
using (
  bucket_id = 'coris-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'coris-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists coris_avatars_owner_delete on storage.objects;
create policy coris_avatars_owner_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'coris-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
