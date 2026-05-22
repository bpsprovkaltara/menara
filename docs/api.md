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
