drop policy if exists "publik lihat pencairan disetujui" on public.pencairan;
create policy "publik lihat pencairan disetujui" on public.pencairan
  for select to anon, authenticated using (status = 'disetujui');
