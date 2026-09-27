# Fondasi Bagian 1 — Referensi & Katalog

- **Tanggal:** 2026-09-18
- **Status:** Menunggu tinjauan pemilik produk. Belum ada implementasi.
- **Induk keputusan:** `2026-09-18-fondasi-pegawai-jabatan-keputusan.md`
  (keputusan 6, 9, 20, dan K3). Baca dokumen itu lebih dulu bila ingin tahu
  *kenapa*; dokumen ini hanya membahas *apa yang dikerjakan di bagian pertama*.
- **Sifat:** seluruhnya **aditif**. Tidak ada kolom yang dihapus, tidak ada
  perilaku yang berubah. Setelah bagian ini selesai, aplikasi berperilaku persis
  sama seperti sebelumnya, tetapi sudah menyediakan tempat bagi Bagian 2–6.

## Problem statement

Tiga kekurangan di lapisan data referensi menghalangi seluruh pekerjaan fondasi
berikutnya:

1. **Tabel `golongan` hanya mengenal golongan PNS** (II/a–IV/e). Dua puluh tujuh
   PPPK memakai golongan angka romawi (V, VII, IX) yang tidak ada di tabel,
   sehingga mereka tidak punya `golonganId` dan golongannya hanya hidup sebagai
   teks bebas.
2. **Katalog jabatan tidak bisa menyatakan pergantian nomenklatur.** Nama
   jabatan pelaksana berubah karena regulasi (mis. "Pengolah Data" →
   "Pengolah Data dan Informasi" setelah KepmenPANRB 282/2025), tetapi katalog
   hanya punya penanda aktif/nonaktif tanpa keterangan penggantinya.
3. **Katalog tidak bisa menandai jabatan pimpinan selain kepala satker.** Flag
   `jabatan.kepalaSatker` hanya bernilai benar untuk "Kepala BPS Provinsi" dan
   "Kepala BPS Kabupaten Kota", sedangkan Bagian 2 membutuhkan "Kepala Bagian
   Umum" dan "Kepala Subbagian Umum" juga tertandai.

Selain itu ada dua penjaga integritas basis data yang **hilang tanpa disadari**
karena PostgreSQL ikut membuang constraint dan index yang menyentuh kolom yang
di-drop:

- Index unik formasi per satker hilang bersama kolom `nama_jabatan`
  (`20260829020000_formasi_jabatan_lepas_nama`). Sekarang satu satker bisa punya
  dua formasi untuk jabatan yang sama.
- CHECK `kebutuhan >= 0` hilang bersama kolom `existing`
  (`20260831113603_drop_kebutuhan_pegawai_existing`), karena constraint aslinya
  menyebut kedua kolom sekaligus.

## Solution

### 1. Golongan mengenal PNS dan PPPK

`Golongan` mendapat kolom **jenis** bernilai `PNS` atau `PPPK`. Ambang angka
kredit (`batasBawah`, `batasAtas`, `nilaiDasar`) menjadi **boleh kosong**, karena
ambang itu hanya bermakna bagi golongan PNS: kenaikan pangkat PPPK tidak bekerja
dengan mekanisme yang sama.

Kunci uniknya berpindah dari `kode` saja menjadi kombinasi **jenis + kode**,
sehingga penomoran kedua jenis tidak saling mengunci di masa depan.

Data referensi PPPK (golongan I sampai XVII) ditambahkan ke berkas seed dengan
ambang angka kredit kosong. Baris PNS yang sudah ada tidak berubah nilainya,
hanya bertambah penanda jenis.

**Butuh konfirmasi tim Kepegawaian sebelum seed ditulis:** daftar golongan PPPK
I–XVII berasal dari pengetahuan umum, bukan dari dokumen milik BPS Kaltara.
Rentang yang dipakai sebaiknya dicocokkan dengan peraturan penggajian PPPK yang
berlaku. Data yang dipakai saat ini hanya memuat V, VII, dan IX.

Golongan PNS I/a–I/d juga ditambahkan agar tabel utuh. Ini **opsional**: tidak
ada pegawai Kaltara yang memakainya, dan boleh dicoret bila dianggap berlebihan.

**Dampak pada pembaca yang sudah ada.** Karena ambang menjadi boleh kosong,
seluruh pembaca `batasAtas` harus menangani nilai kosong secara eksplisit. Yang
terdampak: perhitungan angka kredit usulan kenaikan pangkat, pembuatan usulan
(termasuk penentuan golongan tujuan berikutnya), ringkasan kenaikan pangkat,
skenario proyeksi, dan saran promosi. Aturannya seragam: **modul kenaikan
pangkat hanya bekerja pada golongan berjenis PNS**, dan golongan tanpa ambang
diperlakukan seperti anchor yang belum tersedia — perilaku yang sudah ditangani
kode saat ini melalui jalur "target AK belum tersedia".

Pegawai PPPK belum otomatis mendapat `golonganId` pada bagian ini. Penautannya
terjadi di Bagian 3 dan 4, ketika impor memetakan teks golongan ke referensi.

### 2. Katalog jabatan: penanda pimpinan unit

Ditambahkan penanda **pimpinan unit** pada katalog, bernilai benar untuk empat
jabatan: Kepala BPS Provinsi, Kepala BPS Kabupaten Kota, Kepala Bagian Umum, dan
Kepala Subbagian Umum. Nilainya diturunkan dari nama kanonis saat jabatan dibuat
atau di-seed, dan dapat dikoreksi manusia, mengikuti pola penurunan flag yang
sudah berlaku di katalog.

**Flag `kepalaSatker` yang lama tetap ada dan tidak disentuh.** Ini disengaja.
Penurunan "kursi kepala satker" di Peta Jabatan mencari formasi di satker yang
jabatannya berflag; karena formasi Subbagian Umum berada di satker yang sama,
mengubah arti flag lama akan membuat satu satker punya dua kursi kepala.
Penanda lama baru dibuang pada Bagian 2, bersamaan dengan bergantinya dasar
penetapan kepala unit.

### 3. Katalog jabatan: tautan "digantikan oleh"

Setiap jabatan dapat menunjuk **satu** jabatan pengganti. Ini menyatakan
"nama ini sudah tidak dipakai lagi sejak regulasi X; penerusnya adalah jabatan
itu". Berbeda dari alias, yang menyatakan "ejaan berbeda untuk benda yang sama".

Aturannya:

- Sebuah jabatan tidak boleh menunjuk dirinya sendiri.
- Penggantinya harus jabatan yang masih aktif.
- Rantai pengganti tidak boleh membentuk lingkaran.
- Menetapkan pengganti tidak mengubah data lain: formasi dan riwayat lama tetap
  menunjuk jabatan lama, karena SK dan Kepka memang menyebut nama lama.

Beberapa jabatan lama boleh menunjuk pengganti yang sama (kasus peleburan
nomenklatur, yang paling sering terjadi). Kasus sebaliknya — satu jabatan lama
yang pecah menjadi beberapa jabatan baru — sengaja tidak difasilitasi dan
diselesaikan manual per kursi.

Pada bagian ini tautan hanya **dicatat dan ditampilkan** di halaman Katalog
Jabatan. Pemanfaatannya sebagai saran ketika menyusun formasi baru berada di
luar lingkup bagian ini.

### 4. Memulihkan dua penjaga integritas

**Formasi unik per satker dan jabatan.** Dipasang kembali sebagai index unik
parsial yang hanya berlaku pada baris aktif (belum dihapus lunak), menggantikan
index lama yang berbasis nama.

Sebelum migrasi dijalankan, duplikat yang mungkin sudah telanjur ada **harus
dicari lebih dulu**, karena migrasi akan gagal bila ada. Langkah ini dikerjakan
sebagai pemeriksaan baca-saja, dan bila ada duplikat, penyelesaiannya diputuskan
tim Kepegawaian (formasi mana yang dipertahankan), bukan diputuskan agen.

**CHECK `kebutuhan >= 0`.** Dipasang kembali menyebut satu kolom saja, sehingga
tidak ikut hilang lagi bila ada kolom lain yang dibuang kelak.

*Opsional, boleh dicoret:* enam belas constraint bertanda `NOT VALID` di migrasi
`data_integrity_hardening` belum pernah divalidasi, sehingga baris lama yang
melanggar masih mungkin ada. Memvalidasinya adalah operasi baca terhadap seluruh
tabel dan akan gagal terang-terangan bila ada pelanggaran. Ini bisa dikerjakan
di bagian ini atau ditunda.

## Testing

Mengikuti alur merah-hijau: test ditulis lebih dulu dan harus terlihat gagal.

- **Penurunan penanda pimpinan unit** — test murni atas fungsi penurunan nama:
  keempat nama kepala bernilai benar, dan nama lain seperti "Kepala Seksi
  Statistik Sosial" atau "Statistisi Ahli Madya" bernilai salah. Berkas test
  nama jabatan sudah ada dan tinggal diperluas.
- **Aturan tautan pengganti** — test use case katalog: menunjuk diri sendiri
  ditolak, menunjuk jabatan nonaktif ditolak, rantai melingkar ditolak, dan
  peleburan (dua jabatan lama menunjuk satu pengganti) diterima.
- **Bentuk data referensi golongan** — test atas berkas seed: setiap baris
  berjenis PPPK punya ambang kosong, setiap baris PNS yang sudah ada tetap
  bernilai sama seperti sebelumnya, dan kombinasi jenis + kode unik.
- **Pembaca ambang angka kredit** — test yang memastikan golongan tanpa ambang
  tidak membuat perhitungan kenaikan pangkat melempar error, melainkan jatuh ke
  jalur "target AK belum tersedia" yang sudah ada.
- **Migrasi** — dijalankan pada basis data uji bernama persis `menara_test`,
  lalu dipastikan index unik menolak formasi kembar dan CHECK menolak kebutuhan
  negatif.
- **Gerbang akhir:** pemeriksaan tipe, lint, dan seluruh test.

Tidak ada pemeriksaan visual pada bagian ini. Satu-satunya perubahan tampilan
adalah dua penanda tambahan di halaman Katalog Jabatan.

## Out of scope

- Seluruh perubahan pada tabel pegawai (jabatan resmi, teks sumber, penghapusan
  kolom turunan, pemisahan status). Itu Bagian 3.
- Sub-unit, penetapan kepala unit versi baru, dan penghapusan flag
  `kepalaSatker`. Itu Bagian 2.
- Perubahan pada impor, riwayat otomatis, dan proses keluar. Itu Bagian 4.
- Generalisasi penugasan. Itu Bagian 5.
- Perubahan kontrak Sync API. Itu Bagian 6.
- Menautkan pegawai PPPK ke referensi golongan.
- Memakai tautan pengganti sebagai saran saat menyusun formasi.

## Risiko dan catatan

1. **Daftar golongan PPPK belum tervalidasi.** Implementasi tidak boleh menebak
   angkanya; bila konfirmasi belum ada, seed diisi hanya untuk golongan yang
   benar-benar muncul di data (V, VII, IX) dan sisanya menyusul.
2. **Duplikat formasi dapat menggagalkan migrasi.** Diperiksa lebih dulu, dan
   keputusan penyelesaiannya ada di tim Kepegawaian.
3. **Ambang yang menjadi boleh kosong menyentuh modul kenaikan pangkat.**
   Kompilator akan menunjukkan seluruh titik yang perlu disesuaikan, sehingga
   tidak ada yang lolos diam-diam, tetapi jumlah berkasnya tidak sedikit.
4. **Tidak ada commit, push, atau perubahan basis data oleh agen.** Migrasi
   dijalankan pemilik repo, dan basis data uji hanya `menara_test` di localhost.
