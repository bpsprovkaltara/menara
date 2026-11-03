# Sync API baca pegawai

SUPER_ADMIN menerbitkan API client di `/sistem/api-client`; key tampil sekali.
Aplikasi konsumen memakai key itu sebagai Bearer untuk membaca snapshot
pegawai di `/api/sync/v1/pegawai/snapshot`. Kontrak lengkap di
[docs/sync-api.md](../../../../docs/sync-api.md).

## Sub-features

- `sync-terbit` menerbitkan client dengan scope `pegawai:read` dan menampilkan key sekali.
- `sync-tolak` menolak request tanpa key atau dengan key salah (401).
- `sync-snapshot` mengembalikan seluruh pegawai aktif dengan cursor.
- `sync-last-used` mengisi `last_used_at` client setelah dipakai.
- `sync-changes` (`/changes?since=`) belum dijourney.

## How to get to it (user POV)

- SUPER_ADMIN: sidebar grup Sistem, `API Client`.
- Konsumen: `GET /api/sync/v1/pegawai/snapshot` dengan header
  `Authorization: Bearer <key>`.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/superadmin.json`.
- Seed tidak membuat API client; journey menerbitkannya lewat UI dengan nama
  unik `verify-sync-<epoch-ms>`.

- **Terbitkan.** `page.goto("/sistem/api-client")`, klik `getByRole("button",
  { name: "Terbitkan client" })`. Dialog = `getByRole("dialog")` yang memuat
  heading `Terbitkan API Client`; isi `getByRole("textbox", { name: "mis.
  suaraku" })`; checkbox `pegawai:read` tercentang; klik tombol `Terbitkan`.
- **Key sekali.** Elemen `code` di dialog berisi key; simpan di variabel,
  klik `Selesai`; dialog tertutup dan tabel punya baris bernama client itu.
- **Tolak.** `request.get` tanpa header dan dengan `Bearer salah` menjawab 401.
- **Snapshot.** `request.get("/api/sync/v1/pegawai/snapshot?limit=500")`
  dengan Bearer key: 200, `success: true`, jumlah `data` = pegawai aktif di DB.
- **Efek samping.** Poll `api_clients` untuk nama itu: `key_hash` = SHA-256
  key, `scopes` = `{pegawai:read}`, `last_used_at` terisi, `revoked_at` null.
- **Bukti.** `-g sync-api` menulis `01-form`, `02-key-sekali` (key
  disamarkan), `03-snapshot.json` (status, id, metadata cursor saja),
  `04-pegawai-aktif.db.json`, `05-api-client.db.json`, `06-daftar-client`.

## Gotchas

- Dialog (`FormDialog` dari `@bpsprovkaltara/design-system`) tidak punya
  accessible name, dan label `Nama` dari `FormField` lokal tidak terhubung ke
  input, sehingga field hanya bernama dari placeholder `mis. suaraku`. Journey
  memakai heading dan placeholder sampai celah itu diperbaiki
  (bpsprovkaltara/menara#43, bpsprovkaltara/design-system#31), lalu beralih ke
  `getByRole("dialog", { name })` dan `getByLabel("Nama")`.
- Key plaintext tidak boleh masuk bukti: screenshot memakai `mask`, ARIA
  snapshot mengganti key dengan `<disamarkan>`, query DB memakai hash.
- Run `sync-api` yang gagal menyimpan trace di `test-results/verify/.playwright/`
  yang memuat key plaintext dan header Authorization. Key mati setelah
  cleanup men-drop DB verify; jangan bagikan trace sebelum itu.
- `last_used_at` ditulis best-effort setelah respons; pakai `expect.poll`.
- `bun run api-client:create` adalah jalur operator, bukan jalur pengguna;
  jangan dipakai untuk bukti.
- Nama client unik di DB. Run ulang pada instance yang sama memakai nama baru;
  cleanup men-drop DB verify.
