# Module: Credit-Point Projection (PAK)

**Phase 4.** Projects monthly credit points (Angka Kredit) for functional
officers and detects the month each becomes eligible for promotion.

Source: `Proyeksi PAK.xlsx` (sheets `Data Pegawai`, `Nilai PAK`, `AK 2024`,
`PAK 2025`, `PAK 2026`, and the reference sheets seeded in Phase 1).

## Scope

- Record the anchor PAK figure per employee (`penetapan_pak`).
- Record the yearly performance rating (`skp_tahunan`).
- Compute the monthly PAK projection and the projected promotion month.

## Tables

`penetapan_pak`, `skp_tahunan` (new); references `pegawai`, `golongan`,
`jenjang_jabatan`, `predikat_skp`. No table stores monthly figures.

## Calculation logic

The spreadsheet hides these as cell formulas; here they are a use-case
(`HitungProyeksiPAK`):

```
AK 1 Tahun  = jenjang_jabatan.koefisien_tahunan × predikat_skp.pengali
AK 1 Bulan  = AK 1 Tahun / 12
PAK bulan-n = nilai_pak_lama + nilai_ak_integrasi + (AK 1 Bulan × n)
```

Promotion month = the first month where the running PAK reaches
`golongan.batas_atas` of the current grade.

Example: an *Ahli Madya* (koefisien 37.5) rated *Sangat Baik* (pengali 1.5)
earns `37.5 × 1.5 = 56.25` per year → `4.6875` per month.

## Why computed, not stored

The source sheet `AK 2024` already contains broken `#REF!` cells — the classic
failure mode of formula-in-cell projections. Storing only the anchor data
(`penetapan_pak`, `skp_tahunan`) and deriving the rest removes that fragility.
See [ADR 0004](../decisions/0004-computed-projections.md).

## Use-cases (planned)

- `Create/UpdatePenetapanPak`, `SetSkpTahunan(pegawaiId, tahun, predikat)`.
- `HitungProyeksiPAK(pegawaiId, tahun)` — returns 12 monthly figures + promotion month.
- `DaftarKenaikanPangkat(tahun)` — employees projected to be promotion-eligible.

## API & UI (planned)

- `GET/POST /api/v1/penetapan-pak`, `GET/POST /api/v1/skp-tahunan`.
- `GET /api/v1/pegawai/:id/proyeksi-pak?tahun=YYYY`.
- `/(dashboard)/pak` — projection table + promotion-eligibility list.
