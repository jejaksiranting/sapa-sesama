create table if not exists public.pencairan (
  id bigint generated always as identity primary key,
  campaign_id bigint not null references public.campaigns(id),
  email text not null,
  nominal bigint not null,
  keperluan text not null,
  status text not null default 'menunggu',
  dibuat timestamptz not null default now()
);
alter table public.pencairan enable row level security;
drop policy if exists "pengaju ajukan pencairan" on public.pencairan;
create policy "pengaju ajukan pencairan" on public.pencairan
  for insert to authenticated with check (email = (auth.jwt() ->> 'email'));
drop policy if exists "pengaju lihat pencairan sendiri" on public.pencairan;
create policy "pengaju lihat pencairan sendiri" on public.pencairan
  for select to authenticated using (email = (auth.jwt() ->> 'email') or (auth.jwt() ->> 'email') = 'cs.sahabatamal@gmail.com');
drop policy if exists "admin kelola pencairan" on public.pencairan;
create policy "admin kelola pencairan" on public.pencairan
  for update to authenticated using ((auth.jwt() ->> 'email') = 'cs.sahabatamal@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'cs.sahabatamal@gmail.com');
