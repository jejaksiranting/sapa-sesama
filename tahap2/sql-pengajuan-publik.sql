-- Pengajuan galang dana publik SAPA Sesama: wajib akun, masuk ruang verifikasi
create table if not exists public.pengajuan (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  email text,
  nama_pengaju text not null,
  whatsapp text not null,
  judul text not null,
  kategori text not null,
  target bigint not null,
  cerita text not null,
  foto text,
  dokumen text,
  status text not null default 'menunggu',
  catatan_admin text,
  dibuat timestamptz not null default now()
);
alter table public.pengajuan enable row level security;
drop policy if exists "pengajuan insert sendiri" on public.pengajuan;
create policy "pengajuan insert sendiri" on public.pengajuan
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "pengajuan lihat sendiri" on public.pengajuan;
create policy "pengajuan lihat sendiri" on public.pengajuan
  for select to authenticated using (auth.uid() = user_id or auth.jwt()->>'email' = 'cs.sahabatamal@gmail.com');
drop policy if exists "pengajuan admin kelola" on public.pengajuan;
create policy "pengajuan admin kelola" on public.pengajuan
  for update to authenticated using (auth.jwt()->>'email' = 'cs.sahabatamal@gmail.com');
