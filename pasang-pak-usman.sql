-- PRASYARAT: unggah 5 JPG dari folder upload/ ke Supabase Storage bucket publik media, folder pak-usman/.
-- SQL ini hanya memperbarui campaign pak-usman; target, rincian, kategori, dan status tidak diubah.
begin;

update public.campaigns
set
  judul = 'Perjuangan Pak Usman Melawan Tumor Ganas Perut!',
  foto = 'https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/pak-usman/banner-pak-usman.jpg',
  cerita = '#SahabatSAPA, perut Pak Usman terus membesar, tetapi semangatnya untuk sembuh tidak pernah menyerah!

Pak Usman, 59 tahun, warga Kecamatan Sukaratu, Kabupaten Tasikmalaya, telah berjuang melawan tumor perut sejak 2023. Sehari-hari beliau bekerja sebagai penjual balon dengan penghasilan sekitar Rp30.000–Rp50.000, dan itu pun tidak selalu diperoleh setiap hari. Tubuhnya kini semakin kurus, sementara perutnya membesar dan bekas luka operasi masih terlihat jelas.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/pak-usman/sisipan-1-kondisi-pak-usman.jpg]]

Berdasarkan surat rujukan BPJS tertanggal 17 Desember 2025, Pak Usman dirujuk ke Bedah Digestif RSUP Dr. Hasan Sadikin Bandung dengan diagnosa tumor ganas abdomen (C76.2 – Malignant neoplasm of abdomen) untuk pemeriksaan dan penanganan lebih lanjut.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/pak-usman/sisipan-2-di-rumah-sakit.jpg]]

BPJS Pak Usman aktif dan membantu biaya rumah sakit. Namun, perjalanan menuju Bandung tetap membutuhkan biaya transportasi, makan, penginapan, kebutuhan penunjang pengobatan, serta pendamping yang menemaninya selama menjalani pemeriksaan dan tindakan. Bagi penjual balon dengan penghasilan pas-pasan, kebutuhan di luar biaya rumah sakit itu menjadi beban yang sangat berat.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/pak-usman/sisipan-3-perjalanan-berobat.jpg]]

Relawan SAPA mendampingi perjalanan Pak Usman agar pengobatannya tidak berhenti di tengah jalan. Donasi #SahabatSAPA akan diarahkan untuk transportasi dan kontrol berkala ke RSHS Bandung, penginapan dan makan Pak Usman beserta pendamping, serta nutrisi dan kebutuhan penunjang pengobatannya.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/pak-usman/sisipan-4-di-rumah.jpg]]

#SahabatSAPA, satu kepedulian dari kita bisa menjadi alasan Pak Usman tetap berjuang hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA',
  ajakan_singkat = 'Bantu Pak Usman melanjutkan pengobatan ke Bandung. Satu kepedulian dari kita bisa menjadi alasan beliau tetap berjuang hari ini.',
  diagnosis = 'Tumor ganas abdomen (C76.2 – Malignant neoplasm of abdomen), dirujuk ke Bedah Digestif RSUP Dr. Hasan Sadikin Bandung berdasarkan surat rujukan BPJS 17 Desember 2025.',
  diagnosa = 'Tumor ganas abdomen (C76.2 – Malignant neoplasm of abdomen), dirujuk ke Bedah Digestif RSUP Dr. Hasan Sadikin Bandung berdasarkan surat rujukan BPJS 17 Desember 2025.',
  nama_penerima = 'Usman',
  alamat_penerima = 'Kp Kalikibanten RT 001 RW 004 Desa Gunungsari Kecamatan Sukaratu Kabupaten Tasikmalaya Jawa Barat',
  wilayah_tampil = 'Kabupaten Tasikmalaya, Jawa Barat',
  usia_penerima = 59
where slug = 'pak-usman';

commit;

select slug, judul, foto, ajakan_singkat, diagnosis, wilayah_tampil, usia_penerima,
       cerita like '%sisipan-1-kondisi-pak-usman.jpg%' as foto_sisipan_1,
       cerita like '%sisipan-4-di-rumah.jpg%' as foto_sisipan_4
from public.campaign_publik
where slug = 'pak-usman';
