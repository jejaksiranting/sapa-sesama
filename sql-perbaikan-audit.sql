-- ============================================================================
-- SAPA Sesama — Perbaikan audit keamanan Supabase (RLS, kolom sensitif, RPC)
-- File ini TIDAK dijalankan otomatis. Tinjau dulu, jalankan manual di
-- Supabase SQL Editor sesudah prasyarat di bawah terpenuhi.
-- ============================================================================
--
-- SUMBER NAMA TABEL/KOLOM
--   Dibaca dari repo ini (assets/utama.js, tahap2.js, admin.js,
--   admin-atur.js, admin-dana.js, kanal.js). Skema persis di Supabase tidak
--   ada di repo, jadi file ini:
--     * memeriksa tabel/kolom inti lebih dulu dan BERHENTI (rollback) bila
--       ada yang tidak sesuai, bukan menebak;
--     * memakai DO block + information_schema untuk kolom opsional;
--     * idempotent: aman dijalankan ulang (policy/trigger/function/view
--       dibuat ulang dengan nama yang sama).
--
-- PRASYARAT WAJIB SEBELUM MENJALANKAN
--   1. Backup / Point-in-Time Recovery aktif, atau minimal ekspor skema +
--      data tabel: campaigns, pengajuan, donations, pencairan,
--      kwitansi_pencairan, profil_penggalang, admin_peran,
--      notifikasi_penggalang, draft_galang, storage bucket berkas-pribadi.
--   2. Jalankan dulu query AUDIT di Bagian 0 (masih berupa komentar) dan
--      simpan hasilnya: daftar policy lama, grant kolom, status RLS,
--      bucket publik/tidak, slug ganda, pengajuan yatim.
--   3. Pastikan Edge Functions pembayaran (midtrans-create, midtrans-notify,
--      midtrans-status) dan buat-akun-staf memakai SERVICE ROLE, bukan anon
--      key / JWT pengguna. File ini menutup insert/update donations untuk
--      anon & authenticated biasa; bila Edge Function ternyata memakai anon
--      key, donasi akan berhenti tercatat. Service role melewati RLS.
--      CATATAN: karena service role melewati trigger penjaga admin_peran,
--      Edge Function buat-akun-staf WAJIB memeriksa sendiri bahwa pemanggil
--      adalah admin yang berhak (tingkat + jobdesk) sebelum membuat/
--      mengubah akun staf. SQL tidak bisa menutup celah di dalam function itu.
--   4. Identitas pemilik di aplikasi saat ini adalah EMAIL
--      (campaigns.email_pengaju, pengajuan.email, pencairan.email, dst),
--      bukan auth.uid(). Semua policy di sini mengikuti pola itu:
--      lower(auth.jwt()->>'email'). Akibatnya email akun tidak boleh
--      diganti sembarangan tanpa memindahkan kepemilikan baris-barisnya.
--   5. Bucket berkas-pribadi akan dijadikan TIDAK publik. Aplikasi saat ini
--      hanya mengunggah ke bucket itu dan admin membuka berkas lewat
--      createSignedUrl (admin.js), jadi seharusnya aman. Periksa dulu tidak
--      ada tautan publik /storage/v1/object/public/berkas-pribadi/ yang
--      tersebar; tautan seperti itu akan mati (memang seharusnya mati).
--
-- DUA TAHAP — PENTING, JANGAN DILOMPATI
--   TAHAP 1 (langsung aktif saat file ini dijalankan):
--     view publik kolom aman, fungsi cek admin (tingkat + jobdesk),
--     policy RLS permisif + RESTRICTIVE (restrictive membatasi policy lama
--     yang mungkin terlalu longgar, tanpa harus menghapusnya), trigger
--     penjaga eskalasi admin/pusat, trigger notifikasi, RPC atomik buat
--     campaign+pengajuan, RPC setujui/tolak pencairan atomik, policy
--     storage berkas-pribadi. Tahap 1 dirancang tidak memutus aplikasi
--     yang sekarang berjalan.
--   TAHAP 2 (penguncian kolom sensitif) SENGAJA MATI secara bawaan:
--     variabel terapkan_tahap2 := false di Bagian 11.
--     Alasannya: aplikasi sekarang masih membaca campaigns.select("*"),
--     pengajuan.select("*"), pencairan.select("*"), donations.select("*"),
--     admin_peran.select("*") dan kolom sensitif pemilik (nik_penerima,
--     nomor_kk_penerima, bpjs_nomor, alamat_penerima, dst). Di PostgreSQL,
--     SELECT * gagal total bila satu kolom saja dicabut haknya. Jadi
--     mencabut kolom sensitif SEBELUM JavaScript dipindah ke view/RPC di
--     file ini akan memutus halaman publik, Galang Dana Saya, dan panel
--     admin. Urutan yang benar:
--       a. Jalankan file ini apa adanya (Tahap 1).
--       b. JavaScript repo ini sudah dipindah: publik -> campaign_publik /
--          donasi_publik / pencairan_publik / profil_publik; pemilik ->
--          campaign_saya_lengkap(), pengajuan_saya(), pencairan_saya(),
--          kwitansi_saya(), notifikasi_saya(), draft_saya(),
--          donasi_saya_lengkap(), rutin_saya(), campaign_saya_ubah();
--          admin -> campaign_admin_lengkap()/ringkas, pengajuan_admin(),
--          donasi_admin_lengkap(), pencairan_admin(), kwitansi_admin(),
--          profil_penggalang_admin(), admin_peran_ringkas/semua(),
--          kanal_admin_semua(), ringkasan_admin(). Cadangan tabel langsung
--          di JS hanya jalan bila RPC belum terpasang (PGRST202).
--       c. Uji sebagai pengunjung belum masuk, penggalang, admin campaign,
--          admin keuangan, admin tampilan, dan Founder.
--       d. Baru ubah terapkan_tahap2 := true, jalankan
--          set sapa.tahap2_konfirmasi = 'SUDAH_UJI_PERAN'; pada sesi yang
--          sama, lalu jalankan ulang file ini. Tanpa konfirmasi itu
--          Bagian 11 berhenti dengan exception (pengaman anti-aktivasi
--          tidak sengaja).
--     Selama Tahap 2 belum aktif, kolom sensitif pada baris campaign publik
--     dan profil masih bisa terbaca oleh siapa pun yang tahu anon key bila
--     policy lama memang mengizinkannya. Itu risiko sisa yang disadari,
--     bukan sudah tertutup. View publik saja tidak menutup tabel aslinya.
--
-- ASUMSI BERISIKO (periksa di hasil audit Bagian 0)
--   * campaigns.id, pengajuan.id, pencairan.id bertipe bigint/serial
--     (JavaScript memperlakukannya sebagai angka). Bila uuid, ubah tipe
--     parameter RPC p_id dan variabel id di file ini.
--   * campaigns.rincian dan pencairan.rincian_pos adalah jsonb berisi
--     array [nama_pos, nominal, [[nama_sub, nominal], ...]] seperti yang
--     dibangun JavaScript. Bila tipenya json, cast di RPC tetap jalan;
--     bila text, RPC pencairan akan menolak dengan pesan jelas.
--   * Status yang dipakai: campaigns aktif/selesai/arsip; pengajuan
--     menunggu/disetujui/ditolak; donations pending/sukses/gagal/
--     kedaluwarsa; pencairan & kwitansi menunggu/disetujui/ditolak.
--   * Rumus saldo mengikuti JavaScript: bersih = terkumpul - iklan_terpakai
--     - admin_bank_terpotong; sisa = bersih - 10% yayasan - 5% platform
--     - dicairkan (dicairkan sudah termasuk admin_bank_transfer tahap
--     sebelumnya). Bila campaign selesai dan kunci_yayasan/kunci_platform
--     terisi, angka kunci itu yang dipakai.
--   * Jobdesk admin_peran.jobdesk berisi daftar dipisah koma dari:
--     pusat, campaign, keuangan, tampilan, kabar, sapa (kolom peran adalah
--     cadangan lama). Tingkat: 0 Founder, 1 Ketua Umum, 2 Wakil/Sekretaris/
--     Bendahara/Pengawas, 3 Admin bidang, 4 Staf.
-- ============================================================================


-- ============================================================================
-- BAGIAN 0 — QUERY AUDIT (jalankan manual satu-satu SEBELUM file ini;
-- sengaja dikomentari supaya tidak ikut tereksekusi)
-- ============================================================================
-- 0.1 Tabel, kolom, tipe:
--   select table_name, column_name, data_type, is_nullable
--   from information_schema.columns
--   where table_schema='public'
--     and table_name in ('campaigns','pengajuan','donations','pencairan',
--       'kwitansi_pencairan','profil_penggalang','admin_peran',
--       'notifikasi_penggalang','draft_galang','reports')
--   order by table_name, ordinal_position;
--
-- 0.2 RLS aktif atau tidak:
--   select relname, relrowsecurity, relforcerowsecurity
--   from pg_class where relnamespace='public'::regnamespace
--     and relkind='r' order by relname;
--
-- 0.3 Policy yang sekarang ada (perhatikan policy permisif yang longgar,
--     mis. using(true) untuk anon pada tabel sensitif):
--   select schemaname, tablename, policyname, permissive, roles, cmd,
--          qual, with_check
--   from pg_policies where schemaname in ('public','storage')
--   order by tablename, policyname;
--
-- 0.4 Grant tabel & kolom untuk anon/authenticated:
--   select grantee, table_name, privilege_type
--   from information_schema.role_table_grants
--   where table_schema='public' and grantee in ('anon','authenticated')
--   order by table_name, grantee, privilege_type;
--   select grantee, table_name, column_name, privilege_type
--   from information_schema.column_privileges
--   where table_schema='public' and grantee in ('anon','authenticated')
--   order by table_name, column_name;
--
-- 0.5 Bucket storage (berkas-pribadi harus public = false):
--   select id, name, public, file_size_limit, allowed_mime_types
--   from storage.buckets;
--   select policyname, roles, cmd, qual, with_check from pg_policies
--   where schemaname='storage' and tablename='objects';
--
-- 0.6 Slug ganda (harus kosong sebelum unique index dibuat):
--   select slug, count(*) from public.campaigns
--   where slug is not null and slug<>'' group by slug having count(*)>1;
--
-- 0.7 Pengajuan yatim / campaign tanpa pengajuan:
--   select p.id, p.campaign_id, p.email from public.pengajuan p
--   left join public.campaigns c on c.id=p.campaign_id
--   where p.campaign_id is not null and c.id is null;
--
-- 0.8 Nilai status yang benar-benar ada:
--   select 'campaigns' t, status, count(*) from public.campaigns group by 2
--   union all select 'pengajuan', status, count(*) from public.pengajuan group by 2
--   union all select 'donations', status, count(*) from public.donations group by 2
--   union all select 'pencairan', status, count(*) from public.pencairan group by 2;
--
-- 0.9 Selisih dicairkan vs jumlah pencairan disetujui (harus 0;
--     dicairkan termasuk admin_bank_transfer):
--   select c.id, c.slug, c.dicairkan,
--          coalesce(sum(p.nominal+coalesce(p.admin_bank_transfer,0)),0) as jumlah_cair,
--          coalesce(c.dicairkan,0)
--            - coalesce(sum(p.nominal+coalesce(p.admin_bank_transfer,0)),0) as selisih
--   from public.campaigns c
--   left join public.pencairan p
--     on p.campaign_id=c.id and p.status='disetujui'
--   group by c.id, c.slug, c.dicairkan
--   having coalesce(c.dicairkan,0)
--        <> coalesce(sum(p.nominal+coalesce(p.admin_bank_transfer,0)),0);
-- ============================================================================


begin;

-- ----------------------------------------------------------------------------
-- BAGIAN 1 — Pemeriksaan prasyarat: berhenti bila skema tidak sesuai dugaan.
-- Lebih baik gagal total (rollback) daripada memasang policy setengah jadi
-- yang mengunci admin/penggalang dari datanya sendiri.
-- ----------------------------------------------------------------------------
do $$
declare
  v_kurang text;
begin
  select string_agg(tabel || '.' || kolom, ', ' order by tabel, kolom)
    into v_kurang
  from (values
    ('campaigns','id'),('campaigns','judul'),('campaigns','slug'),
    ('campaigns','status'),('campaigns','email_pengaju'),
    ('campaigns','target'),('campaigns','terkumpul'),('campaigns','donatur'),
    ('campaigns','dicairkan'),('campaigns','iklan_terpakai'),
    ('campaigns','admin_bank_terpotong'),('campaigns','rincian'),
    ('campaigns','tingkat_verifikasi'),('campaigns','terverifikasi'),
    ('pengajuan','id'),('pengajuan','campaign_id'),('pengajuan','email'),
    ('pengajuan','status'),('pengajuan','catatan_admin'),
    ('pengajuan','akses_perbaikan'),('pengajuan','judul'),
    ('donations','id'),('donations','campaign_id'),('donations','email'),
    ('donations','status'),('donations','jumlah'),('donations','nama_tampil'),
    ('donations','pesan'),
    ('pencairan','id'),('pencairan','campaign_id'),('pencairan','email'),
    ('pencairan','nominal'),('pencairan','pos'),('pencairan','rincian_pos'),
    ('pencairan','status'),('pencairan','keperluan'),
    ('pencairan','admin_bank_transfer'),('pencairan','tanggal_cair'),
    ('pencairan','catatan_admin'),
    ('kwitansi_pencairan','id'),('kwitansi_pencairan','campaign_id'),
    ('kwitansi_pencairan','email'),('kwitansi_pencairan','pos'),
    ('kwitansi_pencairan','status'),('kwitansi_pencairan','catatan_admin'),
    ('profil_penggalang','email'),('profil_penggalang','nama_tampil'),
    ('profil_penggalang','foto_profil'),('profil_penggalang','jenis'),
    ('profil_penggalang','kuota'),
    ('admin_peran','email'),('admin_peran','peran'),('admin_peran','jobdesk'),
    ('admin_peran','jabatan'),('admin_peran','tingkat'),
    ('notifikasi_penggalang','id'),('notifikasi_penggalang','email'),
    ('notifikasi_penggalang','judul'),('notifikasi_penggalang','pesan'),
    ('notifikasi_penggalang','campaign_id'),('notifikasi_penggalang','slug'),
    ('notifikasi_penggalang','dibaca_pada'),
    ('draft_galang','email'),('draft_galang','isi'),
    ('kanal_admin','id'),('kanal_admin','jenis'),('kanal_admin','isi'),
    ('kanal_admin','status'),('kanal_admin','dari_email'),
    ('sedekah_rutin','id'),('sedekah_rutin','email'),
    ('sedekah_rutin','campaign_id'),('sedekah_rutin','nominal'),
    ('sedekah_rutin','jadwal'),('sedekah_rutin','aktif'),
    ('sedekah_rutin','terakhir_dibayar')
  ) as wajib(tabel, kolom)
  where not exists (
    select 1 from information_schema.columns c
    where c.table_schema='public' and c.table_name=wajib.tabel
      and c.column_name=wajib.kolom
  );
  if v_kurang is not null then
    raise exception
      'BERHENTI: kolom inti tidak ditemukan: %. Periksa skema asli (Bagian 0.1) dan sesuaikan file ini dulu; tidak ada perubahan yang diterapkan.',
      v_kurang;
  end if;
end $$;


-- ----------------------------------------------------------------------------
-- BAGIAN 2 — Fungsi pembantu identitas & admin (tingkat + jobdesk).
-- SECURITY DEFINER supaya policy tidak rekursif membaca admin_peran, dan
-- supaya hasil cek tidak bergantung pada grant kolom pemanggil.
-- ----------------------------------------------------------------------------
create or replace function public.sapa_email_saya()
returns text
language sql stable security definer
set search_path = public, auth
as $$
  select lower(nullif(trim(coalesce(auth.jwt() ->> 'email', '')), ''));
$$;

-- PENTING: fungsi ini SECURITY INVOKER dan memakai session_user, bukan
-- current_user. Di dalam fungsi SECURITY DEFINER milik postgres,
-- current_user selalu postgres; bila cek service memakai current_user,
-- semua pemanggil RPC akan dianggap service role dan cek admin lolos.
create or replace function public.sapa_adalah_service()
returns boolean
language sql stable security invoker
set search_path = public, auth
as $$
  select session_user in ('service_role','postgres','supabase_admin')
      or coalesce(auth.role(), '') = 'service_role';
$$;

-- Hanya untuk trigger penjaga: true bila DML sedang berjalan di dalam
-- fungsi SECURITY DEFINER milik postgres (RPC file ini, kirim_perbaikan_
-- galang lama), bukan DML langsung dari browser. Trigger penjaga sendiri
-- SECURITY INVOKER supaya current_user mencerminkan konteks DML itu.
create or replace function public.sapa_lewat_fungsi_sistem()
returns boolean
language sql stable security invoker
set search_path = public, auth
as $$
  select current_user in ('postgres','supabase_admin')
     and session_user not in ('postgres','supabase_admin','service_role');
$$;

-- Tingkat pemanggil: 0 Founder ... 4 Staf; 99 = bukan admin.
create or replace function public.sapa_tingkat_saya()
returns integer
language sql stable security definer
set search_path = public, auth
as $$
  select coalesce(min(a.tingkat), 99)
  from public.admin_peran a
  where lower(a.email) = public.sapa_email_saya();
$$;

-- Daftar jobdesk pemanggil (jobdesk, cadangan peran lama).
create or replace function public.sapa_jobdesk_saya()
returns text[]
language sql stable security definer
set search_path = public, auth
as $$
  select coalesce(array_agg(distinct trim(j)), array[]::text[])
  from public.admin_peran a,
       lateral regexp_split_to_table(coalesce(nullif(a.jobdesk,''), a.peran, ''), ',') as j
  where lower(a.email) = public.sapa_email_saya()
    and trim(j) <> '';
$$;

-- Punya salah satu jobdesk ini? 'pusat' selalu lolos.
create or replace function public.sapa_punya_jobdesk(p_jobdesk text[])
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select public.sapa_adalah_service()
      or 'pusat' = any(public.sapa_jobdesk_saya())
      or public.sapa_jobdesk_saya() && coalesce(p_jobdesk, array[]::text[]);
$$;

create or replace function public.sapa_adalah_admin()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select public.sapa_adalah_service()
      or exists (select 1 from public.admin_peran a
                 where lower(a.email) = public.sapa_email_saya());
$$;

-- Admin dengan jobdesk tertentu DAN tingkat tidak lebih rendah dari batas
-- (angka tingkat makin kecil makin tinggi). Contoh: keuangan/pusat,
-- tingkat <= 3 -> sapa_admin_berhak(array['keuangan'], 3).
create or replace function public.sapa_admin_berhak(p_jobdesk text[], p_tingkat_maks integer default 4)
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select public.sapa_adalah_service()
      or (public.sapa_punya_jobdesk(p_jobdesk)
          and public.sapa_tingkat_saya() <= coalesce(p_tingkat_maks, 4));
$$;

revoke all on function public.sapa_email_saya() from public;
revoke all on function public.sapa_adalah_service() from public;
revoke all on function public.sapa_lewat_fungsi_sistem() from public;
revoke all on function public.sapa_tingkat_saya() from public;
revoke all on function public.sapa_jobdesk_saya() from public;
revoke all on function public.sapa_punya_jobdesk(text[]) from public;
revoke all on function public.sapa_adalah_admin() from public;
revoke all on function public.sapa_admin_berhak(text[], integer) from public;
grant execute on function public.sapa_email_saya() to anon, authenticated;
grant execute on function public.sapa_adalah_service() to anon, authenticated;
grant execute on function public.sapa_lewat_fungsi_sistem() to anon, authenticated;
grant execute on function public.sapa_tingkat_saya() to anon, authenticated;
grant execute on function public.sapa_jobdesk_saya() to anon, authenticated;
grant execute on function public.sapa_punya_jobdesk(text[]) to anon, authenticated;
grant execute on function public.sapa_adalah_admin() to anon, authenticated;
grant execute on function public.sapa_admin_berhak(text[], integer) to anon, authenticated;


-- ----------------------------------------------------------------------------
-- BAGIAN 3 — View publik kolom aman.
-- Kolom dipilih dari daftar putih yang benar-benar dipakai tampilan publik
-- (tahap2.js). TIDAK termasuk: email_pengaju, nik_penerima,
-- nomor_kk_penerima, alamat_penerima (alamat lengkap), bpjs_nomor,
-- nik_penggalang, alamat_penggalang, telepon_penggalang/penerima,
-- berkas_admin, dokumen, admin_bank_manual. pixel_meta/tag_google memang
-- disertakan: keduanya ID iklan publik yang harus dimuat browser pengunjung
-- untuk event campaign, bukan rahasia.
-- Nama/foto tampil penggalang diambil lewat join profil supaya JavaScript
-- tidak perlu lagi membaca email_pengaju untuk mencari profil.
-- View dibuat dinamis: hanya kolom yang benar-benar ada yang disertakan.
-- View sengaja TIDAK memakai security_invoker (bawaan PostgreSQL adalah
-- false): view membaca sebagai pemilik (postgres) sehingga tetap jalan
-- sesudah Tahap 2 mencabut kolom sensitif
-- dari anon/authenticated; batas barisnya dikunci di WHERE view sendiri.
-- ----------------------------------------------------------------------------
do $$
declare
  v_kolom text;
  v_join  text := '';
  v_profil text := '';
begin
  select string_agg('c.' || quote_ident(kolom), ', ' order by urut)
    into v_kolom
  from unnest(array[
    'id','judul','slug','kategori','subkategori','penggalang','target',
    'terkumpul','donatur','sisa_hari','tanggal_berakhir','dibuat_pada',
    'created_at','prioritas','foto','galeri','cerita','ajakan_singkat',
    'rincian','status','terverifikasi','tingkat_verifikasi','dicairkan',
    'iklan_terpakai','admin_bank_terpotong','kunci_yayasan','kunci_platform',
    'jenis_pengaju','jenis_campaign','nama_penerima','wilayah_tampil',
    'diagnosa','diagnosis','usia_penerima','hubungan_penggalang',
    'pixel_meta','tag_google'
  ]) with ordinality as putih(kolom, urut)
  where exists (select 1 from information_schema.columns c
                where c.table_schema='public' and c.table_name='campaigns'
                  and c.column_name=putih.kolom);

  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profil_penggalang'
               and column_name='nama_tampil')
     and exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profil_penggalang'
               and column_name='foto_profil') then
    v_join := ' left join public.profil_penggalang pr'
           || ' on lower(pr.email) = lower(c.email_pengaju)';
    v_profil := ', pr.nama_tampil as nama_tampil_penggalang'
             || ', pr.foto_profil as foto_penggalang';
  end if;

  execute 'drop view if exists public.campaign_publik';
  execute format(
    'create view public.campaign_publik as '
    || 'select %s%s from public.campaigns c%s '
    || 'where c.status in (''aktif'',''selesai'')',
    v_kolom, v_profil, v_join);
end $$;

do $$
declare v_kolom text;
begin
  select string_agg(quote_ident(kolom), ', ' order by urut) into v_kolom
  from unnest(array['id','campaign_id','nama_tampil','jumlah','pesan','dibuat_pada'])
       with ordinality as putih(kolom, urut)
  where exists (select 1 from information_schema.columns c
                where c.table_schema='public' and c.table_name='donations'
                  and c.column_name=putih.kolom);
  execute 'drop view if exists public.donasi_publik';
  execute format(
    'create view public.donasi_publik as '
    || 'select %s from public.donations where status = ''sukses''', v_kolom);
end $$;

-- Realisasi pencairan publik: tanpa email penggalang & catatan_admin.
do $$
declare v_kolom text;
begin
  select string_agg(quote_ident(kolom), ', ' order by urut) into v_kolom
  from unnest(array['id','campaign_id','nominal','keperluan','pos',
                    'rincian_pos','status','dibuat','tanggal_cair',
                    'admin_bank_transfer'])
       with ordinality as putih(kolom, urut)
  where exists (select 1 from information_schema.columns c
                where c.table_schema='public' and c.table_name='pencairan'
                  and c.column_name=putih.kolom);
  execute 'drop view if exists public.pencairan_publik';
  execute format(
    'create view public.pencairan_publik as '
    || 'select %s from public.pencairan where status = ''disetujui''', v_kolom);
end $$;

-- Profil publik: tanpa email/NIK/WhatsApp/alamat. Karena tidak ada kunci
-- publik lain, view ini hanya untuk daftar relawan/statistik; untuk profil
-- penggalang per campaign pakai kolom nama_tampil_penggalang di
-- campaign_publik.
do $$
declare v_kolom text;
begin
  select string_agg(quote_ident(kolom), ', ' order by urut) into v_kolom
  from unnest(array['nama_tampil','foto_profil','wilayah','bio','jenis'])
       with ordinality as putih(kolom, urut)
  where exists (select 1 from information_schema.columns c
                where c.table_schema='public'
                  and c.table_name='profil_penggalang'
                  and c.column_name=putih.kolom);
  execute 'drop view if exists public.profil_publik';
  execute format(
    'create view public.profil_publik as '
    || 'select %s from public.profil_penggalang', v_kolom);
end $$;

grant select on public.campaign_publik  to anon, authenticated;
grant select on public.donasi_publik    to anon, authenticated;
grant select on public.pencairan_publik to anon, authenticated;
grant select on public.profil_publik    to anon, authenticated;


-- ----------------------------------------------------------------------------
-- BAGIAN 4 — RPC baca data lengkap untuk pemilik/admin.
-- Ini pengganti select("*") + kolom sensitif sesudah Tahap 2: baris dibatasi
-- di dalam function (pemilik = email JWT; admin = cek jobdesk/tingkat),
-- bukan mengandalkan grant kolom per peran yang tidak bisa membedakan
-- pemilik dan bukan pemilik.
-- ----------------------------------------------------------------------------
create or replace function public.campaign_saya_lengkap()
returns setof public.campaigns
language sql stable security definer
set search_path = public, auth
as $$
  select c.* from public.campaigns c
  where public.sapa_email_saya() is not null
    and lower(c.email_pengaju) = public.sapa_email_saya()
  order by c.id desc;
$$;

create or replace function public.campaign_admin_lengkap()
returns setof public.campaigns
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign','sapa'], 4) then
    raise exception 'Hanya admin campaign/program SAPA/pusat yang boleh membaca data lengkap campaign.';
  end if;
  return query select c.* from public.campaigns c order by c.id desc;
end $$;

create or replace function public.pengajuan_admin()
returns setof public.pengajuan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign','sapa'], 4) then
    raise exception 'Hanya admin campaign/program SAPA/pusat yang boleh membaca pengajuan.';
  end if;
  return query select p.* from public.pengajuan p order by p.id desc;
end $$;

create or replace function public.donasi_saya()
returns setof public.donations
language sql stable security definer
set search_path = public, auth
as $$
  select d.* from public.donations d
  where public.sapa_email_saya() is not null
    and lower(d.email) = public.sapa_email_saya()
  order by d.id desc limit 100;
$$;

create or replace function public.donasi_admin()
returns setof public.donations
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh membaca data lengkap donasi.';
  end if;
  return query select d.* from public.donations d order by d.id desc limit 1000;
end $$;

create or replace function public.pencairan_saya()
returns setof public.pencairan
language sql stable security definer
set search_path = public, auth
as $$
  select p.* from public.pencairan p
  where public.sapa_email_saya() is not null
    and lower(p.email) = public.sapa_email_saya()
  order by p.id desc;
$$;

create or replace function public.pencairan_admin()
returns setof public.pencairan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    raise exception 'Hanya admin keuangan/campaign/pusat yang boleh membaca data lengkap pencairan.';
  end if;
  return query select p.* from public.pencairan p order by p.id desc;
end $$;

create or replace function public.admin_peran_saya()
returns setof public.admin_peran
language sql stable security definer
set search_path = public, auth
as $$
  select a.* from public.admin_peran a
  where public.sapa_email_saya() is not null
    and lower(a.email) = public.sapa_email_saya();
$$;

-- Daftar semua admin (termasuk NIK/NIP) hanya Founder s.d. Pengawas.
create or replace function public.admin_peran_semua()
returns setof public.admin_peran
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not (public.sapa_adalah_service() or public.sapa_tingkat_saya() <= 2) then
    raise exception 'Hanya Founder sampai Pengawas yang boleh membaca daftar admin.';
  end if;
  return query select a.* from public.admin_peran a order by a.tingkat, a.email;
end $$;

revoke all on function public.campaign_saya_lengkap() from public, anon;
revoke all on function public.campaign_admin_lengkap() from public, anon;
revoke all on function public.pengajuan_admin() from public, anon;
revoke all on function public.donasi_saya() from public, anon;
revoke all on function public.donasi_admin() from public, anon;
revoke all on function public.pencairan_saya() from public, anon;
revoke all on function public.pencairan_admin() from public, anon;
revoke all on function public.admin_peran_saya() from public, anon;
revoke all on function public.admin_peran_semua() from public, anon;
grant execute on function public.campaign_saya_lengkap() to authenticated;
grant execute on function public.campaign_admin_lengkap() to authenticated;
grant execute on function public.pengajuan_admin() to authenticated;
grant execute on function public.donasi_saya() to authenticated;
grant execute on function public.donasi_admin() to authenticated;
grant execute on function public.pencairan_saya() to authenticated;
grant execute on function public.pencairan_admin() to authenticated;
grant execute on function public.admin_peran_saya() to authenticated;
grant execute on function public.admin_peran_semua() to authenticated;


-- ----------------------------------------------------------------------------
-- BAGIAN 4B — RPC pelengkap hasil pemindahan JavaScript admin/pemilik.
-- Semua fungsi SECURITY DEFINER dengan search_path tetap; hak eksekusi
-- hanya authenticated dan pemeriksaan peran/pemilik di dalam fungsi.
-- JavaScript hanya memakai cadangan tabel langsung bila RPC ini belum
-- terpasang (PGRST202), bukan bila server menolak karena peran.
-- ----------------------------------------------------------------------------
create or replace function public.pengajuan_saya()
returns setof public.pengajuan
language sql stable security definer
set search_path = public, auth
as $$
  select p.* from public.pengajuan p
  where public.sapa_email_saya() is not null
    and lower(p.email) = public.sapa_email_saya()
  order by p.id desc;
$$;

create or replace function public.kwitansi_saya()
returns setof public.kwitansi_pencairan
language sql stable security definer
set search_path = public, auth
as $$
  select k.* from public.kwitansi_pencairan k
  where public.sapa_email_saya() is not null
    and lower(k.email) = public.sapa_email_saya()
  order by k.id desc;
$$;

create or replace function public.notifikasi_saya()
returns setof public.notifikasi_penggalang
language sql stable security definer
set search_path = public, auth
as $$
  select n.* from public.notifikasi_penggalang n
  where public.sapa_email_saya() is not null
    and lower(n.email) = public.sapa_email_saya()
  order by n.id desc
  limit 50;
$$;

create or replace function public.draft_saya()
returns setof public.draft_galang
language sql stable security definer
set search_path = public, auth
as $$
  select d.* from public.draft_galang d
  where public.sapa_email_saya() is not null
    and lower(d.email) = public.sapa_email_saya();
$$;

create or replace function public.draft_hapus_saya()
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare v_jumlah integer;
begin
  if public.sapa_email_saya() is null then
    raise exception 'Masuk akun dulu untuk menghapus draft.';
  end if;
  delete from public.draft_galang
   where lower(email) = public.sapa_email_saya();
  get diagnostics v_jumlah = row_count;
  return v_jumlah > 0;
end $$;

-- Bentuk JSON meniru embed PostgREST campaigns(judul,slug) yang dipakai UI.
create or replace function public.donasi_saya_lengkap()
returns setof jsonb
language sql stable security definer
set search_path = public, auth
as $$
  select to_jsonb(d) || jsonb_build_object(
           'campaigns',
           case when c.id is null then null
                else jsonb_build_object('judul', c.judul, 'slug', c.slug) end)
  from public.donations d
  left join public.campaigns c on c.id = d.campaign_id
  where public.sapa_email_saya() is not null
    and lower(d.email) = public.sapa_email_saya()
  order by d.id desc
  limit 100;
$$;

create or replace function public.rutin_saya()
returns setof jsonb
language sql stable security definer
set search_path = public, auth
as $$
  select to_jsonb(r) || jsonb_build_object(
           'campaigns',
           case when c.id is null then null
                else jsonb_build_object('judul', c.judul, 'slug', c.slug) end)
  from public.sedekah_rutin r
  left join public.campaigns c on c.id = r.campaign_id
  where public.sapa_email_saya() is not null
    and lower(r.email) = public.sapa_email_saya()
  order by r.id desc;
$$;

-- Ubah campaign pemilik tanpa membuka hak SELECT email_pengaju.
-- Kolom ditulis hanya dari daftar putih; angka dana, kepemilikan, status
-- verifikasi, dan id tidak dapat diubah lewat RPC ini. Status hanya boleh
-- menjadi arsip (kompensasi pembuatan gagal), bukan aktif/selesai.
create or replace function public.campaign_saya_ubah(p_id bigint, p_isi jsonb)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_kolom text;
  v_jumlah integer;
  v_putih text[] := array[
    'judul','kategori','subkategori','target','sisa_hari',
    'tanggal_berakhir','foto','galeri','cerita','ajakan_singkat',
    'rincian','slug','jenis_pengaju','jenis_campaign','nama_penerima',
    'nik_penerima','nomor_kk_penerima','alamat_penerima','wilayah_tampil',
    'diagnosa','diagnosis','usia_penerima','hubungan_penggalang',
    'nama_penggalang','nik_penggalang','alamat_penggalang',
    'telepon_penggalang','bpjs_status','bpjs_kelas','bpjs_nomor',
    'bpjs_iuran','pixel_meta','tag_google','status'];
begin
  if public.sapa_email_saya() is null then
    raise exception 'Masuk akun dulu untuk mengubah galang dana.';
  end if;
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'Isi perubahan campaign tidak sah.';
  end if;
  if p_isi ? 'status' and coalesce(p_isi ->> 'status', '') <> 'arsip' then
    raise exception 'Status campaign tidak dapat diubah lewat jalur pemilik ini.';
  end if;
  select string_agg(format('%I = x.%I', k, k), ', ')
    into v_kolom
  from unnest(v_putih) as k
  where p_isi ? k
    and exists (select 1 from information_schema.columns c
                where c.table_schema = 'public'
                  and c.table_name = 'campaigns'
                  and c.column_name = k);
  if v_kolom is null then
    raise exception 'Tidak ada kolom campaign yang boleh diubah.';
  end if;
  execute format(
    'update public.campaigns c set %s '
    || 'from jsonb_populate_record(null::public.campaigns, $1) x '
    || 'where c.id = $2 and lower(c.email_pengaju) = public.sapa_email_saya()',
    v_kolom)
  using p_isi, p_id;
  get diagnostics v_jumlah = row_count;
  return v_jumlah > 0;
end $$;

create or replace function public.campaign_saya_hapus(p_id bigint)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare v_jumlah integer;
begin
  if public.sapa_email_saya() is null then
    raise exception 'Masuk akun dulu untuk menghapus galang dana.';
  end if;
  if exists (select 1 from public.donations
             where campaign_id = p_id and status = 'sukses') then
    raise exception 'Galang dana yang sudah menerima donasi tidak dapat dihapus pemilik.';
  end if;
  delete from public.campaigns
   where id = p_id
     and lower(email_pengaju) = public.sapa_email_saya();
  get diagnostics v_jumlah = row_count;
  return v_jumlah > 0;
end $$;

-- Ringkasan campaign untuk admin non-campaign (keuangan/kabar/tampilan/
-- kanal): semua kolom operasional kecuali identitas/kontak/berkas.
create or replace function public.campaign_admin_ringkas()
returns setof jsonb
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_adalah_admin() then
    raise exception 'Hanya admin SAPA Sesama yang boleh membaca ringkasan campaign.';
  end if;
  return query
    select to_jsonb(c)
           - 'email_pengaju' - 'nik_penerima' - 'nomor_kk_penerima'
           - 'alamat_penerima' - 'telepon_penerima' - 'bpjs_nomor'
           - 'nik_penggalang' - 'alamat_penggalang' - 'telepon_penggalang'
           - 'berkas_admin' - 'dokumen' - 'pixel_meta' - 'tag_google'
    from public.campaigns c
    order by c.id desc;
end $$;

create or replace function public.pengajuan_admin_satu(p_id bigint)
returns setof public.pengajuan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign','sapa'], 4) then
    raise exception 'Hanya admin campaign/program SAPA/pusat yang boleh membaca pengajuan.';
  end if;
  return query select p.* from public.pengajuan p where p.id = p_id;
end $$;

create or replace function public.pengajuan_admin_per_campaign(p_campaign_id bigint)
returns setof public.pengajuan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign','sapa','keuangan'], 4) then
    raise exception 'Hanya admin campaign/program SAPA/keuangan/pusat yang boleh membaca pengajuan per campaign.';
  end if;
  return query
    select p.* from public.pengajuan p
    where p.campaign_id = p_campaign_id
    order by p.id desc;
end $$;

create or replace function public.pencairan_admin_satu(p_id bigint)
returns setof public.pencairan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    raise exception 'Hanya admin keuangan/campaign/pusat yang boleh membaca pencairan.';
  end if;
  return query select p.* from public.pencairan p where p.id = p_id;
end $$;

create or replace function public.kwitansi_admin()
returns setof public.kwitansi_pencairan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    raise exception 'Hanya admin keuangan/campaign/pusat yang boleh membaca kwitansi.';
  end if;
  return query select k.* from public.kwitansi_pencairan k order by k.id desc;
end $$;

create or replace function public.kwitansi_admin_satu(p_id bigint)
returns setof public.kwitansi_pencairan
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    raise exception 'Hanya admin keuangan/campaign/pusat yang boleh membaca kwitansi.';
  end if;
  return query select k.* from public.kwitansi_pencairan k where k.id = p_id;
end $$;

-- Donasi admin + ringkasan campaign untuk tabel/CSV/cetak keuangan.
create or replace function public.donasi_admin_lengkap()
returns setof jsonb
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh membaca data lengkap donasi.';
  end if;
  return query
    select to_jsonb(d) || jsonb_build_object(
             'campaigns',
             case when c.id is null then null else jsonb_build_object(
               'judul', c.judul, 'slug', c.slug,
               'nama_penerima', c.nama_penerima,
               'wilayah_tampil', c.wilayah_tampil) end)
    from public.donations d
    left join public.campaigns c on c.id = d.campaign_id
    order by d.id desc
    limit 1000;
end $$;

create or replace function public.profil_penggalang_admin()
returns setof public.profil_penggalang
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign'], 4) then
    raise exception 'Hanya admin campaign/pusat yang boleh membaca data pengguna.';
  end if;
  return query select p.* from public.profil_penggalang p;
end $$;

-- Klasifikasi pengguna tanpa mengirim seluruh email campaign/donasi mentah
-- ke browser: satu baris per email yang relevan untuk panel Pengguna.
create or replace function public.ringkasan_pengguna_admin()
returns table(email text, pernah_galang boolean,
              pernah_donasi boolean, jabatan_admin text)
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign'], 4) then
    raise exception 'Hanya admin campaign/pusat yang boleh membaca ringkasan pengguna.';
  end if;
  return query
  with gabung as (
    select lower(p.email) as email, true as galang, false as donasi,
           null::text as jabatan
    from public.pengajuan p where p.email is not null
    union all
    select lower(c.email_pengaju), true, false, null
    from public.campaigns c where c.email_pengaju is not null
    union all
    select lower(d.email), false, true, null
    from public.donations d
    where d.email is not null and d.status = 'sukses'
    union all
    select lower(a.email), false, false, a.jabatan
    from public.admin_peran a where a.email is not null
  )
  select g.email, bool_or(g.galang), bool_or(g.donasi),
         max(g.jabatan)
  from gabung g
  where g.email <> ''
  group by g.email;
end $$;

create or replace function public.profil_kontak_admin(p_email text)
returns table(nama text, whatsapp text)
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign','sapa','keuangan'], 4) then
    raise exception 'Hanya admin campaign/program SAPA/keuangan/pusat yang boleh membaca kontak penggalang.';
  end if;
  return query
    select p.nama, p.whatsapp
    from public.profil_penggalang p
    where lower(p.email) = lower(trim(coalesce(p_email, '')));
end $$;

-- Ubah/hapus profil oleh admin tanpa membuka SELECT email ke authenticated.
-- Kolom di luar jenis/kuota/kunci hanya Founder s.d. Pengawas.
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
    'kuota','profil_terkunci','email'];
begin
  if not public.sapa_admin_berhak(array['campaign'], 4) then
    raise exception 'Hanya admin campaign/pusat yang boleh mengubah data pengguna.';
  end if;
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'Isi perubahan profil tidak sah.';
  end if;
  if exists (select 1 from jsonb_object_keys(p_isi) k
             where k not in ('jenis','kuota','profil_terkunci'))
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

create or replace function public.profil_admin_hapus(p_email text)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare v_jumlah integer;
begin
  if not (public.sapa_admin_berhak(array['campaign'], 4)
          and public.sapa_tingkat_saya() <= 2) then
    raise exception 'Hanya Founder sampai Pengawas dengan jobdesk campaign/pusat yang boleh menghapus pengguna.';
  end if;
  delete from public.profil_penggalang
   where lower(email) = lower(trim(coalesce(p_email, '')));
  get diagnostics v_jumlah = row_count;
  return v_jumlah > 0;
end $$;

-- Daftar admin ringkas untuk cek tingkat/jobdesk dan pilihan instruksi:
-- tanpa NIK/NIP/WhatsApp/alamat.
create or replace function public.admin_peran_ringkas()
returns table(email text, peran text, jobdesk text, jabatan text,
              tingkat integer, nama text, id_pekerja text, foto_profil text)
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_adalah_admin() then
    raise exception 'Hanya admin SAPA Sesama yang boleh membaca daftar admin ringkas.';
  end if;
  return query
    select a.email, a.peran, a.jobdesk, a.jabatan, a.tingkat,
           a.nama, a.id_pekerja, a.foto_profil
    from public.admin_peran a
    order by a.tingkat, a.email;
end $$;

create or replace function public.kanal_admin_semua()
returns setof public.kanal_admin
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_adalah_admin() then
    raise exception 'Hanya admin SAPA Sesama yang boleh membaca Kanal Admin.';
  end if;
  return query
    select k.* from public.kanal_admin k
    order by k.id desc
    limit 100;
end $$;

create or replace function public.kanal_admin_satu(p_id bigint)
returns setof public.kanal_admin
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_adalah_admin() then
    raise exception 'Hanya admin SAPA Sesama yang boleh membaca Kanal Admin.';
  end if;
  return query select k.* from public.kanal_admin k where k.id = p_id;
end $$;

-- Angka beranda/kinerja tanpa mengirim baris donasi/pengajuan ke browser.
create or replace function public.ringkasan_admin()
returns table(pengajuan_menunggu bigint, pencairan_menunggu bigint,
              donasi_total bigint, donasi_hari_ini numeric,
              donasi_bulan_ini numeric)
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_adalah_admin() then
    raise exception 'Hanya admin SAPA Sesama yang boleh membaca ringkasan admin.';
  end if;
  return query
  select
    (select count(*) from public.pengajuan where status = 'menunggu'),
    (select count(*) from public.pencairan where status = 'menunggu'),
    (select count(*) from public.donations),
    coalesce((select sum(jumlah) from public.donations
              where status = 'sukses'
                and dibuat_pada >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'), 0),
    coalesce((select sum(jumlah) from public.donations
              where status = 'sukses'
                and dibuat_pada >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'), 0);
end $$;

-- Catatan penyesuaian pencairan oleh keuangan/campaign/sapa: menambah
-- catatan_admin pengajuan campaign tanpa membuka update pengajuan umum.
create or replace function public.pengajuan_catatan_admin(
  p_campaign_id bigint, p_catatan text)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare v_jumlah integer;
begin
  if not public.sapa_admin_berhak(array['keuangan','campaign','sapa'], 4) then
    raise exception 'Hanya admin keuangan/campaign/program SAPA/pusat yang boleh menulis catatan pengajuan.';
  end if;
  if coalesce(trim(p_catatan), '') = '' then
    raise exception 'Catatan pengajuan tidak boleh kosong.';
  end if;
  update public.pengajuan
     set catatan_admin = case when coalesce(catatan_admin, '') = ''
                              then trim(p_catatan)
                              else catatan_admin || E'\n' || trim(p_catatan) end
   where id = (select id from public.pengajuan
               where campaign_id = p_campaign_id
               order by id desc limit 1);
  get diagnostics v_jumlah = row_count;
  return v_jumlah > 0;
end $$;

-- Koreksi total dicairkan oleh admin campaign/keuangan (pengganti kolom
-- dicairkan pada payload simpanCampaign yang dicabut haknya di Tahap 2).
create or replace function public.campaign_admin_dicairkan(
  p_id bigint, p_nilai numeric)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
declare v_jumlah integer;
begin
  if not public.sapa_admin_berhak(array['campaign','keuangan'], 4) then
    raise exception 'Hanya admin campaign/keuangan/pusat yang boleh mengoreksi total dicairkan.';
  end if;
  if p_nilai is null or p_nilai < 0 then
    raise exception 'Total dicairkan tidak boleh negatif.';
  end if;
  update public.campaigns set dicairkan = p_nilai where id = p_id;
  get diagnostics v_jumlah = row_count;
  return v_jumlah > 0;
end $$;

-- Catat pencairan manual atomik: baris disetujui + total dicairkan dalam
-- satu transaksi (pengganti insert+update langsung yang diblokir Tahap 2).
create or replace function public.catat_pencairan_manual(
  p_campaign_id bigint, p_nominal numeric, p_keperluan text, p_pos text,
  p_rincian_pos jsonb, p_tanggal_cair date, p_admin_bank_transfer numeric)
returns bigint
language plpgsql security definer
set search_path = public, auth
as $$
declare v_id bigint;
begin
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh mencatat pencairan manual.';
  end if;
  if p_nominal is null or p_nominal <= 0
     or coalesce(trim(p_keperluan), '') = '' then
    raise exception 'Nominal dan keperluan pencairan wajib diisi.';
  end if;
  insert into public.pencairan
    (campaign_id, email, nominal, keperluan, pos, rincian_pos,
     tanggal_cair, admin_bank_transfer, status)
  values
    (p_campaign_id, 'admin.sapasesama@gmail.com', p_nominal,
     trim(p_keperluan), p_pos, p_rincian_pos, p_tanggal_cair,
     coalesce(p_admin_bank_transfer, 0), 'disetujui')
  returning id into v_id;
  update public.campaigns
     set dicairkan = coalesce(dicairkan, 0) + p_nominal
                     + coalesce(p_admin_bank_transfer, 0)
   where id = p_campaign_id;
  if not found then
    raise exception 'Campaign pencairan tidak ditemukan.';
  end if;
  return v_id;
end $$;

do $$
declare v_fungsi text;
begin
  foreach v_fungsi in array array[
    'pengajuan_saya()','kwitansi_saya()','notifikasi_saya()','draft_saya()',
    'draft_hapus_saya()','donasi_saya_lengkap()','rutin_saya()',
    'campaign_saya_ubah(bigint,jsonb)','campaign_saya_hapus(bigint)',
    'campaign_admin_ringkas()','pengajuan_admin_satu(bigint)',
    'pengajuan_admin_per_campaign(bigint)','pencairan_admin_satu(bigint)',
    'kwitansi_admin()','kwitansi_admin_satu(bigint)',
    'donasi_admin_lengkap()','profil_penggalang_admin()',
    'ringkasan_pengguna_admin()','profil_kontak_admin(text)',
    'profil_admin_ubah(text,jsonb)','profil_admin_hapus(text)',
    'admin_peran_ringkas()','kanal_admin_semua()','kanal_admin_satu(bigint)',
    'ringkasan_admin()','pengajuan_catatan_admin(bigint,text)',
    'campaign_admin_dicairkan(bigint,numeric)',
    'catat_pencairan_manual(bigint,numeric,text,text,jsonb,date,numeric)']
  loop
    execute format('revoke all on function public.%s from public, anon', v_fungsi);
    execute format('grant execute on function public.%s to authenticated', v_fungsi);
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- BAGIAN 5 — RLS + policy.
-- Pola: policy PERMISIF audit_* memberi jalan yang sah; policy RESTRICTIVE
-- audit_batas_* menjadi pagar atas yang tetap berlaku walaupun policy lama
-- yang longgar (mis. using(true)) masih ada, karena restrictive di-AND-kan
-- dengan gabungan policy permisif. Jadi file ini tidak perlu menghapus
-- policy lama yang namanya tidak diketahui dari repo. Sesudah Tahap 1
-- terbukti jalan, policy lama yang longgar sebaiknya tetap dihapus manual
-- berdasarkan hasil audit 0.3 supaya tidak membingungkan.
-- RLS diaktifkan tanpa FORCE: service_role (Edge Function pembayaran)
-- tetap melewati RLS seperti seharusnya.
-- ----------------------------------------------------------------------------
alter table public.campaigns            enable row level security;
alter table public.pengajuan            enable row level security;
alter table public.donations            enable row level security;
alter table public.pencairan            enable row level security;
alter table public.kwitansi_pencairan   enable row level security;
alter table public.profil_penggalang    enable row level security;
alter table public.admin_peran          enable row level security;
alter table public.notifikasi_penggalang enable row level security;
alter table public.draft_galang         enable row level security;
alter table public.kanal_admin          enable row level security;
alter table public.sedekah_rutin        enable row level security;

do $$
declare
  v_sql text;
  v_daftar text[] := array[
  -- campaigns: publik hanya aktif/selesai; pemilik barisnya; admin semua baris
  -- (kolom sensitif dibatasi Tahap 2 + RPC, bukan RLS).
  'drop policy if exists audit_campaigns_baca on public.campaigns',
  'create policy audit_campaigns_baca on public.campaigns for select to anon, authenticated using (status in (''aktif'',''selesai'') or lower(email_pengaju) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_campaigns_baca on public.campaigns',
  'create policy audit_batas_campaigns_baca on public.campaigns as restrictive for select to anon, authenticated using (status in (''aktif'',''selesai'') or lower(email_pengaju) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_campaigns_buat on public.campaigns',
  'create policy audit_campaigns_buat on public.campaigns for insert to authenticated with check (lower(email_pengaju) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_batas_campaigns_buat on public.campaigns',
  'create policy audit_batas_campaigns_buat on public.campaigns as restrictive for insert to anon, authenticated with check (lower(email_pengaju) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_campaigns_ubah on public.campaigns',
  'create policy audit_campaigns_ubah on public.campaigns for update to authenticated using (lower(email_pengaju) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa'',''keuangan''],4)) with check (lower(email_pengaju) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa'',''keuangan''],4))',
  'drop policy if exists audit_batas_campaigns_ubah on public.campaigns',
  'create policy audit_batas_campaigns_ubah on public.campaigns as restrictive for update to anon, authenticated using (lower(email_pengaju) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa'',''keuangan''],4)) with check (lower(email_pengaju) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa'',''keuangan''],4))',
  'drop policy if exists audit_campaigns_hapus on public.campaigns',
  'create policy audit_campaigns_hapus on public.campaigns for delete to authenticated using (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_campaigns_hapus on public.campaigns',
  'create policy audit_batas_campaigns_hapus on public.campaigns as restrictive for delete to anon, authenticated using (public.sapa_tingkat_saya() <= 2)',

  -- pengajuan: hanya pemilik dan admin campaign/program SAPA/pusat.
  'drop policy if exists audit_pengajuan_baca on public.pengajuan',
  'create policy audit_pengajuan_baca on public.pengajuan for select to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_batas_pengajuan_baca on public.pengajuan',
  'create policy audit_batas_pengajuan_baca on public.pengajuan as restrictive for select to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_pengajuan_buat on public.pengajuan',
  'create policy audit_pengajuan_buat on public.pengajuan for insert to authenticated with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_batas_pengajuan_buat on public.pengajuan',
  'create policy audit_batas_pengajuan_buat on public.pengajuan as restrictive for insert to anon, authenticated with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_pengajuan_ubah on public.pengajuan',
  'create policy audit_pengajuan_ubah on public.pengajuan for update to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4)) with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_batas_pengajuan_ubah on public.pengajuan',
  'create policy audit_batas_pengajuan_ubah on public.pengajuan as restrictive for update to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4)) with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign'',''sapa''],4))',
  'drop policy if exists audit_pengajuan_hapus on public.pengajuan',
  'create policy audit_pengajuan_hapus on public.pengajuan for delete to authenticated using (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_pengajuan_hapus on public.pengajuan',
  'create policy audit_batas_pengajuan_hapus on public.pengajuan as restrictive for delete to anon, authenticated using (public.sapa_tingkat_saya() <= 2)',

  -- donations: publik hanya baris sukses (kolom aman di Tahap 2/view);
  -- donatur membaca barisnya; admin membaca untuk dashboard/keuangan.
  -- Insert hanya service role (Edge Function) / admin keuangan: anon dan
  -- pengguna biasa tidak boleh membuat donasi sukses sendiri.
  'drop policy if exists audit_donations_baca on public.donations',
  'create policy audit_donations_baca on public.donations for select to anon, authenticated using (status = ''sukses'' or lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_donations_baca on public.donations',
  'create policy audit_batas_donations_baca on public.donations as restrictive for select to anon, authenticated using (status = ''sukses'' or lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_donations_buat on public.donations',
  'create policy audit_batas_donations_buat on public.donations as restrictive for insert to anon, authenticated with check (public.sapa_admin_berhak(array[''keuangan''],4))',
  'drop policy if exists audit_donations_ubah on public.donations',
  'create policy audit_donations_ubah on public.donations for update to authenticated using (public.sapa_admin_berhak(array[''keuangan''],4)) with check (public.sapa_admin_berhak(array[''keuangan''],4))',
  'drop policy if exists audit_batas_donations_ubah on public.donations',
  'create policy audit_batas_donations_ubah on public.donations as restrictive for update to anon, authenticated using (public.sapa_admin_berhak(array[''keuangan''],4)) with check (public.sapa_admin_berhak(array[''keuangan''],4))',
  'drop policy if exists audit_batas_donations_hapus on public.donations',
  'create policy audit_batas_donations_hapus on public.donations as restrictive for delete to anon, authenticated using (false)',

  -- pencairan: publik hanya yang disetujui; pemilik barisnya; admin terkait.
  'drop policy if exists audit_pencairan_baca on public.pencairan',
  'create policy audit_pencairan_baca on public.pencairan for select to anon, authenticated using (status = ''disetujui'' or lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_batas_pencairan_baca on public.pencairan',
  'create policy audit_batas_pencairan_baca on public.pencairan as restrictive for select to anon, authenticated using (status = ''disetujui'' or lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_pencairan_buat on public.pencairan',
  'create policy audit_pencairan_buat on public.pencairan for insert to authenticated with check ((lower(email) = public.sapa_email_saya() and exists (select 1 from public.campaigns c where c.id = campaign_id and lower(c.email_pengaju) = public.sapa_email_saya())) or public.sapa_admin_berhak(array[''keuangan''],4))',
  'drop policy if exists audit_batas_pencairan_buat on public.pencairan',
  'create policy audit_batas_pencairan_buat on public.pencairan as restrictive for insert to anon, authenticated with check ((lower(email) = public.sapa_email_saya() and exists (select 1 from public.campaigns c where c.id = campaign_id and lower(c.email_pengaju) = public.sapa_email_saya())) or public.sapa_admin_berhak(array[''keuangan''],4))',
  'drop policy if exists audit_pencairan_ubah on public.pencairan',
  'create policy audit_pencairan_ubah on public.pencairan for update to authenticated using ((lower(email) = public.sapa_email_saya() and status = ''menunggu'') or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4)) with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_batas_pencairan_ubah on public.pencairan',
  'create policy audit_batas_pencairan_ubah on public.pencairan as restrictive for update to anon, authenticated using ((lower(email) = public.sapa_email_saya() and status = ''menunggu'') or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4)) with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_pencairan_hapus on public.pencairan',
  'create policy audit_pencairan_hapus on public.pencairan for delete to authenticated using ((lower(email) = public.sapa_email_saya() and status = ''menunggu'') or public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_pencairan_hapus on public.pencairan',
  'create policy audit_batas_pencairan_hapus on public.pencairan as restrictive for delete to anon, authenticated using ((lower(email) = public.sapa_email_saya() and status = ''menunggu'') or public.sapa_tingkat_saya() <= 2)',

  -- kwitansi_pencairan: pemilik dan admin keuangan/campaign/pusat.
  'drop policy if exists audit_kwitansi_baca on public.kwitansi_pencairan',
  'create policy audit_kwitansi_baca on public.kwitansi_pencairan for select to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_batas_kwitansi_baca on public.kwitansi_pencairan',
  'create policy audit_batas_kwitansi_baca on public.kwitansi_pencairan as restrictive for select to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_kwitansi_buat on public.kwitansi_pencairan',
  'create policy audit_kwitansi_buat on public.kwitansi_pencairan for insert to authenticated with check ((lower(email) = public.sapa_email_saya() and exists (select 1 from public.campaigns c where c.id = campaign_id and lower(c.email_pengaju) = public.sapa_email_saya())) or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_batas_kwitansi_buat on public.kwitansi_pencairan',
  'create policy audit_batas_kwitansi_buat on public.kwitansi_pencairan as restrictive for insert to anon, authenticated with check ((lower(email) = public.sapa_email_saya() and exists (select 1 from public.campaigns c where c.id = campaign_id and lower(c.email_pengaju) = public.sapa_email_saya())) or public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_kwitansi_ubah on public.kwitansi_pencairan',
  'create policy audit_kwitansi_ubah on public.kwitansi_pencairan for update to authenticated using (public.sapa_admin_berhak(array[''keuangan'',''campaign''],4)) with check (public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_batas_kwitansi_ubah on public.kwitansi_pencairan',
  'create policy audit_batas_kwitansi_ubah on public.kwitansi_pencairan as restrictive for update to anon, authenticated using (public.sapa_admin_berhak(array[''keuangan'',''campaign''],4)) with check (public.sapa_admin_berhak(array[''keuangan'',''campaign''],4))',
  'drop policy if exists audit_kwitansi_hapus on public.kwitansi_pencairan',
  'create policy audit_kwitansi_hapus on public.kwitansi_pencairan for delete to authenticated using ((lower(email) = public.sapa_email_saya() and status = ''menunggu'') or public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_kwitansi_hapus on public.kwitansi_pencairan',
  'create policy audit_batas_kwitansi_hapus on public.kwitansi_pencairan as restrictive for delete to anon, authenticated using ((lower(email) = public.sapa_email_saya() and status = ''menunggu'') or public.sapa_tingkat_saya() <= 2)',

  -- profil_penggalang: baris publik masih dibutuhkan aplikasi sekarang
  -- (nama_tampil/foto_profil/jenis relawan); kolom sensitifnya ditutup di
  -- Tahap 2. Tulis hanya pemilik / admin campaign-pusat; hapus hanya
  -- Founder s.d. Pengawas (panel Pengguna Terdaftar).
  'drop policy if exists audit_profil_baca on public.profil_penggalang',
  'create policy audit_profil_baca on public.profil_penggalang for select to anon, authenticated using (true)',
  'drop policy if exists audit_profil_buat on public.profil_penggalang',
  'create policy audit_profil_buat on public.profil_penggalang for insert to authenticated with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4))',
  'drop policy if exists audit_batas_profil_buat on public.profil_penggalang',
  'create policy audit_batas_profil_buat on public.profil_penggalang as restrictive for insert to anon, authenticated with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4))',
  'drop policy if exists audit_profil_ubah on public.profil_penggalang',
  'create policy audit_profil_ubah on public.profil_penggalang for update to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4)) with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4))',
  'drop policy if exists audit_batas_profil_ubah on public.profil_penggalang',
  'create policy audit_batas_profil_ubah on public.profil_penggalang as restrictive for update to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4)) with check (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4))',
  'drop policy if exists audit_profil_hapus on public.profil_penggalang',
  'create policy audit_profil_hapus on public.profil_penggalang for delete to authenticated using (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_profil_hapus on public.profil_penggalang',
  'create policy audit_batas_profil_hapus on public.profil_penggalang as restrictive for delete to anon, authenticated using (public.sapa_tingkat_saya() <= 2)',

  -- admin_peran: baca baris sendiri; daftar semua hanya tingkat <= 2.
  -- Tulis dibatasi trigger penjaga eskalasi (Bagian 6) lebih rinci.
  'drop policy if exists audit_admin_peran_baca on public.admin_peran',
  'create policy audit_admin_peran_baca on public.admin_peran for select to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_admin_peran_baca on public.admin_peran',
  'create policy audit_batas_admin_peran_baca on public.admin_peran as restrictive for select to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_admin_peran_buat on public.admin_peran',
  'create policy audit_admin_peran_buat on public.admin_peran for insert to authenticated with check (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_admin_peran_buat on public.admin_peran',
  'create policy audit_batas_admin_peran_buat on public.admin_peran as restrictive for insert to anon, authenticated with check (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_admin_peran_ubah on public.admin_peran',
  'create policy audit_admin_peran_ubah on public.admin_peran for update to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_tingkat_saya() <= 2) with check (lower(email) = public.sapa_email_saya() or public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_admin_peran_ubah on public.admin_peran',
  'create policy audit_batas_admin_peran_ubah on public.admin_peran as restrictive for update to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_tingkat_saya() <= 2) with check (lower(email) = public.sapa_email_saya() or public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_admin_peran_hapus on public.admin_peran',
  'create policy audit_admin_peran_hapus on public.admin_peran for delete to authenticated using (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_admin_peran_hapus on public.admin_peran',
  'create policy audit_batas_admin_peran_hapus on public.admin_peran as restrictive for delete to anon, authenticated using (public.sapa_tingkat_saya() <= 2)',

  -- notifikasi_penggalang: penerima membaca & menandai dibaca; admin membuat.
  'drop policy if exists audit_notifikasi_baca on public.notifikasi_penggalang',
  'create policy audit_notifikasi_baca on public.notifikasi_penggalang for select to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_notifikasi_baca on public.notifikasi_penggalang',
  'create policy audit_batas_notifikasi_baca on public.notifikasi_penggalang as restrictive for select to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_notifikasi_buat on public.notifikasi_penggalang',
  'create policy audit_notifikasi_buat on public.notifikasi_penggalang for insert to authenticated with check (public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_notifikasi_buat on public.notifikasi_penggalang',
  'create policy audit_batas_notifikasi_buat on public.notifikasi_penggalang as restrictive for insert to anon, authenticated with check (public.sapa_adalah_admin())',
  'drop policy if exists audit_notifikasi_ubah on public.notifikasi_penggalang',
  'create policy audit_notifikasi_ubah on public.notifikasi_penggalang for update to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin()) with check (lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_notifikasi_ubah on public.notifikasi_penggalang',
  'create policy audit_batas_notifikasi_ubah on public.notifikasi_penggalang as restrictive for update to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin()) with check (lower(email) = public.sapa_email_saya() or public.sapa_adalah_admin())',
  'drop policy if exists audit_notifikasi_hapus on public.notifikasi_penggalang',
  'create policy audit_notifikasi_hapus on public.notifikasi_penggalang for delete to authenticated using (public.sapa_tingkat_saya() <= 2)',
  'drop policy if exists audit_batas_notifikasi_hapus on public.notifikasi_penggalang',
  'create policy audit_batas_notifikasi_hapus on public.notifikasi_penggalang as restrictive for delete to anon, authenticated using (public.sapa_tingkat_saya() <= 2)',

  -- draft_galang: hanya pemilik (admin campaign/pusat boleh membaca).
  'drop policy if exists audit_draft_baca on public.draft_galang',
  'create policy audit_draft_baca on public.draft_galang for select to authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4))',
  'drop policy if exists audit_batas_draft_baca on public.draft_galang',
  'create policy audit_batas_draft_baca on public.draft_galang as restrictive for select to anon, authenticated using (lower(email) = public.sapa_email_saya() or public.sapa_admin_berhak(array[''campaign''],4))',
  'drop policy if exists audit_draft_buat on public.draft_galang',
  'create policy audit_draft_buat on public.draft_galang for insert to authenticated with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_draft_buat on public.draft_galang',
  'create policy audit_batas_draft_buat on public.draft_galang as restrictive for insert to anon, authenticated with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_draft_ubah on public.draft_galang',
  'create policy audit_draft_ubah on public.draft_galang for update to authenticated using (lower(email) = public.sapa_email_saya()) with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_draft_ubah on public.draft_galang',
  'create policy audit_batas_draft_ubah on public.draft_galang as restrictive for update to anon, authenticated using (lower(email) = public.sapa_email_saya()) with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_draft_hapus on public.draft_galang',
  'create policy audit_draft_hapus on public.draft_galang for delete to authenticated using (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_draft_hapus on public.draft_galang',
  'create policy audit_batas_draft_hapus on public.draft_galang as restrictive for delete to anon, authenticated using (lower(email) = public.sapa_email_saya())',

  -- kanal_admin: hanya admin; keputusan/hapus tingkat <= 2 (trigger kolom
  -- di Bagian 6 membatasi ubah oleh admin bidang).
  'drop policy if exists audit_kanal_baca on public.kanal_admin',
  'create policy audit_kanal_baca on public.kanal_admin for select to authenticated using (public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_kanal_baca on public.kanal_admin',
  'create policy audit_batas_kanal_baca on public.kanal_admin as restrictive for select to anon, authenticated using (public.sapa_adalah_admin())',
  'drop policy if exists audit_kanal_buat on public.kanal_admin',
  'create policy audit_kanal_buat on public.kanal_admin for insert to authenticated with check (public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_kanal_buat on public.kanal_admin',
  'create policy audit_batas_kanal_buat on public.kanal_admin as restrictive for insert to anon, authenticated with check (public.sapa_adalah_admin())',
  'drop policy if exists audit_kanal_ubah on public.kanal_admin',
  'create policy audit_kanal_ubah on public.kanal_admin for update to authenticated using (public.sapa_adalah_admin()) with check (public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_kanal_ubah on public.kanal_admin',
  'create policy audit_batas_kanal_ubah on public.kanal_admin as restrictive for update to anon, authenticated using (public.sapa_adalah_admin()) with check (public.sapa_adalah_admin())',
  'drop policy if exists audit_batas_kanal_hapus on public.kanal_admin',
  'create policy audit_batas_kanal_hapus on public.kanal_admin as restrictive for delete to anon, authenticated using (public.sapa_tingkat_saya() <= 2)',

  -- sedekah_rutin: hanya pemilik barisnya.
  'drop policy if exists audit_rutin_baca on public.sedekah_rutin',
  'create policy audit_rutin_baca on public.sedekah_rutin for select to authenticated using (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_rutin_baca on public.sedekah_rutin',
  'create policy audit_batas_rutin_baca on public.sedekah_rutin as restrictive for select to anon, authenticated using (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_rutin_buat on public.sedekah_rutin',
  'create policy audit_rutin_buat on public.sedekah_rutin for insert to authenticated with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_rutin_buat on public.sedekah_rutin',
  'create policy audit_batas_rutin_buat on public.sedekah_rutin as restrictive for insert to anon, authenticated with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_rutin_ubah on public.sedekah_rutin',
  'create policy audit_rutin_ubah on public.sedekah_rutin for update to authenticated using (lower(email) = public.sapa_email_saya()) with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_rutin_ubah on public.sedekah_rutin',
  'create policy audit_batas_rutin_ubah on public.sedekah_rutin as restrictive for update to anon, authenticated using (lower(email) = public.sapa_email_saya()) with check (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_rutin_hapus on public.sedekah_rutin',
  'create policy audit_rutin_hapus on public.sedekah_rutin for delete to authenticated using (lower(email) = public.sapa_email_saya())',
  'drop policy if exists audit_batas_rutin_hapus on public.sedekah_rutin',
  'create policy audit_batas_rutin_hapus on public.sedekah_rutin as restrictive for delete to anon, authenticated using (lower(email) = public.sapa_email_saya())'
  ];
begin
  foreach v_sql in array v_daftar loop
    execute v_sql;
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- BAGIAN 6 — Trigger penjaga: eskalasi admin/pusat, kolom keuangan/status,
-- kepemilikan, dan kunci sesudah diiklankan.
-- RLS hanya membatasi BARIS; trigger inilah yang membatasi KOLOM yang boleh
-- diubah tiap peran. Trigger penjaga SECURITY INVOKER: DML langsung dari
-- browser diperiksa, sedangkan DML di dalam fungsi SECURITY DEFINER milik
-- postgres (RPC file ini, kirim_perbaikan_galang lama) dan service role
-- melewati penjaga. Cek admin di dalam RPC memakai session_user, jadi
-- pemanggil RPC tidak ikut dianggap service role.
-- ----------------------------------------------------------------------------
create or replace function public.sapa_kolom_berubah(p_lama jsonb, p_baru jsonb, p_kolom text[])
returns boolean language sql immutable as $$
  select exists (
    select 1 from unnest(p_kolom) as k
    where (p_lama -> k) is distinct from (p_baru -> k)
  );
$$;

create or replace function public.sapa_daftar_jobdesk(p_teks text)
returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct trim(j)), array[]::text[])
  from regexp_split_to_table(coalesce(p_teks, ''), ',') as j
  where trim(j) <> '';
$$;
revoke all on function public.sapa_kolom_berubah(jsonb, jsonb, text[]) from public;
revoke all on function public.sapa_daftar_jobdesk(text) from public;
grant execute on function public.sapa_kolom_berubah(jsonb, jsonb, text[]) to anon, authenticated;
grant execute on function public.sapa_daftar_jobdesk(text) to anon, authenticated;


-- 6.1 admin_peran: larang eskalasi tingkat, jobdesk, dan terutama 'pusat'.
-- Aturan mengikuti panel admin sekarang, ditegakkan di database:
--   * tidak bisa mengubah/menghapus admin setingkat atau lebih tinggi;
--   * tidak bisa memberi tingkat setingkat/lebih tinggi dari diri sendiri
--     (pengecualian: Founder mengangkat Founder);
--   * Founder hanya bisa diturunkan/dihapus Founder lain bila Founder >= 3;
--   * jobdesk baru harus subset jobdesk pemberi, kecuali pemberi 'pusat';
--   * jobdesk 'pusat' hanya boleh diberikan admin pusat tingkat <= 2
--     (Founder s.d. Pengawas) — admin bidang tidak bisa mengangkat dirinya
--     atau orang lain menjadi pusat;
--   * mengubah baris sendiri hanya boleh data pribadi (nama, nik, nip,
--     whatsapp, alamat, foto_profil), bukan jabatan/tingkat/jobdesk/peran/
--     id_pekerja/email.
create or replace function public.sapa_jaga_admin_peran()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
declare
  v_saya_tingkat integer := public.sapa_tingkat_saya();
  v_saya_jobdesk text[] := public.sapa_jobdesk_saya();
  v_email_saya text := public.sapa_email_saya();
  v_jobdesk_baru text[];
  v_jumlah_founder integer;
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' and lower(old.email) = v_email_saya then
    if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['email','peran','jobdesk','jabatan','tingkat','id_pekerja']) then
      raise exception 'Tidak bisa mengubah jabatan, tingkat, jobdesk, peran, atau ID pekerja akun sendiri.';
    end if;
    return new;
  end if;

  if v_saya_tingkat > 2 then
    raise exception 'Hanya Founder sampai Pengawas yang boleh mengubah daftar admin.';
  end if;

  if tg_op in ('UPDATE','DELETE') then
    if old.tingkat = 0 then
      select count(*) into v_jumlah_founder
      from public.admin_peran where tingkat = 0;
      if v_saya_tingkat <> 0 then
        raise exception 'Founder hanya bisa diubah/dihapus oleh Founder lain.';
      end if;
      if v_jumlah_founder < 3 then
        raise exception 'Founder baru bisa diturunkan/dihapus bila jumlah Founder minimal 3.';
      end if;
    elsif old.tingkat <= v_saya_tingkat then
      raise exception 'Tidak bisa mengubah admin setingkat atau lebih tinggi dari jabatanmu.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.tingkat < v_saya_tingkat
     or (new.tingkat = v_saya_tingkat and v_saya_tingkat <> 0) then
    raise exception 'Tidak bisa memberi jabatan setingkat atau lebih tinggi dari jabatanmu, kecuali Founder mengangkat Founder.';
  end if;

  v_jobdesk_baru := public.sapa_daftar_jobdesk(coalesce(nullif(new.jobdesk,''), new.peran, ''));
  if cardinality(v_jobdesk_baru) = 0 then
    raise exception 'Admin harus punya minimal satu jobdesk.';
  end if;
  if 'pusat' = any(v_jobdesk_baru)
     and not ('pusat' = any(v_saya_jobdesk) and v_saya_tingkat <= 2) then
    raise exception 'Jobdesk pusat hanya boleh diberikan oleh admin pusat tingkat Founder sampai Pengawas.';
  end if;
  if not ('pusat' = any(v_saya_jobdesk))
     and not (v_jobdesk_baru <@ v_saya_jobdesk) then
    raise exception 'Tidak bisa memberi jobdesk yang tidak kamu miliki sendiri.';
  end if;

  return new;
end $$;

drop trigger if exists audit_jaga_admin_peran on public.admin_peran;
create trigger audit_jaga_admin_peran
before insert or update or delete on public.admin_peran
for each row execute function public.sapa_jaga_admin_peran();


-- 6.2 profil_penggalang: pemilik tidak bisa menaikkan jenis/kuota/mengunci
-- profil sendiri; akun platform terkunci kecuali Founder s.d. Pengawas
-- yang juga admin pusat.
create or replace function public.sapa_jaga_profil()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;

  if tg_op in ('UPDATE','DELETE')
     and lower(old.email) = 'admin.sapasesama@gmail.com'
     and not (public.sapa_tingkat_saya() <= 2
              and 'pusat' = any(public.sapa_jobdesk_saya())) then
    raise exception 'Akun platform SAPA Sesama terkunci; hanya Founder sampai Pengawas (admin pusat) yang boleh mengubahnya.';
  end if;

  if public.sapa_admin_berhak(array['campaign'], 4) then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if lower(new.email) is distinct from public.sapa_email_saya() then
      raise exception 'Profil hanya bisa dibuat untuk akun sendiri.';
    end if;
    -- Alur daftar sekarang memberi relawan individu kuota 999; selain itu
    -- kuota awal tidak boleh dinaikkan sendiri.
    if coalesce(new.kuota, 1) > 1
       and not (lower(coalesce(new.jenis,'')) like '%relawan%'
                and new.kuota = 999) then
      raise exception 'Kuota galang dana tidak bisa dinaikkan sendiri; hubungi Admin SAPA Sesama.';
    end if;
    if coalesce((to_jsonb(new) ->> 'profil_terkunci')::boolean, false) then
      raise exception 'Profil tidak bisa dikunci sendiri.';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['email','jenis','kuota','profil_terkunci']) then
      raise exception 'Jenis akun, kuota, dan kunci profil hanya bisa diubah Admin SAPA Sesama.';
    end if;
    return new;
  end if;

  raise exception 'Profil hanya bisa dihapus Admin SAPA Sesama.';
end $$;

drop trigger if exists audit_jaga_profil on public.profil_penggalang;
create trigger audit_jaga_profil
before insert or update or delete on public.profil_penggalang
for each row execute function public.sapa_jaga_profil();


-- 6.3 campaigns: pemilik tidak bisa mengubah angka keuangan, status,
-- verifikasi, prioritas, atau pemilik; sesudah diiklankan (optimasi /
-- iklan_terpakai > 0) data program terkunci kecuali admin membuka akses
-- perbaikan data. Admin keuangan hanya boleh menyentuh kolom keuangan.
create or replace function public.sapa_jaga_campaign()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
declare
  v_akses boolean;
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;

  if public.sapa_admin_berhak(array['campaign','sapa'], 4) then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if lower(new.email_pengaju) is distinct from public.sapa_email_saya() then
      raise exception 'Galang dana hanya bisa dibuat untuk akun sendiri.';
    end if;
    if coalesce(new.terkumpul,0) <> 0 or coalesce(new.donatur,0) <> 0
       or coalesce(new.dicairkan,0) <> 0 or coalesce(new.iklan_terpakai,0) <> 0
       or coalesce(new.admin_bank_terpotong,0) <> 0
       or coalesce(new.terverifikasi,false)
       or coalesce(new.tingkat_verifikasi,'belum') <> 'belum'
       or coalesce(new.status,'aktif') <> 'aktif' then
      raise exception 'Galang dana baru harus mulai dari terkumpul Rp0, belum terverifikasi, dan status aktif.';
    end if;
    if new.slug is null or new.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
      raise exception 'Link program hanya boleh huruf kecil, angka, dan tanda hubung.';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    raise exception 'Galang dana hanya bisa dihapus Founder sampai Pengawas.';
  end if;

  -- UPDATE oleh admin keuangan: hanya kolom keuangan.
  if public.sapa_admin_berhak(array['keuangan'], 4) then
    if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['judul','slug','kategori','subkategori','penggalang','target',
               'cerita','ajakan_singkat','rincian','foto','galeri','status',
               'terverifikasi','tingkat_verifikasi','prioritas','email_pengaju',
               'nama_penerima','nik_penerima','nomor_kk_penerima',
               'alamat_penerima','bpjs_nomor','pixel_meta','tag_google']) then
      raise exception 'Admin keuangan hanya boleh mengubah kolom keuangan campaign.';
    end if;
    return new;
  end if;

  -- UPDATE oleh pemilik.
  if lower(old.email_pengaju) is distinct from public.sapa_email_saya() then
    raise exception 'Hanya pemilik galang dana atau admin yang boleh mengubah campaign ini.';
  end if;
  if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
       array['email_pengaju','terkumpul','donatur','dicairkan','iklan_terpakai',
             'admin_bank_terpotong','admin_bank_manual','kunci_yayasan',
             'kunci_platform','status','terverifikasi','tingkat_verifikasi',
             'prioritas']) then
    raise exception 'Angka keuangan, status, dan verifikasi hanya bisa diubah Admin SAPA Sesama.';
  end if;

  if old.tingkat_verifikasi = 'optimasi' or coalesce(old.iklan_terpakai,0) > 0 then
    select exists (
      select 1 from public.pengajuan p
      where p.campaign_id = old.id
        and lower(p.email) = public.sapa_email_saya()
        and p.akses_perbaikan in ('data','keduanya')
    ) into v_akses;
    if not v_akses and public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['judul','slug','target','cerita','rincian','kategori',
               'subkategori','diagnosa','diagnosis','foto','nama_penerima',
               'nik_penerima','nomor_kk_penerima','alamat_penerima',
               'hubungan_penggalang','wilayah_tampil','bpjs_status',
               'bpjs_kelas','bpjs_nomor','bpjs_iuran','jenis_pengaju',
               'jenis_campaign']) then
      raise exception 'Galang dana sudah diiklankan; data terkunci dan hanya bisa diubah Admin SAPA Sesama atau lewat akses perbaikan yang dibuka admin.';
    end if;
  end if;

  if new.slug is distinct from old.slug
     and (new.slug is null or new.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$') then
    raise exception 'Link program hanya boleh huruf kecil, angka, dan tanda hubung.';
  end if;
  return new;
end $$;

drop trigger if exists audit_jaga_campaign on public.campaigns;
create trigger audit_jaga_campaign
before insert or update or delete on public.campaigns
for each row execute function public.sapa_jaga_campaign();


-- 6.4 pengajuan: pemilik tidak bisa menyetujui/menolak pengajuannya sendiri,
-- mengubah catatan admin, atau membuka akses perbaikan sendiri.
create or replace function public.sapa_jaga_pengajuan()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem())
     or public.sapa_admin_berhak(array['campaign','sapa'], 4) then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if lower(new.email) is distinct from public.sapa_email_saya() then
      raise exception 'Pengajuan hanya bisa dibuat untuk akun sendiri.';
    end if;
    if coalesce(new.status,'menunggu') <> 'menunggu'
       or new.catatan_admin is not null
       or new.akses_perbaikan is not null then
      raise exception 'Pengajuan baru harus berstatus menunggu tanpa catatan/akses admin.';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if lower(old.email) is distinct from public.sapa_email_saya() then
      raise exception 'Hanya pemilik pengajuan atau admin yang boleh mengubah pengajuan ini.';
    end if;
    if old.akses_perbaikan is null then
      raise exception 'Berkas pengajuan terkunci; perbaikan hanya bisa dikirim sesudah admin membuka akses perbaikan.';
    end if;
    if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['email','campaign_id','status','catatan_admin','akses_perbaikan']) then
      raise exception 'Status, catatan admin, dan akses perbaikan hanya bisa diubah Admin SAPA Sesama.';
    end if;
    return new;
  end if;

  raise exception 'Pengajuan hanya bisa dihapus Founder sampai Pengawas.';
end $$;

drop trigger if exists audit_jaga_pengajuan on public.pengajuan;
create trigger audit_jaga_pengajuan
before insert or update or delete on public.pengajuan
for each row execute function public.sapa_jaga_pengajuan();


-- 6.5 donations: dari aplikasi hanya boleh menandai pending -> gagal
-- (admin keuangan). Donasi sukses hanya lahir dari Edge Function
-- pembayaran (service role), tidak bisa dibuat/diubah manual dari browser.
create or replace function public.sapa_jaga_donations()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
declare
  v_lama jsonb; v_baru jsonb;
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    raise exception 'Donasi hanya bisa dicatat lewat pembayaran resmi, bukan dibuat manual.';
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Data donasi tidak bisa dihapus dari aplikasi.';
  end if;
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh mengubah data donasi.';
  end if;
  v_lama := to_jsonb(old) - 'status';
  v_baru := to_jsonb(new) - 'status';
  if v_lama is distinct from v_baru then
    raise exception 'Data donasi tidak bisa diubah; hanya status pending yang boleh ditandai gagal.';
  end if;
  if not (old.status = 'pending' and new.status = 'gagal') then
    raise exception 'Hanya donasi pending yang boleh ditandai gagal dari aplikasi.';
  end if;
  return new;
end $$;

drop trigger if exists audit_jaga_donations on public.donations;
create trigger audit_jaga_donations
before insert or update or delete on public.donations
for each row execute function public.sapa_jaga_donations();


-- 6.6 pencairan: pemilik mengajukan/mengubah/membatalkan hanya saat
-- menunggu; status final tidak bisa diubah lagi (anti dobel cair dari
-- jalur manual sekalipun). Persetujuan resmi lewat RPC Bagian 8.
create or replace function public.sapa_jaga_pencairan()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if public.sapa_admin_berhak(array['keuangan'], 4) then
      return new; -- pencatatan manual admin keuangan (status disetujui)
    end if;
    if lower(new.email) is distinct from public.sapa_email_saya() then
      raise exception 'Pencairan hanya bisa diajukan untuk akun sendiri.';
    end if;
    if coalesce(new.status,'menunggu') <> 'menunggu'
       or coalesce(new.admin_bank_transfer,0) <> 0
       or new.tanggal_cair is not null
       or new.catatan_admin is not null then
      raise exception 'Pengajuan pencairan baru harus berstatus menunggu tanpa tanggal cair/catatan admin.';
    end if;
    if coalesce(new.nominal,0) < 100000 then
      raise exception 'Pengajuan pencairan minimal Rp100.000.';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if (lower(old.email) = public.sapa_email_saya() and old.status = 'menunggu')
       or public.sapa_tingkat_saya() <= 2 then
      return old;
    end if;
    raise exception 'Pencairan hanya bisa dibatalkan pemilik saat menunggu, atau dihapus Founder sampai Pengawas.';
  end if;

  -- UPDATE
  if old.status in ('disetujui','ditolak') then
    raise exception 'Pencairan yang sudah % tidak bisa diubah lagi.', old.status;
  end if;
  if public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['email','campaign_id']) then
      raise exception 'Pemilik dan campaign pencairan tidak bisa dipindahkan.';
    end if;
    return new;
  end if;
  if lower(old.email) is distinct from public.sapa_email_saya()
     or old.status <> 'menunggu' then
    raise exception 'Hanya pemilik yang boleh mengubah pengajuan pencairan yang masih menunggu.';
  end if;
  if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
       array['email','campaign_id','status','admin_bank_transfer',
             'tanggal_cair','catatan_admin']) then
    raise exception 'Status, tanggal cair, dan catatan admin pencairan hanya bisa diubah Admin SAPA Sesama.';
  end if;
  if coalesce(new.nominal,0) < 100000 then
    raise exception 'Pengajuan pencairan minimal Rp100.000.';
  end if;
  return new;
end $$;

drop trigger if exists audit_jaga_pencairan on public.pencairan;
create trigger audit_jaga_pencairan
before insert or update or delete on public.pencairan
for each row execute function public.sapa_jaga_pencairan();


-- 6.7 kwitansi: pemilik mengirim (menunggu), admin memeriksa; final terkunci.
create or replace function public.sapa_jaga_kwitansi()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    if public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
      return new;
    end if;
    if lower(new.email) is distinct from public.sapa_email_saya()
       or coalesce(new.status,'menunggu') <> 'menunggu'
       or new.catatan_admin is not null then
      raise exception 'Kwitansi hanya bisa dikirim untuk akun sendiri dengan status menunggu.';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if (lower(old.email) = public.sapa_email_saya() and old.status = 'menunggu')
       or public.sapa_tingkat_saya() <= 2 then
      return old;
    end if;
    raise exception 'Kwitansi hanya bisa dihapus pemilik saat menunggu, atau Founder sampai Pengawas.';
  end if;
  if old.status in ('disetujui','ditolak') then
    raise exception 'Kwitansi yang sudah % tidak bisa diubah lagi.', old.status;
  end if;
  if not public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    raise exception 'Hanya admin keuangan/campaign/pusat yang boleh memeriksa kwitansi.';
  end if;
  if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
       array['email','campaign_id','pencairan_id','pos','foto','deskripsi']) then
    raise exception 'Isi kwitansi tidak bisa diubah admin; hanya status dan catatan.';
  end if;
  return new;
end $$;

drop trigger if exists audit_jaga_kwitansi on public.kwitansi_pencairan;
create trigger audit_jaga_kwitansi
before insert or update or delete on public.kwitansi_pencairan
for each row execute function public.sapa_jaga_kwitansi();


-- 6.8 notifikasi: penerima hanya boleh menandai dibaca; admin hanya
-- status/dibuka_pada. Insert ganda dalam 2 menit untuk peristiwa yang sama
-- ditekan supaya trigger notifikasi (Bagian 7) dan insert manual lama di
-- JavaScript tidak menghasilkan dua notifikasi.
create or replace function public.sapa_jaga_notifikasi()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
declare
  v_kata text;
  v_ada boolean := false;
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from information_schema.columns
               where table_schema='public'
                 and table_name='notifikasi_penggalang'
                 and column_name='dibuat')
       and new.email is not null and new.campaign_id is not null then
      foreach v_kata in array array['pencairan','terverifikasi','ditolak',
                                    'perbaikan','kwitansi','kekurangan'] loop
        if lower(coalesce(new.judul,'')) like '%' || v_kata || '%' then
          execute format(
            'select exists (select 1 from public.notifikasi_penggalang '
            || 'where lower(email) = lower($1) and campaign_id = $2 '
            || 'and lower(judul) like $3 '
            || 'and dibuat > now() - interval ''2 minutes'')')
            into v_ada
            using new.email, new.campaign_id, '%' || v_kata || '%';
          if v_ada then
            return null; -- duplikat peristiwa yang sama, lewati diam-diam
          end if;
        end if;
      end loop;
    end if;
    return new;
  end if;

  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return new;
  end if;
  if public.sapa_adalah_admin() then
    if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
         array['email','whatsapp','kanal','tujuan','judul','pesan',
               'campaign_id','slug','dibaca_pada']) then
      raise exception 'Isi notifikasi tidak bisa diubah; admin hanya boleh mengubah status pengiriman.';
    end if;
    return new;
  end if;
  if lower(old.email) is distinct from public.sapa_email_saya() then
    raise exception 'Notifikasi ini bukan milik akunmu.';
  end if;
  if public.sapa_kolom_berubah(to_jsonb(old) - 'dibaca_pada',
                                to_jsonb(new) - 'dibaca_pada',
       array(select jsonb_object_keys(to_jsonb(old)))) then
    raise exception 'Penerima hanya boleh menandai notifikasi sebagai dibaca.';
  end if;
  return new;
end $$;

drop trigger if exists audit_jaga_notifikasi on public.notifikasi_penggalang;
create trigger audit_jaga_notifikasi
before insert or update on public.notifikasi_penggalang
for each row execute function public.sapa_jaga_notifikasi();

-- 6.9 kanal_admin: admin bidang hanya menandai dibaca/selesai/membalas;
-- keputusan setujui/tolak dan instruksi hanya Founder s.d. Pengawas.
create or replace function public.sapa_jaga_kanal_admin()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
declare
  v_lama jsonb;
  v_baru jsonb;
  v_kunci text;
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return coalesce(new, old);
  end if;
  if not public.sapa_adalah_admin() then
    raise exception 'Kanal Admin hanya untuk admin SAPA Sesama.';
  end if;
  if tg_op = 'INSERT' then
    if lower(coalesce(new.dari_email, '')) is distinct from public.sapa_email_saya()
       and public.sapa_tingkat_saya() > 2 then
      raise exception 'Permintaan Kanal Admin harus atas nama akun sendiri.';
    end if;
    if new.jenis = 'Instruksi' and public.sapa_tingkat_saya() > 2 then
      raise exception 'Instruksi hanya dapat dikirim Founder sampai Pengawas.';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if public.sapa_tingkat_saya() <= 2 then return old; end if;
    raise exception 'Kanal Admin hanya bisa dihapus Founder sampai Pengawas.';
  end if;
  if public.sapa_tingkat_saya() <= 2 then
    return new;
  end if;
  v_lama := to_jsonb(old);
  v_baru := to_jsonb(new);
  for v_kunci in select jsonb_object_keys(v_baru) loop
    if v_kunci not in ('dibaca','status','balasan')
       and (v_lama -> v_kunci) is distinct from (v_baru -> v_kunci) then
      raise exception 'Admin bidang hanya boleh menandai dibaca, selesai, atau membalas Kanal Admin.';
    end if;
  end loop;
  if coalesce(v_baru ->> 'status', '') in ('disetujui','ditolak')
     and coalesce(v_lama ->> 'status', '') is distinct from (v_baru ->> 'status') then
    raise exception 'Keputusan Kanal Admin hanya Founder sampai Pengawas.';
  end if;
  return new;
end $$;

drop trigger if exists audit_jaga_kanal_admin on public.kanal_admin;
create trigger audit_jaga_kanal_admin
before insert or update or delete on public.kanal_admin
for each row execute function public.sapa_jaga_kanal_admin();


-- ----------------------------------------------------------------------------
-- BAGIAN 7 — Trigger notifikasi ke penggalang.
-- Notifikasi dibuat di database (bukan bergantung JavaScript admin yang
-- mungkin tertutup di tengah jalan) untuk: pencairan disetujui/ditolak,
-- pengajuan disetujui/ditolak/akses perbaikan dibuka/catatan kekurangan,
-- campaign terverifikasi/dioptimasi/selesai/diarsipkan, kwitansi
-- disetujui/ditolak. Kolom opsional (whatsapp, kanal, tujuan, status,
-- dibuat) hanya diisi bila memang ada di skema.
-- ----------------------------------------------------------------------------
create or replace function public.sapa_buat_notifikasi(
  p_email text, p_campaign_id bigint, p_slug text, p_judul text, p_pesan text)
returns void language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_kolom text[] := array['email','judul','pesan','campaign_id','slug'];
  v_nilai text[] := array['$1','$2','$3','$4','$5'];
  v_opsional text;
begin
  if p_email is null or trim(p_email) = '' then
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

create or replace function public.sapa_notif_pencairan()
returns trigger language plpgsql security definer
set search_path = public, auth
as $$
declare v_judul text; v_slug text; v_email text;
begin
  if old.status is distinct from new.status
     and new.status in ('disetujui','ditolak') then
    select c.judul, c.slug, c.email_pengaju into v_judul, v_slug, v_email
    from public.campaigns c where c.id = new.campaign_id;
    perform public.sapa_buat_notifikasi(
      coalesce(v_email, new.email), new.campaign_id, v_slug,
      case when new.status='disetujui'
           then 'Pengajuan Pencairan Disetujui — SAPA Sesama'
           else 'Pengajuan Pencairan Ditolak — SAPA Sesama' end,
      'Pengajuan pencairan sebesar Rp'
        || to_char(coalesce(new.nominal,0), 'FM999G999G999G999')
        || ' pada galang dana "' || coalesce(v_judul,'') || '" '
        || case when new.status='disetujui'
                then 'sudah disetujui dan tercatat dicairkan. Realisasinya tampil di halaman galang dana dan menu Galang Dana Saya.'
                else 'belum bisa kami setujui.'
                     || case when new.catatan_admin is not null
                             then E'\n\nAlasan: ' || new.catatan_admin else '' end
                     || E'\n\nAlasan ini juga tampil di akunmu pada menu Galang Dana Saya.' end);
  end if;
  return new;
end $$;

drop trigger if exists audit_notif_pencairan on public.pencairan;
create trigger audit_notif_pencairan
after update of status on public.pencairan
for each row execute function public.sapa_notif_pencairan();

create or replace function public.sapa_notif_pengajuan()
returns trigger language plpgsql security definer
set search_path = public, auth
as $$
declare v_slug text;
begin
  select c.slug into v_slug from public.campaigns c where c.id = new.campaign_id;
  if old.status is distinct from new.status and new.status = 'disetujui' then
    perform public.sapa_buat_notifikasi(new.email, new.campaign_id, v_slug,
      'Galang Dana Terverifikasi — SAPA Sesama',
      'Galang dana "' || coalesce(new.judul,'')
        || '" sudah selesai direview Admin SAPA Sesama.');
  elsif old.status is distinct from new.status and new.status = 'ditolak' then
    perform public.sapa_buat_notifikasi(new.email, new.campaign_id, v_slug,
      'Galang Dana Ditolak/Ditarik — SAPA Sesama',
      'Galang dana "' || coalesce(new.judul,'') || '" belum bisa kami terima.'
        || case when new.catatan_admin is not null
                then E'\n\nAlasan: ' || new.catatan_admin else '' end);
  elsif old.akses_perbaikan is distinct from new.akses_perbaikan
        and new.akses_perbaikan is not null then
    perform public.sapa_buat_notifikasi(new.email, new.campaign_id, v_slug,
      'Akses Perbaikan Galang Dana Dibuka — SAPA Sesama',
      'Admin membuka akses perbaikan ' || new.akses_perbaikan
        || ' untuk galang dana "' || coalesce(new.judul,'') || '".'
        || case when new.catatan_admin is not null
                then E'\n\nYang perlu diperbaiki:\n' || new.catatan_admin else '' end
        || E'\n\nBuka akunmu, masuk Galang Dana Saya. Sesudah perbaikan dikirim, akses tertutup kembali dan admin mereview ulang.');
  elsif old.catatan_admin is distinct from new.catatan_admin
        and new.catatan_admin is not null
        and old.status = new.status then
    perform public.sapa_buat_notifikasi(new.email, new.campaign_id, v_slug,
      'Info Kekurangan Galang Dana — SAPA Sesama',
      'Ada yang perlu dilengkapi pada galang dana "'
        || coalesce(new.judul,'') || '":' || E'\n\n' || new.catatan_admin
        || E'\n\nCatatan ini juga tampil di akunmu pada menu Galang Dana Saya.');
  end if;
  return new;
end $$;

drop trigger if exists audit_notif_pengajuan on public.pengajuan;
create trigger audit_notif_pengajuan
after update on public.pengajuan
for each row execute function public.sapa_notif_pengajuan();

create or replace function public.sapa_notif_campaign()
returns trigger language plpgsql security definer
set search_path = public, auth
as $$
begin
  if new.email_pengaju is null then
    return new;
  end if;
  if old.tingkat_verifikasi is distinct from new.tingkat_verifikasi
     and new.tingkat_verifikasi in ('terverifikasi','optimasi') then
    perform public.sapa_buat_notifikasi(new.email_pengaju, new.id, new.slug,
      'Galang Dana Terverifikasi — SAPA Sesama',
      'Galang dana "' || coalesce(new.judul,'') || '" sekarang '
        || case when new.tingkat_verifikasi='optimasi'
                then 'Terverifikasi & Dioptimasi SAPA Sesama.'
                else 'Terverifikasi SAPA Sesama.' end);
  elsif old.status is distinct from new.status
        and new.status in ('selesai','arsip') then
    perform public.sapa_buat_notifikasi(new.email_pengaju, new.id, new.slug,
      case when new.status='selesai'
           then 'Galang Dana Selesai — SAPA Sesama'
           else 'Galang Dana Ditarik — SAPA Sesama' end,
      'Galang dana "' || coalesce(new.judul,'') || '" '
        || case when new.status='selesai'
                then 'sudah selesai. Dana yang terkumpul akan disalurkan dan dilaporkan terbuka di halaman galang dana.'
                else 'kami tarik dari website. Hubungi Admin SAPA Sesama bila ada yang perlu ditanyakan.' end);
  end if;
  return new;
end $$;

drop trigger if exists audit_notif_campaign on public.campaigns;
create trigger audit_notif_campaign
after update of status, tingkat_verifikasi on public.campaigns
for each row execute function public.sapa_notif_campaign();

create or replace function public.sapa_notif_kwitansi()
returns trigger language plpgsql security definer
set search_path = public, auth
as $$
declare v_judul text; v_slug text;
begin
  if old.status is distinct from new.status
     and new.status in ('disetujui','ditolak') then
    select c.judul, c.slug into v_judul, v_slug
    from public.campaigns c where c.id = new.campaign_id;
    perform public.sapa_buat_notifikasi(new.email, new.campaign_id, v_slug,
      case when new.status='disetujui'
           then 'Kwitansi Disetujui — SAPA Sesama'
           else 'Kwitansi Ditolak — SAPA Sesama' end,
      'Laporan kwitansi pos "' || coalesce(new.pos,'')
        || '" pada galang dana "' || coalesce(v_judul,'') || '" '
        || case when new.status='disetujui' then 'sudah disetujui admin.'
                else 'belum bisa disetujui.'
                     || case when new.catatan_admin is not null
                             then E'\n\nAlasan: ' || new.catatan_admin else '' end
                     || E'\n\nPerbaiki dan kirim ulang laporan kwitansinya di menu Galang Dana Saya.' end);
  end if;
  return new;
end $$;

drop trigger if exists audit_notif_kwitansi on public.kwitansi_pencairan;
create trigger audit_notif_kwitansi
after update of status on public.kwitansi_pencairan
for each row execute function public.sapa_notif_kwitansi();


-- ----------------------------------------------------------------------------
-- BAGIAN 8 — RPC atomik.
-- 8.1 buat_campaign_dan_pengajuan: menggantikan dua insert terpisah di
-- JavaScript (campaigns lalu pengajuan) yang bisa meninggalkan campaign
-- aktif tanpa pengajuan bila insert kedua gagal. Satu transaksi: keduanya
-- tersimpan atau tidak sama sekali. Pemilik, status, verifikasi, dan angka
-- keuangan dipaksa dari server, tidak dipercaya dari kiriman browser.
-- Kunci yang tidak dikenal / kolom yang tidak ada di skema dibuang, jadi
-- RPC tetap jalan walau skema punya kolom opsional yang berbeda.
-- ----------------------------------------------------------------------------
create or replace function public.sapa_saring_jsonb(
  p_tabel text, p_isi jsonb, p_larang text[] default array[]::text[])
returns jsonb language sql stable security definer
set search_path = public, auth
as $$
  select coalesce(jsonb_object_agg(kv.key, kv.value), '{}'::jsonb)
  from jsonb_each(coalesce(p_isi, '{}'::jsonb)) kv
  where kv.key <> all(coalesce(p_larang, array[]::text[]))
    and exists (select 1 from information_schema.columns c
                where c.table_schema='public' and c.table_name=p_tabel
                  and c.column_name=kv.key);
$$;
revoke all on function public.sapa_saring_jsonb(text,jsonb,text[])
  from public, anon, authenticated;

create or replace function public.buat_campaign_dan_pengajuan(
  p_campaign jsonb, p_pengajuan jsonb)
returns jsonb language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_email text := public.sapa_email_saya();
  v_campaign jsonb;
  v_pengajuan jsonb;
  v_slug text;
  v_slug_awal text;
  v_urut integer := 1;
  v_kuota integer;
  v_terpakai integer;
  v_kolom text;
  v_nilai text;
  v_id bigint;
  v_pengajuan_id bigint;
begin
  if v_email is null then
    raise exception 'Masuk akun dulu untuk menggalang dana.';
  end if;
  if jsonb_typeof(coalesce(p_campaign,'null'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_pengajuan,'null'::jsonb)) <> 'object' then
    raise exception 'Data galang dana tidak lengkap.';
  end if;
  if coalesce(trim(p_pengajuan ->> 'nama_pengaju'),'') = ''
     or coalesce(trim(p_pengajuan ->> 'whatsapp'),'') = ''
     or coalesce(trim(p_campaign ->> 'judul'),'') = ''
     or coalesce(trim(p_campaign ->> 'cerita'),'') = ''
     or coalesce((p_campaign ->> 'target')::numeric, 0) <= 0 then
    raise exception 'Nama pengaju, WhatsApp, judul, target, dan cerita wajib diisi.';
  end if;

  -- Kunci per akun: cek kuota + slug tidak balapan dengan kiriman lain.
  perform pg_advisory_xact_lock(hashtext('sapa-galangan:' || v_email));

  select coalesce(kuota, 1) into v_kuota
  from public.profil_penggalang where lower(email) = v_email;
  v_kuota := coalesce(v_kuota, 1);
  if v_kuota < 999 and not public.sapa_adalah_admin() then
    -- Dihitung per galang dana, bukan pengajuan+campaign dobel seperti
    -- cek lama di JavaScript.
    select (select count(*) from public.campaigns c
            where lower(c.email_pengaju) = v_email and c.status = 'aktif')
         + (select count(*) from public.pengajuan p
            where lower(p.email) = v_email and p.campaign_id is null)
      into v_terpakai;
    if v_terpakai >= v_kuota then
      raise exception 'Kuota galang dana akun ini sudah terpakai (%). Hubungi Admin SAPA Sesama untuk menambah kuota.', v_kuota;
    end if;
  end if;

  v_slug_awal := trim(both '-' from regexp_replace(
    lower(coalesce(nullif(trim(p_campaign ->> 'slug'),''),
                   p_campaign ->> 'judul', 'galang-dana')),
    '[^a-z0-9]+', '-', 'g'));
  if v_slug_awal = '' then v_slug_awal := 'galang-dana'; end if;
  v_slug := v_slug_awal;
  loop
    perform pg_advisory_xact_lock(hashtext('sapa-slug:' || v_slug));
    exit when not exists (select 1 from public.campaigns where slug = v_slug);
    v_urut := v_urut + 1;
    v_slug := v_slug_awal || '-' || v_urut;
  end loop;

  v_campaign := public.sapa_saring_jsonb('campaigns', p_campaign,
    array['id','email_pengaju','status','terverifikasi','tingkat_verifikasi',
          'terkumpul','donatur','dicairkan','iklan_terpakai',
          'admin_bank_terpotong','admin_bank_manual','kunci_yayasan',
          'kunci_platform','prioritas','slug'])
    || jsonb_build_object(
         'email_pengaju', v_email,
         'slug', v_slug,
         'status', 'aktif',
         'terverifikasi', false,
         'tingkat_verifikasi', 'belum',
         'terkumpul', 0, 'donatur', 0, 'dicairkan', 0,
         'iklan_terpakai', 0, 'admin_bank_terpotong', 0,
         'prioritas', false);
  v_campaign := public.sapa_saring_jsonb('campaigns', v_campaign);

  select string_agg(quote_ident(kunci), ','), string_agg('r.' || quote_ident(kunci), ',')
    into v_kolom, v_nilai
  from jsonb_object_keys(v_campaign) as kunci;
  execute format(
    'insert into public.campaigns (%s) '
    || 'select %s from jsonb_populate_record(null::public.campaigns, $1) as r '
    || 'returning id', v_kolom, v_nilai)
    into v_id using v_campaign;

  v_pengajuan := public.sapa_saring_jsonb('pengajuan', p_pengajuan,
    array['id','email','campaign_id','status','catatan_admin','akses_perbaikan'])
    || jsonb_build_object(
         'email', v_email,
         'campaign_id', v_id,
         'status', 'menunggu');
  v_pengajuan := public.sapa_saring_jsonb('pengajuan', v_pengajuan);

  select string_agg(quote_ident(kunci), ','), string_agg('r.' || quote_ident(kunci), ',')
    into v_kolom, v_nilai
  from jsonb_object_keys(v_pengajuan) as kunci;
  execute format(
    'insert into public.pengajuan (%s) '
    || 'select %s from jsonb_populate_record(null::public.pengajuan, $1) as r '
    || 'returning id', v_kolom, v_nilai)
    into v_pengajuan_id using v_pengajuan;

  return jsonb_build_object(
    'campaign_id', v_id,
    'pengajuan_id', v_pengajuan_id,
    'slug', v_slug,
    'slug_diminta', v_slug_awal);
end $$;

revoke all on function public.buat_campaign_dan_pengajuan(jsonb,jsonb)
  from public, anon;
grant execute on function public.buat_campaign_dan_pengajuan(jsonb,jsonb)
  to authenticated;


-- 8.2 Setujui/tolak pencairan atomik, anti dobel, batas pos & saldo.
-- Baris pencairan dan campaign dikunci FOR UPDATE; status final tidak
-- diproses ulang (klik dua kali / dua admin bersamaan aman); nominal per
-- pos tidak boleh melebihi sisa alokasi pos di rincian campaign sesudah
-- pencairan disetujui sebelumnya; nominal + admin transfer tidak boleh
-- melebihi sisa dana bersih (rumus sama dengan JavaScript, termasuk
-- kunci yayasan/platform bila campaign selesai).
create or replace function public.setujui_pencairan(
  p_id bigint,
  p_tanggal_cair date default null,
  p_admin_bank_transfer numeric default null,
  p_catatan_admin text default null)
returns jsonb language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_p public.pencairan%rowtype;
  v_c public.campaigns%rowtype;
  v_transfer numeric;
  v_bersih numeric;
  v_yayasan numeric;
  v_platform numeric;
  v_sisa numeric;
  v_rincian jsonb;
  v_pos jsonb;
  v_nama_pos text;
  v_nominal_pos numeric;
  v_alokasi numeric;
  v_sudah numeric;
  v_total_pos numeric := 0;
  v_sub jsonb;
  v_alokasi_sub numeric;
  v_sudah_sub numeric;
begin
  if not public.sapa_admin_berhak(array['keuangan'], 4) then
    raise exception 'Hanya admin keuangan/pusat yang boleh menyetujui pencairan.';
  end if;

  select * into v_p from public.pencairan where id = p_id for update;
  if not found then
    raise exception 'Pengajuan pencairan tidak ditemukan.';
  end if;
  if v_p.status = 'disetujui' then
    return jsonb_build_object('hasil','sudah_diproses','status','disetujui',
                              'pencairan_id', v_p.id);
  end if;
  if v_p.status <> 'menunggu' then
    raise exception 'Pencairan yang sudah % tidak bisa disetujui.', v_p.status;
  end if;

  select * into v_c from public.campaigns where id = v_p.campaign_id for update;
  if not found then
    raise exception 'Campaign pencairan ini tidak ditemukan.';
  end if;

  v_transfer := coalesce(p_admin_bank_transfer, v_p.admin_bank_transfer, 0);
  if v_transfer < 0 or coalesce(v_p.nominal,0) <= 0 then
    raise exception 'Nominal pencairan dan admin transfer tidak boleh negatif/kosong.';
  end if;

  -- Batas per pos (dan sub-pos bila diisi).
  begin
    v_rincian := coalesce(v_p.rincian_pos::jsonb, '[]'::jsonb);
  exception when others then
    raise exception 'rincian_pos pencairan bukan JSON yang sah; periksa datanya dulu.';
  end;
  if jsonb_typeof(v_rincian) <> 'array' or jsonb_array_length(v_rincian) = 0 then
    raise exception 'Rincian per pos pencairan kosong; lengkapi dulu sebelum disetujui.';
  end if;

  for v_pos in select value from jsonb_array_elements(v_rincian) loop
    v_nama_pos := v_pos ->> 0;
    v_nominal_pos := coalesce((v_pos ->> 1)::numeric, 0);
    if v_nama_pos is null or trim(v_nama_pos) = '' or v_nominal_pos <= 0 then
      raise exception 'Ada pos pencairan tanpa nama/nominal yang sah.';
    end if;
    v_total_pos := v_total_pos + v_nominal_pos;

    select coalesce((elem ->> 1)::numeric, 0) into v_alokasi
    from jsonb_array_elements(coalesce(v_c.rincian::jsonb, '[]'::jsonb)) elem
    where elem ->> 0 = v_nama_pos
    limit 1;
    if v_alokasi is null then
      raise exception 'Pos "%" tidak ada di rincian kebutuhan campaign.', v_nama_pos;
    end if;

    select coalesce(sum(coalesce((elem ->> 1)::numeric,0)), 0) into v_sudah
    from public.pencairan p,
         lateral jsonb_array_elements(coalesce(p.rincian_pos::jsonb,'[]'::jsonb)) elem
    where p.campaign_id = v_c.id and p.status = 'disetujui'
      and elem ->> 0 = v_nama_pos;
    if v_sudah + v_nominal_pos > v_alokasi then
      raise exception 'Pos "%" melebihi alokasi: alokasi Rp%, sudah cair Rp%, diajukan Rp%.',
        v_nama_pos, v_alokasi, v_sudah, v_nominal_pos;
    end if;

    if jsonb_typeof(coalesce(v_pos -> 2, 'null'::jsonb)) = 'array'
       and jsonb_array_length(v_pos -> 2) > 0 then
      if (select coalesce(sum(coalesce((s ->> 1)::numeric,0)),0)
          from jsonb_array_elements(v_pos -> 2) s) <> v_nominal_pos then
        raise exception 'Jumlah sub-pos "%" tidak sama dengan nominal posnya.', v_nama_pos;
      end if;
      for v_sub in select value from jsonb_array_elements(v_pos -> 2) loop
        select coalesce((s ->> 1)::numeric,0) into v_alokasi_sub
        from jsonb_array_elements(coalesce(v_c.rincian::jsonb,'[]'::jsonb)) elem,
             lateral jsonb_array_elements(coalesce(elem -> 2,'[]'::jsonb)) s
        where elem ->> 0 = v_nama_pos and s ->> 0 = v_sub ->> 0
        limit 1;
        if v_alokasi_sub is null then
          raise exception 'Sub-pos "%" tidak ada di rincian pos "%".',
            v_sub ->> 0, v_nama_pos;
        end if;
        select coalesce(sum(coalesce((s ->> 1)::numeric,0)),0) into v_sudah_sub
        from public.pencairan p,
             lateral jsonb_array_elements(coalesce(p.rincian_pos::jsonb,'[]'::jsonb)) elem,
             lateral jsonb_array_elements(coalesce(elem -> 2,'[]'::jsonb)) s
        where p.campaign_id = v_c.id and p.status = 'disetujui'
          and elem ->> 0 = v_nama_pos and s ->> 0 = v_sub ->> 0;
        if v_sudah_sub + coalesce((v_sub ->> 1)::numeric,0) > v_alokasi_sub then
          raise exception 'Sub-pos "%" pada pos "%" melebihi alokasinya.',
            v_sub ->> 0, v_nama_pos;
        end if;
      end loop;
    end if;
  end loop;

  if v_total_pos <> v_p.nominal then
    raise exception 'Jumlah rincian per pos (Rp%) tidak sama dengan nominal pencairan (Rp%).',
      v_total_pos, v_p.nominal;
  end if;

  -- Batas saldo dana bersih.
  v_bersih := greatest(0, coalesce(v_c.terkumpul,0)
                         - coalesce(v_c.iklan_terpakai,0)
                         - coalesce(v_c.admin_bank_terpotong,0));
  if v_c.status = 'selesai'
     and (to_jsonb(v_c) ->> 'kunci_yayasan') is not null
     and (to_jsonb(v_c) ->> 'kunci_platform') is not null then
    v_yayasan := (to_jsonb(v_c) ->> 'kunci_yayasan')::numeric;
    v_platform := (to_jsonb(v_c) ->> 'kunci_platform')::numeric;
  else
    v_yayasan := round(v_bersih * 0.10);
    v_platform := round(v_bersih * 0.05);
  end if;
  v_sisa := v_bersih - v_yayasan - v_platform - coalesce(v_c.dicairkan,0);
  if v_p.nominal + v_transfer > v_sisa then
    raise exception 'Nominal + admin transfer (Rp%) melebihi sisa dana bersih (Rp%). Pencairan tidak bisa disetujui.',
      v_p.nominal + v_transfer, greatest(v_sisa,0);
  end if;

  update public.pencairan
     set status = 'disetujui',
         tanggal_cair = coalesce(p_tanggal_cair, tanggal_cair, current_date),
         admin_bank_transfer = v_transfer,
         catatan_admin = coalesce(p_catatan_admin, catatan_admin)
   where id = v_p.id and status = 'menunggu';
  if not found then
    raise exception 'Pencairan sudah diproses admin lain.';
  end if;

  update public.campaigns
     set dicairkan = coalesce(dicairkan,0) + v_p.nominal + v_transfer
   where id = v_c.id;

  -- Kabar Terbaru realisasi, bila tabel reports memang ada (seperti alur
  -- admin sekarang). Kegagalan di sini membatalkan seluruh persetujuan,
  -- supaya tidak ada pencairan disetujui tanpa laporan.
  if to_regclass('public.reports') is not null
     and exists (select 1 from information_schema.columns
                 where table_schema='public' and table_name='reports'
                   and column_name='campaign_id')
     and (select count(*) from information_schema.columns
          where table_schema='public' and table_name='reports'
            and column_name in ('judul','kategori','tanggal','ringkasan',
                                'campaign_id')) = 5 then
    insert into public.reports (judul, kategori, tanggal, ringkasan, campaign_id)
    values (
      'Bantuanmu Sudah Tersalurkan 😊',
      'Laporan Penyaluran',
      to_char(coalesce(p_tanggal_cair, v_p.tanggal_cair, current_date),
              'FMMonth YYYY'),
      'Halo Sahabat SAPA 😊 Bantuanmu untuk campaign ini sudah tersalurkan '
        || 'ke penerima manfaat. Terima kasih sudah menjadi bagian dari '
        || 'kebaikan ini. Semoga kebaikannya berlipat ganda Aamiin. '
        || 'Mari Peduli, Mari Berbagi! Dari Kita untuk Sesama!',
      v_c.id);
  end if;

  return jsonb_build_object(
    'hasil','disetujui','status','disetujui','pencairan_id', v_p.id,
    'campaign_id', v_c.id, 'nominal', v_p.nominal,
    'admin_bank_transfer', v_transfer,
    'sisa_dana_bersih', v_sisa - v_p.nominal - v_transfer);
end $$;

create or replace function public.tolak_pencairan(
  p_id bigint, p_catatan_admin text)
returns jsonb language plpgsql security definer
set search_path = public, auth
as $$
declare v_p public.pencairan%rowtype;
begin
  if not public.sapa_admin_berhak(array['keuangan','campaign'], 4) then
    raise exception 'Hanya admin keuangan/campaign/pusat yang boleh menolak pencairan.';
  end if;
  if coalesce(trim(p_catatan_admin),'') = '' then
    raise exception 'Alasan penolakan pencairan wajib ditulis.';
  end if;
  select * into v_p from public.pencairan where id = p_id for update;
  if not found then
    raise exception 'Pengajuan pencairan tidak ditemukan.';
  end if;
  if v_p.status = 'ditolak' then
    return jsonb_build_object('hasil','sudah_diproses','status','ditolak',
                              'pencairan_id', v_p.id);
  end if;
  if v_p.status <> 'menunggu' then
    raise exception 'Pencairan yang sudah % tidak bisa ditolak.', v_p.status;
  end if;
  update public.pencairan
     set status = 'ditolak', catatan_admin = trim(p_catatan_admin)
   where id = v_p.id and status = 'menunggu';
  if not found then
    raise exception 'Pencairan sudah diproses admin lain.';
  end if;
  return jsonb_build_object('hasil','ditolak','status','ditolak',
                            'pencairan_id', v_p.id,
                            'campaign_id', v_p.campaign_id);
end $$;

revoke all on function public.setujui_pencairan(bigint,date,numeric,text)
  from public, anon;
revoke all on function public.tolak_pencairan(bigint,text) from public, anon;
grant execute on function public.setujui_pencairan(bigint,date,numeric,text)
  to authenticated;
grant execute on function public.tolak_pencairan(bigint,text) to authenticated;


-- ----------------------------------------------------------------------------
-- BAGIAN 9 — Storage bucket berkas-pribadi.
-- Berkas KTP/KK/diagnosa/kwitansi diunggah ke awalan pengajuan/,
-- berkas-admin/, kwitansi/ tanpa uid/email di jalurnya, jadi pemilik tidak
-- bisa dibuktikan dari nama berkas. Pola aman yang cocok dengan aplikasi
-- sekarang: pengguna masuk boleh MENGUNGGAH ke awalan itu, hanya admin
-- campaign/keuangan/program SAPA/pusat boleh MEMBACA (signed URL di panel
-- admin), hanya Founder s.d. Pengawas boleh menghapus. Penggalang tidak
-- membaca kembali berkasnya dari aplikasi, jadi tidak ada alur yang putus.
-- Policy restrictive membatasi policy lama yang mungkin mengizinkan publik.
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage.objects tidak ditemukan; bagian storage dilewati.';
    return;
  end if;

  update storage.buckets set public = false where id = 'berkas-pribadi';

  execute 'drop policy if exists audit_berkas_pribadi_unggah on storage.objects';
  execute 'create policy audit_berkas_pribadi_unggah on storage.objects '
       || 'for insert to authenticated with check (bucket_id = ''berkas-pribadi'' '
       || 'and split_part(name, ''/'', 1) in (''pengajuan'',''berkas-admin'',''kwitansi''))';
  execute 'drop policy if exists audit_batas_berkas_pribadi_unggah on storage.objects';
  execute 'create policy audit_batas_berkas_pribadi_unggah on storage.objects '
       || 'as restrictive for insert to anon, authenticated with check '
       || '(bucket_id <> ''berkas-pribadi'' or (public.sapa_email_saya() is not null '
       || 'and split_part(name, ''/'', 1) in (''pengajuan'',''berkas-admin'',''kwitansi'')))';

  execute 'drop policy if exists audit_berkas_pribadi_baca on storage.objects';
  execute 'create policy audit_berkas_pribadi_baca on storage.objects '
       || 'for select to authenticated using (bucket_id = ''berkas-pribadi'' '
       || 'and public.sapa_admin_berhak(array[''campaign'',''keuangan'',''sapa''],4))';
  execute 'drop policy if exists audit_batas_berkas_pribadi_baca on storage.objects';
  execute 'create policy audit_batas_berkas_pribadi_baca on storage.objects '
       || 'as restrictive for select to anon, authenticated using '
       || '(bucket_id <> ''berkas-pribadi'' '
       || 'or public.sapa_admin_berhak(array[''campaign'',''keuangan'',''sapa''],4))';

  execute 'drop policy if exists audit_batas_berkas_pribadi_ubah on storage.objects';
  execute 'create policy audit_batas_berkas_pribadi_ubah on storage.objects '
       || 'as restrictive for update to anon, authenticated '
       || 'using (bucket_id <> ''berkas-pribadi'' or public.sapa_tingkat_saya() <= 2) '
       || 'with check (bucket_id <> ''berkas-pribadi'' or public.sapa_tingkat_saya() <= 2)';
  execute 'drop policy if exists audit_berkas_pribadi_hapus on storage.objects';
  execute 'create policy audit_berkas_pribadi_hapus on storage.objects '
       || 'for delete to authenticated using (bucket_id = ''berkas-pribadi'' '
       || 'and public.sapa_tingkat_saya() <= 2)';
  execute 'drop policy if exists audit_batas_berkas_pribadi_hapus on storage.objects';
  execute 'create policy audit_batas_berkas_pribadi_hapus on storage.objects '
       || 'as restrictive for delete to anon, authenticated using '
       || '(bucket_id <> ''berkas-pribadi'' or public.sapa_tingkat_saya() <= 2)';
end $$;


-- ----------------------------------------------------------------------------
-- BAGIAN 10 — Indeks pendukung policy/RPC. Unique hanya dibuat bila data
-- sekarang memang tidak ganda; bila ganda, diberi peringatan, tidak gagal.
-- ----------------------------------------------------------------------------
do $$
declare
  v record;
  v_ganda boolean;
begin
  for v in
    select * from (values
      ('campaigns','slug',true), ('campaigns','email_pengaju',false),
      ('campaigns','status',false),
      ('pengajuan','email',false), ('pengajuan','campaign_id',false),
      ('donations','email',false), ('donations','campaign_id',false),
      ('donations','status',false),
      ('pencairan','email',false), ('pencairan','campaign_id',false),
      ('pencairan','status',false),
      ('kwitansi_pencairan','email',false),
      ('kwitansi_pencairan','campaign_id',false),
      ('profil_penggalang','email',true),
      ('admin_peran','email',true),
      ('notifikasi_penggalang','email',false),
      ('notifikasi_penggalang','campaign_id',false),
      ('draft_galang','email',true)
    ) as t(tabel, kolom, unik)
  loop
    if not exists (select 1 from information_schema.columns c
                   where c.table_schema='public' and c.table_name=v.tabel
                     and c.column_name=v.kolom) then
      continue;
    end if;
    if v.unik then
      execute format(
        'select exists (select 1 from public.%I where %I is not null '
        || 'group by lower(%I::text) having count(*) > 1)',
        v.tabel, v.kolom, v.kolom) into v_ganda;
      if v_ganda then
        raise warning 'Indeks unik %.% dilewati: ada nilai ganda. Bereskan dulu (audit 0.6).',
          v.tabel, v.kolom;
        continue;
      end if;
      execute format('create unique index if not exists %I on public.%I (lower(%I::text))',
        'audit_unik_' || v.tabel || '_' || v.kolom, v.tabel, v.kolom);
    else
      execute format('create index if not exists %I on public.%I (%I)',
        'audit_idx_' || v.tabel || '_' || v.kolom, v.tabel, v.kolom);
    end if;
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- BAGIAN 11 — TAHAP 2: penguncian kolom sensitif (MATI secara bawaan).
-- Ubah terapkan_tahap2 menjadi true HANYA sesudah JavaScript dipindah ke
-- view/RPC Bagian 3-4 dan RPC Bagian 8, lalu diuji per peran. Lihat
-- penjelasan dua tahap di kepala file. Grant SELECT hanya kolom aman;
-- data lengkap pemilik/admin lewat RPC SECURITY DEFINER yang membatasi
-- baris. Grant INSERT/UPDATE kolom formulir tetap diberikan karena RLS +
-- trigger yang membatasi baris dan kolom terlarang per peran.
-- ----------------------------------------------------------------------------
create or replace function public.sapa_jaga_pencairan_final()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return new;
  end if;
  if tg_op = 'INSERT' and coalesce(new.status,'menunggu') <> 'menunggu' then
    raise exception 'Pencairan tidak bisa langsung dibuat berstatus final; ajukan sebagai menunggu lalu setujui lewat RPC setujui_pencairan.';
  end if;
  if tg_op = 'UPDATE' and old.status = 'menunggu'
     and new.status in ('disetujui','ditolak') then
    raise exception 'Setujui/tolak pencairan lewat RPC setujui_pencairan/tolak_pencairan supaya atomik dan anti dobel.';
  end if;
  return new;
end $$;

create or replace function public.sapa_jaga_angka_campaign()
returns trigger language plpgsql security invoker
set search_path = public, auth
as $$
begin
  if (public.sapa_adalah_service() or public.sapa_lewat_fungsi_sistem()) then
    return new;
  end if;
  if public.sapa_kolom_berubah(to_jsonb(old), to_jsonb(new),
       array['terkumpul','donatur','dicairkan','admin_bank_terpotong']) then
    raise exception 'Angka terkumpul/donatur/dicairkan hanya berubah lewat pembayaran resmi dan RPC pencairan.';
  end if;
  return new;
end $$;
revoke all on function public.sapa_jaga_pencairan_final() from public;
revoke all on function public.sapa_jaga_angka_campaign() from public;
grant execute on function public.sapa_jaga_pencairan_final() to anon, authenticated;
grant execute on function public.sapa_jaga_angka_campaign() to anon, authenticated;

do $$
declare
  terapkan_tahap2 boolean := false;  -- <-- ubah ke true sesudah JS dipindah
  v record;
  v_kolom text;
begin
  if not terapkan_tahap2 then
    raise notice 'Tahap 2 (penguncian kolom) dilewati: terapkan_tahap2=false. Kolom sensitif baru tertutup sesudah JavaScript memakai view/RPC lalu tahap ini diaktifkan.';
    return;
  end if;

  -- Pengaman anti-aktivasi tidak sengaja: aktivasi wajib disertai bukti
  -- uji peran yang dinyatakan eksplisit pada sesi SQL yang sama.
  if coalesce(current_setting('sapa.tahap2_konfirmasi', true), '')
       <> 'SUDAH_UJI_PERAN' then
    raise exception 'Tahap 2 dibatalkan: jalankan set sapa.tahap2_konfirmasi = ''SUDAH_UJI_PERAN''; hanya sesudah matriks uji peran lulus.';
  end if;
  if exists (
    select 1 from unnest(array[
      'campaign_saya_lengkap','pengajuan_saya','pencairan_saya',
      'kwitansi_saya','notifikasi_saya','draft_saya','donasi_saya_lengkap',
      'rutin_saya','campaign_saya_ubah','campaign_admin_lengkap',
      'campaign_admin_ringkas','pengajuan_admin','donasi_admin_lengkap',
      'pencairan_admin','kwitansi_admin','profil_penggalang_admin',
      'admin_peran_ringkas','admin_peran_semua','kanal_admin_semua',
      'ringkasan_admin']) as wajib(nama)
    where not exists (select 1 from pg_proc pr
                      where pr.pronamespace = 'public'::regnamespace
                        and pr.proname = wajib.nama)
  ) then
    raise exception 'Tahap 2 dibatalkan: RPC pemilik/admin belum lengkap. Jalankan Tahap 1 file ini dulu.';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public'
                   and table_name = 'campaign_publik'
                   and column_name = 'pixel_meta')
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public'
                      and table_name = 'campaign_publik'
                      and column_name = 'tag_google') then
    raise exception 'Tahap 2 dibatalkan: view campaign_publik belum memuat pixel_meta/tag_google.';
  end if;

  -- Cabut dulu hak tabel lama, baru grant kolom di atas berlaku sendiri.
  -- Urutan di dalam transaksi tidak terlihat aplikasi sampai commit.
  execute 'revoke all privileges on public.campaigns, public.pengajuan, '
       || 'public.donations, public.pencairan, public.kwitansi_pencairan, '
       || 'public.profil_penggalang, public.admin_peran, '
       || 'public.notifikasi_penggalang, public.draft_galang, '
       || 'public.kanal_admin, public.sedekah_rutin '
       || 'from public, anon, authenticated';

  -- Grant kolom aman sesudah revoke.
  for v in
    select * from (values
      ('campaigns','anon','select', array['id','judul','slug','kategori','subkategori','penggalang','target','terkumpul','donatur','sisa_hari','tanggal_berakhir','dibuat_pada','created_at','prioritas','foto','galeri','cerita','ajakan_singkat','rincian','status','terverifikasi','tingkat_verifikasi','dicairkan','iklan_terpakai','admin_bank_terpotong','kunci_yayasan','kunci_platform','jenis_pengaju','jenis_campaign','nama_penerima','wilayah_tampil','diagnosa','diagnosis','usia_penerima','hubungan_penggalang']),
      ('campaigns','authenticated','select', array['id','judul','slug','kategori','subkategori','penggalang','target','terkumpul','donatur','sisa_hari','tanggal_berakhir','dibuat_pada','created_at','prioritas','foto','galeri','cerita','ajakan_singkat','rincian','status','terverifikasi','tingkat_verifikasi','dicairkan','iklan_terpakai','admin_bank_terpotong','kunci_yayasan','kunci_platform','jenis_pengaju','jenis_campaign','nama_penerima','wilayah_tampil','diagnosa','diagnosis','usia_penerima','hubungan_penggalang']),
      ('donations','anon','select', array['id','campaign_id','nama_tampil','jumlah','pesan','status','metode','dibuat_pada']),
      ('donations','authenticated','select', array['id','campaign_id','nama_tampil','jumlah','pesan','status','metode','dibuat_pada']),
      ('donations','authenticated','update', array['status']),
      ('pencairan','anon','select', array['id','campaign_id','nominal','keperluan','pos','rincian_pos','status','dibuat','tanggal_cair','admin_bank_transfer']),
      ('pencairan','authenticated','select', array['id','campaign_id','nominal','keperluan','pos','rincian_pos','status','dibuat','tanggal_cair','admin_bank_transfer']),
      ('pengajuan','authenticated','select', array['id','campaign_id','judul','status','catatan_admin','akses_perbaikan']),
      ('kwitansi_pencairan','authenticated','select', array['id','campaign_id','pencairan_id','pos','foto','deskripsi','status','catatan_admin','dibuat']),
      ('profil_penggalang','anon','select', array['nama_tampil','foto_profil','wilayah','bio','jenis']),
      ('profil_penggalang','authenticated','select', array['nama_tampil','foto_profil','wilayah','bio','jenis']),
      ('admin_peran','authenticated','select', array['email','peran','jobdesk','jabatan','tingkat','nama','id_pekerja','foto_profil']),
      ('notifikasi_penggalang','authenticated','select', array['id','judul','pesan','dibuat','dibaca_pada','campaign_id','slug','status']),
      ('notifikasi_penggalang','authenticated','update', array['dibaca_pada','status','dibuka_pada']),
      ('draft_galang','authenticated','select', array['isi','diubah_pada']),
      ('kanal_admin','authenticated','select', array['id','status']),
      ('sedekah_rutin','authenticated','select', array['id'])
    ) as t(tabel, peran, hak, kolom)
  loop
    select string_agg(quote_ident(k), ',') into v_kolom
    from unnest(v.kolom) as k
    where exists (select 1 from information_schema.columns c
                  where c.table_schema='public' and c.table_name=v.tabel
                    and c.column_name=k);
    if v_kolom is not null then
      execute format('grant %s (%s) on public.%I to %I',
                     v.hak, v_kolom, v.tabel, v.peran);
    end if;
  end loop;

  -- Hak tulis formulir untuk authenticated: semua kolom kecuali id dan
  -- angka yang hanya boleh berubah lewat pembayaran/RPC. RLS + trigger
  -- tetap membatasi baris dan peran.
  for v in
    select * from (values
      ('campaigns', array['id','terkumpul','donatur','dicairkan','admin_bank_terpotong']),
      ('pengajuan', array['id']),
      ('pencairan', array['id']),
      ('kwitansi_pencairan', array['id']),
      ('profil_penggalang', array[]::text[]),
      ('admin_peran', array[]::text[]),
      ('notifikasi_penggalang', array['id']),
      ('draft_galang', array[]::text[]),
      ('kanal_admin', array['id']),
      ('sedekah_rutin', array['id'])
    ) as t(tabel, larang)
  loop
    select string_agg(quote_ident(column_name), ',') into v_kolom
    from information_schema.columns
    where table_schema='public' and table_name=v.tabel
      and column_name <> all(v.larang);
    execute format('grant insert (%s), update (%s) on public.%I to authenticated',
                   v_kolom, v_kolom, v.tabel);
  end loop;

  execute 'grant delete on public.campaigns, public.pengajuan, '
       || 'public.pencairan, public.kwitansi_pencairan, '
       || 'public.profil_penggalang, public.admin_peran, '
       || 'public.notifikasi_penggalang, public.draft_galang, '
       || 'public.kanal_admin, public.sedekah_rutin '
       || 'to authenticated';
  execute 'grant usage, select on all sequences in schema public to authenticated';

  execute 'drop trigger if exists audit_jaga_pencairan_final on public.pencairan';
  execute 'create trigger audit_jaga_pencairan_final '
       || 'before insert or update on public.pencairan '
       || 'for each row execute function public.sapa_jaga_pencairan_final()';
  execute 'drop trigger if exists audit_jaga_angka_campaign on public.campaigns';
  execute 'create trigger audit_jaga_angka_campaign '
       || 'before update on public.campaigns '
       || 'for each row execute function public.sapa_jaga_angka_campaign()';
end $$;

commit;


-- ============================================================================
-- BAGIAN 12 — Query verifikasi sesudah menjalankan (manual, dikomentari)
-- ============================================================================
-- 12.1 View publik tidak boleh memuat kolom sensitif:
--   select table_name, column_name from information_schema.columns
--   where table_schema='public'
--     and table_name in ('campaign_publik','donasi_publik',
--                        'pencairan_publik','profil_publik')
--     and (column_name like '%nik%' or column_name like '%kk%'
--          or column_name like '%bpjs%' or column_name like '%email%'
--          or column_name like '%telepon%' or column_name like '%whatsapp%'
--          or column_name like '%alamat%' or column_name like '%pixel%'
--          or column_name like '%berkas%');
--   -- hasil harus kosong (wilayah_tampil & nama_penerima memang publik).
--
-- 12.2 Policy audit terpasang & RLS aktif:
--   select tablename, count(*) filter (where permissive='PERMISSIVE') as permisif,
--          count(*) filter (where permissive='RESTRICTIVE') as restrictive
--   from pg_policies where schemaname='public' and policyname like 'audit_%'
--   group by tablename order by tablename;
--   select relname, relrowsecurity from pg_class
--   where relnamespace='public'::regnamespace and relkind='r'
--     and relname in ('campaigns','pengajuan','donations','pencairan',
--       'kwitansi_pencairan','profil_penggalang','admin_peran',
--       'notifikasi_penggalang','draft_galang');
--
-- 12.3 Bucket berkas-pribadi tidak publik:
--   select id, public from storage.buckets where id='berkas-pribadi';
--
-- 12.4 Sesudah Tahap 2 saja: anon/authenticated tidak punya SELECT kolom
--      sensitif (hasil harus kosong):
--   select grantee, table_name, column_name
--   from information_schema.column_privileges
--   where table_schema='public' and privilege_type='SELECT'
--     and grantee in ('anon','authenticated')
--     and column_name in ('nik_penerima','nomor_kk_penerima','alamat_penerima',
--       'bpjs_nomor','nik_penggalang','alamat_penggalang','telepon_penggalang',
--       'telepon_penerima','email_pengaju','pixel_meta','tag_google',
--       'berkas_admin','nik','nip','whatsapp','alamat');
--
-- 12.5 Uji sebagai pengunjung belum masuk (harus hanya campaign aktif/
--      selesai, dan sesudah Tahap 2 query kolom sensitif harus gagal):
--   begin;
--   set local role anon;
--   select count(*) from public.campaign_publik;
--   select id, slug, status from public.campaigns limit 5;
--   -- select nik_penerima from public.campaigns limit 1; -- Tahap 2: error
--   rollback;
--
-- 12.6 Uji sebagai pengguna masuk (ganti email; harus hanya baris sendiri):
--   begin;
--   set local role authenticated;
--   set local request.jwt.claims =
--     '{"sub":"00000000-0000-0000-0000-000000000000","email":"penggalang@contoh.id","role":"authenticated"}';
--   select public.sapa_email_saya(), public.sapa_tingkat_saya(),
--          public.sapa_jobdesk_saya();
--   select id, slug from public.campaign_saya_lengkap();
--   select id, status from public.pencairan_saya();
--   select id, judul from public.notifikasi_penggalang;
--   rollback;
--
-- 12.7 Uji eskalasi harus gagal (sebagai admin bidang, ganti email):
--   begin;
--   set local role authenticated;
--   set local request.jwt.claims =
--     '{"sub":"00000000-0000-0000-0000-000000000000","email":"admin-campaign@contoh.id","role":"authenticated"}';
--   -- update public.admin_peran set jobdesk='pusat'
--   --  where lower(email)='admin-campaign@contoh.id';        -- harus error
--   -- update public.campaigns set terkumpul=999999999
--   --  where slug='wahyu';                                   -- harus error
--   rollback;
--
-- 12.8 RPC terpasang:
--   select proname, pg_get_function_identity_arguments(oid) as argumen
--   from pg_proc where pronamespace='public'::regnamespace
--     and proname in ('buat_campaign_dan_pengajuan','setujui_pencairan',
--       'tolak_pencairan','campaign_saya_lengkap','campaign_admin_lengkap',
--       'pengajuan_admin','donasi_saya','donasi_admin','pencairan_saya',
--       'pencairan_admin','admin_peran_saya','admin_peran_semua',
--       'pengajuan_saya','kwitansi_saya','notifikasi_saya','draft_saya',
--       'donasi_saya_lengkap','rutin_saya','campaign_saya_ubah',
--       'campaign_admin_ringkas','pengajuan_admin_satu','kwitansi_admin',
--       'donasi_admin_lengkap','profil_penggalang_admin',
--       'ringkasan_pengguna_admin','profil_kontak_admin','profil_admin_ubah',
--       'admin_peran_ringkas','kanal_admin_semua','ringkasan_admin',
--       'sapa_admin_berhak','sapa_tingkat_saya','sapa_jobdesk_saya')
--   order by proname;
--
-- 12.9 Ulangi audit 0.6 (slug ganda), 0.7 (pengajuan yatim), dan 0.9
--      (selisih dicairkan) — ketiganya harus kosong/0.
-- ============================================================================

-- Ringkasan akhir (hanya baca): terlihat sebagai hasil terakhir bila file
-- dijalankan utuh di SQL Editor.
select
  (select count(*) from pg_policies
    where schemaname='public' and policyname like 'audit_%') as policy_audit,
  (select count(*) from pg_policies
    where schemaname='storage' and policyname like 'audit_%') as policy_storage,
  (select count(*) from information_schema.views
    where table_schema='public'
      and table_name in ('campaign_publik','donasi_publik',
                         'pencairan_publik','profil_publik')) as view_publik,
  (select public from storage.buckets where id='berkas-pribadi')
    as berkas_pribadi_publik;
