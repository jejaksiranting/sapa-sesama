-- Standarkan rincian semua campaign & pengajuan: hapus pos khusus
-- per campaign, sub rinciannya dipindah ke poin 1 Kebutuhan Utama
-- Program (bila masih kosong) atau poin 2 Kebutuhan Lainnya.
-- Kesehatan perorangan mengikuti pos kesehatan baku.
-- Total rincian tiap baris diperiksa tidak berubah; bila berubah,
-- seluruh transaksi dibatalkan.
begin;

create or replace function pg_temp.standarkan_rincian(rincian jsonb, program boolean)
returns jsonb
language plpgsql
as $$
declare
  baku text[] := array['Biaya Rumah Sakit','Operasional Pengobatan','Kebutuhan Penunjang Pengobatan','Kebutuhan Utama Program','Kebutuhan Lainnya','Subsidi Silang Program','Operasional Lembaga/Relawan Pendamping','Operasional Yayasan SAPA (maks 10%)','Pengembangan & Pemeliharaan Platform SAPA Sesama (5%)','Estimasi Biaya Optimasi/Iklan'];
  pos jsonb;
  nama text;
  target text;
  nominal numeric;
  subs jsonb;
  peta jsonb := '{}'::jsonb;
  utama_terisi boolean := false;
  kesehatan boolean := false;
  hasil jsonb := '[]'::jsonb;
  kunci text;
begin
  if rincian is null or jsonb_typeof(rincian) <> 'array' then
    return rincian;
  end if;

  kesehatan := not program;

  select coalesce(sum((elem->>1)::numeric), 0) > 0
    into utama_terisi
    from jsonb_array_elements(rincian) elem
   where elem->>0 = 'Kebutuhan Utama Program';

  for pos in select value from jsonb_array_elements(rincian) loop
    nama := pos->>0;
    if nama = 'Operasional Yayasan SAPA Tasikmalaya (maks 10%)' then
      nama := 'Operasional Yayasan SAPA (maks 10%)';
    end if;
    subs := case when jsonb_typeof(pos->2) = 'array' then pos->2 else '[]'::jsonb end;
    if jsonb_array_length(subs) > 0 then
      select coalesce(sum((s->>1)::numeric), 0) into nominal from jsonb_array_elements(subs) s;
    else
      nominal := coalesce((pos->>1)::numeric, 0);
    end if;

    target := nama;
    if program and nama in ('Biaya Rumah Sakit','Operasional Pengobatan','Kebutuhan Penunjang Pengobatan') then
      target := case when utama_terisi then 'Kebutuhan Lainnya' else 'Kebutuhan Utama Program' end;
    elsif kesehatan and nama = 'Kebutuhan Utama Program' then
      target := 'Kebutuhan Lainnya';
    elsif not (nama = any(baku)) then
      if program then
        target := case when utama_terisi then 'Kebutuhan Lainnya' else 'Kebutuhan Utama Program' end;
      elsif lower(nama) like '%rumah sakit%' or lower(nama) like '%operasi%' or lower(nama) like '%tindakan medis%' or lower(nama) like '%kemoterapi%' then
        target := 'Biaya Rumah Sakit';
      elsif lower(nama) like '%transport%' or lower(nama) like '%akomodasi%' or lower(nama) like '%penginapan%' then
        target := 'Operasional Pengobatan';
      elsif lower(nama) like '%penunjang%' or lower(nama) like '%obat%' or lower(nama) like '%alat bantu%' or lower(nama) like '%susu khusus%' then
        target := 'Kebutuhan Penunjang Pengobatan';
      else
        target := 'Kebutuhan Lainnya';
      end if;
    end if;

    if jsonb_array_length(subs) = 0 and nominal > 0 and target <> nama then
      subs := jsonb_build_array(jsonb_build_array(nama, nominal, nominal, 1));
    end if;

    if peta ? target then
      peta := jsonb_set(peta, array[target], jsonb_build_array(
        target,
        (peta->target->>1)::numeric + nominal,
        (peta->target->2) || subs
      ));
    else
      peta := jsonb_set(peta, array[target], jsonb_build_array(target, nominal, subs));
    end if;
  end loop;

  foreach kunci in array baku loop
    if peta ? kunci then
      hasil := hasil || jsonb_build_array(peta->kunci);
    end if;
  end loop;
  return hasil;
end;
$$;

do $$
declare
  r record;
  baru jsonb;
  total_lama numeric;
  total_baru numeric;
begin
  for r in select id, slug, penggalang, jenis_campaign, kategori, rincian from public.campaigns loop
    baru := pg_temp.standarkan_rincian(r.rincian, r.jenis_campaign = 'program' or r.penggalang = 'SAPA Sesama' or coalesce(r.kategori,'') not in ('Kesehatan','Pengobatan Bayi & Anak','Pengobatan Remaja & Dewasa','Pengobatan Lansia','Ibu & Persalinan','Alat Bantu Medis','Operasi','Rawat Inap','Pengobatan Kanker','Cuci Darah','Kesehatan Jiwa'));
    select coalesce(sum((e->>1)::numeric),0) into total_lama from jsonb_array_elements(coalesce(r.rincian,'[]'::jsonb)) e;
    select coalesce(sum((e->>1)::numeric),0) into total_baru from jsonb_array_elements(coalesce(baru,'[]'::jsonb)) e;
    if total_lama <> total_baru then
      raise exception 'Total rincian campaign % berubah: % -> %', r.slug, total_lama, total_baru;
    end if;
    if baru is distinct from r.rincian then
      update public.campaigns set rincian = baru where id = r.id;
    end if;
  end loop;

  for r in select id, jenis_campaign, kategori, rincian from public.pengajuan loop
    baru := pg_temp.standarkan_rincian(r.rincian, r.jenis_campaign = 'program' or coalesce(r.kategori,'') not in ('Kesehatan','Pengobatan Bayi & Anak','Pengobatan Remaja & Dewasa','Pengobatan Lansia','Ibu & Persalinan','Alat Bantu Medis','Operasi','Rawat Inap','Pengobatan Kanker','Cuci Darah','Kesehatan Jiwa'));
    select coalesce(sum((e->>1)::numeric),0) into total_lama from jsonb_array_elements(coalesce(r.rincian,'[]'::jsonb)) e;
    select coalesce(sum((e->>1)::numeric),0) into total_baru from jsonb_array_elements(coalesce(baru,'[]'::jsonb)) e;
    if total_lama <> total_baru then
      raise exception 'Total rincian pengajuan % berubah: % -> %', r.id, total_lama, total_baru;
    end if;
    if baru is distinct from r.rincian then
      update public.pengajuan set rincian = baru where id = r.id;
    end if;
  end loop;
end;
$$;

commit;

-- Verifikasi: harus 0 baris pos khusus, dan contoh alat-medis poin 1.
select c.slug, e->>0 as pos_khusus
from public.campaigns c, jsonb_array_elements(coalesce(c.rincian,'[]'::jsonb)) e
where e->>0 not in ('Biaya Rumah Sakit','Operasional Pengobatan','Kebutuhan Penunjang Pengobatan','Kebutuhan Utama Program','Kebutuhan Lainnya','Subsidi Silang Program','Operasional Lembaga/Relawan Pendamping','Operasional Yayasan SAPA (maks 10%)','Pengembangan & Pemeliharaan Platform SAPA Sesama (5%)','Estimasi Biaya Optimasi/Iklan');
select slug, rincian from public.campaigns where slug = 'alat-medis';
