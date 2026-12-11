alter table public.pencairan add column if not exists pos text;
alter table public.pencairan add column if not exists admin_bank_transfer bigint not null default 0;
