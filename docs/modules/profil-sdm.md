# Module: Profil SDM & Dashboard

**Phase 2 — MVP.** The enriched employee module. Every other module depends on a
complete `pegawai` table, so this is built first.

Source: `Profile SDM Kaltara.xlsx` (sheet `all kaltara` + per-satker sheets,
`Rangkuman_1`/`Rangkuman_2`) and `Daftar Pegawai_*.xls`.

## Scope

- Full CRUD for the expanded `pegawai` entity (Phase 1 added the columns).
- Employee **list** with search and filters: satker, status, `jenis_jabatan`,
  `jenjang_jabatan`, `status_kepegawaian`, gender.
- Employee **detail** page: personal data, position, grade, education, length of
  service, position history (`riwayat_jabatan`), documents.
- **Statistics dashboard** — replaces the `Rangkuman` sheets.

## Tables

`pegawai`, `unit_kerja` (satker), `riwayat_jabatan`, `golongan`,
`jenjang_jabatan`. No new tables.

## Use-cases & business rules

- Extend `CreatePegawai` / `UpdatePegawai` to cover the new fields with Zod
  validation. Validate NIP = 18 digits.
- `HitungMasaKerja(pegawai)` — length of service computed from `tmt_cpns` to the
  current date (never stored; see ADR 0004).
- `HitungUsia(pegawai)` — age computed from `tanggal_lahir`.
- `RingkasanStatistikSDM` — aggregates for the dashboard: head-count by satker,
  gender, age group, education level, length-of-service band, `status_kepegawaian`.

## API (planned)

Extends the existing `/api/v1/pegawai` resource:

- `GET /api/v1/pegawai` — add filters listed above.
- `GET /api/v1/pegawai/:id` — include relations for the detail page.
- `GET /api/v1/dashboard/statistik-sdm` — aggregate counts.

## UI (planned)

- `/(dashboard)/pegawai` — list + filters + pagination.
- `/(dashboard)/pegawai/[id]` — detail.
- `/(dashboard)/dashboard` — replace placeholder stat cards with real charts.

## Notes

The roster imported in Phase 1 has no `atasan_id` (supervisor) — the source
spreadsheet does not record reporting lines. Supervisor links are set later via
the employee edit form.

## Status data, sinkronisasi, dan akun

- Menu admin **Status Data Kepegawaian** (`/pegawai/status-data`) menunjukkan kesiapan Master, ABK, PAK, Mutasi/TB, dan Akun. URL lama `/pegawai/kesehatan-data` dialihkan permanen agar bookmark lama tetap bekerja.
- Import Excel memakai dua tahap: preview lalu apply. Mode baku **Gabung aman** tidak menonaktifkan pegawai yang tidak ada dalam file; **Snapshot penuh** harus dipilih dan dikonfirmasi secara eksplisit.
- Template dapat diunduh dari dialog import. Sheet `Petunjuk` menjelaskan kolom wajib dan format tanggal; data contoh bersifat fiktif.
- Blank pada kolom opsional tidak menghapus data lama. Email, nomor HP, atasan, alamat, foto, dan tautan akun tetap dikelola dari aplikasi.
- Akun login dibuat per pegawai dari bagian **Akses Akun** pada halaman detail. Default role adalah `PEGAWAI`; admin dapat mengatur role serta mengaktifkan atau menonaktifkan akun. Semua perubahan akun dicatat dalam audit log.
