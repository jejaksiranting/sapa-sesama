-- Profil Saya + Pengaturan SAPA Sesama.
-- Identitas (nama, NIK, alamat) terkunci otomatis sesudah lengkap;
-- mengubahnya lewat CS SAPA/admin. Akun Terhubung (WhatsApp) terkunci
-- bagi yang sudah menggalang dana. Hapus akun hanya permintaan ke admin
-- lewat Kanal Admin/Pusat Kendali, tidak otomatis terhapus.
-- Jalankan sekali di Supabase SQL Editor project SAPA Sesama.

alter table public.profil_penggalang
  add column if not exists identitas_terkunci boolean not null default false,
  add column if not exists notif_donasi boolean not null default true,
  add column if not exists notif_galang boolean not null default true,
  add column if not exists notif_kabar boolean not null default true,
  add column if not exists permintaan_hapus_akun_pada timestamptz,
  add column if not exists permintaan_hapus_akun_status text;

-- Identitas lama yang sudah lengkap langsung terkunci.
update public.profil_penggalang
   set identitas_terkunci = true
 where identitas_terkunci is distinct from true
   and nullif(trim(coalesce(nama,'')),'') is not null
   and trim(coalesce(nik,'')) ~ '^[0-9]{16}$'
   and nullif(trim(coalesce(alamat,alamat_lengkap,'')),'') is not null;

create or replace function public.pengaturan_saya()
returns jsonb
language plpgsql stable security definer
set search_path = public, auth
as $$
declare
  v_email text := public.sapa_email_saya();
  v jsonb;
begin
  if v_email is null then
    raise exception 'Masuk akun dulu untuk membuka Pengaturan.';
  end if;
  select jsonb_build_object(
    'email', v_email,
    'whatsapp', p.whatsapp,
    'identitas_terkunci', coalesce(p.identitas_terkunci,false)
      or coalesce(p.profil_terkunci,false),
    'notif_donasi', coalesce(p.notif_donasi,true),
    'notif_galang', coalesce(p.notif_galang,true),
    'notif_kabar', coalesce(p.notif_kabar,true),
    'permintaan_hapus_akun_pada', p.permintaan_hapus_akun_pada,
    'permintaan_hapus_akun_status', p.permintaan_hapus_akun_status,
    'pernah_galang', exists (
      select 1 from public.campaigns c where lower(c.email_pengaju) = v_email
    ) or exists (
      select 1 from public.pengajuan j where lower(j.email) = v_email
    )
  ) into v
  from public.profil_penggalang p
  where lower(p.email) = v_email;
  if v is null then
    v := jsonb_build_object(
      'email', v_email, 'whatsapp', null, 'identitas_terkunci', false,
      'notif_donasi', true, 'notif_galang', true, 'notif_kabar', true,
      'permintaan_hapus_akun_pada', null,
      'permintaan_hapus_akun_status', null,
      'pernah_galang', exists (
        select 1 from public.campaigns c where lower(c.email_pengaju) = v_email
      ) or exists (
        select 1 from public.pengajuan j where lower(j.email) = v_email
      ));
  end if;
  return v;
end $$;

revoke all on function public.pengaturan_saya() from public, anon;
grant execute on function public.pengaturan_saya() to authenticated;

-- Simpan profil pemilik: sama seperti sebelumnya, ditambah pengunci
-- identitas otomatis, pengunci WhatsApp penggalang, dan saklar
-- Pemberitahuan. Nilai yang sama persis dengan data lama tetap boleh
-- dikirim formulir; yang ditolak hanya perubahan data terkunci.
create or replace function public.profil_saya_simpan(p_isi jsonb)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_email text := public.sapa_email_saya();
  v_kolom text;
  v_putih text[] := array[
    'nama','whatsapp','nik','alamat','alamat_lengkap','wilayah','bio',
    'nama_tampil','foto_profil','nama_lembaga','nomor_sk',
    'nama_penanggung_jawab','minat_relawan','jenis',
    'notif_donasi','notif_galang','notif_kabar'];
  v_jenis_baru text;
  v_lama public.profil_penggalang%rowtype;
  v_ada boolean := false;
  v_pernah_galang boolean := false;
  v_kunci text;
begin
  if v_email is null then
    raise exception 'Masuk akun dulu untuk menyimpan profil.';
  end if;
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'Isi profil tidak sah.';
  end if;
  if exists (select 1 from jsonb_object_keys(p_isi) k
             where not (k = any(v_putih))) then
    raise exception 'Ada kolom profil yang tidak boleh diubah sendiri.';
  end if;
  if p_isi ? 'nik'
     and nullif(trim(coalesce(p_isi ->> 'nik', '')), '') is not null
     and trim(p_isi ->> 'nik') !~ '^[0-9]{16}$' then
    raise exception 'NIK harus 16 digit angka sesuai KTP.';
  end if;

  select * into v_lama
    from public.profil_penggalang
   where lower(email) = v_email;
  v_ada := found;

  if p_isi ? 'jenis' then
    v_jenis_baru := lower(trim(coalesce(p_isi ->> 'jenis', '')));
    if v_jenis_baru not in ('pribadi','lembaga','komunitas')
       or coalesce(lower(v_lama.jenis), '') not in ('','pribadi') then
      raise exception 'Jenis pengaju dipilih saat menggalang dana; relawan resmi ditetapkan Admin SAPA Sesama.';
    end if;
  end if;

  if v_email = 'admin.sapasesama@gmail.com'
     and not (public.sapa_tingkat_saya() <= 2
              and 'pusat' = any(public.sapa_jobdesk_saya())) then
    raise exception 'Akun platform SAPA Sesama terkunci; hanya Founder sampai Pengawas (admin pusat) yang boleh mengubahnya.';
  end if;

  if v_ada and (coalesce(v_lama.identitas_terkunci,false)
                or coalesce(v_lama.profil_terkunci,false)) then
    foreach v_kunci in array array[
      'nama','nik','alamat','alamat_lengkap','nama_lembaga','nomor_sk',
      'nama_penanggung_jawab'] loop
      if p_isi ? v_kunci
         and nullif(trim(coalesce(p_isi ->> v_kunci,'')),'')
             is distinct from
             nullif(trim(coalesce(to_jsonb(v_lama) ->> v_kunci,'')),'') then
        raise exception 'Identitasmu sudah terkunci. Untuk mengubah nama, NIK, atau alamat, hubungi CS SAPA lewat WhatsApp 0812-1444-4922 atau email cs.sahabatamal@gmail.com.';
      end if;
    end loop;
  end if;

  v_pernah_galang := exists (
      select 1 from public.campaigns c where lower(c.email_pengaju) = v_email)
    or exists (
      select 1 from public.pengajuan j where lower(j.email) = v_email);
  if v_ada and v_pernah_galang and p_isi ? 'whatsapp'
     and nullif(trim(coalesce(p_isi ->> 'whatsapp','')),'')
         is distinct from
         nullif(trim(coalesce(v_lama.whatsapp,'')),'') then
    raise exception 'Nomor WhatsApp akun penggalang dana terkunci. Untuk mengubahnya, hubungi CS SAPA lewat WhatsApp 0812-1444-4922 atau email cs.sahabatamal@gmail.com.';
  end if;

  select string_agg(format('%I = x.%I', k, k), ', ')
    into v_kolom
  from unnest(v_putih) as k
  where p_isi ? k
    and exists (select 1 from information_schema.columns c
                where c.table_schema = 'public'
                  and c.table_name = 'profil_penggalang'
                  and c.column_name = k);

  if not v_ada then
    insert into public.profil_penggalang (email)
    values (v_email)
    on conflict (email) do nothing;
  end if;

  if v_kolom is not null then
    execute format(
      'update public.profil_penggalang p set %s '
      || 'from jsonb_populate_record(null::public.profil_penggalang, $1) x '
      || 'where lower(p.email) = $2',
      v_kolom)
    using p_isi, v_email;
  end if;

  -- Terkunci otomatis hanya saat isian identitas ini dilengkapi, supaya
  -- akses perbaikan yang dibuka admin tidak tertutup oleh simpan lain.
  if p_isi ?| array['nama','nik','alamat','alamat_lengkap'] then
    update public.profil_penggalang
       set identitas_terkunci = true
     where lower(email) = v_email
       and nullif(trim(coalesce(nama,'')),'') is not null
       and trim(coalesce(nik,'')) ~ '^[0-9]{16}$'
       and nullif(trim(coalesce(alamat,alamat_lengkap,'')),'') is not null;
  end if;
  return true;
end $$;

revoke all on function public.profil_saya_simpan(jsonb) from public, anon;
grant execute on function public.profil_saya_simpan(jsonb) to authenticated;

-- Admin boleh membuka/menutup kunci identitas dari Pengguna Terdaftar
-- (permintaan ubah identitas lewat CS SAPA). Sama seperti sebelumnya,
-- hanya daftar kolomnya ditambah identitas_terkunci.
create or replace function public.profil_admin_ubah(p_email text, p_isi jsonb)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_kolom text;
  v_jumlah integer;
  v_putih text[] := array[
    'nama','nama_lembaga','nomor_sk','nama_penanggung_jawab','nama_tampil',
    'whatsapp','nik','alamat','alamat_lengkap','wilayah','bio','jenis',
    'kuota','profil_terkunci','email','minat_relawan','identitas_terkunci',
    'permintaan_hapus_akun_status'];
begin
  if not public.sapa_admin_berhak(array['campaign'], 4) then
    raise exception 'Hanya admin campaign/pusat yang boleh mengubah data pengguna.';
  end if;
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'Isi perubahan profil tidak sah.';
  end if;
  if exists (select 1 from jsonb_object_keys(p_isi) k
             where k not in ('jenis','kuota','profil_terkunci',
                             'minat_relawan','identitas_terkunci','permintaan_hapus_akun_status'))
     and public.sapa_tingkat_saya() > 2 then
    raise exception 'Hanya Founder sampai Pengawas yang boleh mengubah identitas pengguna.';
  end if;
  select string_agg(format('%I = x.%I', k, k), ', ')
    into v_kolom
  from unnest(v_putih) as k
  where p_isi ? k
    and exists (select 1 from information_schema.columns c
                where c.table_schema = 'public'
                  and c.table_name = 'profil_penggalang'
                  and c.column_name = k);
  if v_kolom is null then
    raise exception 'Tidak ada kolom profil yang boleh diubah.';
  end if;
  execute format(
    'update public.profil_penggalang p set %s '
    || 'from jsonb_populate_record(null::public.profil_penggalang, $1) x '
    || 'where lower(p.email) = lower(trim($2))',
    v_kolom)
  using p_isi, p_email;
  get diagnostics v_jumlah = row_count;
  if v_jumlah > 0 and not (p_isi ? 'identitas_terkunci')
     and p_isi ?| array['nama','nik','alamat','alamat_lengkap'] then
    update public.profil_penggalang
       set identitas_terkunci = true
     where lower(email) = lower(trim(p_email))
       and nullif(trim(coalesce(nama,'')),'') is not null
       and trim(coalesce(nik,'')) ~ '^[0-9]{16}$'
       and nullif(trim(coalesce(alamat,alamat_lengkap,'')),'') is not null;
  end if;
  return v_jumlah > 0;
end $$;

revoke all on function public.profil_admin_ubah(text, jsonb) from public, anon;
grant execute on function public.profil_admin_ubah(text, jsonb) to authenticated;

-- Permintaan hapus akun: dicatat sebagai notifikasi Kanal Admin untuk
-- diperiksa di Pusat Kendali. Akun tidak terhapus otomatis.
create or replace function public.ajukan_hapus_akun_saya(p_alasan text default null)
returns text
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_email text := public.sapa_email_saya();
  v_nama text;
  v_wa text;
  v_status text;
  v_isi text;
begin
  if v_email is null then
    raise exception 'Masuk akun dulu untuk mengajukan hapus akun.';
  end if;
  insert into public.profil_penggalang (email) values (v_email)
  on conflict (email) do nothing;
  select nama, whatsapp, permintaan_hapus_akun_status
    into v_nama, v_wa, v_status
    from public.profil_penggalang
   where lower(email) = v_email;
  if v_status = 'menunggu' then
    return 'sudah-menunggu';
  end if;
  v_isi := 'Pengguna mengajukan permintaan hapus akun SAPA Sesama.'
    || E'\nNama: ' || coalesce(nullif(trim(v_nama),''), '-')
    || E'\nEmail: ' || v_email
    || E'\nWhatsApp: ' || coalesce(nullif(trim(v_wa),''), '-')
    || E'\nPernah menggalang dana: ' || case when exists (
         select 1 from public.campaigns c where lower(c.email_pengaju) = v_email)
         or exists (
         select 1 from public.pengajuan j where lower(j.email) = v_email)
       then 'ya' else 'tidak' end
    || E'\nPernah berdonasi: ' || case when exists (
         select 1 from public.donations d
          where lower(d.email) = v_email and d.status = 'sukses')
       then 'ya' else 'tidak' end
    || case when nullif(trim(coalesce(p_alasan,'')),'') is not null
       then E'\nAlasan pengguna: ' || left(trim(p_alasan), 1000) else '' end
    || E'\n\nPeriksa galang dana aktif, donasi, dan dana yang belum selesai sebelum memutuskan. Akun belum terhapus otomatis.';
  insert into public.kanal_admin (jenis, isi, untuk, dari_email, status)
  values ('Permintaan Hapus Akun', v_isi, 'semua', v_email, 'menunggu');
  update public.profil_penggalang
     set permintaan_hapus_akun_pada = now(),
         permintaan_hapus_akun_status = 'menunggu'
   where lower(email) = v_email;
  return 'terkirim';
end $$;

revoke all on function public.ajukan_hapus_akun_saya(text) from public, anon;
grant execute on function public.ajukan_hapus_akun_saya(text) to authenticated;

-- Saklar Pemberitahuan benar-benar menyaring notifikasi akun:
-- donasi masuk, galang dana (review/pencairan/kwitansi), kabar terbaru.
create or replace function public.sapa_buat_notifikasi(
  p_email text, p_campaign_id bigint, p_slug text, p_judul text, p_pesan text)
returns void language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_kolom text[] := array['email','judul','pesan','campaign_id','slug'];
  v_nilai text[] := array['$1','$2','$3','$4','$5'];
  v_opsional text;
  v_izin boolean;
begin
  if p_email is null or trim(p_email) = '' then
    return;
  end if;
  select case
           when p_judul ilike '%donasi masuk%' then coalesce(p.notif_donasi,true)
           when p_judul ilike '%kabar terbaru%' then coalesce(p.notif_kabar,true)
           else coalesce(p.notif_galang,true)
         end
    into v_izin
    from public.profil_penggalang p
   where lower(p.email) = lower(p_email);
  if v_izin is false then
    return;
  end if;
  foreach v_opsional in array array['kanal','tujuan','status'] loop
    if exists (select 1 from information_schema.columns
               where table_schema='public'
                 and table_name='notifikasi_penggalang'
                 and column_name=v_opsional) then
      v_kolom := v_kolom || v_opsional;
      v_nilai := v_nilai || case v_opsional
        when 'kanal' then '''akun'''
        when 'tujuan' then '$1'
        else '''siap_dikirim''' end;
    end if;
  end loop;
  if exists (select 1 from information_schema.columns
             where table_schema='public'
               and table_name='notifikasi_penggalang'
               and column_name='dibuat') then
    v_kolom := v_kolom || 'dibuat';
    v_nilai := v_nilai || 'now()';
  end if;
  execute format('insert into public.notifikasi_penggalang (%s) values (%s)',
                 array_to_string(v_kolom, ','),
                 array_to_string(v_nilai, ','))
    using lower(p_email), p_judul, p_pesan, p_campaign_id, p_slug;
end $$;
revoke all on function public.sapa_buat_notifikasi(text,bigint,text,text,text)
  from public, anon, authenticated;

create or replace function public.sapa_notif_donasi_masuk()
returns trigger language plpgsql security definer
set search_path = public, auth
as $$
declare v_judul text; v_slug text; v_email text;
begin
  if new.status = 'sukses'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    select c.judul, c.slug, c.email_pengaju into v_judul, v_slug, v_email
      from public.campaigns c where c.id = new.campaign_id;
    if v_email is not null and lower(v_email) is distinct from lower(coalesce(new.email,'')) then
      perform public.sapa_buat_notifikasi(
        v_email, new.campaign_id, v_slug,
        'Donasi Masuk — SAPA Sesama',
        'Donasi sebesar Rp' || to_char(coalesce(new.jumlah,0), 'FM999G999G999G999')
        || ' masuk untuk galang dana "' || coalesce(v_judul,'') || '".');
    end if;
  end if;
  return new;
end $$;

drop trigger if exists audit_notif_donasi_masuk on public.donations;
create trigger audit_notif_donasi_masuk
after insert or update of status on public.donations
for each row execute function public.sapa_notif_donasi_masuk();

create or replace function public.sapa_notif_kabar_terbaru()
returns trigger language plpgsql security definer
set search_path = public, auth
as $$
declare v_judul text; v_slug text; v_pemilik text; v_donatur record;
begin
  if new.campaign_id is null then
    return new;
  end if;
  select c.judul, c.slug, c.email_pengaju into v_judul, v_slug, v_pemilik
    from public.campaigns c where c.id = new.campaign_id;
  for v_donatur in
    select distinct lower(d.email) as email
      from public.donations d
     where d.campaign_id = new.campaign_id
       and d.status = 'sukses'
       and nullif(trim(coalesce(d.email,'')),'') is not null
       and lower(d.email) is distinct from lower(coalesce(v_pemilik,''))
  loop
    perform public.sapa_buat_notifikasi(
      v_donatur.email, new.campaign_id, v_slug,
      'Kabar Terbaru — SAPA Sesama',
      'Ada kabar terbaru pada galang dana "' || coalesce(v_judul,'') || '": '
      || coalesce(nullif(trim(new.judul),''), 'Kabar Terbaru')
      || case when nullif(trim(coalesce(new.ringkasan,'')),'') is not null
         then E'\n\n' || left(trim(new.ringkasan), 1000) else '' end);
  end loop;
  return new;
end $$;

drop trigger if exists audit_notif_kabar_terbaru on public.reports;
create trigger audit_notif_kabar_terbaru
after insert on public.reports
for each row execute function public.sapa_notif_kabar_terbaru();
