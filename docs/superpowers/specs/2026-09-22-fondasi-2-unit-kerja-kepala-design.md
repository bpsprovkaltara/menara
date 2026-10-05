# Fondasi Bagian 2 — Unit Kerja & Kepala

- **Tanggal:** 2026-09-22 · **Direvisi:** 2026-09-24
- **Status:** Direvisi setelah koreksi pemilik produk 2026-09-24. Implementasi
  2026-09-22 (11 task) selesai dan lulus review, **belum di-commit**; bagian
  yang bersandar pada `pegawai.bagianId` dibongkar mengikuti dokumen ini.
  Ketujuh migrasi belum pernah dijalankan.
- **Induk keputusan:** `2026-09-18-fondasi-pegawai-jabatan-keputusan.md`
  (keputusan 7–11, bagian 6). Dokumen ini memuat hasil grill 2026-09-22 yang
  **mengubah** keputusan no. 11 dan menunda sebagian keputusan no. 9; catatan
  keputusan induk ikut diperbarui sebagai bagian dari pekerjaan ini.
- **Bergantung pada:** Bagian 1 (`jabatan.pimpinanUnit`, katalog golongan
  berjenis) — sudah diimplementasikan, belum di-commit.
- **Dasar regulasi:** `2026-09-22-kajian-regulasi-fondasi.md` (terutama
  Peraturan BPS 5/2023 Pasal 5, 8, 11, 22–25).
- **Sifat:** satu perubahan akses yang disengaja — **Kepala BPS Provinsi
  mendapat scope seluruh Kaltara** karena BPS Kabupaten/Kota ditempatkan di
  bawah BPS Provinsi (G10). Selain itu perilaku terhadap data saat ini tidak
  berubah.

## Istilah

| Istilah | Arti |
|---|---|
| **Satker** (satuan kerja, unit kerja) | BPS Provinsi Kalimantan Utara dan 5 BPS Kabupaten/Kota |
| **Unit** | Baris tabel `unit_kerja`. Setelah revisi ini **selalu satker** — tidak ada baris lain di tabel itu |
| **Bagian/Subbagian Umum** | Bagian Umum (di dalam BPS Provinsi) dan Subbagian Umum (di dalam tiap BPS Kabupaten/Kota). Dimodelkan sebagai **tim organik**, bukan baris `unit_kerja` |
| **Tim organik** | `TimKerja` yang keberadaannya ditetapkan peraturan dan ketuanya wajib pemangku jabatan struktural. Berbeda dari **tim teknis**, yang dibentuk dari pegawai berjabatan staf/fungsional dan ketuanya ditunjuk bebas |

**Di kode:** `pegawai.unitKerjaId` selalu berarti satker dan merupakan
**satu-satunya** alamat organisasi pegawai. Keanggotaan Bagian/Subbagian Umum
dicatat sebagai baris `KeanggotaanTim` berwaktu, bukan kolom di tabel
`pegawai`.

Istilah "sub-unit" tidak dipakai di layar, dokumen, maupun catatan keputusan.

## Problem statement

1. **Bagian/Subbagian Umum tidak punya tempat.** Kepalanya tidak dapat
   ditetapkan dan anggotanya tidak dapat didata. Impor memetakan baris hanya
   lewat kolom Wilayah; Kode.Org diabaikan, padahal Kode.Org itulah yang
   membedakan satker dari Bagian/Subbagian di dalamnya.
2. **Penetapan kepala bersandar pada kursi formasi**, bukan jabatan resmi.
   `TetapkanKepalaSatker` mensyaratkan calon mengisi formasi yang jabatannya
   berflag `jabatan.kepalaSatker`. Keputusan induk memindahkan pegangannya ke
   jabatan resmi dari SIMPEG.
3. **Flag pimpinan unit tidak menyebut unit yang dipimpin.** Empat jabatan
   berflag `pimpinanUnit` (Bagian 1). Tanpa pasangan unit↔jabatan, Kepala
   Subbagian Umum Nunukan yang tercatat di BPS Nunukan akan lolos menjadi
   kepala BPS Nunukan, dan Peta Jabatan tidak dapat membedakan formasi Kepala
   BPS Kabupaten Kota dari formasi Kepala Subbagian Umum yang menempel di
   satker yang sama. Inilah alasan `kepalaSatker` dipertahankan di Bagian 1.
4. **BPS Kabupaten/Kota tidak berinduk.** Pohon unit menempatkan keenam satker
   sejajar, sehingga Kepala BPS Provinsi tidak melihat Kaltara sebagai satu
   wilayah sebagaimana Pasal 8 menetapkan.
5. **Rekomendasi kandidat mutasi/TB hanya punya satu pemberi** per pegawai,
   periode, dan modul — tidak dapat menampung persetujuan dua kepala.

## Keputusan grill 2026-09-22

| # | Pertanyaan | Keputusan |
|---|---|---|
| G1 | Lingkup perpindahan pegawai ke Bagian/Subbagian | Fondasi dulu; pemetaan impor (Kode.Org, Wilayah) di Bagian 4. **Bentuk penautan diganti K1/K2** |
| G2 | Kecocokan jabatan pimpinan ↔ unit | Setiap unit menyimpan tautan **jabatan kepala** ke katalog |
| G3 | Syarat jabatan definitif | Ditunda ke Bagian 3, saat penanda definitif/penugasan tersedia dari impor |
| G4 | Tempat penetapan kepala | Halaman detail Unit Kerja. **Cakupan diganti K1** — 6 satker, bukan 12 unit |
| G5 | Dashboard untuk Kepala Bagian/Subbagian | Boleh (hanya tampilan). **Ditunda oleh K4** |
| G6 | Istilah | "Bagian/Subbagian"; satker = satuan kerja = unit kerja |
| G7 | Persetujuan kenaikan pangkat pegawai Bagian/Subbagian | Kepala Bagian/Subbagian **dan** kepala satker sama-sama dapat memutuskan; tindakan terakhir berlaku; pelaku tercatat audit. **Ditunda oleh K4** |
| G8 | Kondisi ABK untuk Kepala Bagian/Subbagian | Dibuka; menampilkan ABK satker induknya. **Ditunda oleh K4** |
| G9 | Rekomendasi kandidat mutasi/TB | **Berlaku hanya bila semua kepala yang sudah ditetapkan di jalur pegawai memberikannya.** Jalur kini murni satker (K4) |
| G10 | Kedudukan BPS Kabupaten/Kota | **Di bawah BPS Provinsi** di pohon unit, mengikuti Peraturan BPS 5/2023 Pasal 8. Kepala BPS Provinsi melihat dan memutuskan untuk seluruh Kaltara, dan masuk jalur rekomendasi semua pegawai Kab/Kota |
| G11 | Penautan pegawai ke Bagian/Subbagian | `pegawai.bagianId`. **Dibatalkan oleh K2** |

## Koreksi pemilik produk 2026-09-24

Rancangan 2026-09-22 memperlakukan Bagian/Subbagian Umum sebagai **alamat
kedua** pegawai — baris `unit_kerja` ditambah kolom `pegawai.bagianId`.
Pemilik produk menolak bentuk itu.

| # | Keputusan | Alasan |
|---|---|---|
| K1 | Bagian/Subbagian Umum **bukan** baris `unit_kerja`. Dimodelkan sebagai tim organik di bawah `FungsiTim UMUM` yang sudah ada | Hierarkinya sudah terwakili oleh jabatan kepalanya: Kepala Bagian Umum di bawah Kepala BPS Provinsi, Kepala Subbagian Umum di bawah Kepala BPS Kab/Kota. Bagian/Subbagian Umum "lebih dekat dengan konsep tim" |
| K2 | Kolom `pegawai.bagianId` **dibatalkan** | Pegawai punya satu alamat organisasi: satkernya. Keanggotaan pengelompokan di dalam satker dicatat sebagai keanggotaan berwaktu, bukan kolom lokasi kedua |
| K3 | Ketua tim organik **wajib pemangku jabatan struktural** yang ditautkan di `tim_kerja.jabatan_ketua_id` | Inilah yang membedakan tim organik dari tim teknis, yang dibentuk dari pegawai berjabatan staf/fungsional dan ketuanya ditunjuk bebas. Mempertahankan prinsip G2: kepala datang dari jabatan resmi |
| K4 | Scope KEPALA bagi Kepala Bagian/Subbagian Umum **kosong yang sah** → `scope-empty-state`, sampai keanggotaan tim terdata (Bagian 4) | Mereka tetap mendapat role KEPALA, tetapi belum punya daftar anggota. Menaikkan scope-nya ke satker akan melebarkan izin tanpa dasar |

**Bukti bahwa bentuk tim memang yang benar.** `kodeOrg` di seed bukan
identitas satker melainkan identitas *jenis unit*; yang memilih satker adalah
`wilayah`:

| Kode.Org | Arti | Berlaku di |
|---|---|---|
| `92000` | BPS Provinsi | 1 satker |
| `92100` | Bagian Umum | di dalam provinsi |
| `92800` | BPS Kabupaten/Kota | kelima satker, kode sama |
| `92810` | Subbagian Umum | kelima satker, kode sama |

Satu kode untuk lima satker adalah tanda **definisi**, bukan instansi —
persis pemisahan `TimKerja` (definisi, `kodeEksternal`) dari
`KeanggotaanTim.unitKerjaId` (instansi) yang sudah ada di skema.

Keputusan induk no. 11 ("kepala sub-unit hanya dapat melihat") digantikan oleh
G9 dan K4.

## Solution

### 1. Data unit kerja

Enam satker dalam satu pohon, mengikuti Peraturan BPS 5/2023 Pasal 5, 8, 11:

```
BPS Provinsi Kalimantan Utara    Kode.Org 92000 · Prov. Kalimantan Utara · Kepala BPS Provinsi        (level 1)
 ├─ BPS Kabupaten Malinau        Kode.Org 92800 · Kab. Malinau           · Kepala BPS Kabupaten Kota  (level 2)
 ├─ BPS Kabupaten Bulungan       Kode.Org 92800 · Kab. Bulungan          · Kepala BPS Kabupaten Kota  (level 2)
 ├─ BPS Kabupaten Tana Tidung    Kode.Org 92800 · Kab. Tana Tidung       · Kepala BPS Kabupaten Kota  (level 2)
 ├─ BPS Kabupaten Nunukan        Kode.Org 92800 · Kab. Nunukan           · Kepala BPS Kabupaten Kota  (level 2)
 └─ BPS Kota Tarakan             Kode.Org 92800 · Kota Tarakan           · Kepala BPS Kabupaten Kota  (level 2)
```

Perubahan schema `UnitKerja`:

- `wilayah String?` (`wilayah`). Teks persis seperti kolom Wilayah SIMPEG;
  nilainya diambil dari `prisma/seed-data/satker.json`.
- Kunci unik parsial `(kode_org, wilayah) WHERE deleted_at IS NULL`, dengan
  `map:` eksplisit mengikuti pola partial index Bagian 1.
- `jabatanKepalaId String?` (`jabatan_kepala_id`), FK ke `jabatan`
  `ON DELETE RESTRICT`. Use case pengeditan unit menolak jabatan yang tidak
  aktif atau tidak berflag `pimpinanUnit`.
- **Tidak ada** kolom `pegawai.bagian_id` (K2).
- **Tidak ada** baris `unit_kerja` untuk Bagian/Subbagian Umum (K1); seed
  `bagian-subbagian.json` tidak dipakai.

Seed (upsert, dapat dijalankan ulang) mengisi `wilayah` dan `jabatanKepalaId`
untuk keenam satker dan menjadikan kelima BPS Kabupaten/Kota anak BPS Provinsi
(`parentId`, level 2). Menara belum punya database produksi, sehingga tidak
ada migrasi data khusus.

UI halaman Unit Kerja: form pengeditan unit menambah isian **Wilayah** dan
**Jabatan kepala**; pilihan jabatan kepala hanya jabatan aktif berflag pimpinan
unit.

**Invarian "unit = satker" ditegakkan di boundary** (ditambahkan saat review
akhir implementasi, 2026-09-25). Tanpa ini K1 hanya berupa prosa dan seorang
admin dapat membuat kembali baris `unit_kerja` non-satker:

- `POST /api/v1/unit-kerja` mewajibkan `kodeBps`, `kodeOrg`, `jenisSatker`,
  `wilayah`, dan `jabatanKepalaId`, menolak `kepalaId`, dan memaksa struktur
  Pasal 8: `PROVINSI` di level 1 tanpa induk; `KABUPATEN`/`KOTA` di level 2
  dengan induk berjenis `PROVINSI`.
- `PATCH /api/v1/unit-kerja/[id]` **tidak menerima `null`** untuk `wilayah`
  maupun `jabatanKepalaId` — pengosongan bukan aksi yang sah.
- `UpdateUnitKerja` memeriksa kelengkapan pada keadaan **sesudah** perubahan,
  bukan sebelumnya, sehingga baris lama yang kedua isiannya masih kosong tetap
  dapat diisi lewat panel. `kodeBps`/`kodeOrg`/`jenisSatker` tidak dapat
  disunting lewat PATCH; bila kosong, hanya seed yang memperbaikinya.
- Panel menyusun payload lewat satu fungsi murni (`susunPayloadJabatanKepala`)
  yang menolak pengosongan di sisi klien, agar layar tidak menawarkan aksi
  yang pasti gagal di boundary.

### 2. Tim organik Bagian/Subbagian Umum

Dua baris `TimKerja` di bawah `FungsiTim` berkode `UMUM` yang sudah ada di
seed, di-seed bersama satker karena keberadaannya ditetapkan peraturan:

| `nama` | `kodeEksternal` | `berlakuPadaJenisSatker` | `jabatanKetua` |
|---|---|---|---|
| Bagian Umum | `92100` | `[PROVINSI]` | Kepala Bagian Umum |
| Subbagian Umum | `92810` | `[KABUPATEN, KOTA]` | Kepala Subbagian Umum |

Satu definisi, lima materialisasi lewat `KeanggotaanTim.unitKerjaId` — sama
seperti satu `kodeOrg` untuk lima wilayah.

Perubahan schema `TimKerja`:

- `jabatanKetuaId String?` (`jabatan_ketua_id`), FK ke `jabatan`
  `ON DELETE RESTRICT`, index. **Terisi hanya untuk tim organik**; tim teknis
  membiarkannya `null` dan ketuanya ditunjuk bebas seperti hari ini.

Tidak ada perubahan pada `KeanggotaanTim`. Ketua dicatat sebagai baris
keanggotaan dengan `jabatanPenugasan` berkode `KETUA`; anggota dengan
`ANGGOTA`. Keduanya berwaktu (`tglMulai`/`tglSelesai`), sehingga "siapa Kepala
Subbagian Umum Nunukan pada Maret lalu" dapat dijawab — hal yang tidak dapat
dijawab kolom.

Di Bagian 2 kedua tim ini **belum punya anggota**; pengisinya adalah impor
Bagian 4.

### 3. Penetapan kepala unit

`TetapkanKepalaSatker` diganti nama menjadi **`TetapkanKepalaUnit`** dan
berlaku untuk keenam satker. Route `PUT /api/v1/unit-kerja/[id]/kepala` dan
schema `tetapkanKepalaSatkerSchema` (diganti nama `tetapkanKepalaUnitSchema`)
tetap berkontrak sama: `{ pegawaiId: string | null }`.

Syarat penetapan (semua harus terpenuhi):

| Syarat | Error |
|---|---|
| Unit aktif | `NotFoundError` |
| Unit punya `jabatanKepalaId` | `ValidationError` — "Tentukan jabatan kepala unit ini dulu." |
| Pegawai ada | `NotFoundError` |
| Pegawai berstatus `AKTIF` | `ValidationError` |
| `pegawai.unitKerjaId === unit.id` | `ConflictError` |
| `pegawai.jabatanId === unit.jabatanKepalaId` | `ConflictError` |

- Pencabutan (`pegawaiId: null`) tetap **tanpa syarat**.
- Penulisan `kepala_id` dan entri audit tetap satu transaksi lewat
  `IUnitKerjaKepalaStore.tetapkanKepalaDenganAudit`.
- Syarat "mengisi kursi kepala" dan `findKursiKepalaSatker` **dihapus**.
- Syarat definitif **tidak** diperiksa di bagian ini (G3).

**Drift** (keputusan no. 10) dihitung saat dibaca, lewat satu fungsi domain
murni `nilaiKelayakanKepala(unit, pegawai)` yang juga dipakai use case
penetapan, sehingga syarat penetapan dan syarat drift tidak dapat berbeda.
Hasilnya daftar alasan: `TIDAK_AKTIF`, `UNIT_BERBEDA`, `JABATAN_BERBEDA`,
`JABATAN_KEPALA_BELUM_DITENTUKAN`. Kepala tercatat yang punya alasan tidak
kosong ditampilkan dengan peringatan beserta alasannya di detail unit, daftar
unit kerja, dan panel kepala Peta Jabatan. Akses tidak dicabut otomatis.
`ringkasKepemimpinanUnit` ditulis ulang di atas fungsi ini.

Penetapan dipindah ke **halaman detail Unit Kerja**. Panel kepala di Peta
Jabatan menjadi hanya-baca (nama kepala, drift, tautan "Kelola di halaman Unit
Kerja").

### 4. Ketua tim organik (K3)

Menambahkan keanggotaan berperan `KETUA` pada tim yang `jabatanKetuaId`-nya
terisi diperiksa dengan aturan yang sebentuk `nilaiKelayakanKepala`:

| Syarat | Error |
|---|---|
| Pegawai berstatus `AKTIF` | `ValidationError` |
| `pegawai.unitKerjaId === keanggotaan.unitKerjaId` (satker tempat tim itu dimaterialisasi) | `ConflictError` |
| `pegawai.jabatanId === tim.jabatanKetuaId` | `ConflictError` |
| Belum ada ketua aktif lain pada (tim, satker) yang sama | `ConflictError` |

Tim teknis (`jabatanKetuaId === null`) tidak terpengaruh: ketuanya tetap
ditunjuk bebas.

Syarat "belum ada ketua aktif lain" adalah baca-lalu-tulis, sehingga dua
permintaan bersamaan dapat sama-sama lolos. Penulisan keanggotaan karena itu
mengambil `pg_advisory_xact_lock` berkunci `ketua-tim:<timKerjaId>:<unitKerjaId>`
lalu **memeriksa ulang syaratnya di dalam transaksi** sebelum menulis. Kuncinya
per (tim, satker), terpisah dari advisory lock outbox pegawai, dan jalur
keanggotaan tim tidak menulis `PegawaiChangeLog` — tidak ada transaksi yang
memegang kedua lock sekaligus.

Karena kedua tim organik belum punya anggota di Bagian 2, aturan ini
dibuktikan lewat test, bukan lewat layar.

### 5. Akses KEPALA

Scope KEPALA tetap satu daftar id satker: **subtree penuh** unit yang dipimpin
(`resolveKepalaUnitScope`, fungsi tidak berubah). Karena pohon kini mengikuti
Pasal 8, subtree Kepala BPS Provinsi mencakup seluruh Kaltara.

**Pegawai dalam scope** = `unitKerjaId ∈ scope`. Satu aturan, satu kolom —
tidak ada helper scope khusus dan tidak ada gabungan `OR` (K2).

| Permukaan | Kepala BPS Provinsi | Kepala BPS Kab/Kota | Kepala Bagian/Subbagian Umum |
|---|---|---|---|
| Dashboard, Pegawai Unit, Tim Kerja | seluruh Kaltara | satkernya | `scope-empty-state` (K4) |
| Persetujuan kenaikan pangkat | seluruh Kaltara | satkernya | `scope-empty-state` (K4) |
| Kondisi ABK | keenam satker | satkernya | `scope-empty-state` (K4) |
| Kandidat Mutasi & TB (rekomendasi) | seluruh Kaltara | satkernya | `scope-empty-state` (K4) |

- **Perubahan akses yang disengaja (G10):** Kepala BPS Provinsi yang hari ini
  hanya melihat BPS Provinsi akan melihat dan dapat memutuskan untuk seluruh
  Kaltara setelah seed pohon baru dijalankan.
- **Kepala Bagian/Subbagian Umum (K4)** tetap mendapat role KEPALA dan dapat
  membuka menu KEPALA, tetapi setiap permukaan menampilkan `scope-empty-state`
  dengan keterangan bahwa anggota Bagian/Subbagian belum terdata. Membuka
  scope mereka adalah pekerjaan bagian berikutnya, setelah impor mengisi
  keanggotaan tim.

#### Rekomendasi dua kepala (G9)

- `RekomendasiKepala` berubah dari unik `(pegawaiId, periode, modul)` menjadi
  unik `(pegawaiId, periode, modul, pengusulId)` — satu baris per kepala.
  Data lama tetap sah karena setiap baris sudah punya pengusul.
- **Jalur kepala** seorang pegawai: kepala tercatat pada satkernya
  (`pegawai.unitKerjaId`), lalu setiap satker induknya **sampai akar pohon**.
  Contoh pegawai BPS Nunukan: Kepala BPS Nunukan → Kepala BPS Provinsi. Unit
  tanpa kepala tercatat dilewati (Q8-A). Pegawai itu sendiri dikeluarkan dari
  jalurnya. Ketua tim organik **belum** masuk jalur — mengikuti K4, karena ia
  belum punya daftar anggota.
- **Status rekomendasi**, fungsi domain murni
  `statusRekomendasi(jalurKepala, pemberi)`:
  - `BERLAKU` — setiap kepala di jalur sudah memberi.
  - `MENUNGGU` — beserta daftar kepala yang belum memberi.
  - `TIDAK_ADA` — belum ada yang memberi.
  - Jalur kosong (tidak ada kepala tercatat) dan tidak ada pemberi →
    `TIDAK_ADA`.
- Status dihitung dari kepala yang menjabat saat dibaca. Kepala baru yang
  ditetapkan kemudian membuat status kembali `MENUNGGU` sampai ia memberi.
- Pemberi yang tidak lagi berada di jalur (mis. kepala yang sudah dicabut)
  tidak dihitung, tetapi barisnya tidak dihapus.
- Label **"Direkomendasikan"** di halaman Mutasi & Tugas Belajar (tim
  Kepegawaian) muncul hanya untuk status `BERLAKU`. Halaman Kandidat milik
  KEPALA menampilkan status beserta kepala yang ditunggu.
- Upsert dan hapus rekomendasi hanya menyentuh baris milik pengusul yang
  sedang login; object-scope tetap memeriksa pegawai target di subtree.

### 6. Mencabut `kepalaSatker`; pemakai subtree

**Kursi kepala di Peta Jabatan:** formasi di satker yang
`jabatanId === satker.jabatanKepalaId`. Seluruh query
`jabatan: { kepalaSatker: true }` (`PrismaPetaJabatanRepository`,
`kepemimpinan-unit.ts`, `PrismaUnitKerjaKepalaStore`) diganti.

**Dihapus:** kolom `jabatan.kepala_satker` (migrasi drop column),
`deriveKepalaSatker`, isian `kepalaSatker` di port, use case, Zod, store, plan
backfill katalog, seed, dan badge "Kepala satker" di katalog. Badge "Pimpinan
unit" tetap — keempat jabatan tetap berflag `pimpinanUnit`; dua dipakai
`unit_kerja.jabatan_kepala_id`, dua dipakai `tim_kerja.jabatan_ketua_id`.

**Pemakai subtree.** Karena `pegawai.unitKerjaId` tetap satker, kode yang
menyamakan unit kerja pegawai dengan satker **tetap benar dan tidak diubah**.
Yang harus diubah hanya pemakai `kumpulkanSubtreeUnit` yang bermakna "isi
satker": `TambahkanAnggotaTim` dan halaman detail tim kerja. Dengan pohon
Pasal 8, subtree BPS Provinsi menjadi seluruh Kaltara, sehingga pemeriksaan
"pegawai di subtree satker" harus menjadi `pegawai.unitKerjaId === satker.id`.
Subtree penuh tetap dipakai untuk scope KEPALA dan jalur kepala.

Karena seluruh baris `unit_kerja` kini satker, helper penurunan satker
(`naikkanKeSatker`, `satkerDariUnitIds`, `jenisSatkerDariUnitIds`,
`loadUnitSatkerGraph`, `resolveSatkerUntukScope`) **tidak diperlukan** dan
dihapus. `jalurKeAkar` dan `kumpulkanSubtreeUnit` tetap.

### 7. Dokumen

- ADR `docs/decisions/0014-kepala-unit-dari-jabatan-resmi.md` menggantikan
  `0012-kepala-satker-dari-katalog-jabatan.md`, dan memuat K1–K4.
- Catatan keputusan induk: istilah "sub-unit" → "Bagian/Subbagian"; no. 9
  mencatat penundaan syarat definitif; no. 11 ditulis ulang sesuai G9 dan K4.
- `AGENTS.md` (`CLAUDE.md` adalah symlink ke berkas ini) bagian "Auth, role,
  dan scope KEPALA" dan "Katalog jabatan": rujukan `kepalaSatker`,
  `TetapkanKepalaSatker`, dan aturan scope diperbarui.
- `docs/glossary.md`: entri tim organik vs tim teknis.

## Migrasi

Urutan dalam satu bagian (belum ada database produksi):

1. `20260922090000_unit_kerja_wilayah_jabatan_kepala` — kolom `wilayah`,
   `jabatan_kepala_id` + FK + index, unique parsial `(kode_org, wilayah)`.
   **Tanpa** `pegawai.bagian_id` (K2).
2. `20260922092000_rekomendasi_kepala_per_pengusul` — drop unik lama, buat
   unik `(pegawai_id, periode, modul, pengusul_id)`.
3. `20260922093000_jabatan_cabut_kepala_satker` — drop kolom `kepala_satker`.
4. `20260922094000_tim_kerja_jabatan_ketua` — kolom
   `tim_kerja.jabatan_ketua_id` + FK `ON DELETE RESTRICT` + index (K3).

Keempatnya saling bebas dan aditif-atau-melonggarkan. Migrasi 3 dipasang
setelah kode tidak lagi membaca kolomnya. Pre-check untuk pemilik
repo sebelum migrasi 1: tidak ada dua unit aktif dengan `(kode_org, wilayah)`
sama. Setelah migrasi diterapkan, `unit_kerja.jabatan_kepala_id` perlu
di-backfill untuk baris yang sudah punya `kepala_id`, agar tidak menampilkan
peringatan drift "jabatan kepala unit ini belum ditentukan".

## Testing

- **Regresi:** seluruh test yang ada lulus. Test yang memakai `kepalaSatker`,
  `TetapkanKepalaSatker`, atau `bagianId` diperbarui ke model baru, bukan
  dilemahkan.
- **Fungsi murni:** `jalurKeAkar`, `nilaiKelayakanKepala` (setiap alasan), dan
  `statusRekomendasi` (jalur 1 kepala, 2 kepala, kepala kosong, pemberi di luar
  jalur, pegawai = kepala).
- **`TetapkanKepalaUnit`:** setiap syarat pada tabel di bagian 3, pencabutan
  tanpa syarat, dan audit dalam transaksi yang sama.
- **Ketua tim organik:** setiap syarat pada tabel di bagian 4; tim teknis
  (`jabatanKetuaId === null`) tetap menerima ketua mana pun; dua ketua aktif
  pada (tim, satker) yang sama ditolak.
- **Pohon Pasal 8 (G10):** scope Kepala BPS Provinsi mencakup pegawai kelima
  BPS Kab/Kota; scope Kepala BPS Nunukan tidak mencakup satker lain;
  validasi keanggotaan tim tidak menerima pegawai BPS Kab/Kota untuk tim di
  BPS Provinsi; jalur rekomendasi pegawai BPS Nunukan berisi dua kepala.
- **Route:** `PUT /unit-kerja/[id]/kepala` (401/403/400/404/409/200) dan route
  rekomendasi (upsert/hapus baris milik sendiri, pegawai di luar scope → 403).
- **Empty scope:** KEPALA tanpa penetapan, dan Kepala Bagian/Subbagian Umum
  (K4), tetap mendapat `scope-empty-state` — bukan tabel kosong tanpa
  penjelasan dan bukan query tak terbatas.
- Gerbang: `pnpm db:generate`, `pnpm type-check`, `pnpm lint`, `pnpm test`,
  `pnpm build`. Migrasi diverifikasi offline dengan `prisma migrate diff
  --from-schema <lama> --to-schema <baru>`; penerapan ke database oleh pemilik
  repo.

## Out of scope

- **Scope KEPALA lewat keanggotaan tim** — agar Ketua Bagian/Subbagian Umum
  melihat anggotanya, `resolveUnitScopeForSession` perlu dimensi tim. Ditunda
  sampai impor mengisi keanggotaan (K4).
- **Ketua tim organik di jalur rekomendasi** — mengikuti K4.
- Pemetaan impor lewat (Kode.Org, Wilayah) — Bagian 4. Aturannya:
  satker dicari lewat `wilayah`; tim organik lewat `tim_kerja.kodeEksternal`
  = Kode.Org (kode satker 92000/92800 berarti "tanpa tim").
- Syarat jabatan definitif pada penetapan kepala dan drift — Bagian 3.
- Plt/Plh — diparkir.
- Persetujuan berjenjang kenaikan pangkat — ditolak di G7.
- Perubahan pada perhitungan poin mutasi/TB — rekomendasi tidak masuk poin.
- Kontrak Sync API — Bagian 6.

## Risiko dan catatan

- **Scope Kepala BPS Provinsi meluas ke seluruh Kaltara (G10).** Ini disengaja
  dan berdasar Peraturan BPS 5/2023 Pasal 8, tetapi merupakan perubahan akses
  nyata: test `authz` harus membuktikannya, dan pemilik repo perlu tahu bahwa
  menjalankan seed pohon baru langsung memperluas akses akun Kepala BPS
  Provinsi.
- **Subtree bukan lagi "isi satker".** Selama enam satker sejajar, subtree
  satker selalu = satker itu. Setelah G10, subtree BPS Provinsi = seluruh
  Kaltara; pemakai subtree yang bermakna "isi satker" (validasi anggota tim,
  halaman tim kerja) wajib diubah lebih dulu dan diuji.
- **Kepala Bagian/Subbagian Umum melihat layar kosong (K4).** Disengaja dan
  jujur, tetapi berarti salah satu tujuan awal Bagian 2 baru tercapai di
  bagian berikutnya. Teks `scope-empty-state` harus menjelaskan sebabnya,
  bukan sekadar "tidak ada data".
- **Tim organik mudah tertukar dengan tim teknis.** Pembedanya satu kolom
  (`jabatanKetuaId`). UI pengelolaan tim harus menampilkan syarat jabatan
  ketua untuk tim organik, agar tidak ada yang mencoba menunjuk ketua bebas
  lalu bingung ditolak.
- **Jalur rekomendasi:** setiap rekomendasi pegawai Kab/Kota menunggu Kepala
  BPS Provinsi.
- **Status rekomendasi dinamis:** penetapan kepala baru dapat membuat label
  "Direkomendasikan" hilang sampai kepala baru memberi rekomendasi.
- **Kepala tercatat saat ini** yang tidak lolos syarat baru akan tampil dengan
  peringatan drift setelah bagian ini diterapkan; tidak ada yang dicabut
  otomatis.
