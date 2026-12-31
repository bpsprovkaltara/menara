# Module: HR profile and dashboard

Employee profiles support ABK, PAK and transfer/study-assignment analysis. Initial sources include `Profile SDM Kaltara.xlsx` (all kaltara, satker sheets, Rangkuman1/2) and `Daftar Pegawai*.xls`; the SIMPEG roster is official, while analytical workbooks are not automatically authoritative.

## Scope

The employee list supports search and filters for satker, status, job type/level, employment status and gender. Detail includes identity, position, rank, education, service duration, history and documents. Dashboard aggregates replace workbook summaries. Models include `pegawai`, `unit_kerja`, `riwayat_jabatan`, `golongan`, `jabatan` and `jenjang_jabatan`; `profil_pengembangan` supplies analytical inputs.

## Business rules

`CreatePegawai`/`UpdatePegawai` use a shared Zod boundary schema. Current NIP validation permits 1–30 characters; the 18-digit target in old documents is not universally enforced. Service duration from `tmtCpns` and age from `tanggalLahir` are calculated, not stored. HR statistics aggregate satker, gender, five-year age bands (≤ 25 to ≥ 56), golongan, functional position and employment status. They count employees with status `AKTIF` or `CUTI`; retired, transferred and inactive records are excluded. The initial roster has no supervisor column; supervisors are managed in the application. Official position and formation position do not always match.

## API and screens

`GET`/`POST /api/v1/pegawai`, `GET`/`PATCH`/`DELETE /api/v1/pegawai/:id`, and `GET /api/v1/dashboard/statistik-sdm` are described in the [API](../api.md). HR CRUD is not automatically available to KEPALA/PEGAWAI. Screens are `/pegawai`, `/pegawai/:id`, and `/dashboard`; the `(dashboard)` route group is not a URL segment. Employee-facing accounts use `/saya`; filter sensitive data before passing it to clients.

## Data status, sync and accounts

- The **Status Data Kepegawaian** admin page (`/pegawai/status-data`) reports Master, ABK, PAK, transfer/study-assignment and account readiness. The former `/pegawai/kesehatan-data` URL permanently redirects for existing bookmarks.
- Excel import has preview and apply stages. Default **Gabung aman** (safe merge) retains employees absent from the file; **Snapshot penuh** (full snapshot) must be explicitly chosen and confirmed.
- The import dialog offers a template. The `Petunjuk` sheet describes required columns and date formats; examples are fictional.
- Blank optional fields do not erase existing values. Email, phone, supervisor, address, photo and account links remain managed in the application.
- An employee who is `AKTIF` or `CUTI` and has never had an account gets an active `PEGAWAI` account when created, imported, or updated to an eligible status. Employee, outbox, account and audit writes share one transaction. The random password is discarded.
- Existing accounts, including inactive and soft-deleted ones, are never changed by this process. Import and backfill list an employee for review when the account is inactive, deleted, or linked to an older record with the same NIP. An email used by another account (case-insensitive) leaves the employee without an account; import and backfill report it, and **Status Data Kepegawaian** lists it while the employee is `AKTIF`.
- Administrators can still create accounts from **Akses Akun**, change roles and activate or deactivate accounts. All account changes are audited.

See the [API](../api.md) for preview/digest/serializable and SAFE_MERGE/FULL_SNAPSHOT contracts. Employee mutation and outbox share a transaction. The [foundation decision](../fondasi-kepegawaian.md) constrains future roster ownership; do not assume every part of that direction is already implemented.

## References

[Database](../database.md), [glossary](../glossary.md), [PAK](proyeksi-pak.md), [ABK](perencanaan-abk.md).
