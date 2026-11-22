# Module: HR profile and dashboard

The staff profile is the basis of ABK, PAK, and the transfer/study assignment analysis. The initial sources are Profile SDM Kaltara.xlsx (all kaltara, the satker sheets, Rangkuman 1/2) and Daftar Pegawai*.xls; the SIMPEG roster is the official source, an analysis workbook is not automatically authoritative.

## Scope

A staff list with search/filters for satker, status, position type/level, employment status, and sex. The detail shows identity, position, rank, education, length of service, history, and documents. The aggregate dashboard replaces the workbook summaries. The models pegawai/unit_kerja/riwayat_jabatan/golongan/jabatan/jenjang_jabatan; profil_pengembangan provides the analysis input.

## Business rules

CreatePegawai/UpdatePegawai use a Zod schema shared at the boundary. The active validation is a nip length of 1–30; the 18-digit NIP target in old documents is not enforced universally. Length of service from tmtCpns and age from tanggalLahir are computed, not stored. Dashboard aggregation comes from the HR statistics query; categories satker, sex, age, education, length of service, employment status. A supervisor column is not in the initial roster; the supervisor is set from the application. The official position and the formation do not always match.

## API and screens

GET/POST /api/v1/pegawai, GET/PATCH/DELETE /api/v1/pegawai/:id, GET /api/v1/dashboard/statistik-sdm. Method permissions follow the [API](../api.md); HR CRUD is not automatically available to KEPALA/PEGAWAI. Screens /pegawai, /pegawai/:id, /dashboard; the route group (dashboard) is not a URL segment. The employee-facing account is at /saya and sensitive information is filtered before the client.

## Data status, sync, and accounts

- The admin menu **Status Data Kepegawaian** (`/pegawai/status-data`) shows the readiness of Master, ABK, PAK, Transfer/Study Assignment, and Accounts. The old URL `/pegawai/kesehatan-data` is redirected permanently so old bookmarks keep working.
- Excel import uses two stages: preview then apply. The default mode **Gabung aman** (Safe merge) does not deactivate staff who are not in the file; **Snapshot penuh** (Full snapshot) must be chosen and confirmed explicitly.
- The template can be downloaded from the import dialog. The sheet `Petunjuk` explains the required columns and the date format; the sample data is fictional.
- A blank in an optional column does not erase old data. Email, phone number, supervisor, address, photo, and the account link are still managed from the application.
- A login account is created per staff member from the **Akses Akun** section on the detail page. The default role is `PEGAWAI`; an admin can set the role and activate or deactivate the account. All account changes are recorded in the audit log.

The preview/digest/serializable contract and SAFE_MERGE/FULL_SNAPSHOT are in the [API](../api.md). A staff mutation and the outbox are one transaction. The foundation decision limits roster data ownership in the future; do not assume that whole direction has been applied: [foundation](../fondasi-kepegawaian.md).

## References

[Database](../database.md), [glossary](../glossary.md), [PAK](proyeksi-pak.md), [ABK](perencanaan-abk.md).
