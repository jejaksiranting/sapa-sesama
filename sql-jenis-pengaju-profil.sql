-- Jenis Pengaju di Profil Saya SAPA Sesama.
-- Jenis pengaju + identitas terkunci otomatis sesudah lengkap; nama tampil
-- publik otomatis dari nama lembaga/komunitas atau nama lengkap; wilayah
-- opsional dan terkunci bila diisi. Status Siap Menggalang Dana dihitung
-- dari jenis + identitas lengkap + WhatsApp (antarmuka & Pusat Kendali).
-- Jalankan sekali di Supabase SQL Editor project SAPA Sesama.

alter table public.profil_penggalang
  add column if not exists wilayah_terkunci boolean not null default false;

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
    if v_jenis_baru = 'relawan' then
      v_jenis_baru := 'relawan individu';
      p_isi := jsonb_set(p_isi, '{jenis}', to_jsonb(v_jenis_baru));
    end if;
    if v_jenis_baru <> ''
       and v_jenis_baru not in ('pribadi','lembaga','komunitas','relawan individu') then
      raise exception 'Jenis pengaju tidak dikenal.';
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
      'jenis','nama','nik','alamat','alamat_lengkap','nama_lembaga','nomor_sk',
      'nama_penanggung_jawab','nama_tampil'] loop
      if p_isi ? v_kunci
         and nullif(trim(coalesce(to_jsonb(v_lama) ->> v_kunci,'')),'') is not null
         and nullif(trim(coalesce(p_isi ->> v_kunci,'')),'')
             is distinct from
             nullif(trim(coalesce(to_jsonb(v_lama) ->> v_kunci,'')),'')
         and not (v_kunci = 'nama_tampil' and (
           (lower(coalesce(p_isi ->> 'jenis', v_lama.jenis, '')) in ('lembaga','komunitas')
            and nullif(trim(coalesce(p_isi ->> 'nama_lembaga', v_lama.nama_lembaga, '')),'')
                = nullif(trim(coalesce(p_isi ->> 'nama_tampil','')),''))
           or (lower(coalesce(p_isi ->> 'jenis', v_lama.jenis, '')) not in ('lembaga','komunitas')
            and nullif(trim(coalesce(p_isi ->> 'nama', v_lama.nama, '')),'')
                = nullif(trim(coalesce(p_isi ->> 'nama_tampil','')),''))
         )) then
        raise exception 'Jenis pengaju dan identitasmu sudah terkunci. Untuk mengubah jenis pengaju, nama, NIK, atau alamat, hubungi CS SAPA lewat WhatsApp 0812-1444-4922 atau email cs.sahabatamal@gmail.com.';
      end if;
    end loop;
  end if;

  if v_ada and coalesce(v_lama.wilayah_terkunci,false)
     and p_isi ? 'wilayah'
     and nullif(trim(coalesce(v_lama.wilayah,'')),'') is not null
     and nullif(trim(coalesce(p_isi ->> 'wilayah','')),'')
         is distinct from nullif(trim(coalesce(v_lama.wilayah,'')),'') then
    raise exception 'Wilayahmu sudah terkunci. Untuk mengubahnya, hubungi CS SAPA lewat WhatsApp 0812-1444-4922 atau email cs.sahabatamal@gmail.com.';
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

  -- Nama tampil publik selalu otomatis dari nama lembaga/komunitas atau
  -- nama lengkap; pengguna tidak dapat mengisinya bebas.
  if p_isi ?| array['jenis','nama','nama_lembaga','nama_tampil'] then
    update public.profil_penggalang
       set nama_tampil = case
         when lower(coalesce(jenis,'')) in ('lembaga','komunitas')
              and nullif(trim(coalesce(nama_lembaga,'')),'') is not null
           then trim(nama_lembaga)
         else nullif(trim(coalesce(nama,'')),'')
       end
     where lower(email) = v_email;
  end if;

  -- Wilayah opsional: terkunci otomatis hanya bila diisi dan disimpan.
  if p_isi ? 'wilayah'
     and nullif(trim(coalesce(p_isi ->> 'wilayah','')),'') is not null then
    update public.profil_penggalang
       set wilayah_terkunci = true
     where lower(email) = v_email;
  end if;

  -- Terkunci otomatis hanya saat isian identitas ini dilengkapi, supaya
  -- akses perbaikan yang dibuka admin tidak tertutup oleh simpan lain.
  if p_isi ?| array['jenis','nama','nik','alamat','alamat_lengkap','nama_lembaga'] then
    update public.profil_penggalang
       set identitas_terkunci = true
     where lower(email) = v_email
       and lower(coalesce(jenis,'')) in ('pribadi','lembaga','komunitas','relawan individu','relawan')
       and (lower(coalesce(jenis,'')) not in ('lembaga','komunitas')
            or nullif(trim(coalesce(nama_lembaga,'')),'') is not null)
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
    'kuota','profil_terkunci','email','minat_relawan','identitas_terkunci','wilayah_terkunci',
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
                             'minat_relawan','identitas_terkunci','wilayah_terkunci','permintaan_hapus_akun_status'))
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
     and p_isi ?| array['jenis','nama','nik','alamat','alamat_lengkap','nama_lembaga'] then
    update public.profil_penggalang
       set identitas_terkunci = true
     where lower(email) = lower(trim(p_email))
       and lower(coalesce(jenis,'')) in ('pribadi','lembaga','komunitas','relawan individu','relawan')
       and (lower(coalesce(jenis,'')) not in ('lembaga','komunitas')
            or nullif(trim(coalesce(nama_lembaga,'')),'') is not null)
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
