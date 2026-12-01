# Module: PAK projection

This module calculates accumulated functional credit points (Angka Kredit, AK) and the estimated month when a promotion threshold is reached. Historical analysis came from `Proyeksi PAK.xlsx` (Data Pegawai, Nilai PAK, AK2024, PAK2025/2026 and reference sheets). The pure engine is `src/shared/utils/pak.ts`; anchors and actual AK are stored while projections are calculated.

## Model and scope

`PenetapanPak` stores anchor, conventional/integration values and dates. `AkBulanan` stores monthly input/final AK and source `MANUAL`/`SKP`; `skp_tahunan` has been removed. References include `golongan`, `jenjang_jabatan`, `predikat_skp` and `ak_fungsional`. `SkenarioProyeksi`/`DetailSkenarioProyeksi` record assumptions without replacing historical anchors. PNS and PPPK are distinct; do not assume PPPK has PNS promotion thresholds.

## Formula and boundaries

```text
annual AK = koefisienTahunan × pengali
monthly AK = annual AK / 12
PAK month n = nilaiPakAwal + monthly AK × n
nilaiPakAwal = nilaiPakLama + nilaiAkIntegrasi
```

For example, Ahli Madya 37.5 × Sangat Baik 1.5 = 56.25/year or 4.6875/month. `hitungProyeksiPak` rounds to four decimal places and returns twelve months, end-of-year PAK and the first month reaching `batasAtas`. A null or unreached threshold produces null `bulanKenaikanPangkat`. `hitungProyeksiBulanan` accumulates actual monthly AK; manual input overrides SKP-derived input through `hitungAkFinal`.

Scenario modes are `FIXED_PREDIKAT`, `CUSTOM_BULANAN`, `MANUAL_AK`, and `AKTUAL_PLUS_PROYEKSI`. Multi-year projections use a monthly AK callback and horizon limit. Present future assumptions as projections, never guaranteed promotion. Anchor/date selection and other eligibility are covered by use cases and contract tests.

## Why calculate results

The historical AK2024 sheet contains `#REF!`; spreadsheet formulas are susceptible to drift. Storing anchors and actual input while calculating results with tested functions supports traceability. [ADR 0004](../adr/0004-computed-projections.md) records the original decision; schema and migrations show later input changes.

## API and screens

Use CRUD `/api/v1/penetapan-pak`, `/api/v1/ak-bulanan`, `GET /api/v1/pegawai/:id/proyeksi-pak`, scenario and proposal/recommendation routes in the [API inventory](../api.md). `/api/v1/skp-tahunan` is not active. UI lives at `/kenaikan-pangkat` and employee detail, not the old `/pak` design. Invalid inputs, actor/scope and anchor boundaries are tested by pak-engine, pak-anchor and pak-projection-use-cases tests.

## Import and integrity

ADMIN/SUPER_ADMIN import `.xls`/`.xlsx` workbooks up to 20 MB with preview before apply. Anchor, reference, rank, position and canonical-drift blockers must be resolved. SHA-256 is the batch identity; an `APPLIED` batch returns `alreadyApplied`. Reference, anchor, audit and batch status writes are atomic; preview and reports mask NIP/PII. See [database](../database.md), [API](../api.md), and [operations](../operations.md).

A filename in anchor description is not business identity: renaming a file with identical content/hash is still a replay. Canonical value, date, employee and sheet/row provenance remain subject to drift checks.

## Verification without private workbooks

`tests/fixtures/pak-sintetis.xlsx` is a deterministic six-sheet workbook: `Bulan`, `Jafung`, `Nilai SKP`, `AK_Fungsional`, `Daftar Pegawai (New)` and `PAK 2026`. All identities are synthetic. Two 2025 anchors have values 50 and 90; the projection reverses their order and includes cached 888/999 values that must not replace anchors. Generator and anomaly variants live in `tests/helpers/pak-workbook.ts`.

- Parser/buffer: `bun run test:unit tests/pak-workbook-import.test.ts tests/import-buffer-parsers.test.ts tests/pak-database-import.test.ts`.
- Disposable DB: `bun run test:integration tests/pak-workbook.integration.test.ts`. This checks masking, required references, rollback after the first anchor, audit/batch status and SHA-256 replay after renaming.
- UI: `bun run test:e2e e2e/pak-import.spec.ts --project chromium`. Headless Chromium logs in as ADMIN, uploads the fixture, previews, applies, and repeats without duplication; displayed results and persisted anchors/audit are checked together. The harness uses a disposable `*_test` DB and synthetic accounts/references; no production data, private workbook or user browser session is needed.
