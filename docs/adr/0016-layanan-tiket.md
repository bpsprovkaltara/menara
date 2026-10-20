# ADR: Tiket Layanan Kepegawaian Dibangun Ulang di Atas Gerbang Petugas

- Tanggal: 2026-10-19
- Status: Diterima; R1 (Konsultasi) diimplementasikan, migrasi diterapkan di development; rilis produksi bersama R4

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
  diawali compare-and-set pada baris tiket (`WHERE status = 'TERBUKA'`). Balasan yang
  bersamaan dengan penutupan tidak pernah tersimpan sesudah entri status akhir. Bila
  CAS mengenai 0 baris, balasan mendapat `TIKET_DITUTUP` dan ubah status mendapat
  `STATUS_SUDAH_BERUBAH`.
- **D14: pemberitahuan turunan.** Angka lonceng dihitung dari stempel aktivitas tiket
  dan `tiket_bacaan`. Tidak ada tabel pemberitahuan, karena daftar petugas berubah
  mengikuti jabatan dan keanggotaan tim. Penanda baca ditulis lewat `POST` eksplisit,
  bukan efek samping render (D15), karena Next 16 memprefetch rute dinamis.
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
  akses di TypeScript. Kesetaraannya akan dijaga test integrasi `menara_test` (plan
  R1.5; belum ditulis, menunggu migrasi). Sampai itu, yang ada hanya test pemetaan
  SQL di `tests/tiket-store-mapping.test.ts`.
- Jalur PROVINSI bisa tidak terbaca sementara bila satu-satunya ADMIN provinsi sedang
  berperan lain (D23).

**Jalur keluar:**

- Rollback dengan me-revert PR irisan. Tabel dan data tetap.
- Tabel `tiket*` tidak dihapus tanpa keputusan pemilik dan ekspor lebih dulu.
