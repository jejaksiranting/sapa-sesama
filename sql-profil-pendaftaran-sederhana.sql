-- Pendaftaran sederhana SAPA Sesama:
-- akun baru hanya nama, WhatsApp, email, kata sandi/Google, dan tanda
-- minat relawan. Jenis pengaju, NIK, dan alamat baru diminta saat
-- menggalang dana atau resmi menjadi relawan.
-- Jalankan sekali di Supabase SQL Editor project SAPA Sesama.

alter table public.profil_penggalang
  add column if not exists minat_relawan boolean not null default false;

-- Pengguna lama yang sudah tercatat relawan dianggap berminat; status
-- relawan resminya tidak diubah oleh SQL ini.
update public.profil_penggalang
   set minat_relawan = true
 where lower(coalesce(jenis, '')) like '%relawan%'
   and minat_relawan is distinct from true;

-- Simpan profil pemilik lewat fungsi server khusus. Upsert langsung dari
-- browser ditolak pengamanan tahap 2 karena authenticated hanya boleh
-- membaca kolom publik profil. Fungsi ini mengambil email dari sesi,
-- memeriksa daftar kolom yang boleh diubah pemilik, dan tidak mengizinkan
-- pemilik menaikkan jenis relawan resmi, kuota, atau kunci profil sendiri.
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
    'nama_penanggung_jawab','minat_relawan','jenis'];
  v_jenis_baru text;
  v_jenis_lama text;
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

  select lower(coalesce(jenis, '')) into v_jenis_lama
    from public.profil_penggalang
   where lower(email) = v_email;

  -- Jenis hanya boleh dilengkapi dari cadangan pendaftaran lama menjadi
  -- pribadi/lembaga/komunitas. Relawan resmi tetap keputusan admin.
  if p_isi ? 'jenis' then
    v_jenis_baru := lower(trim(coalesce(p_isi ->> 'jenis', '')));
    if v_jenis_baru not in ('pribadi','lembaga','komunitas')
       or coalesce(v_jenis_lama, '') not in ('','pribadi') then
      raise exception 'Jenis pengaju dipilih saat menggalang dana; relawan resmi ditetapkan Admin SAPA Sesama.';
    end if;
  end if;

  if v_email = 'admin.sapasesama@gmail.com'
     and not (public.sapa_tingkat_saya() <= 2
              and 'pusat' = any(public.sapa_jobdesk_saya())) then
    raise exception 'Akun platform SAPA Sesama terkunci; hanya Founder sampai Pengawas (admin pusat) yang boleh mengubahnya.';
  end if;

  select string_agg(format('%I = x.%I', k, k), ', ')
    into v_kolom
  from unnest(v_putih) as k
  where p_isi ? k
    and exists (select 1 from information_schema.columns c
                where c.table_schema = 'public'
                  and c.table_name = 'profil_penggalang'
                  and c.column_name = k);

  if not exists (select 1 from public.profil_penggalang
                  where lower(email) = v_email) then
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
  return true;
end $$;

revoke all on function public.profil_saya_simpan(jsonb) from public, anon;
grant execute on function public.profil_saya_simpan(jsonb) to authenticated;

-- Admin boleh mencatat/menghapus tanda minat dari Ubah Data Pengguna.
-- Definisi ini sama dengan profil_admin_ubah yang sudah ada, hanya daftar
-- kolomnya ditambah minat_relawan.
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
    'kuota','profil_terkunci','email','minat_relawan'];
begin
  if not public.sapa_admin_berhak(array['campaign'], 4) then
    raise exception 'Hanya admin campaign/pusat yang boleh mengubah data pengguna.';
  end if;
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'Isi perubahan profil tidak sah.';
  end if;
  if exists (select 1 from jsonb_object_keys(p_isi) k
             where k not in ('jenis','kuota','profil_terkunci','minat_relawan'))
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
  return v_jumlah > 0;
end $$;

revoke all on function public.profil_admin_ubah(text, jsonb) from public, anon;
grant execute on function public.profil_admin_ubah(text, jsonb) to authenticated;
