# Module: Workforce Planning (ABK)

**Phase 3.** Tracks staffing need vs. availability per position, with a 3-year
projection — based on ABK (workload analysis), Kepka 182 Tahun 2024.

Source: `Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx` (per-satker
sheets `6500`–`6571`, plus the `Rekap` sheets).

## Initial population

The committed ABK fixture is a normalized, reviewable projection of the six
satker sheets. Bootstrap in this order so employee NIPs exist before names from
the ABK workbook are linked:

```bash
pnpm db:seed
pnpm db:import
pnpm db:backfill-katalog-jabatan            # dry-run: catalogue + alias plan
pnpm db:backfill-katalog-jabatan -- --apply
pnpm db:import-abk                          # dry-run and reconciliation report
pnpm db:import-abk -- --apply               # apply after reviewing the report
```

The workbook is a **one-time population source, not a recurring workflow.**
Once the data is in, positions and placements are maintained in the app: the
job catalogue at `/perencanaan/jabatan`, seats at `/perencanaan/peta-jabatan`,
placements at `/perencanaan/penempatan`, and the outstanding queue at
`/perencanaan/antrean`. See
`docs/decisions/2026-08-29-katalog-jabatan-kanonis.md`.

`db:import` resolves each roster job title to the catalogue and writes a
`PegawaiChangeLog` entry in the same transaction as the employee upsert, so the
transactional outbox holds even during initial population. Titles it cannot
resolve are left `null` and listed at the end of the run — never guessed.

Position names resolve through the `jabatan` catalogue and its aliases. A
workbook name with no matching catalogue entry or alias is reported as a
**blocker** — never created silently — because an unknown name is usually a
source typo rather than a new position. Resolve it by adding an alias in the
catalogue UI.

The importer only auto-links a unique normalized name in the same satker or an
explicit reviewed name-to-NIP override. Fuzzy matches never write data. A name
that now belongs to another satker is reported as a source conflict and remains
visible in the current satker's unassigned bucket. `Tugas Belajar` is shown as
an out-of-formasi status rather than being created as an ABK position.

## Scope

- Maintain budgeted positions (`formasi_jabatan`) per satker.
- Record yearly **Need** figures and the per-jenjang breakdown.
- Record who occupies each position (`penugasan_jabatan`).
- **Gap dashboard dua lapis**: `selisihRiil = kebutuhan − pegawaiTersedia`
  untuk satker, serta `selisihAktual = kebutuhan − terpetakanFormasi` untuk
  audit formasi, sliceable by satker, position, jenjang, and year.

## Tables

`formasi_jabatan`, `kebutuhan_pegawai`, `kebutuhan_pegawai_detail`,
`penugasan_jabatan` (all new in Phase 1 schema); references `unit_kerja`,
`jenjang_jabatan`, `pegawai`.

## Business rules

- The source spreadsheet is *wide* (2025/2026/2027 as column blocks). It is
  stored *long*: one `kebutuhan_pegawai` row per `(formasi_jabatan, tahun)`.
  All three years are seeded.
- `existingAktual` and `selisihAktual` are **computed live** from
  `penugasan_jabatan`, never stored. There is no manual "existing" figure
  anywhere in the schema — `PenugasanJabatan` aktual is the only source of
  "how many filled". See
  `docs/decisions/2026-08-31-retire-existing-manual.md`.
- `pegawaiTersedia` is the current snapshot of active PNS/CPNS/PPPK in the
  employee's authoritative satker. `PNS_TB` is excluded and shown separately.
  Unmapped/conflicting employees still count at satker level but do not fill a
  specific formasi.
- `existingAktual` is the valid current formasi mapping. Selecting another
  requirement year does not turn current staffing into a historical or future
  workforce snapshot; the response exposes `tanggalAcuan`.
- The `Definitif` / `Penugasan` columns (employee names as free text) map to
  `penugasan_jabatan` rows with `status_pengisian`.

## Use-cases (planned)

- `ListFormasiJabatan`, `Create/Update/DeleteFormasiJabatan`.
- `SetKebutuhanTahunan(formasiJabatanId, tahun, kebutuhan, detail[])`.
- `RekapSelisih(filter)` — gap aggregation for the dashboard.
- `RekomendasiPenugasan(formasiJabatanId)` — suggests active, unassigned
  employees in the same satker, ranked by jenis jabatan, jenjang, and name
  similarity. Admin confirmation creates `penugasan_jabatan`; imports never
  auto-create assignments.

## API & UI (planned)

- `GET/POST /api/v1/formasi-jabatan`, `GET/PATCH/DELETE /api/v1/formasi-jabatan/:id`.
- `GET/POST /api/v1/kebutuhan-pegawai`.
- `GET /api/v1/dashboard/rekap-abk`.
- `/(dashboard)/perencanaan` — ringkasan se-provinsi: satu `InsightBand` hero
  (persen pemenuhan, kalimat takeaway `ringkasHeadlineAbk` dengan arah + satker
  gap terbesar, satu deret chip yang menyambung komposisi statis
  non-nol dengan chip kebocoran non-nol yang bisa diklik —
  `KebocoranChips`, tautan ke `peta-jabatan?status=…&tahun=…` — lewat slot
  `chipsExtra`), lalu satu kartu tabel flat tanpa judul (`TabelKonsolidasiSatker`):
  satu baris per satker dengan agregat kebutuhan/tersedia/terpetakan/selisih
  dan tautan drill ke Peta Jabatan. Tidak ada lagi expand per-jabatan atau
  badge "N perlu validasi" di halaman ini — breakdown per jabatan cuma ada di
  Peta Jabatan. Matriks multi-tahun per satker × tahun ada di
  `/perencanaan/proyeksi`, bukan di sini.
- `/(dashboard)/perencanaan/peta-jabatan` — **permukaan tunggal formasi**: peta
  slot↔pengisi per satker per tahun plus aksi CRUD formasi (tambah/ubah/hapus,
  set kebutuhan) langsung dari barisnya. Daftar `/perencanaan/formasi` lama
  dilebur ke sini (redirect permanen); `/perencanaan/formasi/:id` tetap hidup
  sebagai halaman detail multi-tahun. Tampilan default satu satker; pencarian
  tanpa `satkerId` eksplisit menjangkau seluruh satker (`lintasSatker`).
- `/(dashboard)/perencanaan/proyeksi` — dashboard proyeksi multi-tahun
  (read-only), kebutuhan-vs-proyeksi per satker, overlay seluruh rencana
  (termasuk yang masih draft).
- `/(dashboard)/perencanaan/rencana` — redirect ke periode perencanaan aktif.
  `/perencanaan/rencana/:periodeId` adalah halaman kerja sesungguhnya:
  pegawai-sentris (cari pegawai, tombol "Buat Rencana" per baris dengan
  pegawai terkunci), rencana pengadaan (slot pegawai baru, tanpa pegawai) di
  bagian terpisah, dan aksi **Finalisasi** di level periode. Periode
  semesteran, global untuk seluruh instansi, dibuat otomatis (lazy, tanpa
  cron) lewat `EnsurePeriodePerencanaanAktifDanBerikutnya` — sistem selalu
  menjaga periode aktif + satu periode berikutnya tetap ada. Periode
  berikutnya baru terbuka untuk rencana baru setelah periode aktif
  difinalisasi. **Finalisasi bukan realisasi**: finalisasi hanya mengunci
  rencana periode itu (tidak bisa diedit/dihapus lagi) sebagai baseline
  urutan kronologis untuk periode berikutnya; data pegawai nyata
  (`PenugasanJabatan`) tidak tersentuh. Realisasi (`RealisasiRencanaPenugasan`)
  tetap aksi terpisah, per-baris, tersedia kapan saja terlepas dari status
  finalisasi periode.

Repo ini punya empat konsep periode berbeda, bukan satu sumbu dengan
granularitas berbeda. Jangan menyimpulkan semester sebagai sumbu ukur — angka
kebutuhan/proyeksi tetap tahunan (lihat ADR
`2026-08-23-dua-sumbu-periode.md`):

| Konsep | Grain | Peran |
|---|---|---|
| `KebutuhanPegawai.tahun` → Proyeksi, Peta Jabatan, RekapSelisih | Tahunan | **Sumbu ukur** — snapshot 31 Des |
| `PeriodePerencanaan` | Semester, global | **Batch kerja** — mengunci rencana sebagai baseline kronologis |
| `PeriodeKenaikanPangkat` | 4×/tahun, tanggal bebas | **Jendela setor usulan** |
| `PenilaianMutasi.periode` = `"2026-S1"` | Semester, string mentah | **Jendela penilaian** — tak pernah di-parse |

## Link to other modules

The `Rencana Alokasi` / `Akhir` / `final` working sheets show transfers being
used to close ABK gaps — this module feeds the **Transfer & Study Leave** module
(Phase 5) with the list of gaps to fill.
