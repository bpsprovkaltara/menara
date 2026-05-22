# Changelog

All notable changes to Menara HR will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Employee list/detail dashboard pages (in progress)
- Dokumen and pegawai management UI

### Changed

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
