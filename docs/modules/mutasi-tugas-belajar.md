# Module: transfers and study assignments

Scores inform analysis and the order of leadership consideration; they do not replace approval or an appointment decree. The source worksheet is `Database Pegawai BPS Se-Kaltara Revisi.xlsx` (Mutasi, Tugas Belajar, Database, Keterangan Mutasi/TBIB). Point tables are `parameter_poin` and are **unregulated**; BPS Regulation 4/2022 is not evidence for these scores. The [service decision](../layanan-kepegawaian.md) maintains this distinction.

## Scope and model

Transfer scores use length of service and family; study-assignment scores use experience and development. `penilaian_mutasi`/`penilaian_tugas_belajar` store totals/results per employee and period; `profil_pengembangan` and `parameter_poin` hold inputs and rules. Details are calculated rather than stored. The product's desired Kaltara service duration has no separate new anchor in the foundation decision.

## Scoring parameters

These are worksheet/seed baseline values, not code constants or legal endorsement. Read the current `parameter_poin` table before stating active values.

| Transfer | Value → points |
|---|---|
| Kaltara service | 0–23 months → 0; 24–95 → 5; 96–500 → 10 |
| Spouse | Together → 0; single → 5; separated → 10 |
| Parents/family | Together → 0; single → 5; separated → 10 |

| Study assignment | Value → points |
|---|---|
| Team lead experience | Yes → 5; no → 0 |
| Budget manager | Yes → 5; no → 0 |
| Change agent | CC → 10; CA → 5; no → 0 |
| Internal IST selection | Passed → 10; nominated → 5; no → 0 |

Weights and ranges can change through the table; do not hardcode them. `PenilaianMutasi.periode` is a raw string such as `2026-S1`, not a planning period.

## Flow, API and UI

The `HitungSkorMutasi`/`HitungSkorTugasBelajar` use cases combine profile, service length and parameters and persist totals. Ranking supports prioritization; it is not automatic approval. GET/POST `/api/v1/penilaian-mutasi` and `/api/v1/penilaian-tugas-belajar`, bulk-rescore routes and `/api/v1/ranking` are covered by the [API](../api.md). `/mutasi` includes study assignments. Enforce role and scope when selecting an employee; do not log sensitive family data.

## Module relationships

[ABK](perencanaan-abk.md) gaps inform transfer needs. Actual placement is a recorded human action, not an automatic ranking result. The early service-request phase does not include transfer, study assignment, promotion or leave applications. See [HR profile](profil-sdm.md), [database](../database.md) and [foundation](../fondasi-kepegawaian.md).
