# Spec: Lampiran Tiket Layanan Kepegawaian (R4)

- **Tanggal:** 2026-10-13.
- **Status:** usulan, draf pertama. Belum direviu. Tidak ada butir terbuka: pemindaian virus di luar lingkup dan label "R4" dipertahankan (keputusan pemilik 2026-10-15).
- **Kontrak induk:** `docs/layanan-kepegawaian.md` §5 dan §11. **Keputusan penyimpanan:** `docs/adr/0015-lampiran-tiket-bytea.md`. **Spec induk:** `layanan-konsultasi-spec.md` (R1; nama model dan route di bawah mengikuti §7.1 dan §10 spec itu).
- **Urutan rilis:** R1 → R4 → R2 → R3. Gerbang layanan dibuka di produksi bersama R4.

## 1. Lingkup

Pegawai dan petugas dapat melampirkan berkas pada pesan tiket Konsultasi, termasuk pesan pembuka saat tiket dibuat. Pembaca berkas sama dengan pembaca tiket (kontrak §5).

Di luar lingkup R4: jenis `SALINAN_SK` (butuh laci Permintaan dari R2, lihat §8), penghapusan berkas, pratinjau berkas di peramban, pemindaian virus.

## 2. Aturan (dari kontrak §11 dan ADR 0015)

| Aturan | Nilai |
|---|---|
| Tipe | PDF, JPEG, PNG, DOCX *(DOCX ditambah 2026-12-10, ADR 0015 amandemen)*. Tipe ditentukan dari magic bytes; DOCX juga lolos pemeriksaan struktur ZIP tanpa makro (`infrastructure/layanan/docx.ts`). Ekstensi dan `Content-Type` klien tidak dipercaya |
| Ukuran | Paling besar 5 MB per berkas; tidak boleh kosong |
| Jumlah | Paling banyak 3 berkas per pesan |
| Hapus | Tidak ada. Berkas tidak dapat dihapus setelah terkirim; salah kirim dikabulkan lewat balasan |
| Pesan | Pesan sah bila berisi teks atau paling sedikit satu lampiran |
| Pembaca | Sama dengan pembaca tiket (`muatTiketBerizin`); 404 seragam bila tidak berhak |
| Log dan pemberitahuan | Nama dan isi berkas tidak ditulis ke log, audit, maupun teks pemberitahuan |
| Setelah konsultasi `SELESAI` | Tidak ada pesan baru, sehingga tidak ada lampiran baru; berkas lama tetap terunduh |

## 3. Model data (migrasi `layanan_r4_lampiran`)

```prisma
/// Append-only. Isi berkas ada di kolom `isi`; JANGAN ikut dimuat pada query daftar (ADR 0015).
model TiketLampiran {
  id          String   @id @default(uuid())
  entriId     String   @map("entri_id")
  tiketId     String   @map("tiket_id")
  namaTampil  String   @map("nama_tampil") @db.VarChar(120)
  mimeType    String   @map("mime_type") @db.VarChar(100) // 40 sebelum amandemen DOCX (tipe DOCX 71 karakter)
  ukuran      Int
  sha256      String   @db.VarChar(64)
  isi         Bytes
  createdAt   DateTime @default(now()) @map("created_at")

  entri TiketEntri @relation(fields: [entriId], references: [id], onDelete: Restrict)
  tiket Tiket      @relation(fields: [tiketId], references: [id], onDelete: Restrict)

  @@index([entriId])
  @@index([tiketId])
  @@map("tiket_lampiran")
}
```

- `tiketId` disimpan ganda (selain lewat entri) supaya pemeriksaan izin unduhan tidak perlu join.
- `namaTampil` adalah nama berkas yang sudah dibersihkan (buang path, karakter kontrol, NFKC, batas 120). Nama asli tidak dipakai sebagai nama penyimpanan maupun pada header unduhan tanpa dibersihkan.
- CHECK di migrasi: `ukuran` antara 1 dan 5242880, `mime_type` dalam empat nilai (tiga sebelum DOCX), `octet_length(isi) = ukuran`.
- Tidak ada `deletedAt`. Pembatasan jumlah (3 per pesan) ditegakkan di use case dalam transaksi yang sama dengan pembuatan entri.
- Pesan saja dengan `TiketEntri.isi = null` sah untuk jenis `PESAN` bila ada lampiran (validasi di use case). *(Koreksi saat implementasi 2026-10-21: CHECK R1 `tiket_entri_bentuk` mewajibkan `isi IS NOT NULL` untuk `PESAN`, jadi migrasi R4 mengganti CHECK itu tanpa syarat `isi`. Keberadaan lampiran tidak bisa diperiksa CHECK karena barisnya ditulis sesudah entri.)*

## 4. Use case dan transaksi

- `BuatTiket` dan `BalasTiket` menerima daftar lampiran tervalidasi (`{ namaTampil, mimeType, ukuran, sha256, isi }`). Entri, baris `tiket_lampiran`, pembaruan stempel aktivitas tiket, dan pemberitahuan ditulis dalam satu transaksi Prisma, mengikuti aturan transaksi spec induk §7.4.
- Validasi isi berkas (magic bytes, ukuran, jumlah) berada di fungsi murni `src/shared/utils/lampiran.ts` (domain tidak mengenal `File`). Use case hanya menerima hasil validasi; infrastruktur yang membaca `File` ke `Buffer`.
- `AmbilLampiran` (baru): menjalankan `muatTiketBerizin(tiketId)`, memeriksa lampiran milik tiket itu, mengembalikan metadata dan `isi`. Ketidakcocokan `lampiranId`/`tiketId` sama dengan tidak berhak: 404 seragam.
- Repository: metode daftar/detail tiket memakai `select` eksplisit yang **tidak** memuat `isi`. Test arsitektur menjaga ini (pola `layanan-arsitektur` dari R1).

## 5. Kontrak API

| Route | Perubahan |
|---|---|
| `POST /api/v1/layanan/tiket` dan `POST /api/v1/layanan/tiket/[id]/balasan` | Menerima `multipart/form-data`: bidang teks seperti sebelumnya, bidang `lampiran` berulang (paling banyak 3). Runtime Node. Batas total badan permintaan 16 MB agar 3 × 5 MB muat; tolak lebih awal bila `Content-Length` melebihi |
| `GET /api/v1/layanan/tiket/[id]/lampiran/[lampiranId]` | Baru. `requireSession`, `AmbilLampiran`, `Content-Disposition: attachment` (inline bila `?disposisi=inline` dan tipe PDF/JPEG/PNG; DOCX tidak pernah inline), `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`. Tipe respons dari kolom `mimeType`, bukan dari klien |

Pola validasi unggahan mengikuti `src/app/api/v1/pegawai/sync/preview/route.ts` (`req.formData().catch(() => null)`, pemeriksaan `File`, batas ukuran, `ValidationError`), ditambah magic bytes untuk tiga tipe. Route tidak mengimpor `NextResponse` kecuali pada unduhan biner; bentuknya mengikuti pengecualian response adapter di AGENTS.md. `src/interface-adapters/http/api-response.ts` hanya punya `ok`, `created`, dan `noContent`, jadi unduhan biner butuh helper baru `binary(body, { mimeType, namaTampil })` di berkas itu, supaya route tetap tidak mengimpor `NextResponse`.

Galat: berkas terlalu besar → 400 `LAMPIRAN_TERLALU_BESAR`; tipe tidak diizinkan → 400 `LAMPIRAN_TIPE_TIDAK_DIIZINKAN`; lebih dari 3 → 400 `LAMPIRAN_TERLALU_BANYAK`; berkas kosong → 400 `LAMPIRAN_KOSONG` (ditambahkan saat implementasi 2026-10-21); pesan tanpa teks dan tanpa lampiran → 400 `PESAN_KOSONG`. Semua dalam `details.alasan` dengan `code: VALIDATION_ERROR`, mengikuti konvensi R1. Pesan galat menyebut urutan berkas, bukan namanya. Batas badan 16 MB dipasang lewat `experimental.proxyClientMaxBodySize` di `next.config.ts`; Next.js tidak punya batas per route, jadi nilai itu berlaku untuk semua route yang dicocokkan `proxy.ts`. Permintaan chunked tanpa `Content-Length` tidak ditolak lebih awal; badannya terpotong proxy dan gagal diparse sebagai 400 umum.

## 6. UI

- Form buat tiket dan balasan: `LampiranField` (`<input type="file" multiple>` dengan `accept` PDF/JPEG/PNG/DOCX), seret-dan-lepas, pilihan berikutnya menambah (tidak menimpa), daftar berkas terpilih dengan ikon tipe, nama, ukuran, dan tombol hapus sebelum kirim, teks batas. Peringatan agar tidak melampirkan berkas orang lain tanpa keperluan.
- Utas: setiap lampiran tampil sebagai baris (ikon tipe, nama, tipe · ukuran) dengan aksi "Lihat" (tab baru, hanya PDF/JPEG/PNG) dan "Unduh". *(Pratinjau ditambah 2026-12-10; sebelumnya tidak ada.)*
- Tiket yang sudah `SELESAI`: kolom balasan dan pemilih berkas tidak tampil.
- Mengikuti `DESIGN.md` dan komponen design system BPS (salinan registry di `src/presentation/components/ui/`); keadaan memuat, galat per berkas, dan keyboard/focus diuji manual.

## 7. Pengujian

Test terarah (Vitest), TDD:
- `lampiran.ts`: PDF/JPEG/PNG sah; ekstensi `.pdf` berisi PNG diterima sebagai `image/png` sesuai magic bytes (tipe diambil dari isi, §2; ekstensi nama tampil disesuaikan) *(koreksi 2026-10-21: teks lama "ditolak" bertentangan dengan §2)*; berkas kosong; 5 MB tepat lolos dan 5 MB + 1 byte ditolak; 4 berkas ditolak; nama berkas dengan `../`, karakter kontrol, dan nama terlalu panjang dibersihkan.
- Use case: pesan hanya-lampiran sah; pesan kosong ditolak; entri dan lampiran atomik (galat di tengah tidak meninggalkan entri tanpa lampiran); balasan pada tiket `SELESAI` ditolak.
- IDOR: pembaca di luar tiket, petugas yang dikecualikan pada tiket tersembunyi, dan `lampiranId` milik tiket lain semuanya 404 seragam (`layanan-idor`).
- Arsitektur: tidak ada query daftar/detail tiket yang memuat `isi`.
- Integrasi hanya ke `menara_test`; migrasi diperiksa SQL-nya (CHECK, indeks).
- Gerbang akhir: `bun run typecheck`, `bun run lint`, `bun run test`.

## 8. Hubungan dengan `SALINAN_SK` dan `PERMINTAAN_SK`

`SALINAN_SK` adalah jenis laci Permintaan, yang baru ada di R2. Karena R4 dikerjakan sebelum R2, R4 hanya menyediakan lampiran pada Konsultasi. Jenis `SALINAN_SK` dibuka di R2 (lampiran sudah tersedia saat itu), dengan aturan: `DIKABULKAN` untuk `SALINAN_SK` mensyaratkan paling sedikit satu lampiran dari petugas pada tiket itu. Disepakati pemilik 2026-10-13; kontrak §6 dan §11 serta spec induk sudah disesuaikan. `PERMINTAAN_SK` (2026-12-10) memakai aturan yang sama: `DIKABULKAN` mensyaratkan lampiran petugas (`lampiranPetugasWajib` pada `TRANSISI_TIKET`).

## 9. Risiko

| Risiko | Mitigasi |
|---|---|
| Basis data membengkak | Batas 5 MB × 3 per pesan; ADR 0015 mencatat jalur pindah ke object storage |
| Memori aplikasi pada unggah/unduh | Batas total 16 MB; unduhan satu berkas per permintaan |
| Query daftar tanpa sengaja memuat `isi` | `select` eksplisit dan test arsitektur |
| Berkas berbahaya | Allowlist tiga tipe dari magic bytes, `nosniff`, `attachment`, tanpa pratinjau. Pemindaian virus di luar lingkup R4 (keputusan pemilik 2026-10-15); ditinjau ulang bila ada kebutuhan atau insiden |
| Kebocoran PII lewat log | Nama dan isi berkas tidak dicatat; galat publik tanpa nama berkas |
| Backup basis data membesar | Pantau ukuran `tiket_lampiran` di `docs/operations.md` setelah rilis |
