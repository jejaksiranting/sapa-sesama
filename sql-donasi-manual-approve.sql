-- Konfirmasi donasi manual publik -> menunggu persetujuan Pusat Kendali.
-- Jalankan sekali di Supabase SQL Editor, lalu hapus berkas sementara ini
-- dari repo publik. Prasyarat: sql-donasi-manual.sql sudah jalan
-- (kolom sumber/bukti_manual/dicatat_oleh + RPC catat/ubah).

alter table public.donations
  add column if not exists whatsapp_donatur text,
  add column if not exists alasan_tolak text,
  add column if not exists diputuskan_oleh text,
  add column if not exists diputuskan_pada timestamptz,
  add column if not exists diajukan_pada timestamptz;

-- Bukti dari donatur publik: hanya boleh unggah (insert) ke awalan khusus
-- di bucket pribadi; membaca tetap hanya admin (policy baca lama).
-- Policy restrictive lama membatasi insert ke pengajuan/berkas-admin/
-- kwitansi dan mewajibkan email sesi, jadi diganti versi yang juga
-- mengizinkan awalan donasi-manual-publik/ untuk anon/authenticated.
do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage.objects tidak ditemukan; policy bukti dilewati.';
    return;
  end if;
  execute 'drop policy if exists donasi_manual_publik_unggah on storage.objects';
  execute 'create policy donasi_manual_publik_unggah on storage.objects '
       || 'for insert to anon, authenticated with check '
       || '(bucket_id = ''berkas-pribadi'' '
       || 'and split_part(name, ''/'', 1) = ''donasi-manual-publik'')';
  execute 'drop policy if exists audit_batas_berkas_pribadi_unggah on storage.objects';
  execute 'create policy audit_batas_berkas_pribadi_unggah on storage.objects '
       || 'as restrictive for insert to anon, authenticated with check '
       || '(bucket_id <> ''berkas-pribadi'' '
       || 'or split_part(name, ''/'', 1) = ''donasi-manual-publik'' '
       || 'or (public.sapa_email_saya() is not null '
       || 'and split_part(name, ''/'', 1) in (''pengajuan'',''berkas-admin'',''kwitansi'')))';
end $$;

-- Donatur mengajukan konfirmasi: status menunggu_persetujuan,
-- terkumpul/donatur campaign TIDAK berubah, notifikasi Kanal Admin dibuat.
create or replace function public.donasi_manual_ajukan(
  p_campaign_id bigint,
  p_nama_tampil text,
  p_email text,
  p_whatsapp text,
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
  v_slug text;
begin
  select judul, slug into v_judul, v_slug
    from public.campaigns where id = p_campaign_id;
  if not found then
    raise exception 'Galang dana tidak ditemukan.';
  end if;
  if coalesce(trim(p_nama_tampil), '') = '' then
    raise exception 'Nama donatur tampil wajib diisi.';
  end if;
  if coalesce(p_jumlah, 0) < 1000 then
    raise exception 'Nominal donasi minimal Rp1.000.';
  end if;
  if p_tanggal is null or p_tanggal > current_date then
    raise exception 'Tanggal transfer tidak boleh kosong atau melebihi hari ini.';
  end if;
  if coalesce(trim(p_metode), '') not in
     ('Transfer Bank','Tunai','E-Wallet','QRIS Manual','Lainnya') then
    raise exception 'Metode donasi manual tidak dikenal.';
  end if;
  if p_bukti is null
     or p_bukti not like 'pribadi:donasi-manual-publik/%' then
    raise exception 'Bukti transfer wajib diunggah.';
  end if;
  if exists (select 1 from public.donations where bukti_manual = p_bukti) then
    raise exception 'Bukti transfer ini sudah pernah dikirim.';
  end if;

  insert into public.donations
    (campaign_id, nama_tampil, email, whatsapp_donatur, jumlah, status,
     metode, pesan, order_id, potongan_midtrans, sumber, bukti_manual,
     dicatat_oleh, dibuat_pada, diajukan_pada)
  values
    (p_campaign_id, left(trim(p_nama_tampil), 60),
     nullif(lower(trim(coalesce(p_email, ''))), ''),
     nullif(trim(coalesce(p_whatsapp, '')), ''),
     p_jumlah, 'menunggu_persetujuan', trim(p_metode),
     nullif(left(trim(coalesce(p_pesan, '')), 500), ''),
     'MANUAL-AJUAN-' || to_char(now(), 'YYYYMMDDHH24MISS') || '-' ||
       substr(md5(random()::text || clock_timestamp()::text), 1, 8),
     0, 'manual', p_bukti, null,
     (p_tanggal::timestamp + time '12:00') at time zone 'Asia/Jakarta',
     now())
  returning id into v_id;

  insert into public.kanal_admin
    (jenis, isi, untuk, dari_email, status, campaign_id)
  values
    ('Donasi Manual Menunggu Persetujuan',
     'Konfirmasi donasi manual Rp' ||
       to_char(p_jumlah, 'FM999G999G999') || ' dari ' ||
       trim(p_nama_tampil) || ' untuk "' || v_judul || '"' ||
       case when v_slug is not null
            then ' (sapasesama.github.io/' || v_slug || ')' else '' end ||
       E'.\nPeriksa bukti transfer dan mutasi rekening, lalu Setujui (Approve) atau Tolak di Pusat Kendali menu Donasi Masuk.' ||
       E'\nID donasi: ' || v_id,
     'keuangan',
     nullif(lower(trim(coalesce(p_email, ''))), ''),
     'menunggu', p_campaign_id);

  return v_id;
end $$;

revoke all on function public.donasi_manual_ajukan(
  bigint, text, text, text, numeric, date, text, text, text) from public;
grant execute on function public.donasi_manual_ajukan(
  bigint, text, text, text, numeric, date, text, text, text)
  to anon, authenticated;

-- Admin keuangan/pusat memutuskan: approve -> sukses + terkumpul naik;
-- tolak -> ditolak + alasan wajib, terkumpul tidak berubah.
create or replace function public.donasi_manual_putuskan(
  p_id bigint,
  p_setujui boolean,
  p_alasan text
)
returns bigint
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_donasi public.donations%rowtype;
begin
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh memutuskan donasi manual.';
  end if;
  select * into v_donasi from public.donations
   where id = p_id and sumber = 'manual'
     and status = 'menunggu_persetujuan'
   for update;
  if not found then
    raise exception 'Donasi manual menunggu persetujuan tidak ditemukan (mungkin sudah diputuskan).';
  end if;
  if not p_setujui and coalesce(trim(p_alasan), '') = '' then
    raise exception 'Penolakan wajib disertai alasan.';
  end if;

  if p_setujui then
    update public.donations
       set status = 'sukses',
           alasan_tolak = null,
           diputuskan_oleh = public.sapa_email_saya(),
           diputuskan_pada = now()
     where id = p_id;
    update public.campaigns
       set terkumpul = coalesce(terkumpul, 0) + v_donasi.jumlah,
           donatur = coalesce(donatur, 0) + 1
     where id = v_donasi.campaign_id;
  else
    update public.donations
       set status = 'ditolak',
           alasan_tolak = trim(p_alasan),
           diputuskan_oleh = public.sapa_email_saya(),
           diputuskan_pada = now()
     where id = p_id;
  end if;

  update public.kanal_admin
     set status = case when p_setujui then 'disetujui' else 'ditolak' end,
         dibaca = true
   where jenis = 'Donasi Manual Menunggu Persetujuan'
     and status = 'menunggu'
     and isi like '%ID donasi: ' || p_id;

  return p_id;
end $$;

revoke all on function public.donasi_manual_putuskan(bigint, boolean, text)
  from public, anon;
grant execute on function public.donasi_manual_putuskan(bigint, boolean, text)
  to authenticated;

-- Ubah donasi manual (Founder-Pengawas) hanya untuk yang sudah sukses,
-- supaya pengajuan menunggu/ditolak tidak mengutak-atik terkumpul.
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
   where id = p_id and sumber = 'manual' and status = 'sukses' for update;
  if not found then
    raise exception 'Donasi manual sukses tidak ditemukan.';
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
  if p_bukti is not null
     and p_bukti not like 'pribadi:berkas-admin/donasi-manual-%'
     and p_bukti not like 'pribadi:donasi-manual-publik/%' then
    raise exception 'Bukti donasi manual tidak sah.';
  end if;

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

-- Verifikasi sesudah jalan:
-- select proname from pg_proc
--  where proname in ('donasi_manual_ajukan','donasi_manual_putuskan');
-- select column_name from information_schema.columns
--  where table_schema='public' and table_name='donations'
--    and column_name in ('whatsapp_donatur','alasan_tolak',
--                        'diputuskan_oleh','diputuskan_pada','diajukan_pada');
-- select policyname from pg_policies
--  where schemaname='storage' and tablename='objects'
--    and policyname like '%donasi_manual%';
