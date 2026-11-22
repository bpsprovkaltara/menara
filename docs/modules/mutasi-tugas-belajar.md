# Module: Transfer and study assignment

The score helps analysis and the order of leadership's consideration; it does not replace a permit/SK. The source worksheet is Database Pegawai BPS Se-Kaltara Revisi.xlsx (Mutasi, Tugas Belajar, Database, Keterangan Mutasi/TBIB). The points table is parameter_poin and has the status **not regulated**; BPS Regulation 4/2022 is not evidence for this score table. The [service decisions](../layanan-kepegawaian.md) keep that boundary.

## Scope and model

The transfer score comes from length of service and family; the study assignment score from experience/development. penilaian_mutasi/penilaian_tugas_belajar store the total/result per staff/period; profil_pengembangan and parameter_poin store the input/rules. The detail is computed, not stored; the length of service in Kaltara that the product expects does not yet have a separate new anchor in the foundation decision.

## Score parameters

The values below record the worksheet/seed baseline, not a code constant or a legal endorsement. Read the actual parameter_poin before concluding the active values.

| Transfer | Value → points |
|---|---|
| Length of service in Kaltara |0–23 months→0; 24–95→5; 96–500→10|
| Spouse |Together→0; Single→5; Separated→10|
| Parents/family |Together→0; Single→5; Separated→10|

| Study assignment | Value → points |
|---|---|
| Team leader experience |Yes→5; No→0|
| Budget manager |Yes→5; No→0|
| Change agent |CC→10; CA→5; No→0|
| Internal IST selection |Passed→10; Nominated→5; No→0|

Weights/ranges can change through the table, not hardcoded. PenilaianMutasi.periode is a raw string such as 2026-S1, not a planning period.

## Flow, API, and UI

The use cases HitungSkorMutasi/HitungSkorTugasBelajar combine the profile, length of service, and parameters and store the total. The ranking module helps prioritize; it is not an automatic approval. GET/POST /api/v1/penilaian-mutasi and /api/v1/penilaian-tugas-belajar, the bulk-rescore route, and /api/v1/ranking follow the [API](../api.md). The UI /mutasi includes study assignments. Role/scope must be checked when choosing staff; sensitive family data is not logged.

## Relation to other modules

The gap from [ABK](perencanaan-abk.md) helps determine the transfer need. Actual placement is a recorded human action, not an automatic result of the ranking. The early-phase service requests do not cover submitting a transfer/study assignment/promotion/leave. [HR profile](profil-sdm.md), [database](../database.md), [foundation](../fondasi-kepegawaian.md).
