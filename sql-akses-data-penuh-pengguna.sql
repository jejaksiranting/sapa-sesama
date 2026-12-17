-- Akses data pengguna sepenuhnya (Pengguna Terdaftar).
-- Founder-Pengawas (tingkat <= 2) selalu boleh. Admin di bawahnya hanya
-- bila Founder-Pengawas mencentang "Akses Data Penuh" (token jobdesk
-- 'data-penuh') pada akunnya di Akun Admin & Peran.
-- Tanpa izin itu, RPC daftar pengguna tetap mengembalikan nama/email/
-- status/jenis/wilayah untuk pekerjaan campaign, tetapi WhatsApp, NIK,
-- alamat lengkap, nomor SK, dan nama penanggung jawab dikosongkan di
-- server, jadi tidak bisa diambil lewat konsol browser.

create or replace function public.sapa_akses_data_penuh()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select public.sapa_adalah_service()
      or public.sapa_tingkat_saya() <= 2
      or 'data-penuh' = any(public.sapa_jobdesk_saya())
      or 'pusat' = any(public.sapa_jobdesk_saya());
$$;

revoke all on function public.sapa_akses_data_penuh() from public;
grant execute on function public.sapa_akses_data_penuh() to anon, authenticated;

create or replace function public.profil_penggalang_admin()
returns setof public.profil_penggalang
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.sapa_admin_berhak(array['campaign'], 4) then
    raise exception 'Hanya admin campaign/pusat yang boleh membaca data pengguna.';
  end if;
  if public.sapa_akses_data_penuh() then
    return query select p.* from public.profil_penggalang p;
  else
    return query
      select q.*
      from public.profil_penggalang p
      cross join lateral (
        select jsonb_populate_record(
          null::public.profil_penggalang,
          to_jsonb(p)
            - 'whatsapp' - 'nik' - 'alamat' - 'alamat_lengkap'
            - 'nomor_sk' - 'nama_penanggung_jawab'
        ) as q
      ) s;
  end if;
end $$;

revoke all on function public.profil_penggalang_admin() from public, anon;
grant execute on function public.profil_penggalang_admin() to authenticated;
