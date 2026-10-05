# Module: Transfer & Study Leave

**Phase 5.** Scores and ranks employees for transfer (mutasi) and study/learning
leave (tugas belajar / ijin belajar) eligibility. The point table is the
office worksheet in `parameter_poin`. It is **tidak diatur**: Peraturan BPS
Nomor 4 Tahun 2022 is a placement regulation, not this score table. See
`docs/superpowers/specs/2026-09-26-layanan-kepegawaian-keputusan.md`.

Source: `Database Pegawai BPS Se-Kaltara Revisi.xlsx` (sheets `Mutasi`,
`Tugas Belajar`, `Database`, and the reference sheets `Keterangan Mutasi` /
`Keterangan TBIB` seeded into `parameter_poin` in Phase 1).

## Scope

- Score transfer eligibility from length of service + family situation.
- Score study-leave eligibility from development experience.
- Rank employees to support leadership prioritisation.

## Tables

`penilaian_mutasi`, `penilaian_tugas_belajar` (new); reads `profil_pengembangan`
and `parameter_poin`. Point breakdowns are computed, not stored.

## Scoring rules (configurable via `parameter_poin`)

**Transfer (MUTASI)** — total of three criteria:

| Criterion | Values → points |
|---|---|
| Length of service in Kaltara | 0–23 mo → 0 · 24–95 → 5 · 96–500 → 10 |
| Spouse situation | Together → 0 · Single → 5 · Separated → 10 |
| Parents/family situation | Together → 0 · Single → 5 · Separated → 10 |

**Study leave (TBIB)** — total of four criteria:

| Criterion | Values → points |
|---|---|
| Team-leader experience | Yes → 5 · No → 0 |
| Budget manager | Yes → 5 · No → 0 |
| Change agent | CC → 10 · CA → 5 · None → 0 |
| Internal selection test (IST) | Passed → 10 · Nominated → 5 · None → 0 |

Point values are **not hard-coded** — they live in `parameter_poin` so an admin
can adjust them when the regulation changes.

## Use-cases (planned)

- `HitungSkorMutasi(pegawaiId, periode)` — sums criteria from `profil_pengembangan`
  + length of service against `parameter_poin`; persists the total to `penilaian_mutasi`.
- `HitungSkorTugasBelajar(pegawaiId, periode)` — same for `penilaian_tugas_belajar`.
- `RankingKelayakan(modul, periode, filter)` — ordered eligibility list.

## API & UI (planned)

- `GET/POST /api/v1/penilaian-mutasi`, `GET/POST /api/v1/penilaian-tugas-belajar`.
- `GET /api/v1/ranking?modul=MUTASI|TBIB&periode=...`.
- `/(dashboard)/mutasi` — ranked eligibility tables with score breakdown.

## Link to other modules

Consumes the gap list from the **Workforce Planning (ABK)** module (Phase 3):
transfers are the mechanism that closes ABK `selisih`.
