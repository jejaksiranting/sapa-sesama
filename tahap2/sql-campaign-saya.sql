alter table public.campaigns add column if not exists email_pengaju text;
alter table public.campaigns add column if not exists terverifikasi boolean not null default false;
drop policy if exists "pengaju ubah campaign sendiri" on public.campaigns;
create policy "pengaju ubah campaign sendiri" on public.campaigns
  for update to authenticated
  using (email_pengaju = (auth.jwt() ->> 'email'))
  with check (email_pengaju = (auth.jwt() ->> 'email'));
drop policy if exists "pengaju ubah pengajuan sendiri" on public.pengajuan;
create policy "pengaju ubah pengajuan sendiri" on public.pengajuan
  for update to authenticated
  using (email = (auth.jwt() ->> 'email') and status = 'menunggu')
  with check (email = (auth.jwt() ->> 'email'));
