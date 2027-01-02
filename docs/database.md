# Menara database

<a id="basis-data-menara"></a>

## Overview

Menara uses PostgreSQL 16 in Compose and CI. Prisma and its PostgreSQL adapter are both at version 7.10.1. `prisma/schema.prisma` is the schema source of truth, `prisma.config.ts` configures Prisma, and `src/generated/prisma` contains the generated client. This guide maps the current schema and explains historical terms such as `skp_tahunan`, manual `existing`, and `kepalaSatker` where they explain migrations.

## Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ UserRole : has_roles
  Pegawai o|--o| User : account
  UnitKerja ||--o{ Pegawai : work_unit
  UnitKerja o|--o{ UnitKerja : parent
  Jabatan ||--o{ JabatanAlias : spellings
  Jabatan ||--o{ FormasiJabatan : canonical
  UnitKerja ||--o{ FormasiJabatan : seats
  FormasiJabatan ||--o{ KebutuhanPegawai : yearly_demand
  KebutuhanPegawai ||--o{ KebutuhanPegawaiDetail : levels
  FormasiJabatan ||--o{ PenugasanJabatan : occupancy
  Pegawai ||--o{ PenugasanJabatan : assignments
  Pegawai ||--o| ProfilPengembangan : scoring_inputs
  Pegawai ||--o{ PenetapanPak : anchor
  Pegawai ||--o{ AkBulanan : credits
  Pegawai ||--o{ UsulanKenaikanPangkat : proposals
  Pegawai ||--o{ Tiket : owner
  UnitKerja ||--o{ Tiket : satker
  Tiket ||--o{ TiketEntri : thread
  Tiket ||--o{ TiketBacaan : read_state
  Tiket |o--o{ Tiket : source
  UnitKerja ||--o{ PetugasLayanan : satker
  Pegawai ||--o{ PetugasLayanan : officer
  Pegawai o|--o{ KinaraTimKeanggotaan : read_copy
  UnitKerja o|--o{ KinaraTimKeanggotaan : read_copy
```

The diagram shows the main relationships. Read the schema for the full set of foreign keys, deletion behavior and nullability.

## Tables

### `users` — `User`

Login account with an active role, legacy role, employee link, active status and soft deletion.

Primary key and unique fields: `id         String    @id @default(uuid())`; `email      String    @unique(where: { deletedAt: null })`; `pegawaiId  String?   @unique(where: { deletedAt: null }) @map("pegawai_id")`.


### `user_roles` — `UserRole`

Roles assigned to an account. Each user/role pair is unique and independent of `activeRole`.

Primary key and unique fields: `id        String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([userId, role])`.

### `unit_kerja` — `UnitKerja`

Tree of six satker with region, official head position and assigned head (`kepalaId`).

Primary key and unique fields: `id              String       @id @default(uuid())`; `kodeBps         String?      @unique(where: { deletedAt: null }) @map("kode_bps")`.

Explicit constraints and indexes: `@@unique([code], where: { deletedAt: null })`; `@@unique([kodeOrg, wilayah], where: { deletedAt: null }, map: "unit_kerja_kode_org_wilayah_aktif_key")`; `@@index([jabatanKepalaId])`.

### `golongan` — `Golongan`

Reference grades for PNS and PPPK. Credit thresholds apply to PNS grades. PPPK rows can leave them empty.

Primary key and unique fields: `id            String        @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([jenis, kode])`.

### `jabatan` — `Jabatan`

Canonical positions with family, type, level, leadership flag (`pimpinanUnit`) and successor (`digantikanOleh`).

Primary key and unique fields: `id               String       @id @default(uuid())`; `nama             String       @unique`.

Explicit constraints and indexes: `@@index([jenisJabatan])`; `@@index([rumpun])`; `@@index([digantikanOlehId])`.

### `jabatan_alias` — `JabatanAlias`

Normalized alternate spelling of a single official position. Changes to official nomenclature use a successor link.

Primary key and unique fields: `id        String   @id @default(uuid())`; `alias     String   @unique`.

Explicit constraints and indexes: `@@index([jabatanId])`.

### `jenjang_jabatan` — `JenjangJabatan`

Skill and expertise levels and the annual coefficients shared by ABK and PAK.

Primary key and unique fields: `id               String          @id @default(uuid())`; `nama             String          @unique // "Ahli Madya", "Terampil"`.


### `predikat_skp` — `PredikatSkp`

Performance rating values and multipliers.

Primary key and unique fields: `id        String   @id @default(uuid())`; `nama      String   @unique // "Sangat Baik" … "Sangat Kurang"`.


### `ak_fungsional` — `AkFungsional`

Thresholds and credit values by category, level and grade.

Primary key and unique fields: `id             String   @id @default(uuid())`; `gabungan       String   @unique // "Pemula II/a"`.


### `parameter_poin` — `ParameterPoin`

Criteria, ranges and weights for `MUTASI` and `TBIB` scores. The regulatory status is recorded as **tidak diatur**.

Primary key and unique fields: `id        String    @id @default(uuid())`.


### `pegawai` — `Pegawai`

Employee identity, contact details, satker, supervisor, position, grade, education and effective dates. `kinaraUserId` and `jabatanId` are nullable. Treat personal information as sensitive.

Primary key and unique fields: `id                 String             @id @default(uuid())`; `kinaraUserId       String?            @unique(where: { deletedAt: null }) @map("kinara_user_id")`; `nip                String             @unique(where: { deletedAt: null })`; `nipBps             String?            @unique(where: { deletedAt: null }) @map("nip_bps")`; `email              String             @unique(where: { deletedAt: null })`; `username           String?            @unique(where: { deletedAt: null })`.

Explicit constraints and indexes: `@@index([unitKerjaId])`; `@@index([status])`; `@@index([jenisJabatan])`; `@@index([jabatanId])`.

### `profil_pengembangan` — `ProfilPengembangan`

Family, experience, roles and study-assignment inputs for scoring. One profile per employee.

Primary key and unique fields: `id                 String   @id @default(uuid())`; `pegawaiId          String   @unique @map("pegawai_id")`.


### `riwayat_jabatan` — `RiwayatJabatan`

Employee position, unit and grade history over a date range. The model has no `deletedAt` field.

Primary key and unique fields: `id          String    @id @default(uuid())`.


### `dokumen_kepegawaian` — `DokumenKepegawaian`

Employee file metadata includes type, URL, size, MIME type and uploader. Records support soft deletion.

Primary key and unique fields: `id           String       @id @default(uuid())`.


### `formasi_jabatan` — `FormasiJabatan`

ABK seat under a satker. `jabatanId` is required and the position relation supplies the name, type and level.

Primary key and unique fields: `id        String    @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([satkerId, jabatanId], where: { deletedAt: null }, map: "formasi_jabatan_aktif_satker_jabatan_key")`; `@@index([satkerId])`; `@@index([jabatanId])`.

### `kebutuhan_pegawai` — `KebutuhanPegawai`

Annual demand for a seat, unique by seat and year. The manually entered `existing` field was retired.

Primary key and unique fields: `id               String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([formasiJabatanId, tahun])`.

### `kebutuhan_pegawai_detail` — `KebutuhanPegawaiDetail`

Demand broken down by level. The sum cannot exceed the parent demand.

Primary key and unique fields: `id                 String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([kebutuhanPegawaiId, jenjangJabatanId])`.

### `penugasan_jabatan` — `PenugasanJabatan`

Employee seat assignment over a date range with status `DEFINITIF`, `PENUGASAN` or `PLT`.

Primary key and unique fields: `id               String          @id @default(uuid())`.

Explicit constraints and indexes: `@@index([pegawaiId])`; `@@index([formasiJabatanId])`.

### `rencana_penugasan` — `RencanaPenugasan`

Multi-year plans for promotion, transfer and retirement. The plan, its realization and its locking period are distinct.

Primary key and unique fields: `id                   String       @id @default(uuid())`.

Explicit constraints and indexes: `@@index([tahun])`; `@@index([formasiJabatanId])`; `@@index([pegawaiId])`; `@@index([periodeId])`.

### `periode_perencanaan` — `PeriodePerencanaan`

Sequenced planning period that can be locked. The target year is independent.

Primary key and unique fields: `id               String    @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([tahun, semester])`; `@@index([finalisasiPada])`.

### `penetapan_pak` — `PenetapanPak`

Conventional or integrated credit anchor by employee, grade and date.

Primary key and unique fields: `id                           String           @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([importBatchId, sourceSheet, sourceRow], map: "penetapan_pak_import_source_key")`; `@@index([pegawaiId])`; `@@index([pegawaiId, periodeAkhir])`; `@@index([jenjangJabatanId])`; `@@index([akFungsionalId])`; `@@index([importBatchId])`.

### `pak_import_batch` — `PakImportBatch`

Workbook import by SHA-256 with a status and masked report. A batch in `APPLIED` is idempotent.

Primary key and unique fields: `id           String    @id @default(uuid())`; `fileSha256   String    @unique @map("file_sha256")`.

Explicit constraints and indexes: `@@index([status, createdAt])`.

### `ak_bulanan` — `AkBulanan`

Monthly credit by employee, year, month and source. This table replaced `skp_tahunan`.

Primary key and unique fields: `id            String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([pegawaiId, tahun, bulan])`; `@@index([pegawaiId])`.

### `skenario_proyeksi` — `SkenarioProyeksi`

Simulates performance ratings and credit without overwriting historical anchors.

Primary key and unique fields: `id               String        @id @default(uuid())`.

Explicit constraints and indexes: `@@index([pegawaiId])`.

### `detail_skenario_proyeksi` — `DetailSkenarioProyeksi`

Monthly details within a projection scenario.

Primary key and unique fields: `id            String  @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([skenarioId, tahun, bulan])`.

### `periode_kenaikan_pangkat` — `PeriodeKenaikanPangkat`

Promotion proposal period, deadline and status.

Primary key and unique fields: `id             String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([tahun, tanggalEfektif])`; `@@index([tanggalEfektif])`.

### `usulan_kenaikan_pangkat` — `UsulanKenaikanPangkat`

Employee promotion proposal for a period with target grade, status, documents and competency assessment.

Primary key and unique fields: `id                            String              @id @default(uuid())`.

Explicit constraints and indexes: `@@index([pegawaiId])`; `@@index([statusUsulan])`.

### `usulan_status_history` — `UsulanStatusHistory`

Proposal status transitions and the actor responsible for each.

Primary key and unique fields: `id         String       @id @default(uuid())`.

Explicit constraints and indexes: `@@index([usulanId, occurredAt])`.

### `penilaian_mutasi` — `PenilaianMutasi`

Stores the total transfer score by employee and period. Details are calculated.

Primary key and unique fields: `id              String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([pegawaiId, periode])`.

### `penilaian_tugas_belajar` — `PenilaianTugasBelajar`

Stores the total study-assignment score by employee and period. Details are calculated.

Primary key and unique fields: `id            String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([pegawaiId, periode])`.

### `audit_log` — `AuditLog`

Records the action, entity, actor and metadata for audited changes.

Primary key and unique fields: `id         String      @id @default(uuid())`.

Explicit constraints and indexes: `@@index([entity, entityId])`.

### `pegawai_change_log` — `PegawaiChangeLog`

Outbox with a monotonic cursor and a full employee snapshot or tombstone.

Primary key and unique fields: `id         BigInt       @id @default(autoincrement())`.

Explicit constraints and indexes: `@@index([pegawaiId])`.

### `api_clients` — `ApiClient`

Consumer identity, API key hash, scope, revocation and `lastUsedAt`. Only the hash is stored.

Primary key and unique fields: `id          String    @id @default(uuid())`; `name        String    @unique // mis. "suaraku", "kinara", "capaian-kinerja"`; `keyHash     String    @unique @map("key_hash") // SHA-256 hex dari API key`.

Explicit constraints and indexes: `@@index([revokedAt])`.

### `rekomendasi_kepala` — `RekomendasiKepala`

Employee recommendations by period and proposer. Authorization checks the actor and object scopes together.

Primary key and unique fields: `id         String    @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([pegawaiId, periode, modul, pengusulId])`; `@@index([periode, modul])`.

### `tiket` — `Tiket`

Employee services ticket in `KONSULTASI` (R1) or `PERMINTAAN` (R2). Request types are `PERUBAHAN_DATA`, `SALINAN_SK`, `PERMINTAAN_SK` and `SURAT_TUGAS`. Only `PERUBAHAN_DATA` has a `kategori_perubahan_data`. The optional `asal_tiket_id` links a request to its source consultation with a self-referencing `RESTRICT` foreign key. The satker, route (`SATKER` or `PROVINSI`) and `dikecualikan_pegawai_ids` snapshot (`text[]`) are fixed at creation. Queueing and notifications use `menunggu_petugas_sejak`, `aktivitas_pemilik_terakhir` and `aktivitas_petugas_terakhir`. Tickets have no `User` relation, soft-delete field or code column. See [ADR 0016](adr/0016-layanan-tiket.md).

Primary key and unique fields: `id                       String      @id @default(uuid())`.

Explicit constraints and indexes: `@@index([pemilikPegawaiId, status])`; `@@index([satkerId, jalur, status, menungguPetugasSejak])`; `@@index([asalTiketId])`; CHECK `tiket_ditutup_sesuai_status`: `(status::text IN ('TERBUKA','DIPROSES')) = (ditutup_pada IS NULL)` (migration `layanan_diproses_check`). CHECK R2 (migration `layanan_r2_permintaan`): `tiket_jenis_sesuai_laci` (type set exactly when the category is `PERMINTAAN`), `tiket_kategori_sesuai_jenis` (data change category set exactly when the type is `PERUBAHAN_DATA`), `tiket_status_sesuai_laci` (consultation permits `TERBUKA` or `SELESAI`. Request permits `TERBUKA`/`DIPROSES`/`DIKABULKAN`/`DITOLAK`/`DITERUSKAN`/`DIBATALKAN`), `tiket_diteruskan_hanya_perubahan_data`, `tiket_asal_hanya_permintaan`.

For Surat Tugas, `surat_tugas` is 1:1 with `tiket` (`onDelete: Restrict`). It stores requester input and the `menimbang` and `mengingat` text copied at creation. `surat_tugas_penerima` records ordered recipients, unique on `(tiket_id, urutan)`, with copies of name, NIP or SOBAT ID, grade and position. A requester edit replaces all recipient rows. The use case enforces unique employees and SOBAT IDs per ticket. The place of issuance comes from `unit_kerja.kota_penetapan`. The same `surat_tugas` row stores the officer fields `nomor`, `tanggal_surat`, `penandatangan_pegawai_id` (null uses the ticket satker head, FK `Restrict`), `penandatangan_sebutan` (`Plh.` or `Plt.`), `penandatangan_nama` and `siap_ttd_pada`. A set `siap_ttd_pada` means "Siap ditandatangani". Locking refreshes employee recipient rows from `pegawai` and freezes the signer name. Unlocking clears the frozen values and keeps the recipient rows. Editing, locking and unlocking each run in a transaction that first locks the ticket row in `DIPROSES` and then guards `siap_ttd_pada` on the letter row. The DOCX is generated on demand.

### `tiket_entri` — `TiketEntri`

Append-only ticket thread with entry types `PESAN` (text, nullable with an attachment) and `PERUBAHAN_STATUS` (previous and new status). `urutan` (`BIGSERIAL`) determines thread order even when millisecond-precision `created_at` timestamps tie. PostgreSQL allocates the sequence at `INSERT`. Commit order agrees with thread order because each write takes the same ticket row lock through `tulisPadaTiketTerbuka`. New thread writers must take that lock as well.

Primary key and unique fields: `id                String          @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([id, tiketId])` (FK target for `tiket_lampiran`, R4); `@@index([tiketId, urutan])`; CHECK `tiket_entri_bentuk` (relaxed by migration `layanan_r4_lampiran`): `(jenis::text = 'PESAN' AND status_baru IS NULL) OR (jenis::text = 'PERUBAHAN_STATUS' AND status_baru IS NOT NULL)`. The use case requires text or an attachment.

### `tiket_lampiran` — `TiketLampiran`

Append-only ticket message attachment (R4). File bytes live in `isi` (`bytea`) alongside metadata in a separate table from thread entries. List and detail queries use `SELECT_LAMPIRAN_META`. Only `ambilLampiran` reads the bytes. The redundant `tiket_id` lets downloads check authorization without a join. A composite foreign key from `(entri_id, tiket_id)` to `tiket_entri (id, tiket_id)` keeps both ticket references consistent. `nama_tampil` is normalized to NFKC, stripped of paths and control characters, and capped at 120 characters. See [ADR 0015](adr/0015-lampiran-tiket-bytea.md).

Primary key and unique fields: `id         String   @id @default(uuid())`.

Explicit constraints and indexes: `@@unique([entriId, urutan])` (`urutan` is the zero-based upload position. `created_at` can tie within one transaction.), CHECK `tiket_lampiran_urutan`: `urutan BETWEEN 0 AND 2`; `@@index([tiketId])`; CHECK `tiket_lampiran_ukuran`: `ukuran BETWEEN 1 AND 5242880 AND octet_length(isi) = ukuran`; CHECK `tiket_lampiran_mime_type`: `mime_type IN ('application/pdf', 'image/jpeg', 'image/png', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')` (`mime_type` grew from `VARCHAR(40)` to `VARCHAR(100)` for DOCX in the 2026-12-10 amendment to ADR 0015).

### `pesan_wa_tiket` — `PesanWaTiket`

Send queue for WhatsApp messages to the ticket owner. `PrismaTiketStore` inserts the row in the ticket transaction, only when `new-reminder` is configured. `status_tiket` is the new ticket status, or null for an officer reply. `status` moves from `MENUNGGU` to `DITERIMA`, then `TERKIRIM`, `GAGAL` or `KEDALUWARSA`. `DIGANTI` marks a message that was not sent because a newer one exists for the same ticket. `alasan` holds an error code, never free text. The table stores no message text or phone number.

Primary key and unique fields: `id String @id`; `notifikasi_id` unique, the ID in `new-reminder` that matches callbacks.

Explicit constraints and indexes: `@@index([status, cobaLagiPada])`; `@@index([tiketId])`; FK `tiket_id` RESTRICT.

### `tiket_bacaan` — `TiketBacaan`

Last read time per employee and ticket. The notification count compares it with ticket activity. `POST .../dibaca` and entry writers update it.

Primary key and unique fields: `@@id([tiketId, pegawaiId])`.

Explicit constraints and indexes: `@@index([pegawaiId])`.

### Cross-module concepts

<a id="konsep-lintas-modul"></a>

Numeric and regulatory references are stored in tables. Each year adds rows. Workbook employee and position names resolve to foreign keys. An unknown position blocks the import until resolved.

The employee record contains roster facts and Menara-owned fields. Nullable `kinaraUserId` keeps the two applications independent. Official position and ABK seat can legitimately differ. Placement must use structured fields. Raw grade text helps handle source variation, and the grade type lets promotion logic select PNS grades.

Historical reference workbooks include Proyeksi PAK.xlsx (Golongan, Jafung, Nilai SKP, AK_Fungsional), Database Pegawai…Revisi.xlsx (Keterangan Mutasi/TBIB), and ABK Kepka 182 per satker. SIMPEG is the authoritative roster.

Work unit and ABK seat are independent. `pegawai.unitKerjaId` is the single organization address. Kinara owns team records (ADR 0018). A plan has a planning period and a separate target year. Finalizing the period freezes edits. Actual staffing and the staffing gap are calculated.

Monthly PAK projection is calculated from the anchor and credit values. `AkBulanan` records actual credits. Transfer and study-assignment scores use `profil_pengembangan`, service time and `parameter_poin`. The total is stored and the breakdown is calculated. Legacy assignment text remains in schema and phase-one sync. Forms leave it untouched.

### `petugas_layanan` — `PetugasLayanan`

Assigns an employee as a satker ticket officer (ADR 0018, #76). Only an assignment effective today in WITA grants access to that satker’s tickets. `tanggal_selesai` is exclusive and optional. ADMIN and SUPER_ADMIN manage this table through `/api/v1/petugas-layanan`. A fresh deployment has an empty table and the ticket gate stays closed until officers are assigned. See [operations](operations.md#assign-service-officers-after-deployment).

Primary key and unique fields: `id String @id @default(uuid())`.

Explicit constraints and indexes: `@@index([satkerId])`; `@@index([pegawaiId])`; FKs `satker_id` and `pegawai_id` RESTRICT, `ditetapkan_oleh_id` SET NULL.

### `kinara_tim_keanggotaan` — `KinaraTimKeanggotaan`

Read copy of Kinara team memberships (ADR 0018). Only the sync service, through `PrismaKinaraTimSyncStore`, writes these rows. `tests/kinara-tim-penjaga.test.ts` enforces that boundary. `PrismaRiwayatTimQuery` reads team history for employee profiles and `/saya`. `pegawai_id` is nullable until matched by NIP or `menaraPegawaiId`. `unit_kerja_id` comes from Kinara's `menaraUnitKerjaId` and is null when the unit is not mapped. `dihapus_di_sumber` marks a membership or team deleted in Kinara. Those rows are hidden and retained by changes sync. The snapshot sweep uses `putaran_sinkron`. `kipapp_tim_id`, `status_diubah_pada`, `diperbarui_di_sumber`, `periode_mulai` and `periode_selesai` are null on rows synced before these columns existed, until a full snapshot. See [Kinara contract gaps](operations.md#kinara-contract-gaps).

Primary key and unique fields: `id String @id` (membership ID in Kinara).

Explicit constraints and indexes: `@@index([pegawaiId])`; `@@index([nip])`; `@@index([kinaraPegawaiId])`; `@@index([unitKerjaId])`; FKs `pegawai_id` and `unit_kerja_id` SET NULL.

### `kinara_tim_sync_state` — `KinaraTimSyncState`

Single sync state row with ID `tim-keanggotaan`. It stores the cursor and cursor type (`SNAPSHOT` or `CHANGES`, which use different formats), status, lease (`lease_expires_at`), `fencing_token`, latest success and failure times and messages, and the summary. Failure messages omit payloads and API keys.

Primary key and unique fields: `id String @id`.

## Enums

Application roles in `AppRole` are `SUPER_ADMIN`, `ADMIN`, `KEPALA` and `PEGAWAI`. `AdminRole` and `OrganizationRole` serve legacy compatibility. `StatusPegawai` has `AKTIF`, `CUTI`, `PENSIUN`, `PINDAH` and `NON_AKTIF`. `JenisSatker` has `PROVINSI`, `KABUPATEN` and `KOTA`. `JenisGolongan` has PNS and PPPK. `StatusPengisian` has `DEFINITIF`, `PENUGASAN` and `PLT`. The ticket models above cover `LaciTiket`, `StatusTiket`, `JenisPermintaan`, `JalurTiket` and `JenisEntriTiket`. Open ticket states `TERBUKA` and `DIPROSES` form `STATUS_AKTIF`. `KategoriPerubahanData` has `PRESENSI` and `DATA_KEPEGAWAIAN`. Ticket CHECK constraints cast enums to `text` to avoid referencing values added in the same transaction. See the schema for exact values, including PAK and promotion proposal enums.

## Indexing strategy

The schema and SQL define primary keys and uniqueness. PostgreSQL foreign keys do not create indexes automatically. Use `@@index` and migration indexes to support filters and relations. Active-row uniqueness depends on a partial index where specified.

SQL enforces one active ABK seat per satker and position. Date-range CHECK constraints enforce an end date at or after the start date. The outbox cursor supports keyset pagination. Review migration SQL when changing a query or constraint.

## Migrations

The chronological migration history is in [`prisma/migrations/`](../prisma/migrations/).

```bash
bun run db:migrate
bun run db:generate
bunx prisma migrate deploy
```

Use `migrate dev` to create local changes and `migrate deploy` to apply reviewed migrations. Reserve `db:push` for local experiments. Docker startup runs `migrate deploy`. Review backfill SQL, CHECK constraints, partial indexes and `NOT VALID` constraints. Check the deployed database for actual validation status.

## Seeding

`bun run db:seed` bootstraps reference data. New production databases start without example employees, seats or ABK demand. Import the employee roster and ABK through UI preview and apply. Imported zero demand and absent ABK data are distinct. Production seeding needs `SEED_ADMIN_PASSWORD`. The image bundles `seed.mjs` and excludes the old roster CLI and private files. Preserve existing installation data and privately archive mappings and conflicts before retiring the final source archive. Review the catalog backfill plan before applying it. See [development](development.md) and the [private transition for ABK sources](operations.md#private-transition-for-abk-sources).

## Data access rules

- Filter models with `deletedAt: null` and use soft deletion. Protect history even in tables without this field. Ending a record’s effective period retains the row.
- Verify actor, `activeRole` and object scope. An empty KEPALA scope (`[]`) grants access to zero scoped objects.
- Write `PegawaiChangeLog` and employee mutations in one transaction under the advisory lock. Consumers commit before advancing the cursor and retain tombstones.
- Write PAK anchors, audit and batch state atomically. Apply ABK seats, demand, details and assignments in one transaction. Applied SHA-256 batches are idempotent. Mask NIP and PII in previews and reports.
- Only `PrismaKinaraTimSyncStore` writes `kinara_tim_keanggotaan` and `kinara_tim_sync_state`. `tests/kinara-tim-penjaga.test.ts` fails if another writer appears under `src/`.
- Only `TetapkanKepalaUnit` writes `kepalaId`. It checks active status, unit and official position, then records an audit entry.
- Parameterize Prisma and SQL queries, select the minimum fields clients need and use the generated client that matches the schema.
- Run mutation integration tests only on a local database at `localhost` or `127.0.0.1` named `menara_<slug>_test`. See [testing](testing.md).

## Migration notes

`ak_bulanan` replaced `skp_tahunan`, and manual `existing` was retired. The position catalog moved seat name, type and level to the position relation. `UnitKerja.jabatanKepalaId` replaced `kepalaSatker` for head eligibility, with `pimpinanUnit` marking leadership positions. Migration `20261128020000_hapus_modul_tim` irreversibly drops five legacy team tables and the membership source enum with no data migration. `pegawai.jabatan_penugasan` remains. See [employee and position foundations](fondasi-kepegawaian.md) for upcoming roster changes and the [ADRs](adr/) for decision history.
