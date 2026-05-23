# Menara — Development Roadmap

Menara is the HR management application for BPS (Statistics Indonesia) across
North Kalimantan (Kaltara). This roadmap turns the analysis of the source
spreadsheets in `docs/` into a phased build plan.

## Source documents → domain modules

| Source spreadsheet | Domain module |
|---|---|
| `Daftar Pegawai_*.xls` + `Profile SDM Kaltara.xlsx` | **Profil SDM & Dashboard** — full employee data + statistics |
| `Alokasi Pegawai...Kepka 182 Tahun 2024.xlsx` | **Workforce Planning (ABK)** — Need / Existing / Gap per position, 3-year projection |
| `Proyeksi PAK.xlsx` | **Credit-Point Projection (PAK)** — monthly PAK projection + promotion-month detection |
| `Database Pegawai BPS Se-Kaltara Revisi.xlsx` | **Transfer & Study Leave** — point scoring (Perban 4/2022) + eligibility ranking |
| Reference sheets across all files | **Foundation** — reference data (golongan, jenjang, SKP, satker, …) |

## Design principles

See [`data-model.md`](./data-model.md) and the ADRs in [`decisions/`](./decisions/).
In short: regulation-driven reference data lives in **tables, not enums**;
projections are **computed in use-cases, not stored**; yearly data uses
**long format** (a `tahun` column) so new years need no schema change.

## Phases

### Phase 1 — Data Foundation ✅

Complete domain schema (~17 tables), reference data seed, and a one-time
roster import.

- `prisma/schema.prisma` — extend `pegawai` & `unit_kerja`, add 12 tables + 6 enums.
- `prisma/seed-data/*.json` — clean fixtures converted from the spreadsheets.
- `prisma/seed.ts` — idempotent seed for satker + reference tables.
- `prisma/import-pegawai.ts` (`npm run db:import`) — imports the ~193-employee roster.

### Phase 2 — Profil SDM & Dashboard ✅ *(MVP)*

The enriched employee module — the foundation every other module depends on.

- Entity / repository / use-case / API for the expanded `pegawai` (15 new fields).
- Employee list with filters (`/pegawai`) + employee detail page (`/pegawai/[id]`).
- Statistics dashboard (by satker, gender, status, jenis jabatan, age group)
  via the `RingkasanStatistikSDM` use-case + `GET /api/v1/dashboard/statistik-sdm`
  — replaces the `Rangkuman` sheets.
- See [`modules/profil-sdm.md`](./modules/profil-sdm.md).

### Phase 3 — Workforce Planning (ABK) ✅

- `formasi_jabatan`, `kebutuhan_pegawai`, `kebutuhan_pegawai_detail`, `penugasan_jabatan`
  — full entity / repository / use-case / Zod / API layers.
- `SetKebutuhanTahunan` upsert (long format, one row per `formasi × tahun`),
  `RekapSelisih` gap aggregation, `ValidasiExisting` reconciliation use-case.
- Gap dashboard at `/perencanaan` — selisih matrix per satker × year, with the
  `existing` vs active-`penugasan` validation panel.
- `GET /api/v1/dashboard/rekap-abk`, plus CRUD APIs for the three resources.
- See [`modules/perencanaan-abk.md`](./modules/perencanaan-abk.md).

### Phase 4 — Credit-Point Projection (PAK) ✅

- `penetapan_pak`, `skp_tahunan` — full entity / repository / use-case / Zod / API layers.
- `hitungProyeksiPak()` — pure projection engine in `src/shared/utils/pak.ts`
  (`AK 1 Tahun = koefisien × pengali`; monthly accrual; promotion-month detection).
- `HitungProyeksiPAK` (per employee) and `DaftarKenaikanPangkat` (eligibility list)
  use-cases share that engine; missing anchor data degrades to `lengkap: false`.
- `/pak` dashboard — promotion-eligibility table with a year selector.
- `GET /api/v1/pegawai/:id/proyeksi-pak`, `GET /api/v1/dashboard/kenaikan-pangkat`,
  plus CRUD APIs for `penetapan-pak` and upsert API for `skp-tahunan`.
- See [`modules/proyeksi-pak.md`](./modules/proyeksi-pak.md).

### Phase 5 — Transfer & Study Leave ✅

- `profil_pengembangan` (upsert), `penilaian_mutasi`, `penilaian_tugas_belajar`
  — full entity / repository / use-case / Zod / API layers.
- `skoring.ts` — pure point-lookup engine; weights read from `parameter_poin`,
  never hard-coded.
- `HitungSkorMutasi` / `HitungSkorTugasBelajar` compute the criteria breakdown
  and persist only the total; `RankingKelayakan` produces the ordered list.
- `/mutasi` dashboard — ranked eligibility tables per period.
- `GET /api/v1/ranking`, CRUD/upsert APIs for the three resources.
- See [`modules/mutasi-tugas-belajar.md`](./modules/mutasi-tugas-belajar.md).

### Phase 6 — Refinement *(next)*

- In-app Excel upload (replaces the one-time import script).
- Promotion / eligibility notifications, exports, automated tests, hardening.

## Conventions

Every new table follows the existing layered pattern: entity → repository
interface → Prisma repository → use-case → Zod validation → API route. Table
names are Indonesian `snake_case` with no `m_`/`t_` prefix, matching the scaffold
(`unit_kerja`, `riwayat_jabatan`).

> Next.js 16 in this repo has breaking changes — read `node_modules/next/dist/docs/`
> before writing route handlers or pages (see `AGENTS.md`).
