# ADR: Tiket Layanan Kepegawaian Dibangun Ulang di Atas Gerbang Petugas

- Tanggal: 2026-10-19
- Status: Diterima; R1 (Konsultasi) dan R4 (lampiran) di-merge; R2 (Permintaan) diimplementasikan di `feature/layanan-r2`, migrasi `layanan_r2_permintaan`

## Konteks

Kontrak `docs/layanan-kepegawaian.md` menetapkan laci Konsultasi dan Permintaan:
tiket mengikuti satker pemilik, dijawab petugas gerbang (§3), dan dibaca menurut
orang, bukan hanya peran (§4). Gerbang petugas (`src/core/services/gerbang-layanan.ts`)
sudah ada sebelum tiket.

PR #13 (`feature/tiket-notifikasi`) sudah membuat tiket, tetapi tidak cocok dengan
kontrak (temuan lengkap di spec §4.1):

- skema tanpa migrasi;
- otorisasi objek hanya di route;
- status bisa diubah bebas;
- kode tahunan `countByYear + 1`;
- `include` relasi `User` yang memuat hash password;
- model `PengelolaSapaSdm` tanpa UI dan tanpa seed.

Spec: `docs/modules/layanan-konsultasi-spec.md`. Plan: `docs/modules/layanan-konsultasi-plan.md`.

## Keputusan

**Rewrite di atas gerbang.** PR #13 tidak di-merge dan tidak di-rebase.

Pola yang diambil ditulis ulang: IDOR ditutup di use case, filter pemilik dipaksa,
Zod tanpa mass assignment, urutan Route V2.

`PengelolaSapaSdm` dibuang. Gerbang menjadi satu-satunya sumber kebenaran pembaca.

Keputusan turunan (nomor D dari spec §6):

- **D7: tanpa scope KEPALA.** Route memakai `requireSession()` dan halaman memakai
  `requirePageRole(Object.values(AppRole))`. `requireScoped` tidak dipakai, karena
  scope KEPALA berupa subtree unit, sedangkan akses tiket ditentukan per pegawai dan
  jabatan. Memakai scope itu akan memberi Kepala akses yang dilarang kontrak §3.
  Akses objek diperiksa di use case (D6).
- **D12: tanpa kode tiket tahunan.** Identitas tiket adalah UUID. Tampilan pendek `#`
  + 8 karakter heksadesimal pertama dihitung di presenter. Tampilan itu tidak
  berurutan dan tidak membocorkan jumlah tiket.
- **D13: CAS lebih dulu.** Setiap tulisan ke tiket berjalan dalam satu transaksi yang
  diawali compare-and-set pada baris tiket: perubahan status memakai status lama yang
  divalidasi (`WHERE status = statusLama`), tulisan lain `status IN STATUS_AKTIF`
  (`TERBUKA`/`DIPROSES`, spec surat tugas §4). Balasan yang
  bersamaan dengan penutupan tidak pernah tersimpan sesudah entri status akhir. Bila
  CAS mengenai 0 baris, balasan mendapat `TIKET_DITUTUP` dan ubah status mendapat
  `STATUS_SUDAH_BERUBAH`.
- **D14: pemberitahuan turunan.** Angka lonceng dihitung dari stempel aktivitas tiket
  dan `tiket_bacaan`. Tidak ada tabel pemberitahuan, karena daftar petugas berubah
  mengikuti jabatan dan keanggotaan tim. Penanda baca ditulis lewat `POST` eksplisit,
  bukan efek samping render (D15), karena Next 16 memprefetch rute dinamis.
  - **Amandemen 2026-12-28 (#142): WhatsApp ke pemilik.** Balasan dan perubahan status oleh
    petugas (termasuk unggah naskah final) mencatat satu baris `pesan_wa_tiket` dalam
    transaksi yang sama. Tabel ini antrean kirim, bukan sumber angka lonceng: penerimanya
    tetap satu, yaitu pemilik tiket, sehingga alasan D14 (daftar petugas berubah) tidak
    berlaku. Panggilan HTTP ke `new-reminder` dilakukan setelah transaksi, langsung sesudah
    tulisan dan diulang oleh cron. Kunci idempotensi memakai ID baris.
    Isi pesan hanya nomor pendek, status, dan ajakan membuka Menara. Tabel tidak menyimpan
    isi pesan, nomor telepon, atau teks galat dari luar, hanya kode alasan. Kegagalan
    dilihat SUPER_ADMIN di `/sistem/pesan-wa` (nomor pendek, nama pemilik, alasan), sejalan
    dengan aturan bahwa SUPER_ADMIN tidak membaca isi tiket. Saat `new-reminder` belum
    dikonfigurasi tidak ada baris yang dicatat, supaya pesan lama tidak terkirim ketika
    fitur dinyalakan; baris yang tertinggal lebih dari 24 jam juga tidak dikirim.
    Kabar yang belum terkirim gugur bila ada kabar lebih baru untuk tiket yang sama.
    Tidak mengirim WhatsApp: kunci dan buka kunci naskah surat tugas, dan permintaan yang
    dibuka petugas dari konsultasi. Ketiganya tetap tampil di lonceng.
- **D22/D23: sumber peran.**
  - `superAdmin` dibaca dari `UserRole` (peran yang dimiliki). Ini menutup akses,
    jadi lebih luas lebih aman.
  - `adminProvinsi` untuk membaca dan menjawab dibaca dari `User.activeRole`.
  - Pemeriksaan "ada penjawab" saat tiket dibuat memakai ADMIN provinsi yang memiliki
    peran ADMIN.
  - `session.user.roles` berasal dari JWT yang tidak di-refresh, sehingga tidak
    dipakai untuk otorisasi.

Lainnya:

- Tidak ada relasi Prisma dari tiket ke `User`.
- `tiket_entri` append-only.
- Tiket tidak pernah menulis `Pegawai` (D21), jadi Sync API dan outbox tidak berubah.

### Permintaan (R2)

- Laci `PERMINTAAN` memakai tabel `tiket` yang sama, dengan `jenis_permintaan`
  (`PERUBAHAN_DATA`, `SALINAN_SK`, `PERMINTAAN_SK`) dan, khusus perubahan data, `kategori_perubahan_data`
  (`PRESENSI`, `DATA_KEPEGAWAIAN`). Kecocokan laci, jenis, kategori, dan status dijaga
  CHECK di DB, bukan hanya di use case.
- Status akhir permintaan: `DIKABULKAN`, `DITOLAK`, `DITERUSKAN` (khusus perubahan
  data, D26), `DIBATALKAN` (oleh pemilik). Aturan aktor, catatan wajib, dan syarat ada
  di satu tabel data `TRANSISI_TIKET`.
- `PERMINTAAN_SK` (2026-12-10, permintaan SDM menerbitkan SK baru; label "Penerbitan SK", kartu "Permintaan SK") memakai aturan yang sama dengan `SALINAN_SK`; bedanya hanya tujuan: SK belum ada, bukan salinan SK yang sudah terbit. Tidak tersedia di alur "Buka permintaan" dari konsultasi.
- `SALINAN_SK` ikut R2 (keputusan pemilik 2026-10-22): dikabulkan tanpa catatan wajib,
  tetapi hanya bila petugas sudah melampirkan berkas pada tiket itu
  (`LAMPIRAN_PETUGAS_WAJIB`). Pemeriksaan sebelum CAS tetap benar karena lampiran tidak
  bisa dihapus (ADR 0015).
- Penjawab dapat membuka permintaan perubahan data dari konsultasi TERBUKA
  (`asal_tiket_id`, FK RESTRICT ke `tiket`). Permintaan mewarisi pemilik, satker, jalur,
  dan snapshot pengecualian, sehingga konsultasi jalur PROVINSI tidak bocor ke petugas
  satker. Tautan dua arah di detail disaring `bolehMelihatTiket` per tiket.
- Tiket tetap tidak menulis `Pegawai`: "dikabulkan" berarti petugas mencatat di mana
  perubahan dilakukan (D27).

### Hubungan dengan Suaraku

Kontrak §12: Menara satu-satunya kanal layanan kepegawaian yang beridentitas.
Kategori kepegawaian Suaraku ditutup pada hari layanan Menara dibuka, tanpa
integrasi dan tanpa migrasi tiket lama. Karena itu R1 dan lampiran (R4) di-merge dan
dirilis bersama.

## Konsekuensi

**Positif:**

- Otorisasi objek ada di satu tempat (use case), dengan 404 seragam untuk tiket yang
  tidak ada atau tidak boleh dilihat.
- Pembaca selalu mengikuti jabatan dan keanggotaan terkini, ditambah snapshot
  pengecualian.
- Tidak ada counter yang rawan race.

**Negatif:**

- Pemeriksaan pembaca membaca ulang DB pada setiap use case.
- Hitungan lonceng memakai SQL mentah berparameter yang harus setara dengan aturan
  akses di TypeScript. Kesetaraannya dijaga test integrasi `menara_test`
  (`tests/layanan.integration.test.ts`, berjalan di CI) dan test pemetaan SQL di
  `tests/tiket-store-mapping.test.ts`.
- Jalur PROVINSI bisa tidak terbaca sementara bila satu-satunya ADMIN provinsi sedang
  berperan lain (D23).

**Jalur keluar:**

- Rollback dengan me-revert PR irisan. Tabel dan data tetap.
- Tabel `tiket*` tidak dihapus tanpa keputusan pemilik dan ekspor lebih dulu.
