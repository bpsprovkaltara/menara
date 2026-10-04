# Fondasi Pegawai & Jabatan — Catatan Keputusan

- **Tanggal disepakati:** 2026-09-18
- **Status:** Keputusan produk disepakati; implementasi bertahap. Referensi/golongan dan kepala unit/tim organik sudah tercermin schema. Bagian siklus hidup, riwayat otomatis, penugasan umum, penghapusan CRUD/SAFE_MERGE serta kontrak sync baru masih arah berikutnya; source aktif mengalahkan status historis.
- **Sifat dokumen:** catatan keputusan (bukan spec implementasi). Kontrak ini dipertahankan durabel setelah artefak rencana diarsipkan.

Dokumen ini berdiri sendiri: pembaca tidak perlu membaca percakapan yang
melahirkannya.

## 1. Kenapa dokumen ini ada

Evaluasi proses bisnis (2026-09-12) menemukan bahwa fakta "jabatan seorang
pegawai" hidup di empat tempat yang tidak saling menjaga: teks
`pegawai.jabatan`, tautan `pegawai.jabatanId`, kolom turunan
`jenisJabatan`/`jenjangJabatanId`, dan penugasan ke kursi formasi. Turunannya:
realisasi promosi tidak memperbarui profil, riwayat jabatan terisi manual dan
selalu tertinggal, status tugas belajar tersimpan di tiga tempat, serta tidak
ada proses untuk pegawai yang pensiun atau pindah.

Akar semua gejala itu satu: **tidak pernah ditetapkan siapa pemilik tiap
fakta**. Dokumen ini menetapkannya.

## 2. Fakta lapangan yang mendasari keputusan

Diverifikasi langsung dari berkas dan kode, bukan asumsi.

1. **Hanya `Daftar Pegawai_<tanggal>.xls` yang berasal dari sistem resmi**
   (ekspor SIMPEG). Tim Kepegawaian dapat mengekspornya **setiap bulan**.
   Empat workbook lain di `docs/resources/` dibuat manual oleh tim Kepegawaian
   untuk analisis dan tidak otoritatif.
2. **Isi ekspor SIMPEG** (193 baris per 19 Mei 2026): NIP BPS, NIP, Nama,
   Kode.Org, Jabatan, Wilayah, TMT Jab., Gol.Akhir, TMT Gol., Status,
   Pend.(SK), Tgl.Ijazah, TMT CPNS, MKS thn/bln, Tempat/Tgl Lahir, JK, Agama,
   Username. **Tidak ada** kolom jabatan penugasan, email, nomor HP, atasan,
   maupun Plt.
3. **Kode.Org membedakan Bagian/Subbagian**: 92000 BPS Provinsi (teknis), 92100
   Bagian Umum Provinsi (19 orang), 92800 BPS Kabupaten/Kota, 92810 Subbagian
   Umum kab/kota (17 orang). Impor saat ini hanya memakai kolom `Wilayah`,
   sehingga informasi Bagian/Subbagian hilang.
4. **Kolom `Status` mencampur dua fakta**, mis.
   `PNS - TB Dalam Negeri - Mandiri di Universitas Terbuka`.
5. **Golongan PPPK berupa angka romawi** (V/VII/IX, 27 baris). Tabel referensi
   `golongan` hanya memuat II/a–IV/e, sehingga PPPK tidak punya `golonganId`.
6. **38 baris berjabatan "Staf …"/"Fungsional Umum …"**: 21 PPPK, 10 CPNS
   (seluruh CPNS), 6 PNS, 1 TB. "Staf" bukan nomenklatur resmi mana pun.
7. **Normalisasi nama jabatan sudah bekerja**: 35 teks SIMPEG menjadi 23 nama
   kanonis (`src/shared/utils/jabatan.ts`). Akhiran unit dibuang, kecuali pada
   jabatan struktural seperti "Kepala Subbagian Umum".
8. **Alokasi ABK Kepka 182 disusun per satker** (daftar datar 47 kursi per
   satker, plus kelompok di luar formasi untuk tugas belajar). Tidak ada
   pemisahan kursi Bagian/Subbagian Umum.
9. **Nomenklatur jabatan pelaksana berubah karena regulasi.** "Pengolah Data"
   resmi di era PermenPANRB 41/2018; jabatan pelaksana kemudian disederhanakan
   (Klerek/Operator/Teknisi) lewat KepmenPANRB 11/2024, yang dicabut dan
   diganti KepmenPANRB 282/2025 dengan tenggat penyesuaian satu tahun.
10. **Sync API belum dipakai konsumen produksi**; Menara masih dalam
    pengembangan penuh.

## 3. Tiga prinsip

### 3.1 Setiap fakta punya satu pemilik

| Milik SIMPEG — hanya berubah lewat impor bulanan | Milik Menara — dikelola tim Kepegawaian |
|---|---|
| Identitas (NIP, nama, data lahir, pendidikan) | Kursi formasi yang ditempati |
| Unit kerja (Kode.Org + Wilayah) | Penugasan: peran tim dan mandat satker |
| Jabatan resmi + penanda definitif/penugasan | Penetapan kepala unit |
| Golongan + TMT | Alasan dan tanggal keluar |
| Jenis kepegawaian (PNS/CPNS/PPPK) | Kontak (email, nomor HP), foto |
| Keadaan tugas belajar | Katalog jabatan, daftar unit, katalog penugasan |

Kolom milik SIMPEG **tidak dapat diedit** lewat form Menara. Satu-satunya
jalur perubahannya adalah impor, yang sudah punya tahap pratinjau.

### 3.2 Tiga sumbu penempatan yang terpisah

- **Unit kerja** — tempat pegawai terdaftar menurut SIMPEG.
- **Kursi formasi** — tempat pegawai dihitung dalam ABK. Selalu melekat pada
  satker, tidak pada Bagian/Subbagian.
- **Penugasan** — peran tambahan; satu pegawai boleh memegang banyak.

### 3.3 Impor tidak menempatkan orang dan tidak memberi akses

Impor mencatat fakta SIMPEG, membentuk riwayat, dan melaporkan hal yang perlu
ditindaklanjuti. Penempatan ke kursi dan pemberian akses tetap keputusan
manusia yang tercatat audit.

## 4. Keputusan

### 4.1 Jabatan

1. Jabatan resmi adalah tautan ke katalog. **Kosong berarti "SIMPEG belum
   mencantumkan jabatan"**, bukan entri katalog bernama "Staf". Memasukkan
   "Staf" ke katalog berarti menaruh data palsu yang bisa dipilih untuk
   formasi.
2. Teks "Penugasan X" pada SIMPEG dicatat sebagai **jabatan resmi X dengan
   penanda *penugasan*** (bukan definitif), karena artinya pegawai ditugaskan
   tanpa SK jabatan definitif. Normalisasi **mengurai** kata "Penugasan"
   menjadi penanda, bukan membuangnya seperti sekarang.
3. **Jenis dan jenjang jabatan dibaca dari katalog.** Kolom turunannya di
   tabel pegawai dihapus. Pegawai tanpa jabatan resmi masuk kategori
   statistik tersendiri: **"Belum ada jabatan resmi"**, bukan dilebur ke
   Pelaksana.
4. **Statistik komposisi jabatan** (dashboard, profil SDM) dihitung dari
   jabatan resmi. Kursi dipakai pada permukaan perencanaan (ABK, Peta
   Jabatan).
5. Jabatan resmi dan kursi adalah **dua fakta yang sah berbeda**; selisihnya
   ditampilkan sebagai temuan, tidak dipaksa sama.
6. **Pergantian nomenklatur**: jabatan lama dinonaktifkan dan diberi satu
   tautan "digantikan oleh" (banyak-ke-satu). Riwayat dan formasi lama tetap
   menunjuk nama lama. Kasus satu jabatan yang pecah menjadi beberapa jabatan
   baru diselesaikan manual per kursi. Ini berbeda dari alias, yang berarti
   "ejaan berbeda untuk benda yang sama".

### 4.2 Unit kerja dan kepala unit

7. **Enam unit** dikelola di Menara: BPS Provinsi dan 5 BPS Kabupaten/Kota.
   Bagian Umum dan Subbagian Umum bukan baris `unit_kerja`, melainkan tim
   organik di bawah `FungsiTim` berkode `UMUM` (K1).
8. **Formasi tetap melekat pada satker.** `pegawai.unitKerjaId` selalu satker
   dan merupakan satu-satunya alamat organisasi pegawai (K2). Keanggotaan
   Bagian/Subbagian dicatat sebagai `KeanggotaanTim` berwaktu, bukan kolom
   lokasi kedua pada pegawai.
9. **Penetapan kepala unit** tetap aksi manual tim Kepegawaian yang tercatat
   audit, dan merupakan satu-satunya penulis `kepala_id`. Syarat calon:
   (a) terdaftar di unit itu, dan (b) jabatan resminya **definitif** serta
   berflag **pimpinan unit** di katalog. Flag `jabatan.kepalaSatker`
   digeneralisasi menjadi *pimpinan unit* dan mencakup Kepala BPS Provinsi,
   Kepala BPS Kabupaten Kota, Kepala Bagian Umum, dan Kepala Subbagian Umum.
   Aturan ini sama untuk satker maupun Bagian/Subbagian. Syarat definitif
   ditegakkan mulai Bagian 3 (grill 2026-09-22, G3).
10. Setelah setiap impor, kepala tercatat yang tidak lagi memenuhi syarat
    muncul sebagai **peringatan drift** — tidak diperbaiki otomatis dan akses
    tidak dicabut diam-diam.
11. **Bagian/Subbagian Umum adalah tim organik.** Keanggotaannya dicatat
    berwaktu di dalam satker (K1–K2), dan ketuanya wajib pemangku jabatan
    struktural yang ditautkan lewat `tim_kerja.jabatanKetuaId` (K3). Ini
    membedakannya dari tim teknis yang ketuanya ditunjuk bebas. Ketua
    Bagian/Subbagian tetap dapat memiliki role KEPALA, tetapi scope datanya
    kosong yang sah dan setiap permukaan menampilkan `scope-empty-state`
    sampai keanggotaan tim menjadi dasar scope pada bagian berikutnya (K4).
    Scope tidak boleh dinaikkan ke seluruh satker. BPS Kabupaten/Kota tetap
    berada di bawah BPS Provinsi (Peraturan BPS 5/2023 Pasal 8).

### 4.3 Siklus hidup dan riwayat

12. **Riwayat jabatan dan riwayat pangkat dibuat otomatis** dari selisih antar
    impor, dengan TMT dari SIMPEG. Entri manual hanya untuk riwayat sebelum
    Menara dipakai, dan diberi label sumber manual. Keterbatasan yang
    diterima: dua perubahan dalam bulan yang sama hanya tercatat yang
    terakhir.
13. **Pegawai yang hilang dari ekspor**: pratinjau menampilkannya, dan
    penerapan **mewajibkan** alasan (pensiun, pindah keluar, meninggal,
    diberhentikan, lainnya) beserta tanggal. Status diisi sesuai alasan, lalu
    kursi dan penugasan aktifnya ditutup pada tanggal itu dalam satu
    transaksi, termasuk entri outbox. Impor bulanan selalu diperlakukan
    sebagai snapshot penuh; mode "Gabung aman" dihapus.
14. **Pegawai pindah satker**: kursi dan mandat di satker lama **dilaporkan**
    di antrean, tidak ditutup otomatis. Tanggal pindah tidak tersedia di
    SIMPEG, dan kursi baru tetap butuh keputusan manusia.
15. **Kolom Status SIMPEG dipecah** menjadi jenis kepegawaian (PNS/CPNS/PPPK)
    dan keadaan tugas belajar (termasuk dalam/luar negeri, mandiri/dibiayai,
    institusi). Nilai `PNS_TB` dihapus dari jenis kepegawaian. Baris berawalan
    "TB" tanpa jenis kepegawaian diperlakukan sebagai PNS.

### 4.4 Penugasan

16. **Satu riwayat penugasan untuk semua jenis peran**, dengan tim opsional.
    Setiap item katalog menyatakan lingkupnya: *peran tim* (wajib punya tim,
    dan harus termasuk slot tim itu) atau *mandat satker* (tanpa tim, melekat
    ke satker; mis. PPK, Bendahara Pengeluaran, Garda, Pengelola Aplikasi).
    Dengan begitu seluruh peran yang pernah diemban seorang pegawai terbaca
    dari satu sumber.
17. Item katalog punya atribut opsional **"maksimal pemegang aktif"** (kosong
    = tak terbatas, 1 = tunggal), ditegakkan di use case dalam satu transaksi.
18. **Nomor dan tanggal SK penugasan bersifat opsional** — kantor belum rutin
    menerbitkannya. Unggah berkas belum termasuk.
19. Riwayat penugasan tidak pernah dihapus. Aksi **"batalkan"** (wajib
    beralasan, baris tetap ada dan tercatat audit) dibedakan dari **"akhiri"**
    untuk penugasan yang memang selesai.

### 4.5 Golongan

20. **Satu tabel referensi golongan** untuk PNS (I/a–IV/e) dan PPPK (I–XVII)
    dengan kolom jenis. Batas angka kredit hanya diisi untuk golongan PNS.
    Setiap pegawai wajib punya referensi golongan; teks SIMPEG menjadi teks
    sumber, dan kode yang tidak dikenal menjadi blocker impor. Modul kenaikan
    pangkat menyaring golongan berjenis PNS.

### 4.6 Kontrak Sync API

21. Belum ada konsumen produksi, sehingga kontrak **diganti sekali** mengikuti
    model baru, tanpa memelihara v1 paralel.

## 5. Konsekuensi turunan (dikonfirmasi 2026-09-18)

- **K1 — Realisasi rencana tidak lagi memindahkan unit kerja pegawai.**
  Realisasi hanya memindahkan kursi. Unit kerja baru masuk lewat impor setelah
  SK mutasi tercatat di SIMPEG. Selama jeda itu pegawai tampil sebagai konflik
  satker, dan itu memang keadaan sebenarnya: mutasi baru sah setelah ada SK.
- **K2 — Pegawai hanya lahir dari impor.** Form "Tambah Pegawai" dihapus. Form
  edit hanya memuat kolom milik Menara. CPNS baru muncul setelah tercantum di
  ekspor SIMPEG berikutnya.
- **K3 — Pembersihan kolom.**
  - Menjadi teks sumber (untuk pratinjau selisih impor, bukan tampilan):
    `pegawai.jabatan`, `pegawai.golongan`.
  - Dihapus: `pegawai.jenisJabatan`, `pegawai.jenjangJabatanId`, teks
    `pegawai.jabatanPenugasan`, nilai enum `PNS_TB`, mode impor "Gabung aman",
    `Pegawai.role` (`OrganizationRole`), `User.legacyRole` (`AdminRole`),
    `pegawai.tanggalMasuk` (salinan TMT CPNS), `pegawai.eselon`.
  - Dipulihkan: index unik formasi per (satker, jabatan), yang ikut terhapus
    ketika kolom nama jabatan di-drop dari `formasi_jabatan`.

## 6. ADR yang terdampak

| ADR | Dampak |
|---|---|
| `2026-08-30-kepala-satker-dari-katalog-jabatan` | **Digantikan.** Anchor penetapan kepala pindah dari kursi formasi ke jabatan resmi, dan berlaku untuk semua unit |
| `2026-08-29-katalog-jabatan-kanonis` | **Diamandemen.** Arti `jabatanId` kosong; kolom jenis/jenjang di tabel pegawai yang dulu dipertahankan kini dihapus |
| `2026-09-03-tim-seragam-jabatan-penugasan` | **Diamandemen.** Keanggotaan tim digeneralisasi menjadi penugasan dengan tim opsional dan lingkup katalog |
| `0005-data-import-strategy` | **Diamandemen.** Impor bulanan menjadi jalur operasional resmi, bukan pengisian awal |
| `2026-08-24-tim-kerja-sumbu-kedua` | Tetap. Sifat append-only dipertahankan |
| `2026-08-31-retire-existing-manual` | Tetap |
| `0014-kepala-unit-dari-jabatan-resmi` | Menggantikan `0011-kepala-satker-dari-katalog-jabatan` (dulu `2026-08-30-kepala-satker-dari-katalog-jabatan`). Pohon 6 satker Pasal 8, `unit_kerja.jabatan_kepala_id` per satker, `TetapkanKepalaUnit`, satu alamat organisasi `pegawai.unit_kerja_id`, serta Bagian/Subbagian sebagai tim organik berketua jabatan struktural |

## 7. Di luar lingkup

- **Plt/Plh** (diparkir atas permintaan pemilik produk). Akibatnya, selama Plt
  berjalan kepala unit belum dapat ditetapkan — sama seperti keadaan sekarang.
- Menutup siklus kenaikan pangkat (status setelah `DIUSULKAN`). Riwayat
  pangkat otomatis dari impor membuka jalan untuk ini nanti.
- Anchor "masa kerja di Kaltara" pada skor mutasi.
- `ProfilPengembangan.statusTbIb` yang tumpang tindih dengan keadaan tugas
  belajar; menjadi urusan modul mutasi.
- Modul dokumen kepegawaian.
- Hak akses berbasis ketua tim.


## Rujukan aktif

[Database](database.md), [arsitektur](architecture.md), [API](api.md), [ADR0014](decisions/0014-kepala-unit-dari-jabatan-resmi.md), [layanan](layanan-kepegawaian.md). Angka/fakta roster di bagian2 adalah temuan bertanggal18September2026, bukan ukuran dataset sekarang. Bukti riset peraturan ada pada arsip asli dan tidak menjadi klaim verifikasi hukum baru pada standardisasi ini.
