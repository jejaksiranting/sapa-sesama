alter table public.campaigns add column if not exists dicairkan bigint not null default 0;
alter table public.campaigns add column if not exists iklan_terpakai bigint not null default 0;
alter table public.campaigns add column if not exists admin_bank_terpotong bigint not null default 0;
alter table public.campaigns add column if not exists kunci_yayasan bigint;
alter table public.campaigns add column if not exists kunci_platform bigint;
