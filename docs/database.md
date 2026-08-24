# Database

## Overview

PostgreSQL database managed via Prisma ORM v7 with the `@prisma/adapter-pg` driver adapter. Schema defined in `prisma/schema.prisma`, Prisma client output to `src/generated/prisma/`.

> **Current data model:** the domain schema has been expanded (Phase 1) to ~17
> tables covering the Profil SDM, Workforce Planning (ABK), Credit-Point
> Projection (PAK), and Transfer & Study Leave modules. See
> [`data-model.md`](./data-model.md) for the full, up-to-date model and
> [`roadmap.md`](./roadmap.md) for the phased plan. The ERD below documents the
> **original scaffold schema** only.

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
| `formasi_kepala_id` | uuid | FK → `formasi_jabatan.id`, nullable, ON DELETE SET NULL | Formasi yang ditandai sebagai jabatan kepala satker. Menentukan siapa yang boleh diangkat jadi `kepala_id` |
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
