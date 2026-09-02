# Kepala satker diturunkan dari katalog jabatan

Tanggal: 2026-08-30
Status: Accepted

## Ringkasan bahasa sederhana

Sekarang, untuk tiap satker, admin harus mengerjakan dua langkah: (1) menunjuk
kursi jabatan mana yang dianggap kursi kepala satker, lalu (2) memilih orang yang
menduduki kursi itu. Langkah 1 diulang untuk setiap satker.

Sesudah perubahan ini: di halaman **Katalog Jabatan**, jabatan "Kepala BPS
Provinsi" dan "Kepala BPS Kabupaten Kota" ditandai satu kali sebagai jabatan
kepala satker. Sistem lalu tahu sendiri kursi kepala tiap satker — yaitu kursi di
satker itu yang jabatannya bertanda tersebut. Admin tinggal satu langkah: memilih
orangnya, dan pilihan itu tetap tercatat di audit log seperti sekarang.

Yang tidak berubah: `unit_kerja.kepala_id` — penentu data apa yang dapat dilihat
role KEPALA — hanya bergerak lewat aksi admin manual yang tercatat. Impor data
maupun penempatan pegawai biasa tidak menggesernya sendiri. Peringatan "kepala
tercatat bukan pengisi kursi kepala" tetap ada di Peta Jabatan dan profil unit.

## Konteks

`unit_kerja.kepala_id` bukan data profil; ia satu-satunya penentu scope data role
KEPALA. `resolveKepalaUnitScope` (`src/shared/lib/kepala-scope.ts`) memungut unit
yang `kepala_id`-nya sama dengan pegawai yang login lalu menurunkan seluruh
subtree-nya. Semua halaman dan route bertanda KEPALA membaca hasil itu.

ADR `docs/decisions/2026-08-23-penetapan-kepala-satker.md` menetapkan alur dua
langkah saat ini:

1. `TandaiSlotKepala` menulis `unit_kerja.formasi_kepala_id` — FK nullable ke
   `formasi_jabatan` yang menandai kursi kepala satker itu.
2. `TetapkanKepalaSatker` menulis `unit_kerja.kepala_id`, memvalidasi bahwa
   pegawai aktif dan sedang mengisi kursi bertanda pada tanggal acuan, lalu
   mencatat audit log dalam satu transaksi.

ADR itu menolak **derivasi otomatis** `kepala_id` dari pengisi kursi kepala
dengan alasan: impor ABK menulis `penugasan_jabatan`, sehingga derivasi otomatis
membuat satu unggahan Excel dapat menggeser hak akses dashboard tanpa aksi admin
dan tanpa jejak audit. ADR juga menolak **pengenalan kursi kepala dari nama
jabatan** karena "Kepala Bagian Umum" dan "Kepala Subbagian Umum" juga berawalan
"Kepala".

Dua premis itu telah bergeser:

- **Impor ABK adalah alat pengisian awal, bukan alur permanen.** Menara
  menggantikan workbook ABK; impor tidak dipakai sebagai jalur rutin perubahan
  penempatan.
- **Pengenalan lewat katalog jabatan bukan pengenalan lewat teks bebas.** Sejak
  ADR katalog jabatan kanonis (`2026-08-29`), nama jabatan adalah referensi
  dengan bentuk kanonis unik. Menandai jabatan "Kepala BPS Provinsi" dan "Kepala
  BPS Kabupaten Kota" di katalog berbeda dengan mencocokkan awalan string —
  "Kepala Bagian Umum" adalah baris katalog lain yang tidak ditandai.

Untuk struktur BPS, "kursi mana yang kursi kepala satker" deterministik: pengisi
kursi "Kepala BPS Provinsi" pada satker provinsi, pengisi kursi "Kepala BPS
Kabupaten Kota" pada tiap satker kabupaten/kota. Menandainya per satker adalah
pekerjaan berulang untuk jawaban yang sudah pasti di tingkat katalog.

Yang tetap butuh keputusan manusia hanyalah kasus pengecualian (memberi akses
sebelum SK, menahan akses pengganti pada masa transisi) — dan itu tetap dilayani
oleh `TetapkanKepalaSatker`. Karena itu langkah 2 dipertahankan utuh; hanya
langkah 1 yang dihapus.

## Keputusan

### 1. Flag `Jabatan.kepalaSatker`

Tambah kolom `Jabatan.kepalaSatker Boolean @default(false)`. Bernilai `true` untuk
bentuk kanonis "Kepala BPS Provinsi" dan "Kepala BPS Kabupaten Kota".

Flag diisi mengikuti pola katalog yang sudah ada: **diturunkan saat pembuatan,
dapat dikoreksi lewat input use case, tanpa permukaan UI khusus** — sama seperti
`jenisJabatan` yang diturunkan `deriveJenisJabatan` tapi menerima override
`BuatJabatanInput.jenisJabatan`. Fungsi baru `deriveKepalaSatker(nama)` di
`src/shared/utils/jabatan.ts`. Baris katalog yang sudah ada diisi lewat backfill
di migrasi. Toggle di halaman Katalog Jabatan sengaja **tidak** dibuat — flag
berubah paling banyak dua kali seumur data; koreksi tak terduga cukup lewat
follow-up kecil.

`kepalaSatker` ortogonal terhadap `jenisJabatan`: "Kepala BPS Kabupaten Kota"
tetap `PENGAWAS` (klasifikasi jenjang), sekaligus `kepalaSatker: true` (penanda
kepemimpinan satker).

### 2. Kursi kepala satker diturunkan, tidak disimpan

Kursi kepala satker X = `FormasiJabatan` dengan `satkerId = X`,
`deletedAt = null`, dan `jabatan.kepalaSatker = true`. Diharapkan nol atau satu
baris. Bila lebih dari satu (data tidak konsisten), ambil yang pertama dengan
urutan deterministik.

Ini sejalan dengan ADR 0004 (proyeksi dihitung, bukan kolom turunan yang bisa
basi) — bandingkan `KebutuhanPegawai.selisih` dan `FormasiJabatan.namaJabatan`.

Kolom `unit_kerja.formasi_kepala_id` **dihapus** (kolom, FK, relasi). Membiarkan
kolom eks-penanda-keamanan yang mati akan menyesatkan pembaca kode berikutnya.

### 3. `TetapkanKepalaSatker` tetap gerbang manual + audit

Satu-satunya perubahan pada `TetapkanKepalaSatker`: sumber "kursi kepala" berubah
dari `unit.formasiKepalaId` menjadi hasil query kursi turunan. Bila satker tidak
punya kursi kepala (tidak ada `FormasiJabatan` berjabatan-kepala), penetapan
ditolak dengan `ValidationError` — menggantikan penolakan "slot kepala belum
ditandai". Validasi pegawai aktif, validasi penugasan efektif pada tanggal acuan,
pencabutan tanpa syarat, dan penulisan audit log dalam satu transaksi — semua
tetap.

### 4. `TandaiSlotKepala` dihapus

Use case, route `PUT /api/v1/unit-kerja/[id]/slot-kepala`, wiring composition,
schema Zod, dan test-nya dihapus. Prop `formasiKepalaId` pada entity `UnitKerja`
dan mapper Prisma-nya dihapus.

`PrismaFormasiJabatanRepository.delete` tidak lagi perlu mengosongkan penanda
(kolomnya tiada); menjadi soft-delete polos.

## Arsitektur dan aliran data

### Permukaan tulis

| Aksi | Route | Use case | Menulis |
|---|---|---|---|
| Tetapkan/cabut kepala | `PUT /api/v1/unit-kerja/[id]/kepala` | `TetapkanKepalaSatker` | `unit_kerja.kepala_id` + audit log (1 transaksi) |
| Buat jabatan | `POST /api/v1/jabatan` | `BuatJabatan` | `jabatan` termasuk `kepala_satker` turunan |

Tidak ada permukaan tulis untuk "kursi kepala satker" lagi — ia turunan.

### Permukaan baca kursi kepala turunan

Semua konsumen memakai aturan yang sama (§Keputusan 2):

- **`PetaJabatan` use case** (via `PrismaPetaJabatanRepository`) — query formasi
  yang sudah ada menambahkan `jabatan.kepalaSatker` ke `select`. `buildFullMap`
  menghitung `PetaSatker.formasiKepalaId` dari formasi ber-flag. Field
  `PetaSatker.formasiKepalaId` dipertahankan namanya; hanya sumbernya berubah,
  sehingga `peta-jabatan-view.tsx` dan `PohonUnitKerja` tidak perlu diubah pada
  sisi baca.
- **`ringkasKepemimpinanUnit`** (`src/shared/lib/kepemimpinan-unit.ts`) — argumen
  kehilangan `formasiKepalaId`; query kursi kepala per satker lewat relasi
  `jabatan: { kepalaSatker: true }`. Dipakai profil unit (`unit-kerja/[id]`).
- **`TetapkanKepalaSatker.assertPegawaiMengisiSlot`** — query `findFirst` kursi
  kepala satker sebagai anchor validasi penugasan.

### Scope KEPALA

Tidak berubah. `resolveKepalaUnitScope` tetap membaca `unit_kerja.kepala_id`.
Perubahan ini hanya menyederhanakan cara `kepala_id` ditetapkan, bukan cara ia
dipakai.

## UI

### Panel kepala satker di Peta Jabatan

`kepala-satker-panel.tsx` kehilangan pemilih "Formasi jabatan kepala satker" dan
alur simpan dua-langkah. Yang tersisa:

- Baris ringkas: "Kepala satker: {nama}" atau badge "Belum ditetapkan"; nama
  kursi kepala (read-only) atau badge "Belum ada formasi jabatan kepala di satker
  ini"; peringatan drift bila kepala tercatat bukan pengisi kursi.
- Drawer "Kelola Kepala Satker": satu `SelectInput` pegawai (opsi = pengisi kursi
  kepala turunan), kalimat pratinjau dampak akses, tombol Simpan. Satu panggilan
  `PUT .../kepala`.

### Profil unit dan pohon organisasi

Card "Kepemimpinan" di `unit-kerja/[id]` dan panel di `pohon-unit-kerja-view`:
teks "Belum ditandai" untuk slot menjadi "Belum ada formasi jabatan kepala".
Peringatan drift dan tautan "Kelola di Peta Jabatan" tetap. Penetapan kepala
tetap hanya dari Peta Jabatan.

## Pengujian

- `tests/kepala-satker.test.ts`: blok `TandaiSlotKepala` dihapus; blok
  `TetapkanKepalaSatker` ditulis ulang dengan stub `formasiJabatan.findFirst` yang
  mengembalikan kursi kepala per satker. Kasus: penetapan pengisi kursi, tolak
  bukan pengisi, tolak penugasan berakhir, tolak bila tak ada kursi kepala, tolak
  pegawai nonaktif, pencabutan tanpa syarat, unit tak ada.
- Test util `deriveKepalaSatker`: dua nama kepala satker → `true`; "Kepala Bagian
  Umum" / "Kepala Subbagian Umum" / jabatan fungsional / "Staf" → `false`; ejaan
  "Kepala BPS Kabupaten/Kota" (garis miring) → `true` lewat normalisasi.
- Test `BuatJabatan`: `kepalaSatker` terisi turunan; override eksplisit dihormati.
- Coverage ringan `ringkasKepemimpinanUnit` untuk turunan kursi + drift.
- Regresi: `tests/authz.test.ts`, `tests/roles.test.ts` hijau tanpa perubahan.
- `pnpm type-check`, `pnpm lint`, `pnpm test` penuh.

## Migrasi

`prisma/migrations/20260830000000_kepala_satker_dari_katalog/migration.sql`:

```sql
ALTER TABLE "jabatan" ADD COLUMN "kepala_satker" BOOLEAN NOT NULL DEFAULT false;
UPDATE "jabatan" SET "kepala_satker" = true
  WHERE "nama" IN ('Kepala BPS Provinsi', 'Kepala BPS Kabupaten Kota');
ALTER TABLE "unit_kerja" DROP CONSTRAINT "unit_kerja_formasi_kepala_id_fkey";
ALTER TABLE "unit_kerja" DROP COLUMN "formasi_kepala_id";
```

`pnpm db:generate` setelah edit schema. `pnpm db:migrate` dijalankan pemilik
(mutasi DB); bila `migrate dev` menolak karena drift riwayat, minta keputusan —
jangan paksa.

Seed (`prisma/seed.ts`): upsert jabatan menambahkan
`kepalaSatker: deriveKepalaSatker(kanonis)`; wiring demo berhenti menulis
`formasiKepalaId`, tetap menulis `kepalaId`.

## Konsekuensi

- Menandai jabatan kepala kini pekerjaan satu kali di katalog, bukan per satker.
- Satker tanpa `FormasiJabatan` "Kepala BPS ..." tidak dapat menetapkan kepala —
  sama seperti sebelumnya (dulu: slot belum ditandai). Maknanya bergeser dari
  "admin lupa menandai" menjadi sinyal kelengkapan data formasi yang nyata.
- Menghapus `FormasiJabatan` kepala sebuah satker yang punya `kepala_id`:
  `kepala_id` tetap (akses tidak dicabut diam-diam — konsisten dengan prinsip
  ADR), kursi turunan menjadi null, peringatan drift muncul, penetapan ulang
  ditolak sampai formasi kepala ada lagi.
- `unit_kerja.formasi_kepala_id` hilang dari schema; kode yang membacanya
  diperbarui (± 8 tempat).
- ADR `2026-08-23-penetapan-kepala-satker.md` disupersede oleh ADR baru
  `2026-08-30-kepala-satker-dari-katalog-jabatan.md`.

## Alternatif yang ditolak

- **Derivasi `kepala_id` otomatis penuh (+ override).** Nol klik, dengan kolom
  override untuk PLT/vakansi. Ditolak: melonggarkan gerbang audit saklar akses;
  penempatan pegawai lewat operasi normal pun akan menggeser scope tanpa
  konfirmasi.
- **Toggle flag di UI Katalog Jabatan.** Ditolak sebagai YAGNI: use case + route
  + kolom tabel untuk nilai yang berubah ~dua kali seumur data.
- **Biarkan kolom `formasi_kepala_id` dormant.** Ditolak: kolom mati bekas
  penanda keamanan membingungkan; migrasi cleanup terpisah menunda tanpa manfaat.
- **`@@unique([satkerId, jabatanId])` pada `FormasiJabatan`.** Invariant yang
  masuk akal tapi di luar lingkup; bisa gagal pada data yang sudah ada. Ditinjau
  terpisah sebagai hardening.
