-- Pasang 11 campaign (10 beraset + beasiswa-yatim): HANYA judul, foto, cerita, ajakan_singkat.
-- Target/rincian/kategori/status/penerima TIDAK disentuh.
-- PRASYARAT: 54 JPG sudah diupload ke bucket publik `media`, folder `bahan-campaign/`,
-- dengan nama rata `<slug>__<file>.jpg` (lihat manifest-11.json). Cek 1 URL foto tampil sebelum menjalankan.
begin;
update public.campaigns set judul='Ambulans Siaga untuk Sesama! Bantu Layanan Darurat Tetap Bergerak Menolong', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/ambulans__banner-ambulans.jpg', ajakan_singkat='Bantu ambulans siaga tetap bergerak menolong pasien darurat. Satu kepedulian dari kita bisa menjadi alasan seseorang tersenyum hari ini.', cerita='#SahabatSAPA, saat nyawa berpacu dengan waktu, ambulans harus datang!

Di Indonesia, kebutuhan layanan gawat darurat belum merata. Berdasarkan data Kementerian Kesehatan, dari 514 kabupaten/kota di Indonesia masih terdapat 151 kabupaten/kota atau sekitar 30% yang belum memiliki Public Safety Center (PSC) 119. [Sumber: Data Kementerian Kesehatan tentang PSC 119](https://pusatkrisis.kemkes.go.id/__pub/17543752236891a4370f2692.66860836.pdf) Artinya, di banyak daerah, ambulans dari relawan dan masyarakat masih menjadi tumpuan ketika pasien harus segera dibawa ke rumah sakit.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/ambulans__sisipan-1-unit-siaga.jpg]]

Ketika sirene berbunyi di tengah malam, ada keluarga yang sedang cemas menunggu pertolongan. Ambulans yang siaga membuat pasien darurat tidak harus menunggu kendaraan seadanya, dan keluarga tidak berjuang sendirian di saat paling genting.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/ambulans__sisipan-2-dua-unit.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA menjaga layanan ambulans siaga untuk sesama di Indonesia tetap bergerak: siap berangkat kapan pun panggilan pertolongan datang, siang maupun malam.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/ambulans__sisipan-3-siap-bergerak.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/ambulans__sisipan-4-lampu-sirene.jpg]]

#SahabatSAPA, satu kepedulian dari kita bisa menjadi alasan seorang pasien darurat tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='ambulans';
update public.campaigns set judul='Ambulans Rusak, Nyawa Menunggu! Bantu Perawatan agar Tetap Siaga', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/perawatan-ambulans__banner-perawatan-ambulans.jpg', ajakan_singkat='Bantu perawatan ambulans agar tidak mogok saat dibutuhkan. Satu bantuan perawatan dari kita bisa menjadi alasan seorang pasien tersenyum hari ini.', cerita='#SahabatSAPA, ban kempes dan mesin mogok bisa menghentikan pertolongan!

Ambulans bukan kendaraan biasa: ia bekerja di saat paling genting. Data Pusat Komando Nasional 119 Kementerian Kesehatan mencatat 65.006 kasus rujukan se-Indonesia yang menggunakan ambulans, dan 26.306 di antaranya adalah kasus gawat darurat medis. [Sumber: Pedoman Teknis Ambulans Kementerian Kesehatan RI 2019](https://id.scribd.com/document/447330619/Pedoman-Teknis-Ambulans-2019-cetak-pdf) Sebanyak itu pula ambulans dituntut selalu dalam keadaan siap jalan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/perawatan-ambulans__sisipan-1-ban-ambulans.jpg]]

Di lapangan, ambulans relawan menempuh jalan rusak, hujan, dan perjalanan jauh berulang kali. Ban aus, mesin bermasalah, dan suku cadang yang menua adalah kenyataan yang harus dirawat, bukan ditunggu sampai mogok di tengah jalan ketika pasien sedang kritis.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/perawatan-ambulans__sisipan-2-cek-mesin.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA membantu perawatan ambulans di Indonesia: servis berkala, perbaikan mesin, dan penggantian ban serta suku cadang, agar unit yang menolong sesama tidak berhenti karena kerusakan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/perawatan-ambulans__sisipan-3-perbaikan-mesin.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/perawatan-ambulans__sisipan-4-kap-mesin-terbuka.jpg]]

#SahabatSAPA, satu bantuan perawatan dari kita bisa menjadi alasan seorang pasien tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='perawatan-ambulans';
update public.campaigns set judul='Antar Jemput Pasien! Bantu Mereka Sampai ke Rumah Sakit dengan Selamat', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/antar-jemput-pasien__banner-antar-jemput-pasien.jpg', ajakan_singkat='Bantu antar jemput pasien sampai ke rumah sakit dengan selamat. Satu bantuan antar jemput dari kita bisa menjadi alasan seorang pasien tersenyum hari ini.', cerita='#SahabatSAPA, sakit sudah berat, jangan ditambah sulitnya perjalanan!

Kebutuhan pertolongan medis di Indonesia sangat besar. Kementerian Kesehatan mencatat selama satu tahun pembentukan layanan 119, tercatat 4,7 juta panggilan masuk yang menghubungi 119 dari seluruh Indonesia. [Sumber: Kementerian Kesehatan RI](https://kemkes.go.id/eng/ncc-dan-pcc-119-perkuat-akses-layanan-kesehatan) Di balik panggilan-panggilan itu ada pasien yang harus segera diantar ke fasilitas kesehatan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/antar-jemput-pasien__sisipan-1-naik-ambulans.jpg]]

Bagi keluarga tidak mampu, perjalanan ke rumah sakit sering menjadi beban tersendiri: pasien harus ditandu keluar rumah, menempuh jalan jauh, dan keluarga kebingungan mencari kendaraan yang layak. Antar jemput yang sigap membuat pasien tiba lebih cepat dan lebih aman untuk ditangani.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/antar-jemput-pasien__sisipan-2-tandu-pasien.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA membantu layanan antar jemput pasien di Indonesia, dari rumah menuju rumah sakit dan kembali pulang, didampingi relawan yang siap membantu keluarga di perjalanan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/antar-jemput-pasien__sisipan-3-tiba-di-ambulans.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/antar-jemput-pasien__sisipan-4-evakuasi-tandu.jpg]]

#SahabatSAPA, satu bantuan antar jemput dari kita bisa menjadi alasan seorang pasien tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='antar-jemput-pasien';
update public.campaigns set judul='Biaya Pengobatan untuk Sesama! Bantu Pasien Dhuafa Terus Berjuang Sembuh', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/biaya-pengobatan__banner-biaya-pengobatan.jpg', ajakan_singkat='Bantu biaya pengobatan pasien dhuafa agar terus berjuang sembuh. Satu bantuan pengobatan dari kita bisa menjadi alasan seorang pasien tersenyum hari ini.', cerita='#SahabatSAPA, ingin sembuh, tapi biaya pengobatan tak terjangkau!

Di Indonesia, pada tahun 2024 persentase penduduk yang mempunyai keluhan kesehatan dalam sebulan terakhir mencapai 27,34%, dan dari penduduk yang memiliki keluhan kesehatan, 38,70% pernah rawat jalan. Dari mereka yang rawat jalan, hanya 51,24% yang menggunakan jaminan kesehatan. [Sumber: BPS, Profil Kesehatan Ibu dan Anak 2024](https://web-api.bps.go.id/download.php?f=3BuPd2o3fg5DOrM19pGaj0l6cWVtWVV3eHdGbms4TzRnaVdLc09PK1Q0bWNVbXJLSXYyWGlPSzRBTFp5ODZnZTBUS2pFOWJxeTBrNFhQNUFEcXFUTHpHWmhORHFTRlEwSDJkL01sQ2VQRHE3ZDFXRkxWVUFrTzZaa3VGemplK0grOUduazlZbVJmQU9TdzBrNkM1Mi9FdTRZTzh5M2Y2VnhrTmhXQW1xZXUxZmd0L3Y3cmlyQ25jb3RpRytYK0ZocHBIbnZTM0NmcW9uY0dDVFZ4QWQzWDBGVzVmMUtiQlFGZ1FoV3NVN1ZoSTlxeXExMjZlTmhoVEhSUk5rcTNqYjhTOGFMeVVaZTFtNXlaU2Q=) Hampir separuhnya berobat tanpa jaminan, dan bagi keluarga dhuafa biaya itu sering terasa sangat berat.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/biaya-pengobatan__sisipan-1-pendampingan-keluarga.jpg]]

Pengobatan yang terputus di tengah jalan membuat perjuangan sembuh semakin panjang. Ada pasien yang harus memilih antara obat dan kebutuhan makan keluarga, ada pula yang menunda kontrol karena tidak ada biaya, padahal kondisinya belum pulih.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/biaya-pengobatan__sisipan-2-di-rumah-sakit.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA membantu biaya pengobatan pasien dhuafa di Indonesia agar mereka dapat terus berobat, menebus obat, dan menjalani perawatan sampai tuntas didampingi relawan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/biaya-pengobatan__sisipan-3-pasien-anak.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/biaya-pengobatan__sisipan-4-bantuan-obat.jpg]]

#SahabatSAPA, satu bantuan pengobatan dari kita bisa menjadi alasan seorang pasien tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='biaya-pengobatan';
update public.campaigns set judul='Kursi Roda untuk Sesama! Bantu Mereka Bergerak dan Berobat dengan Layak', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kursi-roda__banner-kursi-roda.jpg', ajakan_singkat='Bantu sesama yang kesulitan bergerak mendapatkan kursi roda. Satu kursi roda dari kita bisa menjadi alasan mereka tersenyum hari ini.', cerita='#SahabatSAPA, tanpa kursi roda, langkah mereka terhenti di rumah!

Berdasarkan Data Tunggal Sosial dan Ekonomi Nasional per September 2026, tercatat sebanyak 14,84 juta penyandang disabilitas di Indonesia, dan sekitar 3,77 juta orang di antaranya berada pada tingkat sedang dan berat. [Sumber: Kementerian Sosial RI](https://kemensos.go.id/berita-terkini/direktorat-jenderal-rehabilitasi-sosial/Gus-Ipul:-6,88-Juta-Penyandang-Disabilitas-Telah-Menerima-Iuran-Jaminan-Kesehatan) Bagi mereka yang kesulitan berjalan, kursi roda bukan sekadar alat bantu, melainkan jalan untuk tetap beraktivitas dan berobat.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kursi-roda__sisipan-1-menuju-ambulans.jpg]]

Tanpa kursi roda, pergi ke rumah sakit saja menjadi perjuangan: pasien harus digendong atau ditandu, dan keluarga kelelahan sebelum pengobatan dimulai. Dengan kursi roda yang layak, mereka dapat bergerak lebih mandiri dan bermartabat.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kursi-roda__sisipan-2-di-rumah-sakit.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA menghadirkan kursi roda untuk sesama di Indonesia yang kesulitan bergerak, agar mereka dapat berobat, beraktivitas, dan menjalani hari dengan lebih layak.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kursi-roda__sisipan-3-boleh-pulang.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kursi-roda__sisipan-4-didampingi-relawan.jpg]]

#SahabatSAPA, satu kursi roda dari kita bisa menjadi alasan seorang penerima kursi roda tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='kursi-roda';
update public.campaigns set judul='Ketuk Pintu Lansia! Kunjungan Relawan untuk Lansia yang Menunggu di Rumah', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kunjungan-lansia__banner-kunjungan-lansia.jpg', ajakan_singkat='Bantu relawan mengunjungi para lansia di rumah mereka. Satu kunjungan dari kita bisa menjadi alasan mereka tersenyum hari ini.', cerita='#SahabatSAPA, pintu rumah mereka jarang diketuk!

Di Indonesia, jumlah penduduk lanjut usia mencapai 33,8 juta jiwa atau sekitar 12% dari total penduduk pada 2024. [Sumber: Kemenko PMK berdasarkan data BPS 2024](https://www.kemenkopmk.go.id/menuju-indonesia-ramah-lansia-kemenko-pmk-dorong-keberlanjutan-layanan-lansia-terintegrasi-di) Di balik angka itu, banyak lansia menjalani hari di rumah sederhana, jauh dari anak dan keluarga, dan jarang ada yang datang menyapa.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kunjungan-lansia__sisipan-relawan-menuju-rumah.jpg]]

Bagi lansia, kunjungan bukan sekadar kedatangan tamu. Ada yang menanyakan kabar, mendengarkan cerita, dan memastikan mereka dalam keadaan baik. Kehadiran relawan yang duduk sejajar, bersalaman, dan berbincang sebentar bisa menjadi penghibur yang lama dinantikan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kunjungan-lansia__sisipan-kunjungan-di-rumah.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA mendukung kunjungan relawan ke rumah-rumah lansia di Indonesia. Relawan datang langsung menyapa para lansia, melihat keadaan mereka, dan menyampaikan bantuan titipan dari para donatur agar kunjungan itu juga membawa manfaat nyata untuk kebutuhan mereka.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kunjungan-lansia__sisipan-menyapa-lansia.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/kunjungan-lansia__sisipan-kunjungan-kakek.jpg]]

#SahabatSAPA, satu kunjungan dari kita bisa menjadi alasan seorang lansia tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='kunjungan-lansia';
update public.campaigns set judul='Sendiri di Usia Senja! Bantuan untuk Lansia Sebatang Kara', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/lansia-sebatang-kara__banner-lansia-sebatang-kara.jpg', ajakan_singkat='Bantu lansia sebatang kara menjalani hari dengan lebih layak. Satu bantuan dari kita bisa menjadi alasan mereka tersenyum hari ini.', cerita='#SahabatSAPA, di usia senja, mereka menjalani hari sendiri!

Di Indonesia, jumlah penduduk lanjut usia mencapai 33,8 juta jiwa atau sekitar 12% dari total penduduk pada 2024. [Sumber: Kemenko PMK berdasarkan data BPS 2024](https://www.kemenkopmk.go.id/menuju-indonesia-ramah-lansia-kemenko-pmk-dorong-keberlanjutan-layanan-lansia-terintegrasi-di) Sebagian dari mereka hidup sebatang kara, tanpa pasangan dan tanpa anak yang tinggal bersama, sehingga urusan makan, obat, dan kebutuhan harian harus mereka tanggung sendiri.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/lansia-sebatang-kara__sisipan-lansia-di-teras.jpg]]

Hidup sendiri di usia senja tidaklah mudah. Tenaga sudah berkurang, penghasilan tidak menentu, dan ketika badan terasa sakit tidak selalu ada yang mendampingi. Di rumah yang sederhana, mereka tetap berusaha menjalani hari dengan apa adanya.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/lansia-sebatang-kara__sisipan-lansia-di-tangga-rumah.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA menghadirkan bantuan untuk lansia sebatang kara di Indonesia. Bantuan disalurkan langsung oleh relawan ke rumah mereka agar kebutuhan pokok dan keperluan harian para lansia tetap terpenuhi dan mereka merasa tidak sendirian.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/lansia-sebatang-kara__sisipan-lansia-di-pintu-rumah.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/lansia-sebatang-kara__sisipan-lansia-menerima-bantuan.jpg]]

#SahabatSAPA, satu bantuan dari kita bisa menjadi alasan seorang lansia sebatang kara tersenyum hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='lansia-sebatang-kara';
update public.campaigns set judul='Gizi Balita Yatim Piatu! Bantu Mereka Tumbuh Sehat dan Kuat', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/gizi-balita__banner-gizi-balita.jpg', ajakan_singkat='Bantu balita yatim piatu mendapatkan paket gizi. Satu paket dari kita bisa membantu mereka tumbuh sehat hari ini.', cerita='#SahabatSAPA, masih balita, ayah ibu sudah tiada!

Di Indonesia, jumlah anak yatim piatu mencapai 4.023.622 anak menurut Kementerian Sosial. Sebagian dari mereka masih berusia balita dan diasuh keluarga tidak mampu, sehingga kebutuhan susu dan makanan bergizi untuk tumbuh kembangnya sering harus menunggu bantuan. [Sumber: Info Singkat DPR RI berdasarkan data Kementerian Sosial](https://berkas.dpr.go.id/pusaka/files/info_singkat/Info%20Singkat-XIV-11-I-P3DI-Juni-2022-190.pdf)

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/gizi-balita__sisipan-gizi-balita-1.jpg]]

Usia balita adalah masa emas pertumbuhan. Tanpa asupan gizi yang cukup, balita yatim piatu berisiko tumbuh tidak optimal, sementara keluarga yang mengasuh mereka juga hidup serba terbatas untuk memenuhi kebutuhan makan sehari-hari.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/gizi-balita__sisipan-gizi-balita-2.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA menghadirkan paket gizi untuk balita yatim piatu di Indonesia. Paket gizi disalurkan langsung oleh relawan kepada keluarga yang mengasuh mereka agar balita tetap mendapat asupan yang layak untuk tumbuh sehat dan kuat.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/gizi-balita__sisipan-gizi-balita-3.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/gizi-balita__sisipan-gizi-balita-4.jpg]]

#SahabatSAPA, satu paket gizi dari kita bisa membantu seorang balita yatim piatu tumbuh sehat hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='gizi-balita';
update public.campaigns set judul='Bedah Rumah! Wujudkan Hunian Layak untuk Keluarga Kurang Mampu', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/bedah-rumah__banner-bedah-rumah.jpg', ajakan_singkat='Bantu keluarga kurang mampu memperbaiki rumahnya agar layak dan aman ditinggali. Satu bantuan dari kita bisa menjadi atap yang tidak lagi bocor bagi mereka.', cerita='#SahabatSAPA, atap bocor, dinding rapuh, mereka tetap bertahan di rumah ini!

Di Indonesia, jumlah rumah tidak layak huni masih sangat banyak. Berdasarkan data Susenas yang disampaikan Kementerian PUPR, jumlahnya hampir mencapai 25 juta unit. Di balik angka itu ada keluarga yang setiap hari tinggal di rumah berdinding anyaman bambu, berplafon rapuh, dan beratap bocor, tetapi tidak punya biaya untuk memperbaikinya. Sumber: [Kementerian Perumahan dan Kawasan Permukiman](https://pkp.go.id/berita/detail/kementerian-pupr-penanaman-pohon-di-ikn-awali-rangkaian-hapernas-ke-16)

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/bedah-rumah__sisipan-rumah-panggung-biru.jpg]]

Rumah adalah tempat berlindung dari hujan, panas, dan dinginnya malam. Namun bagi keluarga kurang mampu, rumah yang rusak justru menjadi sumber kekhawatiran setiap hari: air hujan masuk ke dalam, dinding anyaman makin lapuk, dan plafon yang melorot bisa runtuh sewaktu-waktu.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/bedah-rumah__sisipan-dinding-anyaman.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/bedah-rumah__sisipan-plafon-anyaman-rusak.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA membantu perbaikan rumah tidak layak huni milik keluarga kurang mampu. Bantuan akan digunakan untuk memperbaiki bagian rumah yang paling mendesak, seperti atap, dinding, dan plafon, agar rumah kembali aman dan layak ditinggali.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/bedah-rumah__sisipan-rumah-dari-luar.jpg]]

#SahabatSAPA, satu bantuan dari kita bisa menjadi atap yang tidak lagi bocor dan dinding yang kembali kokoh bagi sebuah keluarga. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul, perbaikannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='bedah-rumah';
update public.campaigns set judul='Aksi Donor Darah! Bantu Penuhi Kebutuhan Darah untuk Pasien', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/donor-darah__banner-donor-darah.jpg', ajakan_singkat='Dukung aksi donor darah untuk pasien yang membutuhkan. Setetes darah dari kita bisa menjadi harapan hidup bagi mereka.', cerita='#SahabatSAPA, setetes darahmu, bisa jadi harapan hidup mereka!

Kebutuhan darah di Indonesia sangat besar. Stok darah di Unit Donor Darah PMI di seluruh Indonesia pernah tercatat hanya sekitar 91 ribu kantong, jauh dari jumlah ideal sekitar 2,5 persen jumlah penduduk atau kurang lebih 7 juta kantong darah per tahun. Artinya, setiap aksi donor darah sangat berarti bagi pasien yang menunggu transfusi. Sumber: [Kementerian Sekretariat Negara](https://www.setneg.go.id/baca/index/di_hadapan_penerima_satyalancana_kebaktian_sosial_wapres_serukan_pentingnya_donor_sukarela_untuk_atasi_masalah_stok_darah)

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/donor-darah__sisipan-aksi-donor-darah-1.jpg]]

Bagi pasien talasemia, ibu yang mengalami perdarahan saat persalinan, korban kecelakaan, dan pasien operasi, darah bukan sekadar bantuan, melainkan penentu keselamatan. Tanpa stok yang cukup, keluarga pasien harus berjuang mencari pendonor di saat genting.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/donor-darah__sisipan-aksi-donor-darah-2.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA mendukung penyelenggaraan aksi donor darah, seperti yang pernah dilakukan bersama SIT Matahati dan Yayasan SAPA Nagreg dalam Aksi Nyata Donor Darah & Santunan Anak Thalasemia. Dukungan akan membantu kebutuhan penyelenggaraan kegiatan agar semakin banyak kantong darah terkumpul untuk pasien yang membutuhkan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/donor-darah__sisipan-aksi-donor-darah-3.jpg]]

#SahabatSAPA, setetes darah dari kita bisa menjadi harapan hidup bagi seseorang yang sedang berjuang. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang, dan bila sehat serta memenuhi syarat, ikutlah mendonorkan darah. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul, kegiatannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='donor-darah';
update public.campaigns set judul='Beasiswa Yatim Piatu! Bantu Mereka Tetap Sekolah dan Meraih Cita-Cita', foto='https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/beasiswa-yatim__banner-beasiswa-yatim.jpg', ajakan_singkat='Bantu anak yatim piatu tetap sekolah. Satu beasiswa dari kita bisa menjaga cita-cita mereka tetap menyala hari ini.', cerita='#SahabatSAPA, ayah ibu tiada, sekolah jangan ikut berhenti!

Di Indonesia, jumlah anak yatim piatu mencapai 4.023.622 anak menurut Kementerian Sosial. Dari jumlah itu, 1.312.946 anak yang diasuh keluarga tidak mampu tercatat belum sekolah, dan 4.000 anak di lembaga kesejahteraan sosial juga belum sekolah. Artinya, lebih dari 1,3 juta anak yatim piatu berisiko kehilangan kesempatan belajar sejak dini. [Sumber: Info Singkat DPR RI berdasarkan data Kementerian Sosial](https://berkas.dpr.go.id/pusaka/files/info_singkat/Info%20Singkat-XIV-11-I-P3DI-Juni-2022-190.pdf)

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/beasiswa-yatim__sisipan-beasiswa-1.jpg]]

Kehilangan orang tua membuat biaya sekolah terasa jauh lebih berat. Seragam, buku, alat tulis, transportasi, dan kebutuhan belajar lainnya sering harus menunggu, sementara keluarga yang mengasuh mereka juga hidup serba terbatas. Tanpa dukungan, cita-cita anak yatim piatu bisa berhenti di tengah jalan.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/beasiswa-yatim__sisipan-beasiswa-2.jpg]]

Melalui campaign SAPA Sesama ini, kami mengajak #SahabatSAPA menghadirkan beasiswa pendidikan untuk anak-anak yatim piatu di Indonesia. Bantuan disalurkan untuk kebutuhan sekolah mereka agar tetap dapat belajar, naik kelas, dan meraih cita-cita.

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/beasiswa-yatim__sisipan-beasiswa-3.jpg]]

[[foto:https://ltnzgftbhkhnxokbqyem.supabase.co/storage/v1/object/public/media/bahan-campaign/beasiswa-yatim__sisipan-beasiswa-4.jpg]]

#SahabatSAPA, satu beasiswa dari kita bisa menjaga cita-cita seorang anak yatim piatu tetap menyala hari ini. Bila berkenan, titipkan donasi terbaikmu melalui tombol Donasi Sekarang. Bila belum dapat berdonasi, membagikan campaign ini juga sudah sangat membantu. Terima kasih atas kepeduliannya, semoga kebaikanmu menjadi ladang pahala serta diberi kesehatan dan kelapangan rezeki. Jika nanti sudah terkumpul penyalurannya akan kami laporkan secara terbuka di SAPA Sesama. Sehat selalu #SahabatSAPA' where slug='beasiswa-yatim';
commit;
-- Verifikasi sesudah commit:
-- select slug,judul,target,foto,ajakan_singkat from public.campaigns where slug in ('ambulans','perawatan-ambulans','antar-jemput-pasien','biaya-pengobatan','kursi-roda','kunjungan-lansia','lansia-sebatang-kara','gizi-balita','bedah-rumah','donor-darah','beasiswa-yatim') order by slug;
