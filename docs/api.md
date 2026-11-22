# Menara API

## Summary

Development http://localhost:3002; start/image port 3001; production is recorded as https://menara.kaltarastats.id. Domain resources at /api/v1, consumer sync at /api/sync/v1. There is no guarantee that all endpoints have identical auth/shape; the route source and contract tests are the source of truth.

The response adapter: success 200 `{"success":true,"data":[],"total":42}`, created 201 `{"success":true,"data":{...}}`, delete 204 without a body. Typed errors use error/code and the validation details if any. Error 400 validation, 401 invalid session/key, 403 permission/scope, 404 not found, 409 conflict, 500 unknown; do not return a stack/SQL/PII.

An example list without data:
```json
{"success":true,"data":[],"total":0}
```
Example domain data uses synthetic identifiers/names; entities are serialized with toJSON and metadata goes through the second argument of ok.

## Authentication

/api/v1 uses the NextAuth session cookie, refreshing the active account/activeRole from the DB. requireWrite = SUPER_ADMIN/ADMIN; requireRole takes an explicit list. KEPALA gets the leadership surfaces it is permitted, PEGAWAI the /saya area; neither is an implicit HR CRUD permission. GET /api/v1/pegawai is only SUPER_ADMIN/ADMIN.

Sync uses Authorization: Bearer of an active client key with the scope pegawai:read. The internal lookup chooses Bearer if the Authorization header exists; without it, it supports the legacy X-Internal-Api-Key. The raw key is not logged/stored; ApiClient uses a hash. The coarse proxy gate does not replace route/object authorization. The actor and the resource scope must be checked together.

## Health and observability

GET /api/health is public, dynamic, with a SELECT 1 query. A healthy DB 200 `{"status":"ok","version":"0.1.0"}`; a failed DB 503 `{"status":"degraded"}`. This infra endpoint is outside the domain envelope. The Docker/Compose health uses r.ok; there is no /livez,/readyz,/metrics defined in the repo. Domain audit/notifications are listed in the inventory; operator dashboards/alerts in [operations](operations.md).

## Staff and roster sync

GET /api/v1/pegawai uses search, unitKerjaId, atasanId, status, jenisJabatan, jenjangJabatanId, statusKepegawaian, jenisKelamin, role, page>=1, limit 1–100 (default 20). POST requires unitKerjaId, nip (1–30 characters according to the active schema), namaLengkap, email, jabatan, jenisJabatan, golongan, tanggalMasuk; kinaraUserId is optional/nullable. Do not claim an 18-digit NIP as an active validation.

POST `/api/v1/pegawai/sync/preview` and `/api/v1/pegawai/sync/apply` use a multipart field `file` in .xls/.xlsx format, at most 20 MB; the mode is SAFE_MERGE (default, ADMIN/SUPER_ADMIN) or FULL_SNAPSHOT (SUPER_ADMIN only). Preview gives planDigest, counts, warnings, canApply. Apply rebuilds the plan in a serializable transaction and rejects a stale digest with 409; a FULL_SNAPSHOT that deactivates staff needs confirmFullSnapshot=true.

SAFE_MERGE does not deactivate staff who are not in the workbook. An empty optional cell does not delete a local value; email, nomorHp, supervisor, photo, address, and account linkage are protected. PENSIUN/PINDAH/CUTI are kept; a NON_AKTIF that is not soft-deleted yet can be reactivated. FULL_SNAPSHOT soft-deletes the missing AKTIF/CUTI, changes the status to NON_AKTIF, deactivates active accounts, and produces DELETE tombstones in one transaction together with the audit. A soft-deleted NIP is rejected, not restored. The direct apply endpoint without a preview has been removed. The template GET /pegawai/template-sinkronisasi.xlsx is authenticated, with the sheets Pegawai/Petunjuk (Instructions) and fictional examples.

This roster and CRUD API is still active; the decision to make the monthly import the only path is in [fondasi](fondasi-kepegawaian.md) and must not be claimed as done.

## ABK and PAK import

POST /api/v1/import/{abk,pak}/preview and /apply, only SUPER_ADMIN/ADMIN, the Node runtime. A multipart .xls/.xlsx file, at most 20 MB. Preview before apply; apply rebuilds the plan, and a blocker fails the mutation. ABK matches the normalized name uniquely within a satker or a reviewed override; fuzzy matching does not write. An unknown catalog name, unmatched rows, or a satker conflict become a blocker. The formation/needs/details/filling are applied atomically.

PAK validates anchors, position/rank/AK references, rejected rows, and conflicts/canonical drift. The SHA-256 is the batch identity; the same APPLIED batch returns alreadyApplied. The reference update, PenetapanPak, audit, and batch are one transaction. All previews/reports mask NIP/PII.

## Sync and internal lookup

GET /api/sync/v1/pegawai/snapshot is keyset, the snapshotCursor of the first page stays the same until all pages are done. GET changes?since=cursor uses a monotonic decimal cursor; a cursor ahead of the high-water mark gives 400. A state snapshot is not a diff: idempotent upsert → local commit → store nextCursor. A tombstone DELETE/deleted:true is deactivated, not hard deleted.

GET /api/internal/pegawai?nip=… or ?ids=id1,id2,… is a minimized lookup; without a parameter, 400. The payload is the same as sync, excluding address, date of birth, religion, role, kinaraUserId; nomorHp is restricted. The full field/cursor contract is in [sync-api](sync-api.md).

## Staff services (Layanan kepegawaian)

The `/api/v1/layanan/*` routes only check the session (`requireSession`) and forward `session.user.id`; the role, gates, and object access are re-read from the DB by the use case. A ticket that does not exist and one that may not be seen are both 404. There is no GET for a ticket list or detail: pages call a composition resolver. The schemas are in `src/shared/validations/layanan.validation.ts`, all `.strict()`.

| Endpoint | Body | Success |
|---|---|---|
| `POST /api/v1/layanan/tiket` | `multipart/form-data`. `buatTiketSchema`: `laci: "KONSULTASI"`, or `laci: "PERMINTAAN"` with `jenisPermintaan` `PERUBAHAN_DATA` (+ `kategoriPerubahanData` `PRESENSI`/`DATA_KEPEGAWAIAN`) or `SALINAN_SK` (without a category); `judul` 5–150, `uraian` 0–5000, `kirimKeProvinsi` `"true"`/`"false"`; `lampiran` repeated (≤ 3) | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/balasan` | `multipart/form-data`. `balasTiketSchema`: `isi` 0–5000; `lampiran` repeated (≤ 3) | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/status` | `ubahStatusTiketSchema`: `ke` `SELESAI`/`DIKABULKAN`/`DITOLAK`/`DITERUSKAN`/`DIBATALKAN`, `catatan` 1–2000 (required according to the transition table of spec §9.1) | 200 `{ status }` |
| `POST /api/v1/layanan/tiket/:id/permintaan` | JSON. `bukaPermintaanSchema`: `jenisPermintaan: "PERUBAHAN_DATA"`, `kategoriPerubahanData`, `judul` 5–150, `uraian` 1–5000. Only the answerer of an OPEN consultation (TERBUKA) | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/dibaca` | – | 204 |
| `GET /api/v1/layanan/tiket/:id/lampiran/:lampiranId` | – | 200 binary, `Content-Disposition: attachment`, `nosniff`, `Cache-Control: private, no-store` |
| `GET /api/v1/layanan/pemberitahuan` | – | 200 `{ items, total }`, the label is only a number |

Attachments (R4, [spec](modules/layanan-lampiran-spec.md), [ADR 0015](adr/0015-lampiran-tiket-bytea.md)): PDF/JPEG/PNG detected from magic bytes, 1 B–5 MB per file, a request body of at most 16 MB. A message is valid if it holds text or at least one attachment. The attachment reader is the same as the ticket reader; a `lampiranId` that belongs to another ticket is also 404.

If an error has a reason, `details` is exactly `{ alasan }`: 400 `TIDAK_TERDAFTAR`, `CATATAN_WAJIB`, `LAMPIRAN_PETUGAS_WAJIB` (SALINAN_SK granted before the officer attaches a file), `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BESAR`, `LAMPIRAN_TIPE_TIDAK_DIIZINKAN`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_KOSONG`; 403 `AKTOR` (an account without a pegawai is also 403, without a reason); 409 `TIKET_DITUTUP`, `STATUS_SUDAH_BERUBAH`, `ASAL_BUKAN_KONSULTASI_TERBUKA`, a closed-gate reason (`SATKER_TIDAK_TERDATA`, `KEPALA_SUBBAGIAN_KOSONG`, `JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA`, `TIM_SDM_KOSONG`), `LAYANAN_BELUM_DAPAT_MENJAWAB`. The full list per slice is in the spec `modules/layanan-konsultasi-spec.md` §10.4; the decision is in [ADR 0016](adr/0016-layanan-tiket.md).

## Endpoint inventory

The table records the export methods in the route source. The guard column is the functions used in that file; the permission of each method, the request schema, and the serialization are best read in the route and tests, especially if GET/write differ. The segment :id means an App Router parameter. The NextAuth auth endpoints are managed by the export handler.

| Method | Path | Guard in the file |
|---|---|---|
| GET | `/api/health` | see the route source |
| GET | `/api/internal/pegawai/:id` | see the route source |
| GET | `/api/internal/pegawai` | `requireApiClient`, `validateInternalApiKey` |
| GET | `/api/sync/v1/pegawai/changes` | `requireApiClient` |
| GET | `/api/sync/v1/pegawai/snapshot` | `requireApiClient` |
| DELETE | `/api/v1/ak-bulanan/:id` | `requireWrite` |
| GET, POST | `/api/v1/ak-bulanan` | `requireHrRead`, `requireWrite` |
| POST | `/api/v1/api-clients/:id/rotate` | `requireRole` |
| DELETE | `/api/v1/api-clients/:id` | `requireRole` |
| GET, POST | `/api/v1/api-clients` | `requireRole` |
| GET | `/api/v1/audit` | `requireRole`, `requireHrRead`, `requireRole` |
| GET | `/api/v1/dashboard/kenaikan-pangkat/ringkasan` | `requireDashboardRead` |
| GET | `/api/v1/dashboard/kenaikan-pangkat` | `requireDashboardRead` |
| GET | `/api/v1/dashboard/rekap-abk` | `requireRole` |
| GET | `/api/v1/dashboard/statistik-sdm` | `requireScoped` |
| GET, PATCH, DELETE | `/api/v1/dokumen-kepegawaian/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/dokumen-kepegawaian` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/formasi-jabatan/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/formasi-jabatan` | `requireRole`, `requireWrite` |
| PATCH, DELETE | `/api/v1/fungsi-tim/:id` | `requireWrite` |
| GET, POST | `/api/v1/fungsi-tim` | `requireDashboardRead`, `requireWrite` |
| POST | `/api/v1/import/abk/apply` | `requireWrite` |
| POST | `/api/v1/import/abk/preview` | `requireRole` |
| POST | `/api/v1/import/pak/apply` | `requireWrite` |
| POST | `/api/v1/import/pak/preview` | `requireRole` |
| DELETE | `/api/v1/jabatan/:id/alias/:aliasId` | `requireWrite` |
| POST | `/api/v1/jabatan/:id/alias` | `requireWrite` |
| PUT | `/api/v1/jabatan/:id/pengganti` | `requireWrite` |
| PATCH | `/api/v1/jabatan/:id` | `requireWrite` |
| GET, POST | `/api/v1/jabatan` | `requireDashboardRead`, `requireWrite` |
| PATCH, DELETE | `/api/v1/jabatan-penugasan/:id` | `requireWrite` |
| GET, POST | `/api/v1/jabatan-penugasan` | `requireDashboardRead`, `requireWrite` |
| GET, POST | `/api/v1/kebutuhan-pegawai` | `requireRole`, `requireWrite` |
| GET | `/api/v1/layanan/pemberitahuan` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/balasan` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/dibaca` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/permintaan` | `requireSession` |
| GET | `/api/v1/layanan/tiket/:id/lampiran/:lampiranId` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/status` | `requireSession` |
| POST | `/api/v1/layanan/tiket` | `requireSession` |
| GET | `/api/v1/notifikasi` | `requireScoped` |
| GET | `/api/v1/pegawai/:id/proyeksi-pak` | `requireSession` |
| GET | `/api/v1/pegawai/:id/riwayat-tim` | `requireScoped` |
| GET, PATCH, DELETE | `/api/v1/pegawai/:id` | `requireRole`, `requireWrite` |
| GET, POST | `/api/v1/pegawai` | `requireRole`, `requireWrite` |
| POST | `/api/v1/pegawai/sync/apply` | `requireWrite` |
| POST | `/api/v1/pegawai/sync/preview` | `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/penetapan-pak/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/penetapan-pak` | `requireRole`, `requireWrite` |
| DELETE | `/api/v1/penilaian-mutasi/:id` | `requireWrite` |
| POST | `/api/v1/penilaian-mutasi/rescore-batch` | `requireWrite` |
| GET, POST | `/api/v1/penilaian-mutasi` | `requireRole`, `requireWrite` |
| DELETE | `/api/v1/penilaian-tugas-belajar/:id` | `requireWrite` |
| POST | `/api/v1/penilaian-tugas-belajar/rescore-batch` | `requireWrite` |
| GET, POST | `/api/v1/penilaian-tugas-belajar` | `requireRole`, `requireWrite` |
| PATCH, DELETE | `/api/v1/penugasan-jabatan/:id` | `requireWrite` |
| POST | `/api/v1/penugasan-jabatan/batch` | `requireWrite` |
| GET, POST | `/api/v1/penugasan-jabatan` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/periode-kenaikan-pangkat/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/periode-kenaikan-pangkat` | `requireHrRead`, `requireWrite` |
| POST | `/api/v1/periode-perencanaan/:id/finalisasi` | `requireWrite` |
| GET | `/api/v1/periode-perencanaan/:id` | `requireRole` |
| GET, POST | `/api/v1/profil-pengembangan` | `requireHrRead`, `requireWrite` |
| GET | `/api/v1/ranking` | `requireRole` |
| DELETE | `/api/v1/rekomendasi/:id` | `requireScoped` |
| GET, POST | `/api/v1/rekomendasi` | `requireScoped`, `requireScoped` |
| POST | `/api/v1/rencana-penugasan/:id/realisasi` | `requireWrite` |
| PATCH, DELETE | `/api/v1/rencana-penugasan/:id` | `requireWrite` |
| GET, POST | `/api/v1/rencana-penugasan` | `requireScoped`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/riwayat-jabatan/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/riwayat-jabatan` | `requireHrRead`, `requireWrite` |
| GET | `/api/v1/saran-promosi` | `requireScoped` |
| GET, DELETE | `/api/v1/skenario-proyeksi/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/skenario-proyeksi` | `requireHrRead`, `requireWrite` |
| PATCH, DELETE | `/api/v1/tim-kerja/:id/anggota/:keanggotaanId` | `requireWrite` |
| POST | `/api/v1/tim-kerja/:id/anggota` | `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/tim-kerja/:id` | `requireScoped`, `requireWrite` |
| GET, POST | `/api/v1/tim-kerja` | `requireScoped`, `requireWrite` |
| PUT | `/api/v1/unit-kerja/:id/kepala` | `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/unit-kerja/:id` | `requireHrRead`, `requireWrite`, `requireRole` |
| GET, POST | `/api/v1/unit-kerja` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/usulan-kenaikan-pangkat/:id` | `requireHrRead`, `requireScoped`, `requireWrite` |
| GET, POST | `/api/v1/usulan-kenaikan-pangkat` | `requireHrRead`, `requireWrite` |

## References

[Database](database.md), [architecture](architecture.md), [development](development.md), [operations](operations.md), [glossary](glossary.md). Source: `src/app/api/`, `src/shared/validations/`, `src/shared/lib/authz.ts`, `src/interface-adapters/http/`; test `tests/pegawai-routes.test.ts`, `tests/pegawai-sync-routes.test.ts`, `tests/pegawai-sync-contract.test.ts`, `tests/internal-pegawai-route.test.ts`, and the related domain tests.
