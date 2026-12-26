# Module: ABK staffing planning

This module compares position/unit staffing needs with availability, including multi-year projections. The initial allocation source is `Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx`, satker 6500–6571 and Rekap sheets.

## Initial population

A new production installation seeds reference data without sample employees, positions or ABK needs. Operational population proceeds as follows:

1. ADMIN/SUPER_ADMIN uploads an employee roster through **Pegawai → Import Excel**, reviews the preview and applies safe merge. A full snapshot is SUPER_ADMIN-only and requires confirmation; see [Sync API](../sync-api.md) for tombstones.
2. If needed, manage per-unit source spellings under **Sistem → Referensi ABK → Pemetaan nama ABK** (also linked from the empty state of Kondisi Formasi). The target employee must be active in the same unit; a reason is required and the mutation is audited.
3. Select **Import ABK** (in Referensi ABK, or in the Kondisi Formasi empty state), upload `.xls`/`.xlsx` up to 20 MB, review the preview, and apply only without blockers. Changed mappings or data require a new preview.
4. Inspect formation, yearly needs and assignments in Peta Jabatan. **ABK not yet imported** differs from an imported zero need.

The catalog comes from position references without employee data. A workbook position missing from catalog/aliases is a blocker; add an alias at `/perencanaan/jabatan` rather than automatically creating a catalog entry. Employee names must uniquely match in the same unit or have an explicit mapping. Fuzzy matching does not write; unit conflicts remain warnings. Study assignments appear outside the formation.

Runtime, seed and tests no longer read the original ABK JSON. Existing installations preserve data and source archives through the [private transition](../operations.md#private-transition-for-abk-sources), not reseeding. Synthetic `tests/fixtures/` files verify parsers and matching without private source files.

## Scope

The model covers formation positions per unit, yearly needs and level details, and assigned occupants. Two gaps are `selisihRiil = kebutuhan − pegawaiTersedia` (unit) and `selisihAktual = kebutuhan − terpetakanFormasi` (seat audit), filterable by unit, position, level and year.

## Model and rules

Models: `formasi_jabatan`, `kebutuhan_pegawai`, `kebutuhan_pegawai_detail`, `penugasan_jabatan`; references: `unit_kerja`, `jabatan`, `jenjang_jabatan`, `pegawai`. The canonical position catalog supplies seat name/type/level. Source wide 2025/2026/2027 is stored as long format per formation/year.

`existingAktual`/`selisihAktual` are calculated from valid assignments, not stored; manual existing was retired. `pegawaiTersedia` is the snapshot of active PNS/CPNS/PPPK in the authoritative unit; PNS_TB is excluded and reported separately. Unmapped/conflicting employees still count in the unit but do not fill a seat. Selecting a need year does not produce a historical/future HR snapshot; the response exposes `tanggalAcuan`. Workbook Definitif/Penugasan columns map to `status_pengisian`.

`abk_conflict_observation` is stored with formation, needs/details and assignments in one apply transaction. An employee × source unit × source position key prevents duplicate imports; partial uploads do not erase other source observations. Provenance includes workbook, regulation, source row/unit and employee unit at observation. Recap, Peta Jabatan and projection read database observations rather than a static NIP list.

Observations are history, not permanent labels. A warning resolves when the employee's unit matches the source, or there is exactly one valid effective assignment in that unit. Occupancy still comes from actual assignments; matching units alone does not fill a seat. Migration trigger `20261110010000_abk_conflict` records transitions in `abk_conflict_transition` with employee/assignment/formation changes, including reopening when a correction is reversed. Readers still calculate current state from unit and effective assignment because effective dates can pass without a write. Resolution does not erase source evidence.

Use cases cover formation CRUD, `SetKebutuhanTahunan`, `RekapSelisih`, `PetaJabatan`, `ProyeksiAbk`, and `RencanaPenugasan`. `RekomendasiPenugasan` suggests active unfilled candidates in the same unit; similarity assists suggestions but an administrator decides explicitly. ABK workbook import creates initial assignments; recommendations are not automatically applied.

## Navigation

The sidebar shows three Perencanaan menus in work order; sibling pages are tabs (`perencanaan/tab-perencanaan.tsx`), not sidebar items.

| Menu | Roles | Pages |
|---|---|---|
| Kondisi Formasi | ADMIN/SUPER_ADMIN: `/perencanaan`; KEPALA: `/kepala/abk` (scoped) | Province or unit summary. KEPALA reaches the read-only `/perencanaan/antrean` from here. |
| Formasi & Penempatan | ADMIN/SUPER_ADMIN | Tabs **Kursi per satker** (`/perencanaan/peta-jabatan`, with `/perencanaan/penempatan` as its edit mode via **Ubah penempatan** / **Selesai**) and **Belum ditempatkan · semua satker** (`/perencanaan/antrean`). |
| Rencana & Proyeksi | ADMIN/SUPER_ADMIN, KEPALA read-only | Tabs **Rencana** (`/perencanaan/rencana/:periodeId`) and **Proyeksi per tahun** (`/perencanaan/proyeksi`). |
| Sistem › Referensi ABK | ADMIN/SUPER_ADMIN | Tabs **Katalog jabatan** (`/perencanaan/jabatan`) and **Pemetaan nama ABK** (`/perencanaan/pemetaan-nama`), plus **Import ABK**. |

URLs are unchanged; only grouping and entry points moved.

## API and interface

- `GET/POST /api/v1/formasi-jabatan`, `GET/PATCH/DELETE /api/v1/formasi-jabatan/:id`.
- `GET/POST /api/v1/kebutuhan-pegawai`.
- `GET /api/v1/dashboard/rekap-abk`.
- `/(dashboard)/perencanaan` is the province summary: one `InsightBand` hero (fulfillment, `ringkasHeadlineAbk` direction and largest unit gap, non-zero static composition chips and clickable non-zero `KebocoranChips` linking to `peta-jabatan?status=…&tahun=…` through `chipsExtra`) followed by one untitled flat `TabelKonsolidasiSatker`. Each row aggregates needs/available/mapped/gap with a Peta Jabatan drill-down. Position breakdown lives in Peta Jabatan; the unit/year matrix lives in `/perencanaan/proyeksi`.
- `/(dashboard)/perencanaan/peta-jabatan` is the single formation surface: unit/year seat-to-occupant map and inline formation CRUD/set-needs actions. The old `/perencanaan/formasi` list permanently redirects here; `/perencanaan/formasi/:id` remains the multi-year detail. Default view is one unit; search without explicit `satkerId` spans all units (`lintasSatker`).
- `/(dashboard)/perencanaan/proyeksi` is a read-only multi-year needs-versus-projection dashboard with all plans overlaid, including drafts.
- `/(dashboard)/perencanaan/rencana` redirects to the active planning period. `/perencanaan/rencana/:periodeId` is the employee-centric workspace with a per-row **Buat Rencana** action and locked employee, separate procurement plans for new seats without employees, and period-level **Finalisasi**. Global semester periods are lazily created by `EnsurePeriodePerencanaanAktifDanBerikutnya`, maintaining the active and next period without cron. The next period opens for new plans only after the active one is finalized. Finalization locks the period's plans as the chronological baseline and does not mutate actual `PenugasanJabatan`; realization (`RealisasiRencanaPenugasan`) remains a separate per-row action available regardless of finalization status.

## Periods

Four concepts are distinct; semesters are not the measurement axis, and needs/projections remain annual. See [ADR 0007](../adr/0007-dua-sumbu-periode.md).

| Concept | Grain | Role |
|---|---|---|
| `KebutuhanPegawai.tahun` → Proyeksi, Peta Jabatan, RekapSelisih | Annual | Measurement axis; 31 December snapshot |
| `PeriodePerencanaan` | Semester, global | Work batch; locks plans as chronological baseline |
| `PeriodeKenaikanPangkat` | Four times/year, flexible date | Proposal submission window |
| `PenilaianMutasi.periode` = `"2026-S1"` | Semester, raw string | Assessment window; never parsed |

## Module relationships

Rencana Alokasi/Akhir/final sheets indicate transfers can close ABK gaps; gap lists inform transfer/study-assignment analysis, not appointment decisions. See [transfer/study assignments](mutasi-tugas-belajar.md), [database](../database.md), [catalog ADR](../adr/0010-katalog-jabatan-kanonis.md), [retire manual existing](../adr/0012-retire-existing-manual.md), and [two period axes](../adr/0007-dua-sumbu-periode.md).
