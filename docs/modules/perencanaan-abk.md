# Module: Workforce Planning (ABK)

**Phase 3.** Tracks staffing need vs. availability per position, with a 3-year
projection — based on ABK (workload analysis), Kepka 182 Tahun 2024.

Source: `Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx` (per-satker
sheets `6500`–`6571`, plus the `Rekap` sheets).

## Scope

- Maintain budgeted positions (`formasi_jabatan`) per satker.
- Record yearly **Need / Existing** figures and the per-jenjang breakdown.
- Record who occupies each position (`penugasan_jabatan`).
- **Gap dashboard**: `selisih = kebutuhan − existing`, sliceable by satker,
  position, jenjang, and year.

## Tables

`formasi_jabatan`, `kebutuhan_pegawai`, `kebutuhan_pegawai_detail`,
`penugasan_jabatan` (all new in Phase 1 schema); references `unit_kerja`,
`jenjang_jabatan`, `pegawai`.

## Business rules

- The source spreadsheet is *wide* (2025/2026/2027 as column blocks). It is
  stored *long*: one `kebutuhan_pegawai` row per `(formasi_jabatan, tahun)`.
- `selisih` is **computed**, never stored — `kebutuhan − existing`.
- `existing` should be reconcilable with the count of active `penugasan_jabatan`
  rows for the position; a validation use-case flags mismatches.
- The `Definitif` / `Penugasan` columns (employee names as free text) map to
  `penugasan_jabatan` rows with `status_pengisian`.

## Use-cases (planned)

- `ListFormasiJabatan`, `Create/Update/DeleteFormasiJabatan`.
- `SetKebutuhanTahunan(formasiJabatanId, tahun, kebutuhan, existing, detail[])`.
- `RekapSelisih(filter)` — gap aggregation for the dashboard.
- `ValidasiExisting()` — cross-check `existing` against `penugasan_jabatan`.

## API & UI (planned)

- `GET/POST /api/v1/formasi-jabatan`, `GET/PATCH/DELETE /api/v1/formasi-jabatan/:id`.
- `GET/POST /api/v1/kebutuhan-pegawai`.
- `GET /api/v1/dashboard/rekap-abk`.
- `/(dashboard)/perencanaan` — gap matrix per satker × year, drill-down by jenjang.

## Link to other modules

The `Rencana Alokasi` / `Akhir` / `final` working sheets show transfers being
used to close ABK gaps — this module feeds the **Transfer & Study Leave** module
(Phase 5) with the list of gaps to fill.
