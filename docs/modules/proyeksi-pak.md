# Module: PAK projection

Computes the accumulation of functional Credit Points (Angka Kredit) and the estimated month the promotion threshold is reached. The historical analysis source is Proyeksi PAK.xlsx: Data Pegawai, Nilai PAK, AK2024, PAK2025/2026 and the reference sheets. The pure engine is in src/shared/utils/pak.ts; anchors and actual AK are stored, the projection result is computed.

## Model and scope

PenetapanPak stores the anchor/conventional/integration and the date. AkBulanan stores the input/final AK and the source MANUAL/SKP per month; skp_tahunan has been removed. The references are golongan, jenjang_jabatan, predikat_skp, ak_fungsional. SkenarioProyeksi/DetailSkenarioProyeksi store assumptions and do not replace historical anchors. PNS/PPPK are distinguished; PPPK is not assumed to have the PNS promotion threshold.

## Formula and limits

```text
Yearly AK = yearlyCoefficient × multiplier
Monthly AK = yearly AK / 12
PAK month n = initialPakValue + monthly AK × n
initialPakValue = oldPakValue + integrationAkValue
```

Example: Ahli Madya 37.5 × Sangat Baik 1.5 = 56.25/year, 4.6875/month. hitungProyeksiPak rounds to 4 decimals and gives 12 months, the end-of-year PAK, and the first month that reaches the upper limit (batasAtas). A null threshold or one not yet reached gives a null bulanKenaikanPangkat. hitungProyeksiBulanan accumulates the actual AK per month; manual input beats the SKP derivation through hitungAkFinal.

Scenario modes: FIXED_PREDIKAT, CUSTOM_BULANAN, MANUAL_AK, AKTUAL_PLUS_PROYEKSI. A multi-year projection uses a per-month AK callback and a horizon limit; future assumptions must be visible as a projection, not a certainty of promotion. The choice of anchor/date and other eligibility is in the use case/contract tests.

## Why it is computed

The historical AK2024 sheet has #REF!; formulas in cells are prone to drift. Storing the anchor and actual input and computing the result through tested functions keeps traceability. [ADR 0004](../adr/0004-computed-projections.md) explains the original decision; the input's evolution is in the migrations/schema.

## API and screens

CRUD /api/v1/penetapan-pak, /api/v1/ak-bulanan; GET /api/v1/pegawai/:id/proyeksi-pak, the scenario route skenario-proyeksi and the proposal/recommendation routes follow the [API inventory](../api.md). /api/v1/skp-tahunan is not an active endpoint. The UI is at /kenaikan-pangkat and the staff detail, not the old /pak design. Invalid input/actor/scope and anchor boundaries are tested in pak-engine, pak-anchor, pak-projection-use-cases.

## Import and integrity

A .xls/.xlsx workbook of 20 MB, ADMIN/SUPER_ADMIN, preview before apply. Anchor/reference/rank/position blockers and canonical drift must be resolved. The SHA-256 is the batch identity; APPLIED returns alreadyApplied. The reference, anchor, audit, and batch status are atomic; the preview/report mask NIP/PII. [Database](../database.md), [API](../api.md), [operations](../operations.md).

The file name in the anchor description is not a business identity:
renaming a file with the same content/hash is still a replay. The canonical values,
date, staff, and the sheet/row provenance are still checked for drift.

## Proof without a private workbook

`tests/fixtures/pak-sintetis.xlsx` is a deterministic six-sheet workbook:
`Bulan`, `Jafung`, `Nilai SKP`, `AK_Fungsional`, `Daftar Pegawai (New)`,
and `PAK 2026`. All identities are synthetic. The two 2025 anchors are worth 50 and
90; the projection is in reverse order and holds a cache of 888/999 that must not
replace an anchor. The builder and the anomaly variants are in
`tests/helpers/pak-workbook.ts`.

- Parser/buffer: `bun run test:unit tests/pak-workbook-import.test.ts tests/import-buffer-parsers.test.ts tests/pak-database-import.test.ts`.
- Disposable DB: `bun run test:integration tests/pak-workbook.integration.test.ts`.
  It proves rejection masking, required references, rollback after the first
  anchor, the audit/batch status, and the SHA-256 replay after the file name changes.
- Real UI: `bun run test:e2e e2e/pak-import.spec.ts --project chromium`.
  Headless Chromium logs in as ADMIN, uploads the fixture in the
  Import PAK dialog, reviews the preview, applies, then repeats without duplication.
  The displayed result and the stored anchor/audit are checked together. The harness
  prepares accounts and references on a disposable `*_test` DB; it does not
  need production data, a private workbook, or a user's browser session.
