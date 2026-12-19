-- Donasi manual (transfer langsung/tunai) dicatat admin keuangan/pusat.
-- Jalankan sekali di Supabase SQL Editor, lalu hapus berkas sementara ini
-- dari repo publik. Tanpa SQL ini tombol Simpan Donasi Manual menolak
-- dengan keterangan jelas dan tidak ada data yang tersimpan.

alter table public.donations
  add column if not exists sumber text not null default 'otomatis',
  add column if not exists bukti_manual text,
  add column if not exists dicatat_oleh text;

update public.donations
   set sumber = 'manual'
 where order_id like 'MANUAL-%' and sumber <> 'manual';

create or replace function public.donasi_manual_catat(
  p_campaign_id bigint,
  p_nama_tampil text,
  p_email text,
  p_jumlah numeric,
  p_tanggal date,
  p_metode text,
  p_bukti text,
  p_pesan text
)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_id bigint;
  v_judul text;
begin
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh mencatat donasi manual.';
  end if;
  if p_campaign_id is null or not exists (
       select 1 from public.campaigns where id = p_campaign_id) then
    raise exception 'Campaign tidak ditemukan.';
  end if;
  if coalesce(trim(p_nama_tampil), '') = '' then
    raise exception 'Nama donatur tampil wajib diisi.';
  end if;
  if coalesce(p_jumlah, 0) <= 0 then
    raise exception 'Nominal donasi harus lebih dari Rp0.';
  end if;
  if p_tanggal is null or p_tanggal > current_date then
    raise exception 'Tanggal donasi diterima tidak boleh kosong atau melebihi hari ini.';
  end if;
  if coalesce(trim(p_metode), '') not in
     ('Transfer Bank','Tunai','E-Wallet','QRIS Manual','Lainnya') then
    raise exception 'Metode donasi manual tidak dikenal.';
  end if;
  if p_bukti is not null and p_bukti not like 'pribadi:berkas-admin/donasi-manual-%' then
    raise exception 'Bukti donasi manual tidak sah.';
  end if;

  insert into public.donations
    (campaign_id, nama_tampil, email, jumlah, status, metode, pesan,
     order_id, potongan_midtrans, sumber, bukti_manual, dicatat_oleh,
     dibuat_pada)
  values
    (p_campaign_id, trim(p_nama_tampil),
     nullif(lower(trim(coalesce(p_email, ''))), ''),
     p_jumlah, 'sukses', trim(p_metode),
     nullif(trim(coalesce(p_pesan, '')), ''),
     'MANUAL-' || to_char(now(), 'YYYYMMDDHH24MISS') || '-' ||
       substr(md5(random()::text || clock_timestamp()::text), 1, 8),
     0, 'manual', p_bukti, public.sapa_email_saya(),
     (p_tanggal::timestamp + time '12:00') at time zone 'Asia/Jakarta')
  returning id into v_id;

  update public.campaigns
     set terkumpul = coalesce(terkumpul, 0) + p_jumlah,
         donatur = coalesce(donatur, 0) + 1
   where id = p_campaign_id
  returning judul into v_judul;

  return v_id;
end $$;

revoke all on function public.donasi_manual_catat(
  bigint, text, text, numeric, date, text, text, text) from public, anon;
grant execute on function public.donasi_manual_catat(
  bigint, text, text, numeric, date, text, text, text) to authenticated;

-- Verifikasi sesudah jalan:
-- select proname from pg_proc where proname = 'donasi_manual_catat';
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name = 'donations'
--    and column_name in ('sumber','bukti_manual','dicatat_oleh');

-- Mengubah donasi manual: hanya Founder sampai Pengawas (tingkat <= 2).
create or replace function public.donasi_manual_ubah(
  p_id bigint,
  p_campaign_id bigint,
  p_nama_tampil text,
  p_email text,
  p_jumlah numeric,
  p_tanggal date,
  p_metode text,
  p_bukti text,
  p_pesan text
)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_lama public.donations%rowtype;
begin
  if public.sapa_tingkat_saya() > 2 then
    raise exception 'Donasi manual hanya boleh diubah Founder sampai Pengawas.';
  end if;
  select * into v_lama from public.donations
   where id = p_id and sumber = 'manual' for update;
  if not found then
    raise exception 'Donasi manual tidak ditemukan.';
  end if;
  if p_campaign_id is null or not exists (
       select 1 from public.campaigns where id = p_campaign_id) then
    raise exception 'Campaign tidak ditemukan.';
  end if;
  if coalesce(trim(p_nama_tampil), '') = '' then
    raise exception 'Nama donatur tampil wajib diisi.';
  end if;
  if coalesce(p_jumlah, 0) <= 0 then
    raise exception 'Nominal donasi harus lebih dari Rp0.';
  end if;
  if p_tanggal is null or p_tanggal > current_date then
    raise exception 'Tanggal donasi diterima tidak boleh kosong atau melebihi hari ini.';
  end if;
  if coalesce(trim(p_metode), '') not in
     ('Transfer Bank','Tunai','E-Wallet','QRIS Manual','Lainnya') then
    raise exception 'Metode donasi manual tidak dikenal.';
  end if;
  if p_bukti is not null and p_bukti not like 'pribadi:berkas-admin/donasi-manual-%' then
    raise exception 'Bukti donasi manual tidak sah.';
  end if;

  -- Lepaskan dari campaign lama, pasang ke campaign baru (boleh sama).
  update public.campaigns
     set terkumpul = greatest(0, coalesce(terkumpul, 0) - v_lama.jumlah),
         donatur = greatest(0, coalesce(donatur, 0) - 1)
   where id = v_lama.campaign_id;
  update public.campaigns
     set terkumpul = coalesce(terkumpul, 0) + p_jumlah,
         donatur = coalesce(donatur, 0) + 1
   where id = p_campaign_id;

  update public.donations
     set campaign_id = p_campaign_id,
         nama_tampil = trim(p_nama_tampil),
         email = nullif(lower(trim(coalesce(p_email, ''))), ''),
         jumlah = p_jumlah,
         metode = trim(p_metode),
         pesan = nullif(trim(coalesce(p_pesan, '')), ''),
         bukti_manual = coalesce(p_bukti, bukti_manual),
         dibuat_pada = (p_tanggal::timestamp + time '12:00')
                         at time zone 'Asia/Jakarta'
   where id = p_id;
  return p_id;
end $$;

revoke all on function public.donasi_manual_ubah(
  bigint, bigint, text, text, numeric, date, text, text, text)
  from public, anon;
grant execute on function public.donasi_manual_ubah(
  bigint, bigint, text, text, numeric, date, text, text, text)
  to authenticated;
