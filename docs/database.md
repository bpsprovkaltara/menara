# Database

## Overview

PostgreSQL database managed via Prisma ORM v7 with the `@prisma/adapter-pg` driver adapter. Schema defined in `prisma/schema.prisma`, Prisma client output to `src/generated/prisma/`.

> **Current data model:** the domain schema has been expanded (Phase 1) to ~17
> tables covering the Profil SDM, Workforce Planning (ABK), Credit-Point
> Projection (PAK), and Transfer & Study Leave. Rinciannya di bagian
> **Model data domain (fase 1)** di bawah — rencana bertahap tertangkap di
> ADR `0006`–`0013` dan [docs/modules/](./modules/). ERD di bawah hanya
> mencakup **skema scaffold awal**.

## Entity relationship diagram

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email UK
        varchar password
        varchar name
        enum role "SUPER_ADMIN | HR_ADMIN | HR_VIEWER"
        boolean is_active
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at "nullable"
    }

    unit_kerja {
        uuid id PK
        varchar code
        varchar name
        int level
        uuid parent_id FK "nullable, self-ref"
        uuid kepala_id FK "nullable → pegawai"
        float sort_order
        uuid created_by_id FK "nullable → users"
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at "nullable"
    }

    pegawai {
        uuid id PK
        uuid kinara_user_id UK
        uuid unit_kerja_id FK
        uuid atasan_id FK "nullable, self-ref"
        varchar nip UK
        varchar nip_bps UK "nullable"
        varchar nama_lengkap
        varchar email UK
        varchar nomor_hp "nullable"
        varchar jabatan
        enum jenis_jabatan "JPT | ADMINISTRATOR | PENGAWAS | PELAKSANA | FUNGSIONAL"
        varchar golongan
        varchar eselon "nullable"
        enum role "PPK | ADMIN_HR | ATASAN | PEGAWAI | AUDITOR"
        enum status "AKTIF | CUTI | PENSIUN | PINDAH | NON_AKTIF"
        date tanggal_masuk
        varchar foto "nullable"
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at "nullable"
    }

    riwayat_jabatan {
        uuid id PK
        uuid pegawai_id FK
        uuid unit_kerja_id FK
        varchar jabatan
        varchar golongan "nullable"
        date tgl_mulai
        date tgl_selesai "nullable"
        varchar keterangan "nullable"
        timestamp created_at
        timestamp updated_at
    }

    dokumen_kepegawaian {
        uuid id PK
        uuid pegawai_id FK
        uuid uploaded_by_id FK "nullable → users"
        enum jenis "SK_PENGANGKATAN | SK_MUTASI | SK_PENSIUN | IJAZAH | SERTIFIKAT | KONTRAK | LAINNYA"
        varchar nama
        varchar file_url
        int file_size "nullable"
        varchar mime_type "nullable"
        varchar keterangan "nullable"
        timestamp uploaded_at
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at "nullable"
    }

    users ||--o{ unit_kerja : "created"
    users ||--o{ dokumen_kepegawaian : "uploaded"
    unit_kerja ||--o| unit_kerja : "parent"
    unit_kerja ||--o{ pegawai : "belongs to"
    unit_kerja ||--o{ riwayat_jabatan : "assigned to"
    pegawai ||--o| unit_kerja : "heads"
    pegawai ||--o| pegawai : "reports to"
    pegawai ||--o{ riwayat_jabatan : "has history"
    pegawai ||--o{ dokumen_kepegawaian : "has documents"
```

## Tables

### `users`

Admin accounts for the Menara dashboard. Not employee records — those are in `pegawai`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK, default `uuid()` | |
| `email` | varchar | unique | Login identifier |
| `password` | varchar | | bcrypt hash (12 rounds) |
| `name` | varchar | | Display name |
| `role` | enum `AdminRole` | default `HR_VIEWER` | `SUPER_ADMIN`, `HR_ADMIN`, `HR_VIEWER` |
| `is_active` | boolean | default `true` | Disabled accounts cannot log in |
| `created_at` | timestamp | default `now()` | |
| `updated_at` | timestamp | auto-update | |
| `deleted_at` | timestamp | nullable | Soft delete marker |

### `unit_kerja`

Organizational unit hierarchy. Self-referential tree via `parent_id`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `code` | varchar | unique with `deleted_at` | e.g., `BPS-PUSAT`, `BPS-SDM` |
| `name` | varchar | | Full unit name |
| `level` | int | default 1 | Hierarchy depth (1 = root) |
| `parent_id` | uuid | FK → `unit_kerja.id`, nullable | |
| `kepala_id` | uuid | FK → `pegawai.id`, nullable | Unit head — penentu scope data role KEPALA. Ditulis hanya lewat `PUT /api/v1/unit-kerja/:id/kepala`; PATCH generik menolaknya |
| `sort_order` | float | default 65535 | Display ordering |
| `created_by_id` | uuid | FK → `users.id`, nullable | |
| `created_at` | timestamp | | |
| `updated_at` | timestamp | | |
| `deleted_at` | timestamp | nullable | |

**Unique constraint**: `@@unique([code, deletedAt])` — allows reuse of codes after soft deletion.

### `pegawai`

Employee records. Linked to Kinara user accounts via `kinara_user_id`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `kinara_user_id` | uuid | unique | Links to Kinara user |
| `unit_kerja_id` | uuid | FK → `unit_kerja.id` | Current assignment |
| `atasan_id` | uuid | FK → `pegawai.id`, nullable | Self-ref supervisor |
| `nip` | varchar | unique | National employee ID |
| `nip_bps` | varchar | unique, nullable | BPS-specific ID |
| `nama_lengkap` | varchar | | Full name with titles |
| `email` | varchar | unique | Work email |
| `nomor_hp` | varchar | nullable | Phone number |
| `jabatan` | varchar | | Current position title |
| `jenis_jabatan` | enum | | Position category |
| `golongan` | varchar | | Civil service grade (e.g., `IV/b`) |
| `eselon` | varchar | nullable | Echelon level |
| `role` | enum | default `PEGAWAI` | Organization role |
| `status` | enum | default `AKTIF` | Employment status |
| `tanggal_masuk` | date | | Start date |
| `foto` | varchar | nullable | Profile photo URL |
| `created_at` | timestamp | | |
| `updated_at` | timestamp | | |
| `deleted_at` | timestamp | nullable | |

### `riwayat_jabatan`

Position history — tracks every role change for audit trail.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `pegawai_id` | uuid | FK → `pegawai.id`, cascade delete | |
| `unit_kerja_id` | uuid | FK → `unit_kerja.id` | |
| `jabatan` | varchar | | Position title at that time |
| `golongan` | varchar | nullable | Grade at that time |
| `tgl_mulai` | date | | Start date |
| `tgl_selesai` | date | nullable | End date (null = current) |
| `keterangan` | varchar | nullable | Notes |
| `created_at` | timestamp | | |
| `updated_at` | timestamp | | |

**Note**: no `deleted_at` — position history records are hard-deleted.

### `dokumen_kepegawaian`

Personnel documents attached to employees.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `pegawai_id` | uuid | FK → `pegawai.id`, cascade delete | |
| `uploaded_by_id` | uuid | FK → `users.id`, nullable | Admin who uploaded |
| `jenis` | enum | | Document category |
| `nama` | varchar | | Display name |
| `file_url` | varchar | | Storage location |
| `file_size` | int | nullable | Bytes |
| `mime_type` | varchar | nullable | e.g., `application/pdf` |
| `keterangan` | varchar | nullable | |
| `uploaded_at` | timestamp | default `now()` | |
| `created_at` | timestamp | | |
| `updated_at` | timestamp | | |
| `deleted_at` | timestamp | nullable | |

## Enums

| Enum | Values |
|---|---|
| `AdminRole` | `SUPER_ADMIN`, `HR_ADMIN`, `HR_VIEWER` |
| `OrganizationRole` | `PPK`, `ADMIN_HR`, `ATASAN`, `PEGAWAI`, `AUDITOR` |
| `JenisJabatan` | `JPT`, `ADMINISTRATOR`, `PENGAWAS`, `PELAKSANA`, `FUNGSIONAL` |
| `StatusPegawai` | `AKTIF`, `CUTI`, `PENSIUN`, `PINDAH`, `NON_AKTIF` |
| `JenisDokumen` | `SK_PENGANGKATAN`, `SK_MUTASI`, `SK_PENSIUN`, `IJAZAH`, `SERTIFIKAT`, `KONTRAK`, `LAINNYA` |

## Indexing strategy

Prisma auto-creates indexes for:
- All `@id` primary keys
- All `@unique` fields (`email`, `nip`, `nip_bps`, `kinara_user_id`)
- All `@relation` foreign keys

> [!TODO] Need input from team: consider adding composite indexes for common query patterns — e.g., `pegawai(unit_kerja_id, status, deleted_at)` for filtered employee lists.

## Migrations

```bash
# Create a new migration
npm run db:migrate

# Push schema without migration (dev only)
npm run db:push

# Open Prisma Studio
npm run db:studio
```

Migration files are stored in `prisma/migrations/` (not yet created — currently using `db:push`).

## Seeding

```bash
npm run db:seed
```

Creates:
- 1 admin user (`admin@menara.dev` / `Admin123!`)
- 2 organizational units (BPS Pusat → Biro SDM)
- 3 sample employees with hierarchy
- 1 position history record

---

# Model data domain (fase 1)

Esklampiran dari `data-model.md` (2026-09-15). **Sumber otoritatif tetap `prisma/schema.prisma`** — dokumen ini pendamping yang bisa dibaca manusia. Model ~17 tabel: 5 dari scaffold awal (`users`, `unit_kerja`, `pegawai`, `riwayat_jabatan`, `dokumen_kepegawaian` — dua di antaranya diperluas) plus 12 tabel baru, dikelompokkan jadi data referensi, master data, dan empat modul fitur.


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
