-- Izinkan pengguna yang sudah masuk akun mengunggah berkas pengajuan ke bucket media (folder pengajuan/)
drop policy if exists "pengajuan unggah" on storage.objects;
create policy "pengajuan unggah" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'pengajuan');
