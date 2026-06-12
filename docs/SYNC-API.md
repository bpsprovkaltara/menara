# Sync API — Data Pegawai Menara

Menara adalah **source of truth** data pegawai. Aplikasi eksternal (mis. capaian
kinerja) menyimpan **replika lokal** di database masing-masing dan
menyinkronkannya secara berkala lewat API ini. Mekanismenya **pull-based
incremental sync** dengan cursor monotonik: setiap mutasi pegawai di Menara
tercatat sebagai satu entri changelog (snapshot penuh), dan konsumen menarik
entri yang belum pernah dilihatnya.

## Autentikasi

Setiap aplikasi konsumen mendapat API key sendiri (tabel `api_clients`).
Sertakan di setiap request:

```
Authorization: Bearer mnr_xxxxxxxxxxxxxxxx
```

Pembuatan key (dijalankan admin Menara):

```bash
pnpm api-client:create capaian-kinerja pegawai:read
```

Key hanya ditampilkan sekali; database menyimpan hash-nya. Kesalahan auth:
`401` (key hilang/salah), `403` (scope tidak dimiliki).

## Endpoint

### `GET /api/sync/v1/pegawai/snapshot?page=1&limit=500`

Full snapshot untuk initial load atau recovery.

```json
{
  "success": true,
  "data": [ { ...payload pegawai... } ],
  "cursor": "1234",
  "page": 1,
  "limit": 500,
  "total": 743,
  "hasMore": true
}
```

`cursor` diambil **sebelum** data dibaca — simpan setelah seluruh halaman
selesai dimuat, lalu lanjutkan dengan endpoint changes. Perubahan yang terjadi
selama snapshot akan terkirim ulang lewat changes (aman, upsert idempoten).

### `GET /api/sync/v1/pegawai/changes?since=<cursor>&limit=500`

Perubahan setelah cursor `since`, terurut menaik. `limit` maksimum 1000.

```json
{
  "success": true,
  "data": [
    {
      "cursor": "1235",
      "action": "UPSERT",
      "source": "excel-sync",
      "occurredAt": "2026-06-12T01:00:00.000Z",
      "pegawai": { ...payload pegawai... }
    }
  ],
  "nextCursor": "1235",
  "hasMore": false
}
```

- `action: "UPSERT"` — buat/perbarui record lokal (termasuk perubahan status
  ke `NON_AKTIF`).
- `action: "DELETE"` — pegawai di-soft-delete di Menara; payload berisi
  `deleted: true`.

## Payload pegawai

Snapshot penuh field publik (state-based, bukan diff):

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | ID pegawai di Menara — stabil, pakai sebagai foreign key |
| `nip` | string | NIP 18 digit, unik |
| `nipBps`, `namaLengkap`, `email`, `username` | string/null | Identitas |
| `unitKerjaId` | string | ID unit kerja di Menara |
| `atasanId` | string/null | Merujuk `id` pegawai lain (resolvable dari replika sendiri) |
| `jabatan`, `jabatanPenugasan`, `jenisJabatan`, `jenjangJabatanId` | — | Posisi |
| `golongan`, `golonganId`, `eselon` | — | Kepangkatan |
| `status` | enum | `AKTIF` `CUTI` `PENSIUN` `PINDAH` `NON_AKTIF` |
| `statusKepegawaian` | enum/null | `PNS` `CPNS` `PPPK` `PNS_TB` |
| `tmtCpns`, `tmtGolongan`, `tmtJabatan`, `tanggalMasuk` | ISO date/null | |
| `updatedAt` | ISO datetime | |
| `deleted` | boolean | `true` = soft-deleted, perlakukan sebagai tombstone |

Data pribadi sensitif (alamat, nomor HP, tanggal lahir, agama) **tidak**
diekspos.

## Pola konsumen yang direkomendasikan

1. **Initial load**: panggil `snapshot` per halaman sampai `hasMore=false`,
   upsert semua ke tabel replika lokal, simpan `cursor` sebagai `lastCursor`.
2. **Sync berkala** (cron tiap 5–15 menit, atau tombol manual):
   - `GET changes?since=<lastCursor>`, loop sampai `hasMore=false`.
   - Upsert idempoten by `id` (atau `nip`).
   - Simpan `nextCursor` **setelah** commit transaksi lokal — kalau proses
     gagal di tengah, sync berikutnya mengulang batch yang sama tanpa efek
     samping.
3. **Tombstone**: record `NON_AKTIF` / `deleted: true` → tandai nonaktif di
   lokal, **jangan hard delete** (jaga foreign key ke data kinerja historis).
4. **Recovery**: cursor hilang/korup → ulangi langkah 1 (snapshot).

## Catatan operasional Menara

- Changelog ditulis **dalam transaksi yang sama** dengan mutasi data
  (transactional outbox) — tidak ada perubahan yang lolos tanpa tercatat.
  Helper: `src/core/services/pegawai-change-log.ts`.
- Setelah deploy pertama, jalankan sekali: `pnpm db:backfill-changelog`.
- Endpoint legacy `GET /api/internal/pegawai` (lookup by nip/ids) kini juga
  menerima Bearer key; header `X-Internal-Api-Key` deprecated.
