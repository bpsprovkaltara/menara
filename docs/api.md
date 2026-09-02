# API reference

Base URL: `http://localhost:3001`

V1 endpoints require a NextAuth session cookie. Internal endpoints require `X-Internal-Api-Key` header.

## Response format

```json
{ "success": true, "data": { ... }, "total": 42 }
{ "error": "Message", "details": [ ... ] }
```

## Pegawai (employees)

### `GET /api/v1/pegawai`

List employees. **Auth**: session (any role).

| Param | Type | Default | Description |
|---|---|---|---|
| `search` | string | — | Search name/NIP/email |
| `unitKerjaId` | uuid | — | Filter by unit |
| `atasanId` | uuid | — | Filter by supervisor |
| `status` | enum | — | `AKTIF` `CUTI` `PENSIUN` `PINDAH` `NON_AKTIF` |
| `jenisJabatan` | enum | — | `JPT` `ADMINISTRATOR` `PENGAWAS` `PELAKSANA` `FUNGSIONAL` |
| `role` | enum | — | `PPK` `ADMIN_HR` `ATASAN` `PEGAWAI` `AUDITOR` |
| `page` | int | 1 | Page number (min 1) |
| `limit` | int | 20 | Per page (max 100) |

### `POST /api/v1/pegawai`

Create employee. **Auth**: session.

Required fields: `kinaraUserId`, `unitKerjaId`, `nip`, `namaLengkap`, `email`, `jabatan`, `jenisJabatan`, `golongan`, `tanggalMasuk`.

**Errors**: `400` validation, `422` duplicate NIP/kinaraUserId.

### `POST /api/v1/pegawai/sync/preview`

Validate a roster and return its change plan without writing to the database. **Auth**: role with write access.

Request body: `multipart/form-data` with `file` (`.xls` or `.xlsx`, max 8 MB) and `mode` (`SAFE_MERGE`, the default, or `FULL_SNAPSHOT`). The response contains `planDigest`, counts for create/update/reactivation/deactivation, warnings, and `canApply`.

### `POST /api/v1/pegawai/sync/apply`

Revalidates the workbook and applies exactly the previewed plan in a serializable database transaction. **Auth**: role with write access.

Request body: the same `file` and `mode`, plus the `planDigest` returned by preview. `FULL_SNAPSHOT` also requires `confirmFullSnapshot=true` when employees would be deactivated. If database/reference state changes after preview, apply returns a conflict and the user must preview again.

Behavior:
- `SAFE_MERGE` updates or creates rows present in Excel and never deactivates missing employees.
- Blank optional cells do not erase values maintained locally, and locally owned fields such as email, phone, supervisor, photo, address, and account linkage are protected.
- Existing `PENSIUN`, `PINDAH`, and `CUTI` lifecycle statuses are preserved. A matching `NON_AKTIF` employee is reactivated.
- `FULL_SNAPSHOT` marks missing `AKTIF`/`CUTI` employees as `NON_AKTIF` and atomically deactivates their linked active login accounts. Records are not hard-deleted.
- Employee/account changes and the sync batch are audit logged.

The authenticated template is available from `GET /pegawai/template-sinkronisasi.xlsx`. It contains `Pegawai` and `Petunjuk` sheets with fictional examples.

### `POST /api/v1/pegawai/sync` (compatibility)

Legacy endpoint retained as a non-breaking compatibility path. It now always applies `SAFE_MERGE`; new UI and integrations should use the preview/apply endpoints.

Response:

```json
{
  "success": true,
  "data": {
    "processedRows": 193,
    "created": 0,
    "updated": 190,
    "unchanged": 3,
    "reactivated": 0,
    "deactivated": 0,
    "accountDeactivations": 0,
    "warnings": []
  }
}
```

**Errors**: `400` invalid upload/workbook, `403` forbidden, `409` preview plan stale.

### `GET /api/v1/pegawai/:id`

Get by ID. **Auth**: session. **Errors**: `404`.

### `PATCH /api/v1/pegawai/:id`

Partial update. **Auth**: `SUPER_ADMIN` or `HR_ADMIN`. **Errors**: `403`, `404`, `422`.

### `DELETE /api/v1/pegawai/:id`

Soft delete. **Auth**: `SUPER_ADMIN` or `HR_ADMIN`. **Errors**: `403`, `404`.

---

## Unit kerja (organizational units)

### `GET /api/v1/unit-kerja`

List units. **Auth**: session.

| Param | Type | Default |
|---|---|---|
| `search` | string | — |
| `parentId` | uuid | — |
| `level` | int | — |
| `page` | int | 1 |
| `limit` | int | 20 |

### `POST /api/v1/unit-kerja`

Create unit. **Auth**: `SUPER_ADMIN`/`HR_ADMIN`. `createdById` auto-set from session.

Required: `code`, `name`, `level`.

### `GET /api/v1/unit-kerja/:id`

**Auth**: session.

### `PATCH /api/v1/unit-kerja/:id`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

### `DELETE /api/v1/unit-kerja/:id`

**Auth**: `SUPER_ADMIN` only.

---

## Riwayat jabatan (position history)

### `GET /api/v1/riwayat-jabatan`

**Auth**: session. Filters: `pegawaiId`, `unitKerjaId`, `page`, `limit`.

### `POST /api/v1/riwayat-jabatan`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`. Required: `pegawaiId`, `unitKerjaId`, `jabatan`, `tglMulai`.

### `GET /api/v1/riwayat-jabatan/:id`

**Auth**: session.

### `PATCH /api/v1/riwayat-jabatan/:id`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

### `DELETE /api/v1/riwayat-jabatan/:id`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

---

## Dokumen kepegawaian (personnel documents)

### `GET /api/v1/dokumen-kepegawaian`

**Auth**: session. Filters: `pegawaiId`, `jenis` (enum: `SK_PENGANGKATAN` `SK_MUTASI` `SK_PENSIUN` `IJAZAH` `SERTIFIKAT` `KONTRAK` `LAINNYA`), `page`, `limit`.

### `POST /api/v1/dokumen-kepegawaian`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`. `uploadedById` defaults to session user.

Required: `pegawaiId`, `jenis`, `nama`, `fileUrl`.

### `GET /api/v1/dokumen-kepegawaian/:id`

**Auth**: session.

### `PATCH /api/v1/dokumen-kepegawaian/:id`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

### `DELETE /api/v1/dokumen-kepegawaian/:id`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

---

## Dashboard & aggregations

### `GET /api/v1/dashboard/statistik-sdm`

Aggregate counts: total pegawai, breakdown per satker, gender, status, jenis jabatan, age group. **Auth**: session. No params.

### `GET /api/v1/dashboard/rekap-abk?tahun=YYYY[&satkerId=<uuid>]`

ABK gap matrix. Response shape: `{ rekap }`. `existingAktual` is computed live
from active `penugasan_jabatan` assignments (via `classifyWorkforceSnapshot`)
— it is the only "terisi" figure; there is no stored manual counterpart to
reconcile against. Fields include `tahunDipilih`, `tanggalAcuan`,
`pegawaiTersedia`, `terpetakanFormasi`, mapping-quality buckets, `selisihRiil`
(`kebutuhan − pegawaiTersedia`, satker-level, excludes `PNS_TB`),
`selisihAktual` (`kebutuhan − existingAktual`, per-formasi audit figure), and
gross shortage/surplus totals. The current year is selected by default when
available, otherwise the latest year. **Auth**: session.

### `GET /api/v1/dashboard/kenaikan-pangkat?tahun=YYYY`

Promotion-eligibility list for the given year (defaults to current year). Items missing PAK anchor data return `lengkap: false`. **Auth**: session.

---

## Formasi jabatan (positions)

### `GET /api/v1/formasi-jabatan`

**Auth**: session. Filters: `satkerId`, `jenisJabatan`, `jenjangJabatanId`, `page`, `limit`.

### `POST /api/v1/formasi-jabatan`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`. Required: `satkerId`, `namaJabatan`, `jenisJabatan`.

### `GET|PATCH|DELETE /api/v1/formasi-jabatan/:id`

Standard CRUD. **Auth**: read = session, write = `SUPER_ADMIN`/`HR_ADMIN`.

---

## Kebutuhan pegawai (workforce needs)

### `GET /api/v1/kebutuhan-pegawai?formasiJabatanId=<uuid>&tahun=YYYY`

List rows in long format (one row per `formasi × tahun`). **Auth**: session.

### `POST /api/v1/kebutuhan-pegawai`

**Upsert** by `(formasiJabatanId, tahun)`. Re-posting with the same key overwrites the row. **Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

Required: `formasiJabatanId`, `tahun`, `kebutuhan`. Optional `detail[]` of `{ jenjangJabatanId, jumlah }` mapped onto `kebutuhan_pegawai_detail`.

---

## Penugasan jabatan (position assignments)

### `GET /api/v1/penugasan-jabatan`

**Auth**: session. Filters: `pegawaiId`, `formasiJabatanId`, `statusPengisian`, `page`, `limit`.

### `POST /api/v1/penugasan-jabatan`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`. Required: `formasiJabatanId`, `pegawaiId`, `statusPengisian` (`DEFINITIF` | `PENUGASAN` | `PLT`).

### `GET|PATCH|DELETE /api/v1/penugasan-jabatan/:id`

Standard CRUD.

---

## Penetapan PAK & SKP

### `GET /api/v1/penetapan-pak?pegawaiId=<uuid>`

PAK history per employee, descending by `tanggalPak`. **Auth**: session.

### `POST /api/v1/penetapan-pak`

**Auth**: `SUPER_ADMIN`/`HR_ADMIN`. Required: `pegawaiId`, `tanggalPak`, `nilaiPakLama`. Optional: `golonganId`, `nilaiAkIntegrasi`, `bahanDinilai`.

### `GET|PATCH|DELETE /api/v1/penetapan-pak/:id`

Standard CRUD.

### `GET /api/v1/skp-tahunan?pegawaiId=<uuid>`

**Auth**: session.

### `POST /api/v1/skp-tahunan`

**Upsert** by `(pegawaiId, tahun)`. Required: `pegawaiId`, `tahun`, `predikatSkpId`. **Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

### `GET /api/v1/pegawai/:id/proyeksi-pak?tahun=YYYY`

Computed monthly PAK projection for one employee. Returns `lengkap: false` when anchor data (TMT golongan, golonganId, jenjang) is incomplete. **Auth**: session.

---

## Profil pengembangan, mutasi & tugas belajar

### `GET /api/v1/profil-pengembangan?pegawaiId=<uuid>`

Returns one row (`null` if absent). **Auth**: session.

### `POST /api/v1/profil-pengembangan`

**Upsert** by `pegawaiId`. Body matches the `profil_pengembangan` fields. **Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

### `GET /api/v1/penilaian-mutasi?periode=<str>[&pegawaiId=<uuid>]`

**Auth**: session.

### `POST /api/v1/penilaian-mutasi`

Computes and **upserts** the score for `(pegawaiId, periode)`. Persists only the total — the per-criterion breakdown is returned in the response but not stored. **Auth**: `SUPER_ADMIN`/`HR_ADMIN`.

Required: `pegawaiId`, `periode` (e.g. `"2026-S1"`). Optional: `jenisMutasi`, `pengajuanMutasi`.

### `GET|POST /api/v1/penilaian-tugas-belajar`

Same shape as `penilaian-mutasi`; upserts on `(pegawaiId, periode)`. Optional body field: `jenjangTujuan`.

### `GET /api/v1/ranking?modul=<MUTASI|TBIB>&periode=<str>`

Ordered eligibility ranking joining `penilaian_*` with pegawai data. **Auth**: session.

---

## Internal API (Kinara → Menara)

Auth: `X-Internal-Api-Key` header validated in middleware.

### `GET /api/internal/pegawai?nip=<nip>`

Fetch by NIP.

### `GET /api/internal/pegawai?ids=<id1>,<id2>`

Bulk fetch by comma-separated UUIDs.

### `GET /api/internal/pegawai/:id`

Fetch by ID.

---

## Error codes

| Status | Meaning |
|---|---|
| `200` | OK |
| `201` | Created |
| `400` | Validation error |
| `401` | Unauthenticated |
| `403` | Insufficient permissions |
| `404` | Not found |
| `422` | Business rule violation |
| `500` | Server error |

---

## Tim Kerja

Modul sumbu kedua penempatan pegawai. GET: `requireDashboardRead` (SUPER_ADMIN,
ADMIN, KEPALA) + scope KEPALA lewat `resolveUnitScopeForSession`. Mutasi:
`requireWrite` (SUPER_ADMIN, ADMIN). Scope `[]` (KEPALA tanpa unit) → state
kosong sah, bukan query tak terbatas. Tim di luar scope → 404, bukan 403.

### `GET /api/v1/fungsi-tim?q=`

Daftar fungsi tim (referensi global, tanpa scope).

### `POST /api/v1/fungsi-tim` · `PATCH /api/v1/fungsi-tim/:id` · `DELETE /api/v1/fungsi-tim/:id`

CRUD master fungsi. `kode` tidak dapat diubah. Hapus ditolak 409 bila masih
dipakai tim aktif.

### `GET /api/v1/jabatan-penugasan?q=`

Daftar katalog jabatan penugasan (referensi global, tanpa scope).

### `POST /api/v1/jabatan-penugasan` · `PATCH /api/v1/jabatan-penugasan/:id` · `DELETE /api/v1/jabatan-penugasan/:id`

CRUD katalog. Body create: `{ kode, nama, deskripsi?, sortOrder? }`. `kode`
tidak dapat diubah. Hapus ditolak 409 bila masih dipakai slot atau keanggotaan
aktif.

### `GET /api/v1/tim-kerja?unitKerjaId=&jenisSatker=&fungsiTimId=&q=&page=`

Daftar definisi org-wide + ringkasan `{ anggotaTotal, slot: [{ id }] }`. Filter
`unitKerjaId` / `jenisSatker` hanya menampilkan tim yang cakupannya memuat
jenis satker itu.

### `POST /api/v1/tim-kerja` · `GET/PATCH/DELETE /api/v1/tim-kerja/:id`

CRUD definisi. Body create: `{ nama, fungsiTimId?, berlakuPadaJenisSatker,
jabatanPenugasanIds, tglMulai?, tglSelesai?, deskripsi? }`. Cakupan dan slot
wajib ≥1. `fungsiTimId` immutable (ditolak PATCH). `pada=YYYY-MM-DD` di GET
detail: acuan keberlakuan keanggotaan + anomali. Hapus ditolak 409 bila masih
ada anggota aktif.

### `POST /api/v1/tim-kerja/:id/anggota`

Tambah anggota. Body: `{ pegawaiId, unitKerjaId, jabatanPenugasanId,
tanggalEfektif, keterangan? }`. Satker harus ∈ cakupan; slot harus ∈ M2M tim;
pegawai di subtree satker. Tidak menutup keanggotaan tim lain (tidak ada
pindah-tim). Duplikat aktif `(tim, satker, pegawai)` → 409.

### `PATCH /api/v1/tim-kerja/:id/anggota/:keanggotaanId`

Ubah jabatan penugasan (tutup lama di `tanggalEfektif − 1`, buka baru). Body:
`{ jabatanPenugasanId, tanggalEfektif }`. Slot baru harus ∈ M2M tim.

### `DELETE /api/v1/tim-kerja/:id/anggota/:keanggotaanId`

Keluarkan anggota (`tglSelesai = tanggalEfektif`, tanpa baris baru). Body wajib
`tanggalEfektif`. Baris sudah tertutup → 409.

### `GET /api/v1/pegawai/:id/riwayat-tim`

Riwayat keanggotaan tim pegawai urut `tglMulai desc`, + nama tim/fungsi.
Pegawai di luar scope → 404.
