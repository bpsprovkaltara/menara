# Menara API

## Summary

Development uses http://localhost:3002. Start and image runs use port 3001. The documented production URL is https://menara.kaltarastats.id. Domain routes live under `/api/v1` and the consumer Sync API under `/api/sync/v1`. Check each route and contract test for its authorization and response.

The response adapter returns 200 for reads, 201 for creation and 204 with no body for deletes. Typed failures use `error`, `code` and optional validation details. Statuses are 400 for validation, 401 for invalid sessions or keys, 403 for permissions, 404 for missing records, 409 for conflict and 500 for unknown errors. Public errors omit stack traces, SQL and PII. Serialize entities with `toJSON` and put list metadata in the second argument to `ok`.

```json
{"success":true,"data":[],"total":0}
```

## Authentication

`/api/v1` uses a NextAuth session cookie and reloads the active account and role from the database. `requireWrite` grants SUPER_ADMIN and ADMIN. `requireRole` checks an explicit list. KEPALA uses its scoped leadership views and PEGAWAI uses `/saya`. `GET /api/v1/pegawai` is restricted to SUPER_ADMIN and ADMIN.

Employee sync requires `Authorization: Bearer` with an active client key scoped to `pegawai:read`. Internal lookup uses Bearer when Authorization is present and supports legacy `X-Internal-Api-Key` otherwise. `ApiClient` stores a hash. Keep raw keys out of storage and logs. The proxy is a coarse gate. Routes enforce both actor and object scope.

## Health and observability

Public dynamic `GET /api/health` runs `SELECT 1`. Success is 200 `{"status":"ok","version":"0.1.0"}` using the version from `package.json`. DB failure is 503 `{"status":"degraded"}`. Docker and Compose test the HTTP result. See the inventory for domain audit and notifications. [Operations](operations.md).

## Employees and roster synchronization

<a id="pegawai-dan-sinkronisasi-roster"></a>

`GET /api/v1/pegawai` filters by `search`, `unitKerjaId`, `atasanId`, `status`, `jenisJabatan`, `jenjangJabatanId`, `statusKepegawaian`, `jenisKelamin` and `role`. `page` starts at 1 and `limit` allows 1–100 (default 20). POST requires `unitKerjaId`, `nip` (1–30 characters), `namaLengkap`, `email`, `jabatan`, `jenisJabatan`, `golongan` and `tanggalMasuk`. `kinaraUserId` is optional and nullable.

`POST /api/v1/pegawai/sync/preview` and `POST /api/v1/pegawai/sync/apply` take a multipart `file` in `.xls` or `.xlsx` up to 20 MB. `SAFE_MERGE` is the default for ADMIN or SUPER_ADMIN. `FULL_SNAPSHOT` is SUPER_ADMIN only. Preview supplies `planDigest`, counts, warnings and `canApply`. Apply rebuilds the plan in a serializable transaction and refuses stale digests with 409. Snapshot deactivation requires `confirmFullSnapshot=true`. Apply also creates missing `PEGAWAI` accounts and returns `accountsCreated`, `accountEmailConflicts` (email used by another account, so the employee is saved without an account) and `accountsNeedingReview` (inactive or deleted account, or an account linked to an older record with the same NIP; left unchanged). NIPs are masked.

`SAFE_MERGE` preserves employees absent from the workbook. Empty optional cells do not erase local values. Email, `nomorHp`, manager, photo, address and account links are protected. It preserves `PENSIUN`, `PINDAH` and `CUTI`, and may reactivate `NON_AKTIF` without soft deletion. `FULL_SNAPSHOT` soft-deletes missing `AKTIF` or `CUTI` employees, sets `NON_AKTIF`, deactivates active accounts and writes audit and DELETE tombstones in one transaction. Both modes reject soft-deleted NIP. The authenticated workbook at `/pegawai/template-sinkronisasi.xlsx` has **Pegawai** and **Petunjuk** sheets with fictional examples.

Roster and CRUD remain active. The [employee foundation](fondasi-kepegawaian.md) records the decision to make monthly import the sole path as future work.

## Kinara team sync and service officers

<a id="sinkronisasi-tim-kinara-dan-petugas-layanan"></a>

The sync service alone writes the local read copy of team memberships. It reads Kinara using Bearer `KINARA_SYNC_API_KEY` scoped to `tim:read`. Missing configuration prevents all outbound calls.

- `GET /api/v1/sinkronisasi-tim` (`requireWrite`) returns configured state, cursor, success/failure times and messages, summary, row count and unmatched count.
- `POST /api/v1/sinkronisasi-tim` (`requireWrite`) starts sync. Without a cursor it loads the initial snapshot. Otherwise it reads changes. `?mode=snapshot` reloads a full snapshot for recovery. Unconfigured returns 409. Upstream failure is a result with `status: "GAGAL"`. The client supplies no team payload.
- `POST /api/cron/sinkronisasi-tim` uses the same service without an app session. Only `Authorization: Bearer $CRON_SECRET` is accepted. Empty, missing or invalid secrets return 401. A valid request returns 200 with a sync result or `DILEWATI` (`BELUM_DIKONFIGURASI` or `SEDANG_BERJALAN`). [Schedule](operations.md#kinara-team-sync).
- `POST /api/cron/pesan-wa-tiket` sends due ticket WhatsApp messages with the same Bearer secret. It returns 200 with `{ status: "SELESAI", diproses, diterima }`, at most 50 per call, or `DILEWATI/BELUM_DIKONFIGURASI`. [Schedule](operations.md#ticket-whatsapp-messages).
- `POST /api/webhook/new-reminder` receives delivery results. The only credential is `X-Signature: sha256=<hex>`, HMAC-SHA256 of the raw body with `NEW_REMINDER_WEBHOOK_SECRET`. A wrong signature or an empty secret returns 401, an invalid body 400, and an unknown notification 404 so that `new-reminder` retries. Repeated callbacks are safe. `FAILED` after `SENT` marks the message as failed, and a late `SENT` never clears a failure.
- `GET, POST /api/v1/petugas-layanan` and `PATCH /api/v1/petugas-layanan/:id` (`requireWrite`) list, assign and end satker service officers.
- `PUT /api/v1/unit-kerja/:id/jabatan-kabag-umum` (`requireWrite`) sets Kepala Bagian Umum for the provincial satker.

Logs and errors exclude raw payloads, keys and cursors. Employee profile pages and `/saya` read team history server-side.

## ABK and PAK imports

<a id="impor-abk-dan-pak"></a>

ADMIN or SUPER_ADMIN uses Node routes `POST /api/v1/import/{abk,pak}/preview` and `/apply`. Upload a multipart `.xls` or `.xlsx` up to 20 MB. Apply rebuilds the preview plan and stops on blockers. ABK requires a unique normalized name match within the satker or a reviewed override. Fuzzy matches cannot write. Unknown catalog names, unmatched rows and satker conflicts block apply. Formation, needs, detail and assignments change atomically.

PAK validates anchors, job/rank/credit references, rejected rows, conflicts and canonical drift. Batch identity is SHA-256. Repeating an `APPLIED` batch returns `alreadyApplied`. Reference changes, `PenetapanPak`, audit and batch status share one transaction. Preview and reporting mask NIP and PII.

## Sync and internal lookup

<a id="sync-dan-lookup-internal"></a>

`GET /api/sync/v1/pegawai/snapshot` uses keyset pagination. Preserve the first `snapshotCursor` across pages. `GET /api/sync/v1/pegawai/changes?since=cursor` accepts a monotonically increasing decimal cursor and rejects any cursor ahead of high water with 400. Changes carry full state. Idempotently upsert, commit locally, then save `nextCursor`. Disable tombstones with DELETE or `deleted:true` and retain historical relations.

`GET /api/internal/pegawai?nip=…` or `?ids=id1,id2,…` performs a minimized lookup. A missing query returns 400. Sync and lookup exclude address, birth date, religion, role and `kinaraUserId`, and limit `nomorHp`. [Sync field and cursor contract](sync-api.md).

## Employee services

<a id="layanan-kepegawaian"></a>

`/api/v1/layanan/*` uses `requireSession` and forwards `session.user.id`. The use case reloads role, gate and object access from the DB. Missing and inaccessible tickets both return 404. List and detail pages call the composition resolver directly. `src/shared/validations/layanan.validation.ts` uses strict schemas.

| Endpoint | Request and behavior | Success |
|---|---|---|
| `POST /api/v1/layanan/tiket` | Multipart `buatTiketSchema`. `laci: "KONSULTASI"` or `laci: "PERMINTAAN"`. Request types are `PERUBAHAN_DATA` with `kategoriPerubahanData` of `PRESENSI` or `DATA_KEPEGAWAIAN`, `SALINAN_SK` or `PERMINTAAN_SK` without category, or `SURAT_TUGAS`. `judul` 5–150 except for `SURAT_TUGAS`, `uraian` 0–5000, `kirimKeProvinsi` `"true"` or `"false"`, up to three `lampiran`. | 201 `{ id }` |
| `POST /api/v1/layanan/surat-tugas/mitra/pratinjau` | Multipart `file`, `.xls` or `.xlsx` up to 20 MB. Reads the partner export without persisting or logging filenames or cells. Takes named `Status Seleksi` = "Diterima" rows, up to 500 valid records; only the first duplicate SOBAT ID counts. Position is required and SOBAT ID is numeric. Required headers are `Nama Lengkap`, `Posisi`, `SOBAT ID`, `Status Seleksi`, matched case-insensitively with trimmed edges. 400 `HEADER_MITRA_TIDAK_DIKENALI`, `BERKAS_TIDAK_DAPAT_DIBACA` or file validation failure. 401 without session, 403 without an employee record. | 200 `{ success, data: { rows: [{ nama, posisi, sobatId }], dilewati } }`. `sobatId` can be null. `dilewati` excludes entirely blank rows. |
| `PATCH /api/v1/layanan/tiket/:id/surat-tugas` | JSON `suratTugasSchema`. Owner edits only `TERBUKA` `SURAT_TUGAS`. 403 for non-owner, 404 for invisible or other ticket type, 409 `SURAT_TUGAS_TERKUNCI`. | 200 `{ id }` |
| `PATCH /api/v1/layanan/tiket/:id/surat-tugas/petugas` | JSON `suratTugasPetugasSchema` adds `menimbang` 1–2000, `mengingat` up to 20 items of 1–500, `nomor` up to 100, `tanggalSurat` `YYYY-MM-DD` or empty, `penandatanganPegawaiId` (empty defaults to ticket satker head), and `penandatanganSebutan` (`Plh.` or `Plt.` with signatory). Responding officer only in unlocked `DIPROSES`. 400 `PENANDATANGAN_TIDAK_AKTIF`, `PENANDATANGAN_SEBUTAN_WAJIB` or `PEGAWAI_TIDAK_AKTIF`. 403 for non-responder, 404 for invisible, 409 `BUKAN_DIPROSES` or `SURAT_TUGAS_TERKUNCI`. | 200 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/surat-tugas/kunci` | No body. Requires number, date, signatory and `unit_kerja.kota_penetapan`. In one transaction rereads employee records, freezes signatory name, sets `siap_ttd_pada` and adds a numbered PESAN. Audit omits content. 400 `NOMOR_WAJIB`, `TANGGAL_SURAT_WAJIB`, `KOTA_PENETAPAN_KOSONG`, `PENANDATANGAN_KOSONG`, `PENANDATANGAN_TIDAK_AKTIF`, `PENANDATANGAN_SEBUTAN_WAJIB` or `PEGAWAI_TIDAK_AKTIF`. Also 403, 404 and 409 `BUKAN_DIPROSES` or `SURAT_TUGAS_TERKUNCI`. | 200 `{ id }` |
| `DELETE /api/v1/layanan/tiket/:id/surat-tugas/kunci` | No body. Clears `siap_ttd_pada` and frozen name, adds fixed PESAN, and audits without content. 403, 404 or 409 `BUKAN_DIPROSES` or `SURAT_TUGAS_TIDAK_TERKUNCI`. | 200 `{ id }` |
| `GET /api/v1/layanan/tiket/:id/surat-tugas/docx` | On-demand DOCX from template. Only responding officers in `DIPROSES`. Before locking, date and number print as dots. Filename `surat-tugas-{first 8 id characters}.docx` and `Cache-Control: private, no-store`. Uniform 404 "Tiket tidak ditemukan" for owners, other readers and invisible records. 409 `BUKAN_DIPROSES`. | 200 file |
| `POST /api/v1/layanan/tiket/:id/surat-tugas/final` | Multipart exactly one PDF `lampiran` up to 5 MB, checked by magic bytes. Other fields reject. Responding officer uploads only in locked `DIPROSES`. The transaction adds PESAN and attachment, sets `DIKABULKAN`, and adds PERUBAHAN_STATUS. The generic status route rejects this transition with 400 `TIDAK_TERDAFTAR`. The requester downloads via the attachment route. Audit excludes filename and content. 400 invalid file, 403, 404, or 409 `BUKAN_DIPROSES`, `BELUM_DIKUNCI` or `STATUS_SUDAH_BERUBAH`. | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/balasan` | Multipart `balasTiketSchema`, `isi` 0–5000, up to three `lampiran`. | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/status` | `ubahStatusTiketSchema` with `ke` of `DIPROSES`, `SELESAI`, `DIKABULKAN`, `DITOLAK`, `DITERUSKAN` or `DIBATALKAN`, and `catatan` 1–2000 when required by the transition. `DIPROSES` takes no note (Surat Tugas spec §4). | 200 `{ status }` |
| `POST /api/v1/layanan/tiket/:id/permintaan` | JSON `bukaPermintaanSchema` with `jenisPermintaan: "PERUBAHAN_DATA"`, `kategoriPerubahanData`, `judul` 5–150, `uraian` 1–5000. Responder on a `TERBUKA` consultation only. | 201 `{ id }` |
| `POST /api/v1/layanan/tiket/:id/dibaca` | No body. | 204 |
| `GET /api/v1/layanan/tiket/:id/lampiran/:lampiranId` | Optional `disposisi=inline`. Default attachment, inline only if requested for PDF/JPEG/PNG, always attachment for DOCX. `nosniff`, `Cache-Control: private, no-store`, CSP `sandbox` on inline images. | 200 binary |
| `GET /api/v1/layanan/pemberitahuan` | No body. Labels contain only numbers. | 200 `{ items, total }` |

R4 accepts PDF, JPEG, PNG and DOCX verified by magic bytes and checks DOCX structure without macros (ADR 0015, amended 2026-12-10). Files must be 1 byte to 5 MB and a request at most 16 MB. Messages require text or an attachment. Attachment access follows ticket access. A mismatched `lampiranId` returns 404. [Attachment spec](modules/layanan-lampiran-spec.md) · [ADR 0015](adr/0015-lampiran-tiket-bytea.md).

For `SURAT_TUGAS`, `POST /api/v1/layanan/tiket` derives the title from the activity. `uraian` is optional. Multipart field `suratTugas` takes JSON `suratTugasSchema`: `kegiatan` and `lokasi` 1–300 each, `tanggalMulai` and `tanggalSelesai` `YYYY-MM-DD` with end ≥ start, `untuk` 1–2000, all or none of `rujukanPengirim`, `rujukanNomor`, `rujukanTanggal`, and 1–100 ordered `penerima`. Each recipient is `{ jenis: "PEGAWAI", pegawaiId }` or `{ jenis: "MITRA", nama, posisi, sobatId? }`, with unique employee and SOBAT IDs. Server-side records must be `AKTIF` (400 `PEGAWAI_TIDAK_AKTIF`). Without a note or attachment, the initial message is "Permintaan surat tugas diajukan." The owner cannot see assigned employee NIP, while other readers can. Send later invitation files in thread replies. [Surat Tugas spec](modules/layanan-surat-tugas-spec.md).

`PATCH /api/v1/unit-kerja/:id` accepts `kotaPenetapan` of up to 100 characters. Empty string or null clears it.

Errors with a reason use exactly `details: { alasan }`.

- 400 `HEADER_MITRA_TIDAK_DIKENALI`, `BERKAS_TIDAK_DAPAT_DIBACA` for partner preview, `TIDAK_TERDAFTAR`, `CATATAN_WAJIB`, `LAMPIRAN_PETUGAS_WAJIB` when granting SALINAN_SK or PERMINTAAN_SK before attaching the file, `PESAN_KOSONG`, `LAMPIRAN_TERLALU_BESAR`, `LAMPIRAN_TIPE_TIDAK_DIIZINKAN`, `LAMPIRAN_TERLALU_BANYAK`, `LAMPIRAN_KOSONG`.
- 403 `AKTOR`. Accounts without an employee record receive 403 without a reason.
- 409 `TIKET_DITUTUP`, `STATUS_SUDAH_BERUBAH`, `ASAL_BUKAN_KONSULTASI_TERBUKA`, `SATKER_TIDAK_TERDATA` or `PETUGAS_KOSONG` for a closed gate, and `LAYANAN_BELUM_DAPAT_MENJAWAB`.

The complete reason list is in the consultation spec §10.4. [Consultation spec](modules/layanan-konsultasi-spec.md) · [ADR 0016](adr/0016-layanan-tiket.md).

## Endpoint inventory

<a id="inventaris-endpoint"></a>

The table lists exports from route files. A file can use different guards by method. Use the route and tests for precise authorization, schema and serialization. `:id` denotes an App Router parameter. NextAuth uses its exported handler.

| Method | Path | Guard in source |
|---|---|---|
| GET | `/api/health` | See route source |
| GET | `/api/internal/pegawai/:id` | See route source |
| GET | `/api/internal/pegawai` | `requireApiClient`, `validateInternalApiKey` |
| POST | `/api/cron/pesan-wa-tiket` | `Bearer CRON_SECRET` (no session) |
| POST | `/api/cron/sinkronisasi-tim` | `Bearer CRON_SECRET` (no session) |
| POST | `/api/webhook/new-reminder` | `X-Signature` HMAC (no session) |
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
| POST | `/api/v1/layanan/surat-tugas/mitra/pratinjau` | `requireSession` |
| PATCH | `/api/v1/layanan/tiket/:id/surat-tugas` | `requireSession` |
| PATCH | `/api/v1/layanan/tiket/:id/surat-tugas/petugas` | `requireSession` |
| POST, DELETE | `/api/v1/layanan/tiket/:id/surat-tugas/kunci` | `requireSession` |
| GET | `/api/v1/layanan/tiket/:id/surat-tugas/docx` | `requireSession` |
| POST | `/api/v1/layanan/tiket/:id/surat-tugas/final` | `requireSession` |
| GET | `/api/v1/notifikasi` | `requireScoped` |
| GET | `/api/v1/pegawai/:id/proyeksi-pak` | `requireSession` |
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
| PATCH | `/api/v1/petugas-layanan/:id` | `requireWrite` |
| GET, POST | `/api/v1/petugas-layanan` | `requireWrite` |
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
| GET, POST | `/api/v1/sinkronisasi-tim` | `requireWrite` |
| GET, DELETE | `/api/v1/skenario-proyeksi/:id` | `requireHrRead`, `requireWrite` |
| GET, POST | `/api/v1/skenario-proyeksi` | `requireHrRead`, `requireWrite` |
| PUT | `/api/v1/unit-kerja/:id/kepala` | `requireWrite` |
| PUT | `/api/v1/unit-kerja/:id/jabatan-kabag-umum` | `requireWrite`. Provincial satker only. A null `jabatanId` clears the assignment. Writes are audited. |
| GET, PATCH, DELETE | `/api/v1/unit-kerja/:id` | `requireHrRead`, `requireWrite`, `requireRole` |
| GET, POST | `/api/v1/unit-kerja` | `requireHrRead`, `requireWrite` |
| GET, PATCH, DELETE | `/api/v1/usulan-kenaikan-pangkat/:id` | `requireHrRead`, `requireScoped`, `requireWrite` |
| GET, POST | `/api/v1/usulan-kenaikan-pangkat` | `requireHrRead`, `requireWrite` |

## References

Sources are `src/app/api/`, `src/shared/validations/`, `src/shared/lib/authz.ts` and `src/interface-adapters/http/`. Contract tests include `tests/pegawai-routes.test.ts`, `tests/pegawai-sync-routes.test.ts`, `tests/pegawai-sync-contract.test.ts` and `tests/internal-pegawai-route.test.ts`. [Database](database.md) · [Architecture](architecture.md) · [Development](development.md) · [Operations](operations.md) · [Glossary](glossary.md).
