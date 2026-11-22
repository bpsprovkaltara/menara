# Menara Database

## Overview

PostgreSQL 17 in Compose, PostgreSQL 16 in CI; Prisma 7.8.0 with adapter-pg 7.8.0. The authoritative schema is `prisma/schema.prisma`, the config `prisma.config.ts`, the generated client `src/generated/prisma`. There are 39 Prisma models and 39 migration directories at the time of standardization; the counts are not a fixed promise. This document combines the old domain concepts with the active schema; old artifacts are archived, including the historical terms skp_tahunan/existing/kepalaSatker that are no longer active.

## Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ UserRole : has
  Pegawai o|--o| User : account
  UnitKerja ||--o{ Pegawai : address
  UnitKerja o|--o{ UnitKerja : parent
  Jabatan ||--o{ JabatanAlias : spelling
  Jabatan ||--o{ FormasiJabatan : canonical
  UnitKerja ||--o{ FormasiJabatan : seat
  FormasiJabatan ||--o{ KebutuhanPegawai : yearly
  KebutuhanPegawai ||--o{ KebutuhanPegawaiDetail : level
  FormasiJabatan ||--o{ PenugasanJabatan : filling
  Pegawai ||--o{ PenugasanJabatan : filler
  Pegawai ||--o| ProfilPengembangan : score_input
  Pegawai ||--o{ PenetapanPak : anchor
  Pegawai ||--o{ AkBulanan : ak
  Pegawai ||--o{ UsulanKenaikanPangkat : proposal
  FungsiTim o|--o{ TimKerja : fungsi
  TimKerja ||--o{ TimJabatanPenugasan : slot
  JabatanPenugasan ||--o{ TimJabatanPenugasan : catalog
  TimKerja ||--o{ KeanggotaanTim : history
  UnitKerja ||--o{ KeanggotaanTim : satker
  Pegawai ||--o{ KeanggotaanTim : member
  Pegawai ||--o{ Tiket : owner
  UnitKerja ||--o{ Tiket : satker
  Tiket ||--o{ TiketEntri : thread
  Tiket ||--o{ TiketBacaan : reads
  Tiket |o--o{ Tiket : origin
```

The ERD summarizes the main relations; all FKs, onDelete, and nullability must still be read in the schema, not assumed from the picture.

## Tables

### `users` — `User`

Login account, activeRole, legacyRole, the pegawai link, active status, and soft delete.

PK/unique fields: `id         String    @id @default(uuid())`; `email      String    @unique(where: { deletedAt: null })`; `pegawaiId  String?   @unique(where: { deletedAt: null }) @map("pegawai_id")`.


### `user_roles` — `UserRole`

The roles an account holds; the user/role pair is unique, separate from activeRole.

PK/unique fields: `id        String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([userId, role])`.

### `unit_kerja` — `UnitKerja`

A tree of six satkers, regions, the official head position, and the kepalaId assignment.

PK/unique fields: `id              String       @id @default(uuid())`; `kodeBps         String?      @unique(where: { deletedAt: null }) @map("kode_bps")`.

Explicit constraints/indexes: `@@unique([code], where: { deletedAt: null })`; `@@unique([kodeOrg, wilayah], where: { deletedAt: null }, map: "unit_kerja_kode_org_wilayah_aktif_key")`; `@@index([jabatanKepalaId])`.

### `golongan` — `Golongan`

PNS/PPPK rank reference; the PNS AK threshold is optional for PPPK.

PK/unique fields: `id            String        @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([jenis, kode])`.

### `jabatan` — `Jabatan`

Canonical position catalog, family, type, level, pimpinanUnit, digantikanOleh.

PK/unique fields: `id               String       @id @default(uuid())`; `nama             String       @unique`.

Explicit constraints/indexes: `@@index([jenisJabatan])`; `@@index([rumpun])`; `@@index([digantikanOlehId])`.

### `jabatan_alias` — `JabatanAlias`

Normalized alternative spellings for one position; different from a nomenclature change.

PK/unique fields: `id        String   @id @default(uuid())`; `alias     String   @unique`.

Explicit constraints/indexes: `@@index([jabatanId])`.

### `jenjang_jabatan` — `JenjangJabatan`

Skill/expertise categories and the yearly coefficient shared by ABK/PAK.

PK/unique fields: `id               String          @id @default(uuid())`; `nama             String          @unique // "Ahli Madya", "Terampil"`.


### `predikat_skp` — `PredikatSkp`

Performance rating values/multipliers.

PK/unique fields: `id        String   @id @default(uuid())`; `nama      String   @unique // "Sangat Baik" … "Sangat Kurang"`.


### `ak_fungsional` — `AkFungsional`

A lookup table of thresholds/AK per combination of category, level, and rank.

PK/unique fields: `id             String   @id @default(uuid())`; `gabungan       String   @unique // "Pemula II/a"`.


### `parameter_poin` — `ParameterPoin`

Criteria/ranges/weights of the MUTASI/TBIB score; the regulation status is not managed.

PK/unique fields: `id        String    @id @default(uuid())`.


### `pegawai` — `Pegawai`

Master of identity, contact, satker unit, supervisor, position, rank, education, and TMT. kinaraUserId/jabatanId are nullable; sensitive PII.

PK/unique fields: `id                 String             @id @default(uuid())`; `kinaraUserId       String?            @unique(where: { deletedAt: null }) @map("kinara_user_id")`; `nip                String             @unique(where: { deletedAt: null })`; `nipBps             String?            @unique(where: { deletedAt: null }) @map("nip_bps")`; `email              String             @unique(where: { deletedAt: null })`; `username           String?            @unique(where: { deletedAt: null })`.

Explicit constraints/indexes: `@@index([unitKerjaId])`; `@@index([status])`; `@@index([jenisJabatan])`; `@@index([jabatanId])`.

### `profil_pengembangan` — `ProfilPengembangan`

Family, experience, role, and study assignment status input for the score; 1:1 with pegawai.

PK/unique fields: `id                 String   @id @default(uuid())`; `pegawaiId          String   @unique @map("pegawai_id")`.


### `riwayat_jabatan` — `RiwayatJabatan`

Position/unit/rank history per date range; without deletedAt.

PK/unique fields: `id          String    @id @default(uuid())`.


### `dokumen_kepegawaian` — `DokumenKepegawaian`

Staff file metadata: type, fileUrl, size/MIME, uploader; soft delete.

PK/unique fields: `id           String       @id @default(uuid())`.


### `formasi_jabatan` — `FormasiJabatan`

The ABK seat per satker, and jabatanId is required. The name/type/level come from the position relation.

PK/unique fields: `id        String    @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([satkerId, jabatanId], where: { deletedAt: null }, map: "formasi_jabatan_aktif_satker_jabatan_key")`; `@@index([satkerId])`; `@@index([jabatanId])`.

### `kebutuhan_pegawai` — `KebutuhanPegawai`

Yearly need per seat; unique formation/year. The manual existing has been removed.

PK/unique fields: `id               String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([formasiJabatanId, tahun])`.

### `kebutuhan_pegawai_detail` — `KebutuhanPegawaiDetail`

The count detail per need level; does not exceed the parent need.

PK/unique fields: `id                 String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([kebutuhanPegawaiId, jenjangJabatanId])`.

### `penugasan_jabatan` — `PenugasanJabatan`

Seat filling by staff over a period, status DEFINITIF/PENUGASAN/PLT.

PK/unique fields: `id               String          @id @default(uuid())`.

Explicit constraints/indexes: `@@index([pegawaiId])`; `@@index([formasiJabatanId])`.

### `rencana_penugasan` — `RencanaPenugasan`

A multi-year plan of promotion/transfer/retirement; separate from realization and the locking period.

PK/unique fields: `id                   String       @id @default(uuid())`.

Explicit constraints/indexes: `@@index([tahun])`; `@@index([formasiJabatanId])`; `@@index([pegawaiId])`; `@@index([periodeId])`.

### `periode_perencanaan` — `PeriodePerencanaan`

Sequential/locked planning periods; different from the target year.

PK/unique fields: `id               String    @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([tahun, semester])`; `@@index([finalisasiPada])`.

### `penetapan_pak` — `PenetapanPak`

The AK determination anchor (conventional/integration) per staff/rank and date.

PK/unique fields: `id                           String           @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([importBatchId, sourceSheet, sourceRow], map: "penetapan_pak_import_source_key")`; `@@index([pegawaiId])`; `@@index([pegawaiId, periodeAkhir])`; `@@index([jenjangJabatanId])`; `@@index([akFungsionalId])`; `@@index([importBatchId])`.

### `pak_import_batch` — `PakImportBatch`

Workbook batch SHA-256, status, masked report; APPLIED idempotency.

PK/unique fields: `id           String    @id @default(uuid())`; `fileSha256   String    @unique @map("file_sha256")`.

Explicit constraints/indexes: `@@index([status, createdAt])`.

### `ak_bulanan` — `AkBulanan`

AK per staff/year/month and source; the replacement of skp_tahunan.

PK/unique fields: `id            String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([pegawaiId, tahun, bulan])`; `@@index([pegawaiId])`.

### `skenario_proyeksi` — `SkenarioProyeksi`

A rating/AK scenario for simulation; does not overwrite historical anchors.

PK/unique fields: `id               String        @id @default(uuid())`.

Explicit constraints/indexes: `@@index([pegawaiId])`.

### `detail_skenario_proyeksi` — `DetailSkenarioProyeksi`

The per-staff detail of a scenario.

PK/unique fields: `id            String  @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([skenarioId, tahun, bulan])`.

### `periode_kenaikan_pangkat` — `PeriodeKenaikanPangkat`

A promotion proposal period, its limit and status.

PK/unique fields: `id             String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([tahun, tanggalEfektif])`; `@@index([tanggalEfektif])`.

### `usulan_kenaikan_pangkat` — `UsulanKenaikanPangkat`

Staff proposals per period, target rank, status/documents/competency test.

PK/unique fields: `id                            String              @id @default(uuid())`.

Explicit constraints/indexes: `@@index([pegawaiId])`; `@@index([statusUsulan])`.

### `usulan_status_history` — `UsulanStatusHistory`

The status transition history and the actor of a proposal.

PK/unique fields: `id         String       @id @default(uuid())`.

Explicit constraints/indexes: `@@index([usulanId, occurredAt])`.

### `penilaian_mutasi` — `PenilaianMutasi`

The total result of the transfer score per staff/period; the detail is computed.

PK/unique fields: `id              String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([pegawaiId, periode])`.

### `penilaian_tugas_belajar` — `PenilaianTugasBelajar`

The total result of the study assignment score per staff/period; the detail is computed.

PK/unique fields: `id            String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([pegawaiId, periode])`.

### `audit_log` — `AuditLog`

Action, entity, actor, and mutation audit metadata.

PK/unique fields: `id         String      @id @default(uuid())`.

Explicit constraints/indexes: `@@index([entity, entityId])`.

### `pegawai_change_log` — `PegawaiChangeLog`

The monotonic cursor outbox and the staff state snapshot/tombstone.

PK/unique fields: `id         BigInt       @id @default(autoincrement())`.

Explicit constraints/indexes: `@@index([pegawaiId])`.

### `api_clients` — `ApiClient`

Consumer identity, key hash, scope, revocation, and lastUsedAt; the raw key is not stored.

PK/unique fields: `id          String    @id @default(uuid())`; `name        String    @unique // e.g. "suaraku", "kinara", "capaian-kinerja"`; `keyHash     String    @unique @map("key_hash") // SHA-256 hex of the API key`.

Explicit constraints/indexes: `@@index([revokedAt])`.

### `rekomendasi_kepala` — `RekomendasiKepala`

Staff recommendations per period/proposer; the actor and object scope are checked together.

PK/unique fields: `id         String    @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([pegawaiId, periode, modul, pengusulId])`; `@@index([periode, modul])`.

### `fungsi_tim` — `FungsiTim`

The cross-satker team function catalog, a code unique only among active rows.

PK/unique fields: `id        String    @id @default(uuid())`.


### `jabatan_penugasan` — `JabatanPenugasan`

The team slot catalog such as Chair/Member/PPK, an immutable code.

PK/unique fields: `id        String    @id @default(uuid())`.


### `tim_kerja` — `TimKerja`

An org-wide definition, the satker type coverage and active period; jabatanKetuaId for an organic team.

PK/unique fields: `id                     String        @id @default(uuid())`.

Explicit constraints/indexes: `@@index([fungsiTimId])`; `@@index([jabatanKetuaId])`.

### `tim_jabatan_penugasan` — `TimJabatanPenugasan`

The subset of catalog slots each team definition may use.

PK/unique fields: .


### `keanggotaan_tim` — `KeanggotaanTim`

The time-bound history of staff/team/satker/slot, append-only without deletedAt; there is no PRIMARY/SECONDARY.

PK/unique fields: `id                 String            @id @default(uuid())`.

Explicit constraints/indexes: `@@index([pegawaiId])`; `@@index([timKerjaId])`; `@@index([unitKerjaId])`.

### `tiket` — `Tiket`

A staff service ticket: the drawer `KONSULTASI` (R1) and `PERMINTAAN` (R2, `jenis_permintaan` `PERUBAHAN_DATA`/`SALINAN_SK`; `kategori_perubahan_data` only for data changes). `asal_tiket_id` links a request to its origin consultation, an FK RESTRICT to `tiket` itself. The satker, the route (`SATKER`/`PROVINSI`), and the snapshot `dikecualikan_pegawai_ids` (`text[]`) are set when created and never changed. The stamps `menunggu_petugas_sejak`, `aktivitas_pemilik_terakhir`, `aktivitas_petugas_terakhir` are the basis of the queue and notifications. No relation to `User`, no `deletedAt`, no code column. See [ADR 0016](adr/0016-layanan-tiket.md).

PK/unique fields: `id                       String      @id @default(uuid())`.

Explicit constraints/indexes: `@@index([pemilikPegawaiId, status])`; `@@index([satkerId, jalur, status, menungguPetugasSejak])`; `@@index([asalTiketId])`; CHECK `tiket_ditutup_sesuai_status`: `(status::text = 'TERBUKA') = (ditutup_pada IS NULL)`. CHECK R2 (migration `layanan_r2_permintaan`): `tiket_jenis_sesuai_laci` (the type is filled exactly when the drawer is `PERMINTAAN`), `tiket_kategori_sesuai_jenis` (the category is filled exactly when `PERUBAHAN_DATA`), `tiket_status_sesuai_laci` (a consultation only `TERBUKA`/`SELESAI`; a request `TERBUKA`/`DIKABULKAN`/`DITOLAK`/`DITERUSKAN`/`DIBATALKAN`), `tiket_diteruskan_hanya_perubahan_data`, `tiket_asal_hanya_permintaan`.

### `tiket_entri` — `TiketEntri`

The ticket thread, append-only: no update, no `deletedAt`. The type `PESAN` (text content, may be `NULL` if it has an attachment) or `PERUBAHAN_STATUS` (old/new status). The thread is ordered by `urutan` (`BIGSERIAL`), not `created_at`, which has millisecond precision and can tie. The sequence is handed out at `INSERT`, not at commit; the thread order equals the commit order because every entry write happens under the CAS row lock of the ticket (`tulisPadaTiketTerbuka`). A writer of a new entry type must pass the same lock.

PK/unique fields: `id                String          @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([id, tiketId])` (target FK `tiket_lampiran`, R4); `@@index([tiketId, urutan])`; CHECK `tiket_entri_bentuk` (relaxed by the migration `layanan_r4_lampiran`): `(jenis::text = 'PESAN' AND status_baru IS NULL) OR (jenis::text = 'PERUBAHAN_STATUS' AND status_baru IS NOT NULL)`. The "text or attachment" requirement is enforced by the use case.

### `tiket_lampiran` — `TiketLampiran`

A ticket message attachment (R4), append-only and without `deletedAt`. The file content is in the column `isi` (`bytea`) in a table separate from the metadata ([ADR 0015](adr/0015-lampiran-tiket-bytea.md)); list/detail queries use `SELECT_LAMPIRAN_META` and only `ambilLampiran` loads `isi`. `tiket_id` is stored twice (besides through the entry) so the download permission check needs no join; the composite FK `(entri_id, tiket_id)` → `tiket_entri (id, tiket_id)` guarantees the two are always equal. `nama_tampil` has been sanitized (NFKC, without a path and control characters, ≤ 120 characters).

PK/unique fields: `id         String   @id @default(uuid())`.

Explicit constraints/indexes: `@@unique([entriId, urutan])` (`urutan` = the 0-based upload position; `created_at` ties within one transaction), CHECK `tiket_lampiran_urutan`: `urutan BETWEEN 0 AND 2`; `@@index([tiketId])`; CHECK `tiket_lampiran_ukuran`: `ukuran BETWEEN 1 AND 5242880 AND octet_length(isi) = ukuran`; CHECK `tiket_lampiran_mime_type`: `mime_type IN ('application/pdf', 'image/jpeg', 'image/png')`.

### `tiket_bacaan` — `TiketBacaan`

The last time a ticket was read per staff member; compared with the activity stamps for the bell number. Written through `POST .../dibaca` and by an entry writer.

PK/unique fields: `@@id([tiketId, pegawaiId])`.

Explicit constraints/indexes: `@@index([pegawaiId])`.

### Cross-module concepts

Numeric/regulation references live in tables, not code constants. Yearly data is in long format: adding a year adds rows, not columns. Workbook staff/position names become FKs; an unknown position becomes a blocker, not an automatic new catalog entry.

The staff master stores the roster source columns and Menara's own columns. A nullable kinaraUserId keeps Menara standalone. An employee's official position can differ from their formation seat; do not equate them through text. The raw rank still helps source tolerance; the PNS/PPPK type reference keeps the promotion module filtering PNS.

Historical reference sources: Proyeksi PAK.xlsx (Golongan, Jafung, Nilai SKP, AK_Fungsional); Database Pegawai…Revisi.xlsx (Keterangan Mutasi/TBIB); ABK Kepka182 per satker. An analysis workbook is not a replacement for the official SIMPEG roster.

Work unit, ABK seat, and team assignment are separate axes. The General Division/Sub-division uses an organic team chaired by a structural position; the organizational address is only pegawai.unitKerjaId of the satker. A plan has a planning period and a separate target year; finalizing a period freezes changes. Available/actual filling and the gap are computed, not a manual existing.

The monthly PAK projection is computed from the anchor + AK and does not store a projection result table; AkBulanan stores the actual AK input. The transfer/TBIB score comes from profil_pengembangan, length of service, parameter_poin; the total result is stored, the detail is computed. The legacy text assignment position stays in the schema/sync phase 1, the form does not write it.

## Enums

The application roles AppRole = SUPER_ADMIN, ADMIN, KEPALA, PEGAWAI; AdminRole/OrganizationRole are separate compatibility and are not a source of modern permissions. StatusPegawai = AKTIF/CUTI/PENSIUN/PINDAH/NON_AKTIF. JenisSatker = PROVINSI/KABUPATEN/KOTA. JenisGolongan membedakan PNS/PPPK. StatusPengisian = DEFINITIF/PENUGASAN/PLT. SumberKeanggotaan = MANUAL/PENGAJUAN/KIPAPP. Tiket: LaciTiket = KONSULTASI/PERMINTAAN, StatusTiket = TERBUKA/SELESAI/DIKABULKAN/DITOLAK/DITERUSKAN/DIBATALKAN, JenisPermintaan = PERUBAHAN_DATA/SALINAN_SK (R3 adds NOMOR_SK), KategoriPerubahanData = PRESENSI/DATA_KEPEGAWAIAN, JalurTiket = SATKER/PROVINSI, JenisEntriTiket = PESAN/PERUBAHAN_STATUS; CHECK compares enums through `::text` because enum values are added in the same migration. The PAK/proposal enums and all exact values are in the schema; do not create a team slot enum because a slot is a catalog.

## Indexing strategy

Explicit PKs and uniques come from the schema and SQL; a PostgreSQL FK does not automatically get an index. Use @@index and migration indexes according to the filter/relation. An active partial unique cannot be assumed from a Prisma nullable composite.

SQL protects the active formation per satker/position, the coded active team function/slot, and the active membership per (tim_kerja_id, unit_kerja_id, pegawai_id) WHERE tgl_selesai IS NULL. A team has no unique Chair/PRIMARY; more than one slot holder can be valid. CHECK end date >= start date; history overlap is also prevented by the use case. The outbox cursor index supports the keyset changes. Review the migration SQL before a query/constraint change.

## Migrations

Chronological directories in `prisma/migrations/`:

- `20260522024315_expand_domain_model`
- `20260529030000_add_employee_role_and_user_pegawai_link`
- `20260611155921_add_pegawai_changelog_and_api_clients`
- `20260629000001_add_ak_bulanan`
- `20260629000002_drop_skp_tahunan`
- `20260629000003_add_skenario_proyeksi`
- `20260629000004_add_periode_kenaikan_pangkat`
- `20260629000005_add_usulan_kenaikan_pangkat`
- `20260701000001_add_audit_log`
- `20260703000001_data_integrity_hardening`
- `20260704000001_add_multi_role_access`
- `20260714000001_add_pak_anchor_import_batch`
- `20260714000002_add_keterampilan_golongan`
- `20260714000003_backfill_pak_golongan`
- `20260714000004_align_imported_pak_golongan`
- `20260714000005_mask_pak_import_report_nip`
- `20260718000001_add_rekomendasi_kepala`
- `20260803000001_add_rencana_penugasan`
- `20260804000001_add_rencana_penugasan_realisasi`
- `20260808000000_api_client_management`
- `20260818000000_add_periode_perencanaan`
- `20260823000000_add_formasi_kepala_slot`
- `20260824000000_add_tim_kerja`
- `20260829000000_add_katalog_jabatan`
- `20260829010000_formasi_jabatan_id_wajib`
- `20260829020000_formasi_jabatan_lepas_nama`
- `20260829030000_jabatan_rumpun`
- `20260831113603_drop_kebutuhan_pegawai_existing`
- `20260902000000_jabatan_kepala_satker_flag`
- `20260902010000_drop_unit_kerja_formasi_kepala_slot`
- `20260902163527_tim_seragam_jabatan_penugasan`
- `20260920090000_golongan_jenis_pns_pppk`
- `20260920091000_jabatan_pimpinan_unit`
- `20260920092000_jabatan_digantikan_oleh`
- `20260920093000_pulihkan_penjaga_formasi_kebutuhan`
- `20260922090000_unit_kerja_wilayah_jabatan_kepala`
- `20260922092000_rekomendasi_kepala_per_pengusul`
- `20260922093000_jabatan_cabut_kepala_satker`
- `20260922094000_tim_kerja_jabatan_ketua`
- `20261009153103_layanan_r1_konsultasi`
- `20261021090000_layanan_r4_lampiran`

```bash
bun run db:migrate
bun run db:generate
bunx prisma migrate deploy
```

migrate dev to create local changes; deploy applies migrations that have been reviewed. db:push is only a local experiment, not for production. Docker startup runs migrate deploy. Review the backfill SQL, CHECK/partial indexes, and NOT VALID constraints; the actual validation status is seen by the operator's DB, not assumed from the file.

## Seeding

`bun run db:seed` fills in the references/bootstrap; a new production does not plant sample staff, formation, or ABK needs. Filling in staff and ABK goes through the UI preview/apply; an imported need of zero is distinguished from ABK not imported yet. Production needs `SEED_ADMIN_PASSWORD`; the image only carries the `seed.mjs` bundle, not the old staff import CLI or private data. The data of an old installation is kept; the mapping/conflicts are moved privately before the last source archive is retired. A catalog backfill still needs a plan review. See [development](development.md) and [operations](operations.md#private-abk-source-transition).

## Data access rules

- A model with deletedAt is read with the filter deletedAt:null and soft-deleted. A history without deletedAt is not automatically deletable: team membership is append-only, an end date is not a delete.
- The actor, activeRole, and object scope are verified. A KEPALA scope [] is never turned into unbounded.
- PegawaiChangeLog and the staff mutation are one transaction/advisory lock; a consumer commits before the cursor and keeps the tombstone.
- The PAK anchor/audit/batch and the ABK formation/needs/details/assignments are one transaction; an APPLIED SHA-256 is idempotent. Previews/reports mask NIP/PII.
- kepalaId is only written by TetapkanKepalaUnit, validated for active/unit/official position and audited. A team slot is only a subset of the definition; removing a slot is rejected if there is an active member.
- Prisma/SQL queries are parameterized, choose the minimum fields for the client/consumer. The generated client import matches the schema.
- Mutation integration only on a localhost/127.0.0.1 DB named menara_<slug>_test (docs/testing.md); not a shared development/production DB.

## Migration notes

skp_tahunan was replaced by ak_bulanan; the manual existing was removed; the position catalog moved the seat name/type/level to the position relation. kepalaSatker was revoked and the unit head uses UnitKerja.jabatanKepalaId; pimpinanUnit marks the catalog. An org-wide team has no unitKerjaId; the satker context is on the membership. The next roster/foundation change plan has not been fully applied yet: [fondasi](fondasi-kepegawaian.md). The immutable ADRs keep the history [ADR](adr/).
