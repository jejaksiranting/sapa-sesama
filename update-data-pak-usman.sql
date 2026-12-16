begin;

update public.campaigns
set
  nama_penerima = 'Usman',
  alamat_penerima = 'Kp Kalikibanten RT 001 RW 004 Desa Gunungsari Kecamatan Sukaratu Kabupaten Tasikmalaya Jawa Barat',
  wilayah_tampil = 'Kabupaten Tasikmalaya, Jawa Barat',
  usia_penerima = 59
where slug = 'pak-usman';

commit;

select slug, nama_penerima, wilayah_tampil, usia_penerima
from public.campaign_publik
where slug = 'pak-usman';
