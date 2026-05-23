# Changelog

All notable changes to Menara HR will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Domain modules — Phases 1–5** (commit `e1e7d0c`):
  - **Phase 1 — Data Foundation**: schema extended to ~17 tables and 12 enums; reference-data seed (`prisma/seed-data/*.json`); one-time roster import (`npm run db:import`).
  - **Phase 2 — Profil SDM & Dashboard**: 15 new fields on `pegawai` (personal, education, masa kerja); employee list with filter bar (`/pegawai`); employee detail page (`/pegawai/[id]`); `RingkasanStatistikSDM` use-case and `GET /api/v1/dashboard/statistik-sdm`.
  - **Phase 3 — Workforce Planning (ABK)**: `formasi_jabatan`, `kebutuhan_pegawai`, `kebutuhan_pegawai_detail`, `penugasan_jabatan` (entity → API). `SetKebutuhanTahunan` long-format upsert; `RekapSelisih` gap aggregation; `ValidasiExisting` reconciliation; `/perencanaan` dashboard; `GET /api/v1/dashboard/rekap-abk`.
  - **Phase 4 — Credit-Point Projection (PAK)**: `penetapan_pak`, `skp_tahunan` (entity → API). Pure `hitungProyeksiPak()` engine in `src/shared/utils/pak.ts`; `HitungProyeksiPAK` and `DaftarKenaikanPangkat` use-cases; `/pak` eligibility dashboard; `GET /api/v1/pegawai/:id/proyeksi-pak`, `GET /api/v1/dashboard/kenaikan-pangkat`.
  - **Phase 5 — Transfer & Study Leave**: `profil_pengembangan`, `penilaian_mutasi`, `penilaian_tugas_belajar` (entity → API). Pure `skoring.ts` engine reading weights from `parameter_poin`; `HitungSkorMutasi` / `HitungSkorTugasBelajar` (persist totals only); `RankingKelayakan`; `/mutasi` dashboard; `GET /api/v1/ranking`.
- ADRs 0002–0005 covering reference-data tables, Pegawai/Kinara decoupling, computed projections, and the data-import strategy.
- Module docs under `docs/modules/` and a phased roadmap in `docs/roadmap.md`.

### Changed

- `Pegawai` decoupled from Kinara: `kinaraUserId` is now nullable (ADR 0003); the source of truth is SIMPEG / the imported roster.
- Reference data (golongan, jenjang, predikat SKP, AK fungsional, parameter poin) moved out of enums into tables so non-developers can amend regulation values (ADR 0002).

### Fixed

### Removed

## [0.1.0] - 2026-05-07

### Added

- Clean Architecture scaffold with entities, repositories, and use cases
- Database schema: `User`, `UnitKerja`, `Pegawai`, `RiwayatJabatan`, `DokumenKepegawaian`
- 5 enums: `AdminRole`, `OrganizationRole`, `JenisJabatan`, `StatusPegawai`, `JenisDokumen`
- REST API (`/api/v1/`) with full CRUD for pegawai, unit-kerja, riwayat-jabatan, dokumen-kepegawaian
- Internal service API (`/api/internal/pegawai`) for Kinara integration with API key auth
- NextAuth v5 credentials provider with JWT sessions and role-based access
- Middleware enforcement: session auth for `/api/v1/*` and `/dashboard/*`, API key auth for `/api/internal/*`
- Role-based authorization: `SUPER_ADMIN`, `HR_ADMIN`, `HR_VIEWER` with granular write/delete guards
- Zod validation schemas for all create/update/list operations
- Database seed script with admin user, organizational units, and sample employees
- Prisma v7 with `@prisma/adapter-pg` for direct PostgreSQL connections
- Dashboard page with aggregate stats (total pegawai, unit kerja, dokumen)
- Login page with credential form and error handling

### Infrastructure

- Next.js 16.2.4 with App Router
- Tailwind CSS v4 with PostCSS plugin
- TypeScript strict mode
- ESLint with `core-web-vitals` and TypeScript configs
- Geist font family (Sans + Mono)

[unreleased]: https://github.com/bpsprovkaltara/menara/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/bpsprovkaltara/menara/releases/tag/v0.1.0
