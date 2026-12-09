# SAPA Peduli — Website Donasi & Galang Dana Yayasan SAPA

Website statis (Tahap 1) untuk Yayasan Sahabat Amal Peduli Sesama Tasikmalaya
(SAPA Foundation), dengan struktur tampilan mengikuti platform galang dana
(hero, kategori, kartu campaign + progress bar, halaman detail, formulir
galang dana, profil yayasan).

## Isi folder
- `index.html` — seluruh website (satu file).
- `assets/logo.png` — logo resmi Yayasan SAPA.

## Cara menayangkan gratis di GitHub Pages (akun @jejaksiranting)
1. Buat repositori publik baru bernama `sapa-peduli` di github.com.
2. Unggah `index.html` dan folder `assets` ke repositori itu.
3. Buka Settings → Pages → Source: "Deploy from a branch" → Branch: `main`, folder `/ (root)` → Save.
4. Tunggu ±1 menit. Website tayang di `https://jejaksiranting.github.io/sapa-peduli/`

## Pengaturan yang harus diisi (di bagian atas <script> pada index.html)
- `TAUTAN_MIDTRANS` — Payment Link dari dashboard Midtrans. Jika diisi, tombol
  "Donasi Sekarang" mengarahkan donatur ke halaman pembayaran Midtrans
  (QRIS, e-wallet, transfer bank).
- `NOMOR_WA_YAYASAN` — nomor WhatsApp pengurus (format 628xxxxxxxxxx).
  Dipakai untuk: penyelesaian donasi bila tautan Midtrans kosong, dan
  pengiriman formulir pengajuan galang dana ke pengurus untuk diverifikasi.

## Catatan Tahap 1
- Campaign yang tampil adalah CONTOH. Ganti daftar `CAMPAIGNS` di dalam
  `index.html` dengan campaign asli, atau tayangkan campaign baru secara
  manual setelah pengajuan galang dana diverifikasi pengurus.
- Donasi per-campaign belum tercatat otomatis per campaign bila memakai satu
  Payment Link umum; pencatatan otomatis per campaign adalah pekerjaan Tahap 2
  (database + integrasi Midtrans Snap/API).
