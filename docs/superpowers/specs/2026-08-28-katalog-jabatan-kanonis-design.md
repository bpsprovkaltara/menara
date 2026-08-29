# Katalog Jabatan Kanonis — Menara Menggantikan Workbook ABK

- **Tanggal:** 2026-08-28
- **Status:** Disetujui, siap dieksekusi
- **Branch/base:** `main` (`4e65a52`), working tree kotor oleh pekerjaan lain —
  lihat §2.3
- **Lingkup:** Perombakan model nama jabatan (`Jabatan` + `JabatanAlias`),
  reposisi impor ABK jadi pengisian awal, tiga permukaan kerja admin pengganti
  workbook, dan penjelasan sebab "Belum terpetakan" di halaman unit kerja.
  Aplikasi belum di-deploy; tidak ada data produksi yang perlu dijaga.

Dokumen ini ditulis untuk agent pelaksana yang memulai dari nol. Setiap klaim
faktual disertai rujukan berkas dan baris, dan setiap angka disertai perintah
yang menghasilkannya. Tidak ada yang perlu ditanyakan kembali ke percakapan
asal.

---

## 1. Latar dan tujuan

### 1.1 Gejala yang dilaporkan

Di `/unit-kerja` banyak pegawai masuk cabang "Belum terpetakan", padahal
keterangan di bawah namanya menyebut jabatan yang jelas — contoh yang
dilaporkan pengguna: "Ahmad Rizal Hadi Sandhori, S.Tr.Stat." dengan keterangan
"Statistisi Ahli Pertama BPS Provinsi". Harapan pengguna: orang itu semestinya
otomatis masuk ke pita "Fungsional Ahli Pertama" di bawah formasi "Statistisi
Ahli Pertama".

### 1.2 Kenapa tidak otomatis

Bucket pegawai ditentukan **semata-mata** oleh ada atau tidaknya baris
`PenugasanJabatan` yang efektif pada tanggal acuan
(`src/core/use-cases/abk/workforce-snapshot.ts:110-127`):

```ts
} else if (current.length === 0 && input.conflictEmployeeIds?.has(employee.id)) {
  bucket = "konflik";
} else if (current.length === 0) {
  bucket = "belumTerpetakan";
```

Teks jabatan yang tampil di bawah nama adalah kolom bebas `Pegawai.jabatan`,
dipakai murni sebagai label pada node pohon
(`src/core/use-cases/unit-kerja/PohonUnitKerja.ts:124`):

```ts
keterangan: row.jabatan,
```

Jadi yang dilihat pengguna dan yang dipakai sistem memang dua hal berbeda, dan
tidak ada satu pun jalur yang menghubungkannya.

`PenugasanJabatan` hanya lahir dari tiga tempat:

| Jalur | Berkas | Catatan |
|---|---|---|
| Impor ABK | `src/core/use-cases/abk/import-build-plan.ts:412` | hanya untuk nama di kolom Definitif workbook |
| Form penugasan manual | `src/app/(dashboard)/perencanaan/formasi/[id]/penugasan/page.tsx` | satu pegawai per submit |
| Realisasi rencana | `src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository.ts:162` | |

`prisma/seed.ts:583-604` hanya membuat **3** penugasan demo.
`prisma/import-pegawai.ts` — skrip pengisian pegawai massal — tidak membuat satu
pun (`grep -n "penugasanJabatan" prisma/import-pegawai.ts` tidak menghasilkan
apa-apa).

### 1.3 Asumsi yang ternyata salah

Tiga asumsi diuji dan gugur sepanjang investigasi. Agent pelaksana perlu tahu
supaya tidak menempuh ulang jalan buntu yang sama.

**Salah 1 — "Teks jabatan pegawai bisa dipakai menurunkan penempatan."**

Dari 193 baris di `docs/resources/Daftar Pegawai_19 Mei 2026.xls`, **38 baris**
kolom Jabatan-nya hanya berisi "Staf …" atau "Fungsional Umum …". Dicek silang
ke workbook ABK, **35 dari 38 punya jabatan nyata di sana**:

| Nama | Daftar Pegawai | ABK Kepka 182 |
|---|---|---|
| Rizka Sabrina, S.Tr.Stat. | Staf BPS Kabupaten/Kota | Statistisi Ahli Pertama (Malinau) |
| Sindu Dinar Bangun Leksono | Staf BPS Kabupaten/Kota | Pranata Komputer Ahli Pertama |
| Zulkifli, Anuar, Ibrahim, … | Staf Subbagian Umum | Pengolah Data |
| Rahadyan Saktyo Arzaqi | Staf BPS Kabupaten/Kota | Tugas Belajar |

Sisa 3 (Sonya Ananta Panjaitan, Farah Fadhilah Husain, Nur Shodiq) tidak ada di
ABK — kemungkinan masuk setelah snapshot 2024.

Kesimpulan: kolom Jabatan di daftar pegawai **bukan** sumber kebenaran
penempatan. Jangan pernah menurunkan penempatan darinya.

Perintah yang menghasilkan tabel di atas ada di §6.1.

**Salah 2 — "Cukup lepas sufiks unit dari `Pegawai.jabatan`."**

Kolom Jabatan menempelkan unit ke nama jabatan: "Statistisi Ahli Pertama BPS
Kabupaten/Kota". Sufiks itu redundan — unit sudah ada di kolom `Wilayah` dan
`Kode.Org` — dan bahkan tidak menyebut kabupaten mana.

Tapi melepasnya begitu saja merusak dua kelompok:

- Jabatan struktural. Pada "Kepala Subbagian Umum", "Kepala Bagian Umum",
  "Kepala BPS Provinsi", sufiks itu **justru jabatannya**. Melepasnya menyisakan
  "Kepala" — tidak bermakna. Ini kasus paling mahal karena jabatan kepala
  menentukan scope data role `KEPALA`
  (`src/shared/lib/kepemimpinan-unit.ts:98-104`).
- "Staf …" dan "Fungsional Umum …". Melepasnya menyisakan "Staf" / "Fungsional
  Umum" — juga tidak bermakna, dan memang tidak punya padanan formasi.

Terukur: pelepasan buta menghasilkan 139 dari 193 cocok; aturan berhati-hati
(jangan lepas kalau berawalan "Kepala", jangan lepas kalau sisanya tidak
berakhir jenjang sah) menghasilkan **151 dari 193**. Sisa 42 = 38 "Staf"/
"Fungsional Umum" + 4 varian ejaan.

**Salah 3 — "Masalahnya cuma di sisi pegawai."**

`FormasiJabatan.namaJabatan` juga teks bebas. "Statistisi Ahli Pertama" hidup
sebagai enam string terpisah di enam satker, tanpa relasi. Jadi pemetaan pegawai
ke kursi adalah membandingkan **dua** teks bebas — itu akar yang sebenarnya,
bukan sufiks unit.

### 1.4 Tiga sumber nama jabatan yang tidak saling kenal

| Sumber | Bentuk | Contoh |
|---|---|---|
| `Pegawai.jabatan` (`prisma/schema.prisma`) | teks bebas + sufiks unit | "Statistisi Ahli Pertama BPS Kabupaten/Kota" |
| `FormasiJabatan.namaJabatan` | teks bebas, berulang per satker | "Statistisi Ahli Pertama" × 6, tanpa relasi |
| Kolom "Nama Jabatan" workbook | teks bebas, dengan salah ketiknya | "Penata Laksana Barang **Trampil**" |

Normalisasi sudah ada — tapi hanya di satu pintu.
`src/infrastructure/abk/parse-abk-workbook.ts:43-48`:

```ts
function canonicalPositionName(value: CellValue): string {
  const normalized = text(value).replace(/\bTrampil\b/gi, "Terampil");
  if (normalized === "Arsiparis Ahli Terampil") return "Arsiparis Terampil";
  return normalized;
}
```

Importer pegawai tidak punya padanannya, dan menurunkan jenis/jenjang dengan
aturan yang **berbeda**:

| | `prisma/import-pegawai.ts:64-90` | `src/core/use-cases/abk/import-build-plan.ts:125-169` |
|---|---|---|
| Cocok jenjang | `includes` | `endsWith` |
| "Kepala BPS Kabupaten" | `JPT` | `PENGAWAS` (untuk "Kepala BPS Kabupaten Kota") |
| "Kepala Subbagian Umum" | `ADMINISTRATOR` (lewat `includes("Kepala")`) | `PENGAWAS` |
| "Fungsional Umum" | `PELAKSANA` | tidak dikenal |

Akibat langsung: `deriveAbkJenjangName("Statistisi Ahli Pertama BPS Provinsi")`
mengembalikan `null`, dan jenis jabatan pegawai bisa berbeda dari jenis jabatan
formasi untuk jabatan yang sama — persis pada kepala satker.

### 1.5 Arah

Workbook adalah rujukan cara kerja lama, bukan cetak biru. Menara dibangun untuk
menggantikannya. Bentuk data di dalam Menara tidak boleh meniru bentuk lembar
Excel, dan admin harus bisa bekerja penuh di aplikasi tanpa membuka Excel lagi.

Empat prinsip yang mengikat seluruh dokumen ini:

1. **Menara adalah sumber kebenaran.** Workbook dipakai sekali untuk pengisian
   awal, lalu selesai. Impor bukan alur operasional berulang.
2. **Nama jabatan adalah referensi, bukan teks.** Satu katalog kanonis; ejaan
   sumber lain diserap sebagai alias, tidak pernah jadi baris katalog baru
   diam-diam.
3. **Satu fakta satu tempat.** Jenis dan jenjang melekat pada katalog, tidak
   disalin ke `Pegawai` maupun `FormasiJabatan`. Salinan sudah terbukti
   melenceng (§1.4).
4. **Kalau workbook lebih enak dipakai untuk sesuatu, itu bug.** Keunggulan
   Excel bukan rumusnya, tapi satu layar penuh yang bisa diisi sekaligus.
   Permukaan admin harus menyamai itu.

---

## 2. Keadaan sebelum perubahan

### 2.1 Baseline test

Dijalankan pada `main` `4e65a52`, 2026-08-28:

```
pnpm vitest run tests/abk-workforce-snapshot.test.ts tests/abk-import.test.ts \
  tests/peta-jabatan.test.ts tests/pohon-unit-kerja.test.ts
→ PASS (54) FAIL (0)

pnpm type-check   → bersih
pnpm lint         → exit 0; ESLint: 0 errors, 156 warnings in 26 files
```

156 warning itu **sudah ada sebelum perubahan** dan seluruhnya di berkas
`.mjs` di luar `src/`. Jangan hitung sebagai regresi, jangan pula "dibereskan
sekalian" — di luar lingkup.

Peringatan `.npmrc` `${GITHUB_TOKEN}` muncul di setiap perintah pnpm dan bukan
regresi.

### 2.2 Ukuran blast radius

```
grep -rln "namaJabatan" src prisma tests scripts | grep -v "^src/generated" | wc -l   → 44 berkas
grep -rn  "namaJabatan" src prisma tests scripts | grep -v "^src/generated" | wc -l   → 162 rujukan
grep -rln "jenisJabatan\|jenjangJabatanId" src prisma tests scripts | grep -v "^src/generated" | wc -l → 77 berkas
```

Angka ini yang menentukan pentahapan di §4.1. Menghapus
`FormasiJabatan.namaJabatan` dalam satu langkah berarti menyentuh 44 berkas
sekaligus — tidak bisa ditinjau dengan layak. Pentahapannya wajib.

### 2.3 Working tree

`main` sedang kotor oleh pekerjaan lain. Tidak ada yang beririsan dengan
lingkup ini, tapi **jangan ikut terbawa ke commit**:

```
 M .env.test.example, AGENTS.md, DESIGN.md, PRODUCT.md
 M docs/modules/perencanaan-abk.md
 M src/app/(dashboard)/(kepegawaian)/pegawai/kesehatan-data/*
 M src/app/(dashboard)/(kepegawaian)/tim-kerja/tim-filter-bar.tsx
 M src/app/(dashboard)/(kepegawaian)/unit-kerja/{page.tsx,pohon-unit-kerja-view.tsx}
 M src/app/(dashboard)/dashboard/*, src/app/(dashboard)/perencanaan/{abk-charts,page}.tsx
 M src/app/(dashboard)/kepala/abk/page.tsx, src/app/globals.css
 M src/components/ui/data-table-card.tsx, tests/dashboard-redesign.test.ts
?? .impeccable/, docs/audits/, plans/
?? src/app/(dashboard)/perencanaan/{abk-presenters.ts,rantai-rekonsiliasi.tsx}
?? src/components/ui/selisih-badge.tsx
?? src/shared/utils/{pemenuhan.ts,selisih.ts}
?? tests/abk-presenters.test.ts
```

Catat: `src/shared/utils/` sudah dipakai orang lain untuk `pemenuhan.ts` dan
`selisih.ts`. Berkas baru `nama-jabatan.ts` masuk ke folder yang sama —
periksa dulu apakah keduanya sudah ter-commit sebelum menambah.

### 2.4 Data hari ini

Fixture ABK (`prisma/seed-data/kepka-182-abk.json`):

```
total definitif 192 — EXACT 183, OVERRIDE 7, SATKER_CONFLICT 2
conflicts 2
formasi kanonis unik 50
```

Daftar pegawai (`docs/resources/Daftar Pegawai_19 Mei 2026.xls`, sheet
`Worksheet`): 193 baris, 35 nilai unik kolom Jabatan.

Perintah yang menghasilkan angka ini ada di §6.1.

---

## 3. Langkah 0 — Pastikan keadaan database sebelum menulis kode

`pnpm db:import-abk` **default-nya dry-run** (`scripts/import-abk.ts:21-35`):

```ts
return {
  apply: args.includes("--apply"),
  writeFixture: args.includes("--write-fixture"),
};
```

Tanpa `--apply` skrip hanya membangun plan dan mencetak tabel
(`printPlan`, `scripts/import-abk.ts:37-60`). Tidak ada tulisan ke database.

Sebelum menjalankan, **verifikasi `DATABASE_URL` lebih dulu** — pastikan bukan
production. Baca host dan nama database saja; jangan cetak seluruh isi `.env`,
jangan masukkan `.env` ke diff.

Baca dua angka dari tabel: **"Buat penugasan"** dan **"Blocker"**.

| Hasil | Artinya | Tindakan |
|---|---|---|
| Buat penugasan ≈ 190, Blocker 0 | Pengisian awal ABK memang belum pernah diterapkan | Gejala §1.1 hilang setelah `--apply`. Sisa dokumen ini tetap berlaku sebagai pembenahan struktur, bukan pemadam kebakaran |
| Buat penugasan kecil, Blocker banyak | Sudah pernah diterapkan sebagian, atau data bergeser | Daftar blocker itulah pekerjaan sesungguhnya; laporkan sebelum lanjut |

`--apply` menulis database, jadi itu **keputusan pemilik**. Agent menjalankan
dry-run, melaporkan angkanya, lalu berhenti dan menunggu.

---

## 4. Perubahan per berkas

### 4.1 Skema — `prisma/schema.prisma`

Dua model baru:

```prisma
model Jabatan {
  id               String       @id @default(uuid())
  nama             String       @unique              // kanonis: "Statistisi Ahli Pertama"
  jenisJabatan     JenisJabatan @map("jenis_jabatan")
  jenjangJabatanId String?      @map("jenjang_jabatan_id")
  aktif            Boolean      @default(true)
  createdAt        DateTime     @default(now()) @map("created_at")
  updatedAt        DateTime     @updatedAt @map("updated_at")

  jenjangJabatan JenjangJabatan?  @relation(fields: [jenjangJabatanId], references: [id])
  alias          JabatanAlias[]
  formasiJabatan FormasiJabatan[]
  pegawai        Pegawai[]

  @@index([jenisJabatan])
  @@map("jabatan")
}

model JabatanAlias {
  id        String   @id @default(uuid())
  jabatanId String   @map("jabatan_id")
  alias     String   @unique                          // sudah dinormalkan (§4.2)
  sumber    String                                    // "ABK" | "SIMPEG"
  createdAt DateTime @default(now()) @map("created_at")

  jabatan Jabatan @relation(fields: [jabatanId], references: [id], onDelete: Cascade)

  @@index([jabatanId])
  @@map("jabatan_alias")
}
```

`alias` disimpan dalam bentuk **sudah dinormalkan** (spasi dilipat, casefold),
supaya pencarian jadi lookup `Map` biasa, bukan perbandingan berkelakuan.

Perubahan pada model yang ada:

| Model | Perubahan | Alasan |
|---|---|---|
| `FormasiJabatan` | `+ jabatanId String` (wajib), relasi ke `Jabatan` | kunci join pengganti nama |
| `FormasiJabatan` | `− namaJabatan`, `− jenisJabatan`, `− jenjangJabatanId` (bertahap, §4.1.1) | turunan dari `Jabatan` |
| `Pegawai` | `+ jabatanId String?` (opsional), relasi ke `Jabatan` | "Staf" memang tidak punya padanan |
| `Pegawai` | `jabatan` → `jabatanSumber` | teks mentah jadi jejak audit, bukan logika |
| `Pegawai` | `− jenisJabatan`, `− jenjangJabatanId` | turunan dari `Jabatan` |

`Pegawai.jabatanPenugasan` **tidak disentuh** — itu penugasan tambahan
("Ketua Tim Statistik Sosial"), konsep berbeda dari jabatan struktural/fungsional.

#### 4.1.1 Pentahapan wajib

162 rujukan `namaJabatan` di 44 berkas (§2.2) tidak bisa diubah dalam satu diff
yang bisa ditinjau. Kerjakan tiga migrasi terpisah:

- **1a.** Tambah `Jabatan`, `JabatanAlias`, dan kolom `jabatanId` yang masih
  **nullable** di `FormasiJabatan` dan `Pegawai`. Kolom lama tetap ada. Tidak
  ada perilaku yang berubah; semua test lama harus tetap hijau tanpa diubah.
- **1b.** Skrip backfill (§4.3). Setelah backfill terbukti 100% untuk
  `FormasiJabatan`, jadikan `FormasiJabatan.jabatanId` wajib.
  `Pegawai.jabatanId` **tetap nullable selamanya**.
- **1c.** Ganti seluruh pembacaan `formasi.namaJabatan` jadi
  `formasi.jabatan.nama`, `pegawai.jabatan` jadi `pegawai.jabatan?.nama`, dan
  jenis/jenjang ikut dari relasi. Baru drop kolom lama.

Titik henti untuk ditinjau ada di akhir 1b dan akhir 1c.

Kalau di 1b ada baris `FormasiJabatan` yang tidak teresolusi, **jangan** buat
`Jabatan` baru otomatis untuk menutupinya — laporkan, minta keputusan. Itu
tanda katalog belum lengkap, dan menambalnya diam-diam mengulang persis
kesalahan yang dokumen ini perbaiki.

### 4.2 Normalisasi — `src/shared/utils/nama-jabatan.ts` (baru)

Modul murni. **Tidak boleh** mengimpor Prisma client — hanya enum
`@/generated/prisma/enums` — supaya bisa dipakai skrip di `prisma/`, use case
domain, dan parser sekaligus.

```ts
/** Jenjang fungsional, urut dari yang paling spesifik. Harus persis sama
 *  dengan `JenjangJabatan.nama` di database. */
export const JENJANG_JABATAN = [
  "Ahli Pertama", "Ahli Muda", "Ahli Madya", "Ahli Utama",
  "Penyelia", "Mahir", "Terampil", "Pemula",
] as const;

/** Sufiks unit yang menempel di teks sumber SIMPEG dan tidak membawa
 *  informasi — unit sebenarnya ada di `Pegawai.unitKerjaId`. */
const SUFIKS_UNIT = [
  "BPS Provinsi", "BPS Kabupaten Kota", "Bagian Umum", "Subbagian Umum",
] as const;

/** Bentuk banding untuk kunci alias: spasi dilipat, casefold, ejaan sumber
 *  yang sudah diketahui disamakan. Tidak melepas sufiks apa pun. */
export function normalisasiAlias(teks: string): string;

/** Kandidat nama kanonis dari teks sumber. `null` bila tidak ada kandidat
 *  yang masuk akal ("Staf", "Fungsional Umum", string kosong). */
export function kandidatNamaJabatan(teks: string): string | null;

/** Jenis jabatan dari nama kanonis. Satu tabel keputusan untuk seluruh repo. */
export function deriveJenisJabatan(nama: string): JenisJabatan;

/** Nama jenjang dari nama kanonis; `null` untuk struktural dan pelaksana. */
export function deriveJenjangJabatan(nama: string): string | null;
```

Aturan `normalisasiAlias`, berurutan:

1. Lipat spasi ganda, `trim`.
2. Buang awalan `"Penugasan "` — muncul 1 kali di sumber
   ("Penugasan Pranata Keuangan APBN Terampil BPS Kabupaten/Kota").
3. `"Kabupaten/Kota"` → `"Kabupaten Kota"`.
4. `\bTrampil\b` → `"Terampil"` (memindahkan aturan yang sekarang ada di
   `parse-abk-workbook.ts:44`).
5. Casefold.

Aturan `kandidatNamaJabatan`, berurutan — **urutan ini menentukan benar/salah**:

1. Jalankan normalisasi ejaan (langkah 1–4 di atas, tanpa casefold).
2. Kalau berawalan `"Kepala "` → **kembalikan apa adanya**. Sufiks di
   "Kepala Subbagian Umum" dan "Kepala BPS Provinsi" justru jabatannya.
   Ini kasus paling rawan dan paling mahal: jabatan kepala menentukan scope data
   role `KEPALA` (`src/shared/lib/kepemimpinan-unit.ts:98-104`).
3. Kalau berawalan `"Staf"` atau `"Fungsional Umum"` → kembalikan `null`.
   Itu keterangan kosong, bukan nama jabatan (§1.3, Salah 1).
4. Kalau berakhir salah satu `SUFIKS_UNIT`, potong sufiksnya **hanya bila**
   sisanya masih berakhir salah satu `JENJANG_JABATAN`. Kalau tidak, kembalikan
   utuh.
5. Kembalikan hasilnya.

`deriveJenisJabatan`, tabel keputusan tunggal — dicocokkan **berurutan**:

| Pola | Hasil | Catatan |
|---|---|---|
| `"Kepala BPS Provinsi"` | `JPT` | |
| `"Kepala Bagian …"` | `ADMINISTRATOR` | |
| `"Kepala BPS Kabupaten Kota"`, `"Kepala Subbagian …"` | `PENGAWAS` | menyelesaikan konflik §1.4 |
| mengandung `"Fungsional Umum"` | `PELAKSANA` | |
| `deriveJenjangJabatan` ≠ `null` | `FUNGSIONAL` | |
| selainnya | `PELAKSANA` | |

Setelah modul ini ada, ketiga tempat berikut **memanggilnya**, bukan menyimpan
tabel sendiri:

- `src/infrastructure/abk/parse-abk-workbook.ts:43-48` — `canonicalPositionName`
  jadi pembungkus tipis.
- `prisma/import-pegawai.ts:64-90` — `JENJANG_KEYWORDS`, `deriveJenjang`,
  `deriveJenisJabatan` lokal dihapus.
- `src/core/use-cases/abk/import-build-plan.ts:125-169` — `deriveAbkJenjangName`
  dan `deriveAbkJenisJabatan` jadi pembungkus tipis; **ekspornya dipertahankan**
  supaya `tests/abk-import.test.ts` dan pemanggil lain tidak putus.

### 4.3 Skrip backfill — `prisma/backfill-katalog-jabatan.ts` (baru)

Idempoten. Dijalankan dua kali menghasilkan keadaan yang sama. Urutan:

1. **Seed `Jabatan`** dari 50 nama formasi kanonis di
   `prisma/seed-data/kepka-182-abk.json` (sudah bersih, sudah lewat
   `canonicalPositionName`). `jenisJabatan` dan `jenjangJabatanId` diturunkan
   lewat §4.2. `upsert` berdasarkan `nama`.
2. **Seed `JabatanAlias`** dari dua sumber:
   - tiap `nama` di katalog, dengan aliasnya sendiri (`sumber: "ABK"`);
   - tiap nilai unik `Pegawai.jabatan` yang `kandidatNamaJabatan`-nya menunjuk
     salah satu `Jabatan` (`sumber: "SIMPEG"`).
   `upsert` berdasarkan `alias`.
3. **Backfill `FormasiJabatan.jabatanId`** lewat alias dari `namaJabatan`.
4. **Backfill `Pegawai.jabatanId`** lewat alias dari `jabatan`.
5. **Laporkan** yang tidak teresolusi, dikelompokkan per nilai unik beserta
   cacahnya. **Biarkan `null` — jangan menebak, jangan membuat `Jabatan` baru.**

Perkiraan berdasarkan data hari ini: 151 dari 193 pegawai teresolusi; sisa 42 =
38 "Staf"/"Fungsional Umum" + 4 varian ejaan yang belum beralias:

```
Analis Pengelolaan Keuangan APBN Ahli Madya    (formasi: "Analis Pengelola Keuangan APBN Ahli Madya")
Analis Pengelolaan Keuangan APBN Ahli Muda     (formasi: "Analis Pengelola Keuangan APBN Ahli Muda")
Pengelola Pengadaan Barang dan Jasa Ahli Muda  (formasi: "Pengelola Barang dan Jasa")
Pengelola Pengadaan Barang dan Jasa Ahli Pertama
```

Keempatnya **tidak** dibereskan lewat aturan string — itu jalan kembali ke
pencocokan teks. Bereskan sebagai baris alias, lewat UI §4.5a, oleh manusia yang
tahu ini jabatan yang sama.

Skrip ini **hanya dijalankan pemilik**. Agent menulis dan mengujinya, tidak
menjalankannya ke database mana pun selain `menara_test`.

### 4.4 Impor turun pangkat jadi pengisian awal

`src/core/use-cases/abk/import-build-plan.ts`:

- `desiredFormasi` (`:313-323`) memakai `jabatanId` hasil resolusi alias,
  bukan `namaJabatan` + jenis + jenjang.
- Nama workbook yang tidak punya alias jadi **blocker**, bukan formasi baru
  diam-diam. Pertumbuhan katalog harus disengaja. Pesannya menyebut nama yang
  tidak dikenal dan menyarankan menambah alias lewat UI.
- Aturan `sameFormasi` (`:171-181`) menyusut jadi perbandingan
  `satkerId` + `jabatanId`.

`prisma/import-pegawai.ts`:

- Simpan `jabatanSumber` apa adanya.
- Resolusikan `jabatanId` lewat alias; yang gagal dilaporkan di ringkasan akhir
  skrip, bukan didiamkan.
- Berhenti menurunkan `jenisJabatan` dan `jenjangJabatanId` — kolomnya sudah
  tidak ada setelah 1c.

Yang **tidak berubah** dan tidak boleh dilonggarkan: alur `preview` sebelum
`apply`, `apply` membangun ulang plan dari file dan gagal bila masih ada
blocker, seluruh mutasi dalam satu transaksi Prisma
(`src/infrastructure/abk/import-abk-database.ts:130-190`), masking NIP/PII di
laporan dan response preview, batas `.xls`/`.xlsx` 20 MB, dan pembatasan role
`SUPER_ADMIN`/`ADMIN`.

Tambahkan ke `docs/modules/perencanaan-abk.md`: impor ABK adalah **jalur
pengisian awal**, bukan cara kerja bulanan. Setelah pengisian awal, perubahan
formasi dan penempatan dilakukan di UI.

### 4.5 Permukaan kerja pengganti workbook

Yang sudah ada dan **tidak perlu dibuat ulang**:

- `/perencanaan/peta-jabatan` sudah jadi permukaan tunggal formasi — baca gap
  plus CRUD di halaman yang sama; `/perencanaan/formasi` sudah
  `permanentRedirect` ke sana (`src/app/(dashboard)/perencanaan/formasi/page.tsx:27-29`).
- Route API lengkap untuk `formasi-jabatan`, `kebutuhan-pegawai`,
  `penugasan-jabatan`, `unit-kerja`.
- Periode perencanaan beserta finalisasi
  (`src/app/api/v1/periode-perencanaan/[id]/finalisasi/route.ts`).

Tiga yang membuat orang masih membuka Excel:

**4.5a. Katalog jabatan bisa dikelola dari UI.** Halaman baru di bawah
`/perencanaan` untuk melihat, menambah, menonaktifkan `Jabatan`, dan mengelola
aliasnya. Tanpa ini katalog jadi hal yang cuma bisa disentuh lewat migrasi —
persis kekakuan yang mau ditinggalkan.

- Role `SUPER_ADMIN`/`ADMIN` saja, lewat `requirePageRole` untuk page dan
  `requireWrite`/`requireRole` untuk route.
- Menonaktifkan `Jabatan` yang masih dipakai `FormasiJabatan` **ditolak**,
  dengan pesan yang menyebut satker pemakainya. Bukan cascade, bukan diam-diam.
- Alias duplikat ditolak oleh `@unique` dan dipetakan ke 409.
- Route baru mengikuti urutan wajib repo:
  `guard → parse/validate → resolve/execute → unwrap → response helper`.
  Tidak mengimpor `NextResponse`; sukses lewat `ok`/`created`/`noContent`,
  error lewat `withErrorMapping`.

**4.5b. Papan penempatan per satker.** Satu layar berisi seluruh kursi satu
satker beserta pengisinya, plus panel pegawai satker itu yang belum ditempatkan.
Tempatkan banyak orang dalam satu sesi, **satu transaksi** saat disimpan. Ini
yang menggantikan kolom "Definitif" di workbook.

- Kandidat diurutkan pakai join `jabatanId`; `buildRekomendasiPenugasan`
  (`src/core/use-cases/abk/RekomendasiPenugasan.ts:60-113`) menyusut jadi
  tie-breaker saat satu jabatan punya beberapa kursi — bukan lagi mesin tebak
  nama.
- Invariant yang harus ditegakkan di use case, bukan hanya di UI: pegawai yang
  sudah punya penugasan aktif (`tglSelesai === null`) tidak bisa ditempatkan
  kedua kali; kursi yang sudah penuh menolak tambahan; seluruh batch batal bila
  satu baris gagal.
- `tglMulai` default dari `Pegawai.tmtJabatan`, bisa diubah per baris.

**4.5c. Antrean "belum ditempatkan" lintas satker.** Daftar kerja: siapa yang
belum punya penugasan, kenapa (§4.6), dan tautan ke papan satkernya. Ini yang
membuat sisa 42 orang dari §4.3 punya tempat untuk diselesaikan, bukan
mengendap.

Untuk role `KEPALA`, ketiga halaman ini wajib memanggil
`resolveUnitScopeForSession()`. `[]` adalah scope kosong yang sah — tampilkan
`scope-empty-state`, jangan pernah diubah jadi query tak terbatas.

### 4.6 Halaman unit kerja menjelaskan sebab

`AbkWorkforceBucket` dipakai di `RekapSelisih.ts`, `ProyeksiPerencanaan.ts`,
`ValidasiExisting.ts`, dan `rencana-overlay.ts`. **Jangan tambah nilai bucket
baru** — riaknya jauh. Tambah field opsional supaya pemanggil lama tetap
kompilasi tanpa diubah.

`src/core/use-cases/abk/workforce-snapshot.ts`:

```ts
export type AlasanBelumTerpetakan =
  | "TANPA_KURSI_KOSONG"      // ada formasi sejenis di satker, tapi penuh
  | "ADA_KURSI_KOSONG"        // ada kursi cocok yang masih kosong
  | "JABATAN_TIDAK_DIKENAL";  // pegawai.jabatanId === null

export interface AbkWorkforceClassification {
  pegawaiId: string;
  satkerId: string;
  bucket: AbkWorkforceBucket;
  formasiJabatanId: string | null;
  /** Hanya terisi saat bucket === "belumTerpetakan" dan pemanggil menyediakan
   *  `jabatanId` di kedua sisi input. */
  alasanBelumTerpetakan?: AlasanBelumTerpetakan;
}
```

Input dilebarkan dengan field **opsional**: `formasi` boleh membawa `jabatanId`,
`AbkWorkforceEmployeeInput` boleh membawa `jabatanId`. Bila salah satu tidak
disediakan, `alasanBelumTerpetakan` dibiarkan `undefined` — **jangan menebak**.

Dengan `jabatanId` di kedua sisi, ini jadi hitungan pasti, bukan skor.

`src/core/use-cases/abk/PetaJabatan.ts`:

- `PetaPegawai` (`:53-68`) dapat field opsional `alasanBelumTerpetakan`.
- `createEmployee` (`:186-205`) mengisinya hanya untuk status
  `BELUM_TERPETAKAN`.
- `PrismaPetaJabatanRepository` sudah mengambil kolom yang dibutuhkan
  (`:36-47` untuk pegawai, `:102-112` untuk formasi) — tinggal ditambah
  `jabatanId` dan diteruskan lewat `PetaJabatanSnapshot`.

`src/core/use-cases/unit-kerja/PohonUnitKerja.ts:185-205` — node keranjang
"Belum terpetakan" yang sekarang `keterangan: null` diisi cacah per sebab:

```
"5 ada kursi kosong · 12 jabatan belum dikenali"
```

Bila sebab tidak tersedia, `keterangan` tetap `null`. Jangan mengarang.

`src/app/(dashboard)/(kepegawaian)/unit-kerja/pohon-unit-kerja-view.tsx` —
panel detail pegawai menyebut terus terang bahwa yang belum ada adalah
**penugasannya**, bukan jabatannya, dengan tautan ke papan penempatan satker
itu (§4.5b). Halaman unit kerja tetap baca-saja; tidak ada aksi tulis dari sini.

Teks harus jujur. Jangan memakai kata yang menyiratkan pegawai belum punya
jabatan — dia punya, yang belum ada adalah baris penugasannya.

### 4.7 Rapi-rapi yang ditemukan sepanjang audit

- `src/app/(dashboard)/perencanaan/formasi/[id]/page.tsx:154` — ganti
  `new RekomendasiPenugasan(prisma)` dengan `resolveRekomendasiPenugasanUseCase()`
  yang sudah ada di `src/application/composition/abk.ts:35`.
- `src/app/(dashboard)/perencanaan/formasi/[id]/penugasan/page.tsx:30-38` —
  query Prisma langsung di Server Component. **Dicatat, tidak dikerjakan di
  sini** (§7); halaman ini kemungkinan digantikan §4.5b.

---

## 5. Test

### 5.1 Test baru

`tests/nama-jabatan.test.ts`:

| Kasus | Yang dibuktikan |
|---|---|
| `kandidatNamaJabatan("Statistisi Ahli Pertama BPS Kabupaten/Kota")` → `"Statistisi Ahli Pertama"` | sufiks unit dilepas saat sisanya jabatan sah |
| `kandidatNamaJabatan("Statistisi Ahli Pertama BPS Provinsi")` → `"Statistisi Ahli Pertama"` | keempat sufiks diperlakukan sama |
| `kandidatNamaJabatan("Kepala Subbagian Umum")` → `"Kepala Subbagian Umum"` | sufiks **tidak** dilepas untuk jabatan struktural |
| `kandidatNamaJabatan("Kepala BPS Provinsi")` → utuh | idem, kasus JPT |
| `kandidatNamaJabatan("Staf Subbagian Umum")` → `null` | keterangan kosong tidak dipaksa jadi jabatan |
| `kandidatNamaJabatan("Fungsional Umum BPS Kabupaten/Kota")` → `null` | idem |
| `kandidatNamaJabatan("Penugasan Pranata Keuangan APBN Terampil BPS Kabupaten/Kota")` → `"Pranata Keuangan APBN Terampil"` | awalan "Penugasan " dibuang |
| `normalisasiAlias("Penata Laksana Barang Trampil")` mengandung `"terampil"` | aturan ejaan pindah dari parser ABK dan tetap berlaku |
| `deriveJenisJabatan("Kepala BPS Kabupaten Kota")` → `PENGAWAS` | konflik §1.4 selesai |
| `deriveJenisJabatan("Kepala Bagian Umum")` → `ADMINISTRATOR` | |
| `deriveJenisJabatan("Kepala BPS Provinsi")` → `JPT` | |
| `deriveJenisJabatan("Pengolah Data")` → `PELAKSANA` | jatuh tempo |
| `deriveJenjangJabatan("Statistisi Ahli Pertama")` → `"Ahli Pertama"` | |
| `deriveJenjangJabatan("Kepala Subbagian Umum")` → `null` | struktural tidak berjenjang |

`tests/backfill-katalog-jabatan.test.ts`:

| Kasus | Yang dibuktikan |
|---|---|
| Jalankan dua kali pada input sama | idempoten: cacah `Jabatan` dan `JabatanAlias` tidak bertambah |
| Nilai `Pegawai.jabatan` tanpa padanan | `jabatanId` tetap `null`, muncul di laporan, **tidak** membuat `Jabatan` baru |
| `FormasiJabatan` tanpa padanan | dilaporkan sebagai kegagalan, bukan ditambal |

`tests/katalog-jabatan.test.ts`:

| Kasus | Yang dibuktikan |
|---|---|
| Nonaktifkan `Jabatan` yang dipakai `FormasiJabatan` | ditolak, pesan menyebut pemakainya |
| Nonaktifkan `Jabatan` tanpa pemakai | berhasil |
| Alias duplikat | ditolak → 409 |
| Role `PEGAWAI` dan `KEPALA` menulis katalog | ditolak → 403 |

`tests/papan-penempatan.test.ts`:

| Kasus | Yang dibuktikan |
|---|---|
| Tempatkan 3 pegawai sekaligus | satu transaksi, ketiganya ada sesudahnya |
| Satu baris gagal di tengah | **tidak ada** yang tersimpan |
| Pegawai sudah punya penugasan aktif | ditolak, bukan penugasan kedua |
| Kursi sudah penuh | ditolak |
| Role `KEPALA` di luar scope-nya | ditolak → 403 |

### 5.2 Test lama yang berubah

`tests/abk-workforce-snapshot.test.ts` — tambah:

| Kasus | Yang dibuktikan |
|---|---|
| Ada formasi `jabatanId` sama di satker, kursi kosong | `alasanBelumTerpetakan === "ADA_KURSI_KOSONG"` |
| Ada formasi sama tapi sudah penuh | `"TANPA_KURSI_KOSONG"` |
| `pegawai.jabatanId === null` | `"JABATAN_TIDAK_DIKENAL"` |
| Pemanggil tidak menyediakan `jabatanId` | `alasanBelumTerpetakan === undefined` |
| Bucket untuk semua kasus di atas | tetap `"belumTerpetakan"` — nilai bucket tidak bergeser |

`tests/pohon-unit-kerja.test.ts` — tambah:

| Kasus | Yang dibuktikan |
|---|---|
| Keranjang "Belum terpetakan" dengan sebab campur | `keterangan` memuat cacah per sebab |
| Sebab tidak tersedia | `keterangan` tetap `null` |

Factory di berkas ini juga perlu `jabatanId` pada `PetaSatker`/`PetaFormasi`
setelah §4.6.

`tests/abk-import.test.ts` — tambah: nama workbook tanpa alias menghasilkan
**blocker**, bukan `formasiCreates` baru.

### 5.3 Test lama yang harus tetap hijau tanpa diubah semantiknya

`tests/peta-jabatan.test.ts`, `tests/abk-integration.test.ts`,
`tests/kepala-satker.test.ts`, `tests/global-search.test.ts`,
`tests/kesehatan-data-pegawai.test.ts`, `tests/saran-promosi.test.ts`,
`tests/proyeksi-perencanaan.test.ts`.

Kalau salah satunya merah karena penurunan jenis/jenjang berubah, itu **sinyal
risiko §4.2**, bukan test yang perlu dilonggarkan. Berhenti dan laporkan.

---

## 6. Verifikasi

### 6.1 Perintah yang menghasilkan angka di dokumen ini

Semuanya read-only, tidak menyentuh database.

```bash
# Nilai unik kolom Jabatan di daftar pegawai (35 nilai, 193 baris)
node -e "
const XLSX=require('@e965/xlsx');
const rows=XLSX.utils.sheet_to_json(
  XLSX.readFile('docs/resources/Daftar Pegawai_19 Mei 2026.xls').Sheets['Worksheet'],{defval:''});
const m=new Map();
for(const r of rows){const j=String(r['Jabatan']).trim(); m.set(j,(m.get(j)||0)+1);}
console.log('DISTINCT',m.size,'ROWS',rows.length);
[...m.entries()].sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>console.log(String(v).padStart(3),k));
"

# Nama formasi kanonis di fixture ABK (50 nama)
node -e "
const f=require('./prisma/seed-data/kepka-182-abk.json');
const n=new Set(); for(const s of f.satker||[]) for(const j of s.jabatan||[]) n.add(j.nama);
console.log(n.size); [...n].sort().forEach(x=>console.log(' ',x));
"

# Statistik definitif fixture (192: 183 EXACT / 7 OVERRIDE / 2 SATKER_CONFLICT)
node -e "
const f=require('./prisma/seed-data/kepka-182-abk.json');
const st=new Map(); let t=0;
for(const s of f.satker||[]) for(const j of s.jabatan||[]) for(const d of j.definitif||[]){
  t++; st.set(d.matchStatus,(st.get(d.matchStatus)||0)+1);}
console.log('definitif',t,[...st.entries()]);
"
```

Perintah yang membuktikan §1.3 Salah 1 — mencari 38 pegawai "Staf"/"Fungsional
Umum" di dalam workbook ABK (hasil: 35 ketemu) ada di riwayat investigasi;
bentuk ringkasnya: pindai tiap sheet `65\d\d`, lacak nilai kolom "Nama Jabatan"
(indeks 1) sebagai konteks berjalan, kumpulkan nama di kolom "Definitif"
(indeks 2), lalu cocokkan dengan nama pegawai yang dinormalkan.

### 6.2 Perintah verifikasi perubahan

```bash
pnpm db:generate
pnpm vitest run tests/nama-jabatan.test.ts tests/backfill-katalog-jabatan.test.ts
pnpm vitest run tests/abk-workforce-snapshot.test.ts tests/abk-import.test.ts
pnpm vitest run tests/peta-jabatan.test.ts tests/pohon-unit-kerja.test.ts tests/abk-integration.test.ts
pnpm vitest run tests/katalog-jabatan.test.ts tests/papan-penempatan.test.ts
pnpm type-check
pnpm lint
pnpm test
```

Pembanding: §2.1. Test terarah harus naik dari 54 ke jumlah baru tanpa satu pun
FAIL; `type-check` tetap bersih; `lint` tetap 0 errors (warning boleh tetap 156,
tidak boleh bertambah di `src/`).

Integration test **hanya** ke database bernama persis `menara_test` di
localhost atau 127.0.0.1. Bukan database development bersama, bukan production.

### 6.3 Pemeriksaan manual

`pnpm dev`, login `SUPER_ADMIN` atau `ADMIN`:

1. **Katalog jabatan** — tambah jabatan; tambah alias; coba nonaktifkan jabatan
   yang masih dipakai formasi dan pastikan **ditolak** dengan pesan yang
   menyebut satker pemakainya.
2. **Papan penempatan satu satker** — tempatkan beberapa pegawai sekaligus, muat
   ulang, pastikan tersimpan. Lalu picu kegagalan di tengah batch dan pastikan
   **tidak ada** yang tersimpan separuh.
3. **Antrean belum ditempatkan** — sisa dari §4.3 muncul di sini beserta
   sebabnya, dan tautan ke papan satkernya bekerja.
4. **`/unit-kerja`** — cabang "Belum terpetakan" menyebut cacah per sebab dan
   angkanya sama dengan jumlah anak; klik pegawai, panel detail menjelaskan
   sebab dan tautannya bekerja.
5. **`/perencanaan/peta-jabatan`** — cacah ringkasan sebelum dan sesudah migrasi
   **identik**. Migrasi ini mengubah cara menyimpan nama, bukan siapa mengisi
   kursi apa. Kalau angkanya bergeser, backfill salah — berhenti dan telusuri.
6. **Penetapan kepala satker lewat Peta Jabatan masih jalan.** Jabatan
   "Kepala …" paling rawan salah normalisasi dan ia menentukan scope data role
   `KEPALA`. Uji juga role `KEPALA` dengan scope kosong: harus muncul
   `scope-empty-state`, bukan tabel kosong tanpa penjelasan.
7. **Impor ABK preview** dengan workbook yang sudah pernah diterapkan:
   `formasiUpdates` kosong, tidak ada blocker alias baru. Preview saja; jangan
   `apply`.
8. Keyboard-only dan `prefers-reduced-motion` pada papan penempatan; state
   loading, kosong, dan error terlihat jelas; kontras dan label memadai.

---

## 7. Sengaja tidak dikerjakan

| Butir | Alasan |
|---|---|
| Menjalankan `--apply`, migrasi, seed, atau perintah apa pun yang mengubah database | Keputusan pemilik. Agent melaporkan dry-run lalu berhenti |
| Membuat `PenugasanJabatan` otomatis dari teks jabatan pegawai | Terbukti salah arah (§1.3 Salah 1) |
| Menambah nilai `AbkWorkforceBucket` baru | Riaknya ke 4 use case lain; field opsional cukup (§4.6) |
| Matriks kebutuhan jabatan × tahun per satker dalam satu layar | Perbaikan sejenis dan diinginkan, tapi memperbesar lingkup di luar batas tinjau. Catat sebagai lanjutan |
| Memindahkan query Prisma di `formasi/[id]/penugasan/page.tsx:30-38` ke use case | Halaman itu kemungkinan digantikan §4.5b; memindahkannya sekarang jadi pekerjaan terbuang |
| Membereskan 156 lint warning di berkas `.mjs` | Sudah ada sebelum perubahan, di luar `src/`, bukan regresi |
| Mengubah `Pegawai.jabatanPenugasan` | Konsep berbeda — penugasan tambahan, bukan jabatan struktural/fungsional |
| Menyentuh `proxy.ts`, guard route, scope API client, validasi upload, atau masking PII | Tidak ada alasan dari lingkup ini; melemahkannya supaya test lewat dilarang |
| Commit, push, merge | Dilarang untuk agent |

---

## 8. ADR dan dokumentasi

ADR baru di `docs/decisions/` (folder ini yang dipakai repo — **bukan**
`docs/adr/`), mengunci empat hal yang sudah pernah salah dipahami:

1. Menara adalah sumber kebenaran; workbook ABK hanya pengisian awal.
2. Nama jabatan adalah referensi (`Jabatan` + `JabatanAlias`), bukan teks yang
   dicocokkan. Ejaan sumber baru diserap sebagai alias.
3. Jenis dan jenjang melekat pada `Jabatan`, tidak disalin ke `Pegawai` maupun
   `FormasiJabatan`.
4. Penempatan tidak pernah diturunkan dari teks jabatan pegawai.

Perbarui `docs/modules/perencanaan-abk.md` (impor jadi pengisian awal),
`docs/README.md` (indeks), dan bagian model data di `CLAUDE.md`.

---

## 9. Definition of Done

- Requirement §4 terpenuhi tanpa perubahan di luar lingkup, dan §7 dihormati.
- Boundary input, authorization actor, object-level scope (termasuk
  `resolveUnitScopeForSession()` untuk `KEPALA` dan `[]` sebagai scope kosong
  yang sah), typed error, transaksi, dan data sensitif ditangani sesuai risiko.
- Test §5 lulus; happy path, input invalid, dan edge case tercakup; target ≥80%
  untuk kode baru/berubah dinilai.
- Gate sync 80% tetap hijau bila permukaan sync tersentuh — lingkup ini
  seharusnya tidak menyentuhnya; kalau ternyata iya, jalankan
  `pnpm test:sync:coverage`.
- `pnpm type-check` bersih; `pnpm lint` 0 errors; `pnpm test` dibandingkan
  dengan baseline §2.1.
- Diff bebas whitespace error, secret, PII, generated noise, dan perubahan
  milik orang lain (§2.3).
- ADR dan dokumentasi §8 diperbarui.
- Tidak ada commit, push, merge, operasi destruktif, atau mutasi database oleh
  agent.
- Laporan akhir menyebut berkas yang berubah dan bukti verifikasi aktual —
  perintah yang benar-benar dijalankan, hasilnya, dan setiap skip beserta
  alasannya.
