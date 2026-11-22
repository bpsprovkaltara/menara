# Module: ABK planning

Compares needs and availability per position/satker, including multi-year projection. The initial allocation source: `Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx`, the satker sheets 6500–6571 and Rekap.

## Initial fill

A new production installation uses a reference seed without sample staff, formation, or ABK needs. The operational fill:

1. ADMIN/SUPER_ADMIN uploads the staff list through **Pegawai → Import Excel** (UI labels stay Indonesian), reviews the preview, then applies Safe merge. The full snapshot is only for SUPER_ADMIN with confirmation; see the [Sync API](../sync-api.md) for tombstones.
2. If needed, manage the source spellings per satker in **Perencanaan → Pemetaan Nama ABK**. The target staff member must be active in the same satker, a reason is required, and the mutation is recorded in the audit.
3. Choose **Import ABK**, upload an `.xls`/`.xlsx` of at most 20 MB, review the preview, then apply without blockers. A mapping/data change after the preview needs a new preview.
4. Check the formation, yearly needs, and assignments on the Position Map (Peta Jabatan). **ABK not imported yet** is different from an imported need of zero.

The catalog comes from the position reference without staff data. A workbook position that does not match the catalog/alias yet becomes a blocker; resolve the alias through `/perencanaan/jabatan`, do not create the catalog automatically. A staff name must match uniquely in the same satker or use an explicit mapping. Fuzzy matching does not write; a satker conflict stays a warning. Study Assignment (Tugas Belajar) is shown outside the formation.

Runtime, seed, and tests no longer read the original ABK JSON. An old installation keeps the data and the source archive through the [private transition](../operations.md#private-abk-source-transition), not a reseed. The synthetic fixtures in `tests/fixtures/` prove the parser and matcher without private files.

## Scope

The formation per satker, yearly needs/level details, and the filling assignments. Two gaps: selisihRiil = need − availableStaff (satker), selisihAktual = need − mappedToFormation (seat audit), filterable by satker/position/level/year.

## Model and rules

Models: formasi_jabatan, kebutuhan_pegawai, kebutuhan_pegawai_detail, penugasan_jabatan; references unit_kerja/jabatan/jenjang_jabatan/pegawai. The canonical position catalog provides the seat name/type/level. The wide source 2025/2026/2027 is stored in long format per (formation, year).

existingAktual/selisihAktual are computed from valid assignments, not stored; the manual existing has been revoked. pegawaiTersedia is a snapshot of active PNS/CPNS/PPPK in the authoritative satker; PNS_TB is excluded/reported separately. Staff not yet mapped/in conflict are still counted in the satker, and do not fill a seat. Choosing the need year does not create a historical/future HR snapshot; the response exposes tanggalAcuan (the reference date). The workbook name columns Definitif/Penugasan are translated into status_pengisian.

Conflict observations are stored in `abk_conflict_observation` together with the formation, needs/details, and assignments in one apply transaction. The key staff × source satker × source position prevents duplication on re-import; a partial upload does not delete observations from another source. Their origin holds the workbook, regulation, source row, source satker, and the staff member's unit when observed. The recap, Position Map, and projection read the database observations, not a static NIP list.

An observation is history, not a permanent label. The warning disappears when the staff member's satker is already the same as the source or there is exactly one valid effective assignment in their satker. The filled number still comes from the actual assignment; equalizing the satker alone does not fill a seat. The migration trigger `20261110010000_abk_conflict` records state changes in `abk_conflict_transition` together with staff/assignment/formation mutations, including reopening if a correction is cancelled. Readers still compute the current state from the satker and effective assignments because an effective date can pass without a write. The origin evidence is not deleted when the warning is resolved.

The actual use cases cover formation CRUD, SetKebutuhanTahunan, RekapSelisih, PetaJabatan, ProyeksiAbk, and the RencanaPenugasan flow. RekomendasiPenugasan picks active, unfilled candidates in the same satker; similarity helps the suggestion, the admin's decision stays explicit. The ABK workbook import forms the initial fill from the source, while recommendation suggestions are not auto-applied.

## API and interface

- `GET/POST /api/v1/formasi-jabatan`, `GET/PATCH/DELETE /api/v1/formasi-jabatan/:id`.
- `GET/POST /api/v1/kebutuhan-pegawai`.
- `GET /api/v1/dashboard/rekap-abk`.
- `/(dashboard)/perencanaan` — province-wide summary: one hero `InsightBand`
  (the fulfillment percentage, the takeaway sentence `ringkasHeadlineAbk` with the direction + the satker
  with the biggest gap, one row of chips that joins the non-zero static
  composition with the clickable non-zero leakage chips —
  `KebocoranChips`, a link to `peta-jabatan?status=…&tahun=…` — through the
  `chipsExtra` slot), then one flat table card without a title (`TabelKonsolidasiSatker`):
  one row per satker with the aggregate of needs/available/mapped/gap
  and a drill link to the Position Map. There is no longer a per-position expand or
  an "N need validation" badge on this page — the per-position breakdown only exists in
  the Position Map. The multi-year matrix per satker × year is at
  `/perencanaan/proyeksi`, not here.
- `/(dashboard)/perencanaan/peta-jabatan` — **the single formation surface**: a map of
  slot↔filler per satker per year plus the formation CRUD actions (add/change/delete,
  set needs) directly from its row. The old list `/perencanaan/formasi` was
  merged into here (a permanent redirect); `/perencanaan/formasi/:id` stays alive
  as the multi-year detail page. The default view is one satker; a search
  without an explicit `satkerId` reaches all satkers (`lintasSatker`).
- `/(dashboard)/perencanaan/proyeksi` — the multi-year projection dashboard
  (read-only), needs-vs-projection per satker, an overlay of all plans
  (including ones still draft).
- `/(dashboard)/perencanaan/rencana` — a redirect to the active planning period.
  `/perencanaan/rencana/:periodeId` is the real working page:
  staff-centric (search for staff, a "Buat Rencana" (Create Plan) button per row with the
  staff member locked), procurement plans (a new staff slot, without a staff member) in a
  separate section, and the **Finalisasi** (Finalize) action at the period level. Semester
  periods, global for the whole agency, are created automatically (lazily, without
  cron) through `EnsurePeriodePerencanaanAktifDanBerikutnya` — the system always
  keeps the active period + one next period in existence. The next
  period only opens for new plans after the active period
  is finalized. **Finalization is not realization**: finalization only locks
  that period's plans (they can no longer be edited/deleted) as a chronological-order
  baseline for the next period; real staff data
  (`PenugasanJabatan`) is not touched. Realization (`RealisasiRencanaPenugasan`)
  stays a separate, per-row action, available at any time regardless of the
  period's finalization status.


## Periods

This repo has four different period concepts, not one axis with a
different granularity. Do not conclude that the semester is a measuring axis — the
need/projection numbers stay yearly (see
[ADR 0007](../adr/0007-dua-sumbu-periode.md)):

| Concept | Grain | Role |
|---|---|---|
| `KebutuhanPegawai.tahun` → Projection, Position Map, RekapSelisih | Yearly | **Measuring axis** — a 31 Dec snapshot |
| `PeriodePerencanaan` | Semester, global | **Work batch** — locks plans as a chronological baseline |
| `PeriodeKenaikanPangkat` | 4×/year, free dates | **Proposal submission window** |
| `PenilaianMutasi.periode` = `"2026-S1"` | Semester, raw string | **Assessment window** — never parsed |

## Relation to other modules

The sheets Rencana Alokasi/Akhir/final show that a transfer can close an ABK gap; the gap list helps the transfer/study assignment analysis, it does not decide an SK. [Transfer/Study Assignment](mutasi-tugas-belajar.md), [database](../database.md), [catalog ADR](../adr/0010-katalog-jabatan-kanonis.md), [retire existing](../adr/0012-retire-existing-manual.md), [two period axes](../adr/0007-dua-sumbu-periode.md).
