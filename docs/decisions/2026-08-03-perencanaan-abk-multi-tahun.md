# ADR: Perencanaan Tenaga Kerja Multi-Tahun (ABK)

- Tanggal: 2026-08-03
- Status: Diterima, implementasi bertahap
- Stage 1 dan Stage 2: selesai (commit `be4c3f6`)
- Stage 3: selesai
- Stage 4: selesai, **tanpa migrasi** (lihat revisi Keputusan 18 di bawah)
- Stage 5: sebagian selesai — realisasi rencana (lihat bawah); penghapusan
  `KebutuhanPegawaiDetail` dan alur usul-setujui KEPALA masih ditunda

## Konteks

Modul ABK memodelkan angka statis per tahun hasil workbook, bukan perencanaan dinamis. Kepala butuh menjawab "tahun 2027, formasi Statistisi Ahli Muda di provinsi terisi berapa?", di mana isinya berubah karena promosi jenjang, mutasi antar satker, pegawai baru, orang keluar, dan pensiun.

Tiga akar masalah:

1. Pemilih tahun tidak menggerakkan headcount. Hanya `kebutuhanPegawai` yang difilter `tahun`; klasifikasi dilakukan pada `clock()`, sehingga `existingAktual` identik di semua tahun. **Diperbaiki di Stage 1.**
2. Tidak ada tempat menyimpan pergerakan terencana. **Diperbaiki di Stage 2.**
3. Tidak ada yang keluar dari proyeksi. Penugasan `tglSelesai: null` terhitung di setiap tanggal acuan, jadi proyeksi bias ke atas. **Stage 3.**

## Keputusan yang mengikat

| # | Keputusan |
|---|---|
| 1 | `existing tahun X` = snapshot titik-waktu **31 Des tahun X**; tahun berjalan pakai "hari ini". Semantik overlap ditinggalkan. |
| 2 | Formasi berlaku di tahun X kalau punya baris `KebutuhanPegawai` tahun X. Tanpa kolom `tahunMulai/tahunSelesai`. |
| 3 | Rencana ditulis ADMIN/SUPER_ADMIN saja; KEPALA read-only. |
| 4 | BUP/pensiun masuk Stage 3, bukan ditunda. Proyeksi tanpa pensiun lebih menyesatkan daripada tidak ada fitur proyeksi. |
| 5 | `bupTahun` diperbaiki jadi tabel per jenjang. Angka kartu "Pensiun ≤6 Bulan" di dashboard ikut berubah — itu koreksi. |
| 6 | Rencana mutasi memindahkan **kepala utuh**: overlay mengganti `satkerId` dan `formasiJabatanId`, memaksa bucket `terpetakan`. Satker asal menampilkan lubang; lubang itu informasinya. |
| 7 | Overlay hanya menerapkan rencana `tahun >= tahun berjalan`. Rencana tahun lewat yang tidak terealisasi diabaikan otomatis, tanpa state machine. |
| 8 | Halaman proyeksi menampilkan kebutuhan vs proyeksi saja. Kolom `existing` manual tetap di halaman rekap/validasi. |
| 9 | Formasi baru di tahun tertentu = alur tiga langkah (buat formasi → set kebutuhan tahun itu saja → buat rencana) + peringatan inline. |
| 10 | `jenis` punya empat nilai: `PROMOSI`, `MUTASI`, `PEGAWAI_BARU`, `KELUAR`. |
| 11 | Kasus gabungan (naik jenjang **dan** pindah) ditulis sebagai dua baris berurutan; `tanggalEfektif` mengurutkan; yang terakhir menang. Karena itu tidak ada unique `(pegawaiId, tahun)`. |
| 12 | Rentang tahun matriks = `findTahunTersedia` dibatasi mulai tahun berjalan. |
| 13 | Rencana tidak valid diabaikan dan dilaporkan di panel halaman proyeksi. |
| 14 | Sel matriks murni (kursi terisi vs dibutuhkan); pegawai belum terpetakan/konflik di baris kaki per satker. |
| 15 | Tidak ada ekspor. |
| 16 | Sel bisa ditelusuri: klik → panel berisi siapa dan dari mana. |
| 17 | Scope KEPALA lintas satker pakai aturan **satu ujung** (asal **atau** tujuan dalam subtree). |

**Prinsip menyeluruh:** tiap keputusan penanganan data meragukan memilih menghasilkan kepala **lebih sedikit**. Proyeksi yang kelebihan orang membuat kepala merasa aman padahal tidak.

> **Revisi 2026-08-31:** Keputusan #8 digantikan oleh
> `docs/decisions/2026-08-31-retire-existing-manual.md` — kolom `existing`
> manual dihapus dari skema, bukan lagi dipertahankan di halaman
> rekap/validasi.

## Mengapa rencana disimpan di tabel terpisah

Alternatif "penugasan bertanggal masa depan + diskriminator `sifat`" ditolak: lima pembaca penugasan harus ditambahi `WHERE` dan semuanya *fail-open* — satu yang terlewat membuat rencana 2027 mencemari angka hari ini atau memblokir pengangkatan nyata.

- `PrismaPetaJabatanRepository`
- `RekapSelisih`
- `ValidasiExisting`
- `import-build-plan.ts` (blocker "pegawai punya penugasan aktif lain")
- `CreatePenugasanJabatan` (`countAktifByPegawai`)

Tabel terpisah = *fail-closed*: kelima situs tidak berubah dan tidak bisa membaca rencana. Importer ABK juga tidak mungkin menimpa rencana.

Entitas skenario (rencana A vs B) tidak dibuat. Kalau nanti perlu, itu satu kolom `skenarioId` nullable + filter.

## Pegawai baru = slot anonim

`pegawaiId: null`, `jumlah: n`. Menolak `Pegawai` berstatus CALON: tiap mutasi pegawai wajib menulis `PegawaiChangeLog` dalam transaksi yang sama (CLAUDE.md §8), jadi orang fiktif tersinkronisasi ke konsumen hilir, memaksa pengecualian di route sync, dan menuntut tombstone saat rencana dibatalkan. Slot anonim: nol PII, nol interaksi outbox.

## `jenis` adalah label, bukan kontrak

`CHECK` hanya menegakkan bentuk kolom. Tidak ada validasi "PROMOSI harus satker sama" — itu memblokir kasus gabungan yang justru paling berguna. **Overlay tidak pernah membaca `jenis`**; ia hanya melihat `pegawaiId` dan `formasiJabatanId`. Label salah memengaruhi tampilan dan filter, tidak pernah angka.

## Semantik overlay (Stage 3)

Untuk tahun target Y:

1. Mulai dari snapshot aktual 31 Des tahun Y (pegawai `AKTIF`, `deletedAt: null`)
2. Buang yang pensiun sebelum 31 Des tahun Y (BUP)
3. Ambil rencana `tahun >= tahun berjalan` **dan** `tahun <= Y`, urut `tanggalEfektif` menaik (null di akhir), seri dipecah `createdAt`
4. Terapkan berurutan:
   - `PROMOSI`/`MUTASI` mengganti `formasiJabatanId` **dan** `satkerId`, memaksa bucket `terpetakan`
   - `KELUAR` mengeluarkan pegawai dari himpunan
   - `PEGAWAI_BARU` menambah `jumlah` kepala anonim ke formasi tujuan
5. Rencana untuk pegawai yang tidak ada di himpunan (pensiun, non-aktif, terhapus, sudah `KELUAR`) — diabaikan, dicatat sebagai peringatan. Rencana menuju formasi terhapus — sama.

Aturan konflik `workforce-snapshot.ts` (`formasi.satkerId !== employee.unitKerjaId`) **tidak berlaku** untuk baris hasil overlay — aturan itu mendeteksi inkonsistensi data aktual, bukan menghakimi rencana.

Dua langkah di tahun yang sama tidak mengubah satu angka pun; 31 Des hanya melihat hasil akhir. Baris perantara adalah dokumentasi jalur, dan baru berdampak kalau langkahnya jatuh di tahun berbeda.

## Stage 3 — sudah dikerjakan

Rinciannya di bawah tetap berlaku sebagai spesifikasi. Yang perlu dicatat dari hasil implementasi:

- `applyRencanaOverlay` (`src/core/use-cases/abk/rencana-overlay.ts`) bercabang murni dari null-ness `pegawaiId`/`formasiJabatanId`, tidak pernah membaca `jenis`.
- Pengecualian BUP hidup di `ProyeksiPerencanaan`, bukan di dalam `applyRencanaOverlay` — fungsi murni itu tetap terbatas pada aritmatika rencana.
- `IPetaJabatanRepository` ditambah field secara aditif: `pegawai.tanggalLahir/jenisJabatan/jenjangJabatan` (masukan BUP) dan `formasi.adaKebutuhanTahunIni` (membedakan "tidak ada baris kebutuhan" dari "kebutuhan = 0", Keputusan 2). Output `PetaJabatan` dan `RekapSelisih` tidak berubah.
- Matriks multi-tahun ditulis sebagai komponen sendiri (`proyeksi-matrix.tsx`), bukan memakai ulang `FormasiTable` dari peta jabatan — bentuk datanya tidak kompatibel. Primitive design system tetap sama.

### Caveat yang diterima sadar

1. **Slot `PEGAWAI_BARU` bisa dobel di tahun berjalan.** Kalau orangnya benar-benar direkrut di tengah tahun, snapshot 31 Des menghitungnya sebagai pegawai nyata *dan* slot rencana masih menambah satu kepala. Bersih sendiri setelah tahun itu lewat (Keputusan 7). Penanganannya administratif: hapus slot begitu terealisasi.
2. **Batas BUP memakai `<` ketat.** Pegawai yang tanggal pensiunnya jatuh persis 31 Des masih terhitung di tahun itu — bacaan harfiah "pensiun sebelum 31 Des".
3. `ProyeksiPerencanaan` mengambil rencana lewat satu `findAll({ limit: 10_000 })` tanpa paginasi, ditandai komentar `ponytail:`. Memadai untuk skala BPS Kaltara.

## Spesifikasi Stage 3

### 3a. Perbaiki BUP

`src/shared/utils/masa-kerja.ts` — `bupTahun()` sekarang 58 default / 60 JPT, dengan komentar yang sudah menyebut jalan naiknya. Jadikan tabel per jenjang:

| Kondisi | BUP |
|---|---|
| `jenisJabatan === "JPT"` | 60 |
| Fungsional jenjang Ahli Utama | 65 |
| Fungsional jenjang Ahli Madya | 60 |
| Selain itu | 58 |

Signature menerima nama jenjang (opsional, agar pemanggil lama tetap kompilasi). `hitungTanggalPensiun` ikut. Efek samping disengaja: kartu "Pensiun ≤6 Bulan" di dashboard (`AgendaKepegawaian`) kehilangan pegawai Ahli Madya/Utama yang ternyata belum mendekati BUP. Sesuaikan test yang menyentuhnya.

### 3b. Fungsi overlay murni

`applyRencanaOverlay(classification, rencana[], tahunTarget, tahunBerjalan)` di `src/core/use-cases/abk/`, implementasi persis semantik di atas. Mengembalikan klasifikasi terproyeksi **plus** daftar rencana yang diabaikan beserta alasannya.

### 3c. Use case `ProyeksiPerencanaan`

Mengomposisi `IPetaJabatanRepository.loadSnapshot` + `IRencanaPenugasanRepository` + BUP. Keluaran per satker:

- Kolom tahun = `findTahunTersedia()` dibatasi `>= tahun berjalan`
- Baris formasi: `kebutuhan` dan `proyeksiTerisi` per tahun; tanda `—` untuk tahun tanpa baris kebutuhan
- Baris kaki per satker per tahun: `belumTerpetakan` dan `konflik`, memakai kosakata yang sama dengan halaman rekap
- Rincian per sel: daftar orang yang dihitung + asalnya (aktual sejak kapan / rencana mana / slot anonim)
- Daftar rencana diabaikan + alasannya

Scope KEPALA memakai aturan satu ujung, konsisten dengan `ListRencanaPenugasan`.

### 3d. Halaman `/perencanaan/proyeksi`

Matriks multi-tahun, satu satker per tampilan, memakai ulang `peta-jabatan-satker-rail.tsx` dan komponen tabel dari `peta-jabatan-view.tsx`:

```
Formasi (jenjang)              2026      2027      2028      2029
Statistisi Ahli Muda          3 / 3     4 / 3     4 / 4     4 / 3
Statistisi Ahli Pertama       5 / 6     4 / 6     4 / 5     3 / 5
Pranata Komputer Ahli Muda      —       1 / 1     1 / 1     1 / 1
────────────────────────────────────────────────────────────────
Belum terpetakan                 3         3         2         2
Data konflik                     1         1         1         1
```

Sel = `proyeksi / kebutuhan` + selisih. Klik sel → panel samping berisi siapa dan dari mana. Panel ringkas "N rencana diabaikan" yang bisa dibuka. Tanpa ekspor.

### Test Stage 3

Batas tahun promosi; mutasi memindahkan kepala utuh dan satker asal berlubang, tanpa dobel di batas tahun; rangkaian dua langkah di tahun sama → hasil akhir menang; rangkaian dua langkah di tahun berbeda → posisi antara terhitung di tahun antara; rencana tahun lewat diabaikan; rencana untuk pegawai yang sudah pensiun atau `KELUAR` diabaikan dan dilaporkan; total slot anonim; rencana ke formasi terhapus dilaporkan; `bupTahun` per jenjang.

Setiap test yang memilih tahun wajib memin `currentYear` **dan** `clock`, atau busuk di pergantian tahun.

## Stage 4 — sudah dikerjakan

### Revisi Keputusan 18: urutan jenjang diturunkan, bukan disimpan

Rencana semula menambah kolom `urutan Int?` pada `JenjangJabatan` plus migrasi kedua dan seed backfill. **Dibatalkan.** `prisma/seed-data/jenjang-jabatan.json` menunjukkan `koefisienTahunan` sudah menaik ketat dalam tiap kategori:

| KEAHLIAN | koef | KETERAMPILAN | koef |
|---|---|---|---|
| Ahli Pertama | 12.5 | Pemula | 3.75 |
| Ahli Muda | 25.0 | Terampil | 5.0 |
| Ahli Madya | 37.5 | Mahir | 12.5 |
| Ahli Utama | 50.0 | Penyelia | 25.0 |

Jenjang berikutnya = dalam `kategori` yang sama, jenjang dengan `koefisienTahunan` terkecil yang masih lebih besar dari koefisien jenjang pegawai sekarang. Nol migrasi, nol backfill.

Kaitannya bukan kebetulan — jenjang lebih tinggi memang berkoefisien AK lebih besar menurut PermenPANRB. Tapi kopling itu tetap harus eksplisit, jadi ada **test penjaga** di `tests/saran-promosi.test.ts` yang membaca `prisma/seed-data/jenjang-jabatan.json` langsung dan gagal keras kalau koefisien tidak lagi menaik ketat per kategori.

Kolom `urutan Int?` ditolak karena punya mode gagal diam sendiri: jenjang baru yang lupa diisi `urutan`-nya menghasilkan null — tidak ada saran, tanpa error — dan menciptakan sumber kebenaran kedua yang harus dijaga sinkron.

### Yang dibangun

`SaranPromosi` (`src/core/use-cases/abk/SaranPromosi.ts`) read-only: menjalankan `HitungSkenarioProyeksi` dengan asumsi predikat "Baik", mengambil `naik.tahun`, meresolusi jenjang berikutnya, dan mencari formasi tujuan di satker pegawai. Saran disembunyikan kalau jenjang null, sudah di puncak kategori, `naik` null, atau pegawai sudah punya rencana di tahun itu. Formasi tujuan boleh tidak ada — sarannya tetap muncul dengan keterangan.

Route read-only `GET /api/v1/saran-promosi`; scope KEPALA lewat `pegawai.unitKerjaId` (bukan aturan satu ujung — saran ini murni tentang pegawai, bukan formasi lintas satker). Panel di `/perencanaan/rencana` dengan tombol "Buat rencana" yang memprefill form rencana yang sudah ada.

**Sifat advisory ditegakkan, bukan sekadar dijanjikan:** tidak ada auto-apply dan tidak ada tombol "terapkan semua"; pengguna tetap menekan simpan sendiri. Test memasang Proxy read-only pada tiap model Prisma yang melempar untuk method apa pun selain `findMany`/`findFirst`/`findUnique`, jadi operasi tulis apa pun akan menggagalkan test. Teks UI menyebut batasannya terang-terangan: yang diproyeksikan adalah kecukupan angka kredit, sementara ketersediaan formasi, uji kompetensi, dan gerbang golongan tidak dimodelkan.

`HitungSkenarioProyeksi` di-inject lewat port struktural agar test bisa mengontrol `naik` tanpa memalsukan seluruh rantai query PAK. `HitungSkenarioProyeksi` sendiri tidak diubah.

## Stage 5a — realisasi rencana (sudah dikerjakan)

`RealisasiRencanaPenugasan` (`src/core/use-cases/rencana-penugasan/`) mengubah satu rencana jadi `PenugasanJabatan` nyata. Bercabang murni dari null-ness `pegawaiId`/`formasiJabatanId`, konsisten dengan `applyRencanaOverlay` — bukan dari `jenis`:

- Promosi/mutasi (`pegawaiId` + `formasiJabatanId` terisi): tutup penugasan aktif lama (`tglSelesai` = hari sebelum `tanggalEfektif` — dipilih supaya penugasan lama dan baru tidak pernah aktif bersamaan; kalau tidak ada penugasan aktif, tidak ada yang ditutup), buat `PenugasanJabatan` baru (`tglMulai` = `tanggalEfektif`, fallback 1 Januari tahun rencana), pindah `Pegawai.unitKerjaId` + catat `PegawaiChangeLog` kalau satker berubah.
- Slot pegawai baru (`pegawaiId` null): ditolak — orangnya belum ada di sistem, tidak ada yang bisa direalisasikan otomatis. Pegawai harus dibuat lebih dulu lewat alur pegawai biasa, baru rencananya dihapus.
- Keluar (`formasiJabatanId` null): tutup penugasan aktif saja; status pegawai tidak disentuh — keluar dari peta jabatan bukan keluar dari kepegawaian.

Fallback `tanggalEfektif` (1 Januari tahun rencana) diterapkan seragam di ketiga bentuk, bukan hanya promosi/mutasi — CHECK bentuk-kolom mengizinkan `tanggalEfektif` null di semua `jenis`, jadi satu aturan lebih sederhana daripada bercabang.

Eksekusi tulis (tutup/buat penugasan, pindah satker, outbox, tandai rencana) satu transaksi Prisma di `IRencanaPenugasanRepository.realisasi` — kalau satu langkah gagal, semuanya batal. Idempotency dijaga di use case: `realisasiPada` non-null menolak realisasi kedua (`ConflictError`).

`applyRencanaOverlay`/`ProyeksiPerencanaan` menyaring rencana ber-`realisasiPada` terisi di use case (bukan di query repository `findAll`, yang tetap dipakai listing `/perencanaan/rencana` — baris terealisasi harus tetap tampak di situ, ditandai dan tombolnya nonaktif). Tanpa penyaringan ini, pergerakan yang sudah jadi kenyataan akan terhitung dua kali di atas snapshot aktual.

Route `POST /api/v1/rencana-penugasan/[id]/realisasi`, `requireWrite()` (ADMIN/SUPER_ADMIN). UI: tombol "Realisasikan" di baris rencana dengan konfirmasi, dinonaktifkan begitu `realisasiPada` terisi.

## Ditunda

Sisa **Stage 5** — hapus `KebutuhanPegawaiDetail` (redundan: tiap `FormasiJabatan` membawa tepat satu `jenjangJabatanId`); alur usul-setujui untuk KEPALA.

## Utang yang diketahui

- `penugasanJabatan.tglMulai` dari importer ABK berasal dari `pegawai.tmtJabatan` yang nullable. Penugasan `tglMulai: null` terhitung di semua tahun, jadi pembedaan tahun hanya sejauh TMT jabatan terisi.
- `rencana-form-drawer.tsx` memicu warning lint `react-hooks/incompatible-library` karena `watch()` dari react-hook-form. Belum ada pemakaian `useWatch` di repo; perlu diputuskan pola mana yang dipakai.
