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

Pembuatan, rotasi, dan pencabutan key kini lewat halaman `/sistem/api-client`
(SUPER_ADMIN) di Menara, bukan SQL manual. Katalog scope yang boleh diberikan
ada di `API_SCOPES` (`src/core/use-cases/api-client/CreateApiClient.ts`).
Pencabutan mempertahankan baris untuk jejak audit (`revokedAt` terisi, bukan
dihapus); rotasi mengganti materi key tanpa membatalkan pencabutan.

Script `bun run api-client:create <nama> [scope ...]` tetap ada sebagai jalur
darurat bila UI atau login SUPER_ADMIN tak bisa dipakai, tetapi sengaja
create-only — menjalankannya dengan nama yang sudah terdaftar akan gagal
(unique constraint), bukan menimpa key yang ada. Untuk mengganti key client
yang sudah ada, pakai fitur rotate di UI.

Key hanya ditampilkan sekali; database menyimpan hash-nya. Kesalahan auth:
`401` (key hilang/salah/dicabut/kedaluwarsa), `403` (scope tidak dimiliki).

## Endpoint

### `GET /api/sync/v1/pegawai/snapshot?afterId=&snapshotCursor=&limit=500`

Full snapshot untuk initial load atau recovery. Konsumen baru wajib memakai
keyset pagination: kirim `afterId=` pada halaman pertama, lalu teruskan
`nextAfterId` dan `snapshotCursor` dari respons. Parameter `page` lama tetap
tersedia untuk kompatibilitas konsumen existing.

```json
{
  "success": true,
  "data": [ { ...payload pegawai... } ],
  "cursor": "1234",
  "snapshotCursor": "1234",
  "nextAfterId": "clx-pegawai-terakhir",
  "page": 1,
  "limit": 500,
  "total": 743,
  "hasMore": true
}
```

`snapshotCursor` diambil pada halaman pertama dan wajib diteruskan tanpa
perubahan ke seluruh halaman berikutnya. Simpan setelah seluruh halaman selesai
dimuat, lalu lanjutkan dengan endpoint changes. Perubahan yang terjadi selama
snapshot akan terkirim ulang lewat changes (aman, upsert idempoten).

### `GET /api/sync/v1/pegawai/changes?since=<cursor>&limit=500`

Perubahan setelah cursor `since`, terurut menaik. `limit` maksimum 1000.
Cursor harus berupa digit desimal non-negatif. Cursor di depan high-water mark
ditolak dengan `VALIDATION_ERROR`, bukan dianggap sebagai respons kosong.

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
| `nomorHp`, `foto` | string/null | Kontak terbatas dan URL HTTPS foto |
| `unitKerjaId` | string | ID unit kerja di Menara |
| `unitKerja` | object | Descriptor `{ id, code, kodeBps, name }` untuk crosswalk |
| `atasanId` | string/null | Merujuk `id` pegawai lain (resolvable dari replika sendiri) |
| `jabatan`, `jabatanPenugasan`, `jenisJabatan`, `jenjangJabatanId` | — | Posisi |
| `golongan`, `golonganId`, `eselon` | — | Kepangkatan |
| `status` | enum | `AKTIF` `CUTI` `PENSIUN` `PINDAH` `NON_AKTIF` |
| `statusKepegawaian` | enum/null | `PNS` `CPNS` `PPPK` `PNS_TB` |
| `tmtCpns`, `tmtGolongan`, `tmtJabatan`, `tanggalMasuk` | ISO date/null | |
| `updatedAt` | ISO datetime | |
| `deleted` | boolean | `true` = soft-deleted, perlakukan sebagai tombstone |

`nomorHp` adalah data terbatas dan hanya tersedia melalui API client yang
memiliki scope `pegawai:read`. Data pribadi lain (alamat, tanggal lahir, agama)
tidak diekspos. Changelog lama dapat tidak memiliki field baru; field absent
berarti konsumen mempertahankan nilai lokal, sedangkan `null` mengosongkannya.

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
  Penulisan diserialkan dengan advisory transaction lock sehingga urutan cursor
  juga merupakan urutan commit.
  Helper: `src/core/services/pegawai-change-log.ts`.
- Setelah deploy pertama, jalankan sekali: `bun run db:backfill-changelog`.
- Endpoint legacy `GET /api/internal/pegawai` (lookup by nip/ids) kini juga
  menerima Bearer key; header `X-Internal-Api-Key` deprecated.

### Verifikasi konkurensi outbox

`tests/pegawai-outbox-concurrency.integration.test.ts` memakai dua koneksi
PostgreSQL nyata untuk membuktikan transaksi kedua menunggu commit transaksi
pertama sebelum mengalokasikan cursor. Test fail-closed dan hanya aktif untuk
host `localhost`/`127.0.0.1` pada DB uji worktree yang disiapkan globalSetup ([testing](testing.md)):

```bash
bun run test:integration   # termasuk konkurensi outbox; TEST_DATABASE_URL dari env atau .env.test
```
