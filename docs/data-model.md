# Menara — Data Model

This document describes the full domain data model derived from the source
spreadsheets. The **authoritative source is `prisma/schema.prisma`**; this file
is the human-readable companion.

The model has ~17 tables: 5 from the original scaffold (`users`, `unit_kerja`,
`pegawai`, `riwayat_jabatan`, `dokumen_kepegawaian` — two of them extended) plus
12 new tables, grouped into reference data, master data, and four feature modules.

## Design rules

1. **Reference data → tables.** Numeric, regulation-driven values (coefficients,
   thresholds, point weights) live in tables an admin can edit — not in code.
   See [ADR 0002](./decisions/0002-reference-data-as-tables.md).
2. **Derived values → computed.** Monthly PAK figures and `selisih`
   (`kebutuhan − existing`) are computed in use-cases, never stored.
   See [ADR 0004](./decisions/0004-computed-projections.md).
3. **Yearly data → long format.** One row per `(entity, tahun)`; adding a year
   adds rows, not columns.
4. **Free-text names → foreign keys.** Spreadsheet columns holding employee or
   reference names become FK relations.

## A. Reference tables

Seeded in Phase 1 from `prisma/seed-data/`.

### `golongan`
Civil-service grades and their credit-point thresholds. Source: `Proyeksi PAK.xlsx` → `Golongan`.
`kode` (UK, e.g. `IV/b`), `jabatan_normal`, `batas_bawah`, `batas_atas`, `nilai_dasar`.

### `jenjang_jabatan`
Functional-position levels — **shared by the PAK and ABK modules**. Source: `Proyeksi PAK.xlsx` → `Jafung`.
`kategori` (`KETERAMPILAN` | `KEAHLIAN`), `nama` (UK, e.g. `Ahli Madya`), `koefisien_tahunan`.

### `predikat_skp`
Performance ratings and their multipliers. Source: `Proyeksi PAK.xlsx` → `Nilai SKP`.
`nama` (UK), `nilai_skp`, `pengali` (e.g. `Sangat Baik` → 1.5).

### `ak_fungsional`
Credit-point thresholds per category/level/grade combination. Source: `Proyeksi PAK.xlsx` → `AK_Fungsional`.
`kategori`, `jenjang`, `golongan`, `gabungan` (UK), `batas_bawah`, `batas_atas`, `nilai_dasar`, `nilai_batas_baru`.
Kept as plain strings — it is itself a lookup table.

### `parameter_poin`
Configurable scoring rules for the Transfer / Study-Leave module. Source: `Database Pegawai...Revisi.xlsx` → `Keterangan Mutasi` / `Keterangan TBIB`.
`modul` (`MUTASI` | `TBIB`), `kriteria`, `label`, `nilai_min`, `nilai_max`, `poin`.

## B. Master data

### `unit_kerja` *(extended)*
Generic org hierarchy. Extended with satker attributes set on the level-1 rows
that represent the 6 BPS Kaltara work units:
`kode_bps` (UK, `6500`/`6501`/`6502`/`6503`/`6504`/`6571`), `kode_org`
(`92000`/`92800`), `jenis_satker` (`PROVINSI` | `KABUPATEN` | `KOTA`).

### `pegawai` *(extended)*
Employee master. `kinara_user_id` is now **nullable** ([ADR 0003](./decisions/0003-decouple-pegawai-from-kinara.md)).
New columns: `username`, `jabatan_penugasan` (teks legacy; freeze fase 1 —
tetap di schema + Sync API, keluar dari form tulis), `jenjang_jabatan_id` (FK),
`golongan_id` (FK; raw `golongan` string kept for import tolerance),
`status_kepegawaian` (`PNS`/`CPNS`/`PPPK`/`PNS_TB`), `tempat_lahir`,
`tanggal_lahir`, `jenis_kelamin` (`LK`/`PR`), `agama`, `alamat_asal`,
`pendidikan_terakhir`, `tgl_ijazah`, `tmt_cpns`, `tmt_golongan`, `tmt_jabatan`.

### `profil_pengembangan`
1-to-1 with `pegawai`. Holds the inputs for transfer/study-leave scoring so the
`pegawai` table stays lean: `status_pasangan`, `status_orang_tua`,
`pengalaman_ketua_tim`, `pengelola_anggaran`, `agen_perubahan`, `status_ist`,
`status_tb_ib`.

### `riwayat_jabatan`, `dokumen_kepegawaian`
Unchanged from the scaffold — position history and personnel documents.

## C. Module: Workforce Planning (ABK)

### `formasi_jabatan`
A budgeted position within a satker: `satker_id` (FK `unit_kerja`),
`nama_jabatan`, `jenis_jabatan`, `jenjang_jabatan_id` (FK, nullable).

### `kebutuhan_pegawai`
Yearly need/existing per position (long format): `formasi_jabatan_id` (FK),
`tahun`, `kebutuhan`, `existing`. Unique on `(formasi_jabatan_id, tahun)`.
`selisih` is computed.

### `kebutuhan_pegawai_detail`
Per-jenjang breakdown of a `kebutuhan_pegawai` row: `kebutuhan_pegawai_id` (FK),
`jenjang_jabatan_id` (FK), `jumlah`.

### `penugasan_jabatan`
Which employee occupies which position: `formasi_jabatan_id` (FK),
`pegawai_id` (FK), `status_pengisian` (`DEFINITIF` | `PENUGASAN` | `PLT`),
`tgl_mulai`, `tgl_selesai`.

## D. Module: Credit-Point Projection (PAK)

### `penetapan_pak`
The anchor PAK record: `pegawai_id` (FK), `golongan_id` (FK), `tanggal_pak`,
`nilai_pak_lama`, `nilai_ak_integrasi`, `bahan_dinilai`.

### `skp_tahunan`
Yearly performance rating: `pegawai_id` (FK), `tahun`, `predikat_skp_id` (FK).
Unique on `(pegawai_id, tahun)`.

> Monthly projection is **not a table** — it is the `HitungProyeksiPAK` use-case.

## E. Module: Transfer & Study Leave

### `penilaian_mutasi`
Transfer assessment per period: `pegawai_id` (FK), `periode`, `total_poin`,
`jenis_mutasi`, `pengajuan_mutasi`. Unique on `(pegawai_id, periode)`.

### `penilaian_tugas_belajar`
Study-leave assessment per period: `pegawai_id` (FK), `periode`, `total_poin`,
`jenjang_tujuan`. Unique on `(pegawai_id, periode)`.

> Point breakdowns are computed from `profil_pengembangan` + length of service +
> `parameter_poin`; only the totals/results are stored.

## Key relationships

- `unit_kerja` 1—N `pegawai`, `formasi_jabatan`; self-referential hierarchy.
- `pegawai` self-referential (`atasan` / `bawahan`); 1—1 `profil_pengembangan`;
  1—N `penugasan_jabatan`, `penetapan_pak`, `skp_tahunan`, `riwayat_jabatan`,
  `dokumen_kepegawaian`, `penilaian_*`.
- `golongan` 1—N `pegawai`, `penetapan_pak`.
- `jenjang_jabatan` 1—N `pegawai`, `formasi_jabatan`, `kebutuhan_pegawai_detail`.
- `formasi_jabatan` 1—N `kebutuhan_pegawai`, `penugasan_jabatan`;
  `kebutuhan_pegawai` 1—N `kebutuhan_pegawai_detail`.

## New enums

`JenisKelamin` · `StatusKepegawaian` · `KategoriJenjang` · `StatusPengisian` ·
`JenisSatker` · `ModulPoin`.

## Tim Kerja (sumbu kedua penempatan)

Definisi org-wide + katalog jabatan penugasan — lihat ADR
`decisions/2026-09-03-tim-seragam-jabatan-penugasan.md` (mengamandemen
`decisions/2026-08-24-tim-kerja-sumbu-kedua.md`) dan spec
`superpowers/specs/2026-08-30-tim-seragam-jabatan-penugasan-design.md`.

- **`fungsi_tim`** — kategori teknis lintas satker (SOSIAL, PRODUKSI, NERWILIS,
  IPDS, HUMAS, dst). Referensi yang di-seed, dikelola admin. Unique pada `kode`
  (partial index, hanya `deleted_at IS NULL`). `fungsi_tim_id` di `tim_kerja`
  nullable dan immutable setelah create.
- **`jabatan_penugasan`** — katalog slot (Ketua, Anggota, Garda, PPK, …). Bukan
  enum; admin menambah tanpa migrasi. Unique pada `kode` (partial index, hanya
  `deleted_at IS NULL`). Kode immutable setelah create.
- **`tim_kerja`** — definisi **org-wide**, bukan instance per unit. Tidak ada
  `unit_kerja_id`. `berlaku_pada_jenis_satker` (`JenisSatker[]`, ≥1) membatasi
  tampilan dan pengisian. Masa aktif `tgl_mulai`/`tgl_selesai` opsional.
  `kode_eksternal` unik bila diisi — kunci KIPAPP disiapkan sejak awal.
- **`tim_jabatan_penugasan`** — M2M slot: definisi tim memakai subset katalog.
  Create tim wajib ≥1 slot. Cabut slot ditolak bila masih ada keanggotaan aktif.
- **`keanggotaan_tim`** — baris berperiode per (pegawai, definisi, satker).
  `unit_kerja_id` = satker tempat slot diisi (`jenis_satker` not null, ∈
  cakupan). `jabatan_penugasan_id` wajib ∈ slot tim. Semua keanggotaan setara
  — tidak ada PRIMARY/SECONDARY/`PeranTim`. `sumber` MANUAL/PENGAJUAN/KIPAPP
  (hook modul lanjutan). **Tanpa `deleted_at`**: append-only, id tidak dipakai
  ulang — siap jadi sumber outbox sync tanpa backfill.

Partial unique index PostgreSQL (bukan `@unique` Prisma) menjaga hanya baris
aktif: `keanggotaan_tim_aktif_per_pegawai_tim_satker` pada
`(tim_kerja_id, unit_kerja_id, pegawai_id) WHERE tgl_selesai IS NULL`. Tidak
ada unique ketua/PRIMARY. Banyak Ketua/PPK di satu satker diizinkan. CHECK
`tgl_selesai IS NULL OR tgl_selesai >= tgl_mulai`. Overlap antar baris historis
dicegah di use case, bukan index.

Kolom teks `pegawai.jabatan_penugasan` **tetap** di schema dan Sync API fase 1
(string). Form pegawai tidak mengeditnya. Drop kolom = fase 2.
