# Retire `existing` Manual — Satu Sumber Kebenaran untuk "Berapa Terisi"

- **Tanggal:** 2026-08-31
- **Status:** Disetujui, siap ditulis jadi rencana implementasi
- **Branch/base:** `feat/katalog-jabatan-kanonis`, working tree ada perubahan
  UI lain yang sedang berjalan (breadcrumb/InsightBand di modul Perencanaan)
  — lihat §7, jangan bercampur saat commit.
- **Lingkup:** Hapus kolom `KebutuhanPegawai.existing` (angka "terisi" yang
  diketik manual dari workbook ABK) sampai ke skema database, dan seluruh
  fitur yang membandingkannya dengan angka aktual (`ValidasiExisting`, kolom
  "Existing Manual"/"Manual {gap}" di 3 halaman). Satu-satunya sumber
  kebenaran "berapa jabatan terisi" menjadi `PenugasanJabatan` (penugasan
  aktual pegawai) yang sudah dihitung live di mana pun app butuh angka itu.

Dokumen ini ditulis untuk agent pelaksana yang memulai dari nol. Setiap klaim
faktual disertai rujukan berkas dan baris. Tidak ada yang perlu ditanyakan
kembali ke percakapan asal.

---

## 1. Latar dan gejala

Pengguna meninjau halaman `/perencanaan` (Ringkasan ABK) dan tabel konsolidasi
satker-nya, lalu bertanya kenapa ada dua angka "terisi" yang berbeda: satu
disebut "tercatat" (existing manual) dan satu "aktual" (penugasan nyata).
Pengamatan pengguna: Menara dibangun untuk **menggantikan** workbook ABK
Kepka 182, bukan mengulang polanya — lihat `AGENTS.md` bagian "Impor ABK dan
PAK" dan `docs/decisions/2026-08-29-katalog-jabatan-kanonis.md` (perombakan
serupa untuk nama jabatan, alasan yang sama: jangan meniru struktur
spreadsheet ke dalam skema aplikasi).

## 2. Investigasi — kenapa `existing` benar-benar redundan

### 2.1 Import ABK sudah menghasilkan kebenaran aktual secara independen

`src/infrastructure/abk/import-abk-database.ts:203` (`tx.penugasanJabatan.create`)
membuat baris `PenugasanJabatan` nyata dari roster nama pegawai yang cocok
(`definitif[]`, dicocokkan by NIP — lihat
`src/core/use-cases/abk/import-types.ts:32-45`). Ini terjadi **terpisah**
dari `import-abk-database.ts:168` yang menulis angka ringkasan `existing`
mentah dari kolom angka di sheet
(`src/infrastructure/abk/parse-abk-workbook.ts:60-68`, offset kolom
`[7,10,13]` per tahun 2025/2026/2027). Dua sumber sejajar sejak hari-1 impor:
roster nama (dipakai bikin penugasan nyata) dan tally angka (disimpan sebagai
`existing`, tidak pernah dipakai membangun apa pun).

### 2.2 Semua tempat yang menampilkan keduanya sudah anggap aktual sebagai primer

Tiga permukaan UI sudah menampilkan manual sebagai **pembanding pudar**, bukan
sumber utama:

- **Peta Jabatan** (`src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-view.tsx:115-124,191-207`):
  kolom "Manual" (tooltip: "pembanding terhadap Aktual"), kolom "Aktual" bold,
  "Gap" dari aktual; footnote "Manual {gap}" cuma muncul kalau beda dari
  aktual (baris 203).
- **Formasi detail, riwayat kebutuhan tahunan**
  (`src/app/(dashboard)/perencanaan/formasi/[id]/page.tsx:288-350`): kolom
  "Existing Aktual" (dihitung `existingAktualFor`, baris 183-200) dipakai utk
  `selisih`; kolom "Existing Manual" (`k.existing`) cuma disorot warning kalau
  beda (baris 331-340).
- **Ringkasan ABK** (`/perencanaan`): badge "N perlu validasi" + baris
  jabatan bermasalah yang bisa di-expand — satu-satunya tempat manual
  ditampilkan sebagai **temuan yang harus ditindaklanjuti**, bukan cuma info
  pudar. Sumbernya `ValidasiExisting` use case
  (`src/core/use-cases/abk/ValidasiExisting.ts`), dikonsumsi lewat
  `kelompokkanValidasiPerSatker`
  (`src/app/(dashboard)/perencanaan/abk-presenters.ts:181-227`) di
  `TabelKonsolidasiSatker`
  (`src/app/(dashboard)/perencanaan/tabel-konsolidasi-satker.tsx`).

### 2.3 `kebutuhan` (alokasi tahunan) tidak tersentuh

`existing` cuma angka **terisi**, bukan angka **kebutuhan/alokasi**.
`KebutuhanPegawai.kebutuhan` (hasil analisis beban kerja per Kepka 182) tetap
manual/anchor sepenuhnya sesuai
`docs/decisions/0004-computed-projections.md` — dokumen ini tidak mengubah
`kebutuhan` sama sekali.

### 2.4 ADR yang perlu digantikan

`docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` keputusan #8:
"Halaman proyeksi menampilkan kebutuhan vs proyeksi saja. Kolom `existing`
manual tetap di halaman rekap/validasi." — keputusan ini diambil sebelum
`PenugasanJabatan` sepenuhnya jadi sumber hidup di semua permukaan (§2.2), dan
tidak punya rasional selain "confine ke rekap/validasi". Dokumen ini
menggantikannya dengan ADR baru (§6).

### 2.5 Route API yang ikut kena, dan yang tidak dipakai

`GET /api/v1/dashboard/rekap-abk`
(`src/app/api/v1/dashboard/rekap-abk/route.ts`) memanggil
`resolveValidasiExistingUseCase()` dan mengembalikan `{ rekap, validasi }`.
Pencarian `dashboard/rekap-abk` di seluruh `src/` (di luar `route.ts` itu
sendiri) **tidak menemukan pemanggil** — route ini tidak dikonsumsi
komponen mana pun saat ini, hanya didokumentasikan di `docs/api.md` dan
`docs/modules/perencanaan-abk.md`. Aman diubah; tidak ada breaking change
runtime yang harus dijaga kompatibel (aplikasi belum di-deploy, lihat
`docs/decisions/2026-08-29-katalog-jabatan-kanonis.md` bagian status).

## 3. Keputusan yang mengikat

| # | Keputusan |
|---|---|
| 1 | Retire penuh sampai skema: hapus kolom `KebutuhanPegawai.existing`, migrasi Prisma. |
| 2 | `PenugasanJabatan` aktual jadi **satu-satunya** sumber "berapa terisi" di seluruh app. |
| 3 | Parser ABK (`parse-abk-workbook.ts`) berhenti total membaca kolom existing dari sheet — bukan cuma berhenti menyimpan. `AbkHeadcount` jadi `{ kebutuhan: number }` saja, `selisih` (kolom ke-3 sheet) ikut dibuang dari tipe. |
| 4 | Kartu "Satker & Jabatan" di Ringkasan (`TabelKonsolidasiSatker`) jadi list satker flat: kebutuhan/tersedia/terpetakan/selisih per satker + tautan drill ke Peta Jabatan. Tanpa expand baris jabatan, tanpa badge "N perlu validasi" — breakdown per jabatan sepenuhnya di Peta Jabatan (§2.2, sudah computed-first di sana). |
| 5 | `ValidasiExisting` use case dihapus total, bukan diubah jadi no-op. |
| 6 | Form "Set Kebutuhan" (`kebutuhan-form.tsx`) kehilangan 1 input (`existing`) — admin cukup mengisi `kebutuhan` + rincian jenjang. |
| 7 | Kolom "Manual"/"Existing Manual" dan footnote pembandingnya dihapus dari Peta Jabatan dan Formasi detail. Kolom aktual boleh disederhanakan namanya (mis. "Aktual"→"Terisi") karena tidak perlu lagi disambiguasi dari "Manual" — keputusan penamaan persis diserahkan ke saat implementasi, bukan dipatok di sini. |
| 8 | `GET /api/v1/dashboard/rekap-abk` berhenti memanggil `ValidasiExisting`; response jadi `{ rekap }` saja (bukan `{ rekap, validasi }`). Route tidak dihapus (masih didokumentasikan sebagai endpoint rekap), hanya field `validasi` yang hilang. |

## 4. Perubahan per berkas

### 4.1 Skema (migrasi)

- `prisma/schema.prisma:550` — hapus baris `existing Int // selisih = kebutuhan - existing (dihitung di use-case)` dari `model KebutuhanPegawai`.
- Migrasi baru: `prisma migrate dev --name drop_kebutuhan_pegawai_existing` (nama folder final ditentukan Prisma saat dijalankan; jangan hardcode timestamp). **Perintah migrate mengubah state eksternal** — verifikasi `DATABASE_URL` mengarah ke DB dev/test yang benar sebelum menjalankan, sesuai `AGENTS.md`.

### 4.2 Domain

- `src/core/entities/KebutuhanPegawai.ts` — hapus `existing` dari `KebutuhanPegawaiProps` (baris 16), getter `existing()` (baris 44-46), getter `selisih()` (baris 57-64, dead — tidak dikonsumsi di luar `toJSON()` sendiri, dikonfirmasi lewat pencarian `\.selisih\b` di seluruh `src/`), dan `KebutuhanPegawaiJSON` (baris 23) kembali jadi alias `KebutuhanPegawaiProps` polos tanpa `selisih`.
- `src/core/repositories/IKebutuhanPegawaiRepository.ts` — hapus `existing` dari `SetKebutuhanPegawaiDTO` (baris 28).
- `src/core/use-cases/kebutuhan-pegawai/SetKebutuhanTahunan.ts` — hapus `existing` dari `SetKebutuhanTahunanInput` (baris 15) dan dari pemanggilan `repo.upsert` (baris 47). Perbarui JSDoc baris 19-22 ("Menetapkan angka Kebutuhan/Existing…" → "Menetapkan angka Kebutuhan…").
- `src/core/use-cases/abk/ValidasiExisting.ts` — **hapus file**.
- `src/core/use-cases/abk/RekapSelisih.ts` — hapus `existing`/`selisihManual` dari `RekapSelisihBaris` (baris 26,30-31) dan `RekapSelisihTotal` (baris 48,51); hapus query `select: { existing: true, ... }` (baris 106); hapus akumulasi `baris.existing`/`baris.selisihManual` (baris 272,275) dan `existing: acc.existing + b.existing`/`selisihManual` di total reducer (baris 305, 308, 323, 326). `existingAktual`/`selisihAktual`/`selisihRiil`/`selisih` (alias `selisihAktual`) **tetap** — itu yang sudah computed dari `PenugasanJabatan`. Perbarui JSDoc kelas (baris 79-85) yang menyebut "existing tetap angka manual dari spreadsheet".
- `src/core/use-cases/abk/PetaJabatan.ts` — hapus `existingManual`/`gapManual` dari `PetaFormasi` (baris 92,94) dan dari konstruksi objek (baris 419,421). `existingAktual: mapped.length` dan `gapAktual: mapped.length - row.kebutuhan` **tetap**.
- `src/core/use-cases/abk/ProyeksiPerencanaan.ts` — hapus `existing: kebutuhanMap.get(f.id)?.existing ?? 0` (baris 223); pastikan tidak ada pemakaian `.existing` lain di file ini (dikonfirmasi hanya 1 titik).
- `src/core/repositories/IPetaJabatanRepository.ts` — hapus `existing: number` dari `PetaJabatanFormasiSnapshot` (baris 43) dan dari `KebutuhanPegawaiSnapshot.byFormasiId` value type (baris ~108-111, cek ulang baris pasti saat edit — sudah bergeser dari nomor di dokumen ini karena `PetaJabatanBaseline`'s `Omit<...>` di baris 100-103 juga menyebut `"existing"` dan perlu ikut dihapus dari daftar `Omit`).

### 4.3 Infrastructure

- `src/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository.ts` — hapus `existing: raw.existing` dari `mapToEntity` (baris 23), hapus `existing: dto.existing` dari `create`/`update` di `upsert` (baris 96,98).
- `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts` — hapus `existing` dari `KebutuhanRow` (baris 52), dari `select` (baris 203), dan dari konstruksi snapshot (baris 274,313).
- `src/infrastructure/abk/parse-abk-workbook.ts` — `AbkHeadcount`/`ZERO_HEADCOUNT` (baris 25-29) jadi `{ kebutuhan: number }`; `readHeadcount` (baris 60-68) baca cuma `values[0]` di offset yang sama (offset kolom TIDAK berubah — kolom existing/selisih di sheet tetap ada secara fisik, cuma tidak dibaca); `addHeadcount` (baris 70-76) ikut disederhanakan. Field `existing`/`selisih` dihapus dari `AbkAnnualHeadcount`/`AbkHeadcount` di `src/core/use-cases/abk/import-types.ts:17-20`.
- `src/infrastructure/abk/import-abk-database.ts` — hapus `existing: true` dari select snapshot (baris 98), hapus `existing: data.existing`/`existing: values.existing` dari upsert (baris 168,180).
- `src/core/use-cases/abk/import-build-plan.ts` — hapus `existing: number` dari snapshot/plan types (baris 62,103), hapus `existing.existing === desired.existing` dari `annualNeedsMatch` (baris 256), hapus `existing: annual.existing` dari plan builder (baris 378). **Cek ulang tanda tangan fungsi di sekitar baris 188-256** saat implementasi — nomor baris bisa bergeser setelah `import-types.ts` berubah.

### 4.4 HTTP / composition

- `src/application/composition/abk.ts` — hapus import `ValidasiExisting` (baris 8) dan `resolveValidasiExistingUseCase` (baris 31-33).
- `src/app/api/v1/dashboard/rekap-abk/route.ts` — hapus import+pemanggilan `resolveValidasiExistingUseCase` (baris 10,33-38); response jadi `ok({ rekap })`. Perbarui JSDoc baris 19 ("Rekap selisih ABK + validasi existing" → "Rekap selisih ABK").
- `src/app/api/v1/kebutuhan-pegawai/route.ts` — tidak ada perubahan kode langsung (pakai schema+use case yang sudah berubah), tapi perbarui JSDoc baris 43 yang masih bilang "Kebutuhan/Existing".
- `src/shared/validations/kebutuhan-pegawai.validation.ts` — hapus `existing: z.coerce.number().int().min(0)` dari `setKebutuhanPegawaiSchema` (baris 7).

### 4.5 UI

- `src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/kebutuhan-form.tsx` — hapus field `existing` dari `defaults` prop type (baris 31) dan default value (baris 47), hapus seluruh blok `FormField label="Existing"` (baris 90-100), grid jadi `md:grid-cols-2` bukan `md:grid-cols-3` (baris 72).
- `src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/page.tsx` — hapus `existing: existing?.existing ?? 0` dari defaults yang dioper ke form (baris 66).
- `src/app/(dashboard)/perencanaan/formasi/[id]/page.tsx` — hapus kolom `TableHead` "Existing Manual" (baris 295), hapus `TableCell` yang menampilkan `k.existing` (baris 331-341, termasuk logic warning-color), `colSpan={7}` di `TableEmpty` (baris 304) jadi `colSpan={6}`. `existingAktualFor`/kolom "Existing Aktual" **tetap** (jadi satu-satunya kolom "terisi").
- `src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-view.tsx` — hapus dari `PetaFormasi`-derived `totals` reducer: `existingManual` (baris 100,104); hapus `TableHead` "Manual" beserta `BadgeTooltip`-nya (baris 115-122); hapus `TableCell` `{formasi.existingManual}` (baris 192) dan blok footnote "Manual {gap}" (baris 203-207); `colSpan={7}` (baris 133) jadi `colSpan={6}`. Kolom "Aktual"/"Gap" (baris 123-124) boleh direname (mis. "Terisi") — lihat keputusan #7.
- `src/app/(dashboard)/perencanaan/tabel-konsolidasi-satker.tsx` — hapus mekanisme expand: `useState<Set>`/`toggle` (baris 46-53), `StatusBadge`/`ChevronRight` per-baris dan tombol expand (baris 93-142, sisakan cuma `<div>` nama satker yang sekarang jadi satu-satunya cabang, tanpa kondisi `adaMasalah`), seluruh blok render `jabatanBermasalah` (baris 157-186), dan `drillJabatan` helper (baris 58-61, kalau sudah tidak dipakai). Import `Fragment`/`ArrowUpRight`/`Button`/`Link` disesuaikan (cek pemakaian sisa sebelum menghapus import).
- `src/app/(dashboard)/perencanaan/abk-presenters.ts` — hapus `JabatanBermasalah` (interface, baris 152-159), `SatkerKonsolidasi.jabatanBermasalah` (baris 170), `kelompokkanValidasiPerSatker` (baris 181-227) seluruhnya.
- `src/app/(dashboard)/perencanaan/page.tsx` — hapus pemanggilan `resolveValidasiExistingUseCase`/`validasi` (baris 37,75-79 per versi berjalan saat ini — cek ulang, file ini sering berubah dalam sesi kerja lain), sesuaikan pemanggilan `kelompokkanValidasiPerSatker` (tinggal butuh `rekap.baris` saja, atau ganti jadi mapping langsung `rekap.baris` → `SatkerKonsolidasi` tanpa `jabatanBermasalah`).

### 4.6 Seed & fixture

- `prisma/seed.ts` — hapus `existing`/`selisih` dari `KepkaAbkTahunRow`/`KepkaAbkJabatanRow.snapshot` (baris 90-101), hapus `existing: angka.existing` dari `update`/`create` upsert (baris 265-266,275-276).
- `prisma/seed-data/kepka-182-abk.json` — data lama boleh tetap menyimpan key `existing`/`selisih` per baris (JSON statis, tidak divalidasi ketat); tidak wajib disunting, `seed.ts` yang berhenti membacanya. Kalau ingin bersih, boleh dihapus, tapi bukan syarat.

### 4.7 ADR & docs

- Tulis ADR baru `docs/decisions/2026-08-31-retire-existing-manual.md`. `docs/decisions/` sudah pindah dari penomoran (`0001`-`0005`) ke penamaan bertanggal untuk setiap keputusan sejak 2026-08 (`2026-08-03-*`, `2026-08-23-*` ×2, `2026-08-24-*`, `2026-08-29-*`) — ikuti pola tanggal itu, bukan nomor urut. ADR baru ini **menggantikan** keputusan #8 di `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` — tambahkan catatan revisi di ADR lama menunjuk ke ADR baru (pola yang sama seperti "revisi Keputusan 18" yang disebut di header ADR itu sendiri).
- `docs/api.md` — perbarui dokumentasi `GET /api/v1/kebutuhan-pegawai` (hapus field `existing` dari contoh body) dan `GET /api/v1/dashboard/rekap-abk` (response jadi `{ rekap }`).
- `docs/modules/perencanaan-abk.md` — cek referensi "existing"/"validasi" dan perbarui narasinya.

### 4.8 Test

Test yang pasti kena (referensi langsung ke simbol yang dihapus/berubah bentuk):

- `tests/abk-presenters.test.ts` — hapus describe block untuk `kelompokkanValidasiPerSatker` kalau ada; sesuaikan test lain yang membangun `SatkerKonsolidasi` fixture dengan `jabatanBermasalah`.
- `tests/peta-jabatan.test.ts` — hapus assertion `existingManual`/`gapManual` pada `PetaFormasi`.
- `tests/abk-integration.test.ts` — kemungkinan besar test `ValidasiExisting`/rekap+validasi end-to-end; hapus atau adaptasi.
- `tests/abk-import.test.ts` — sesuaikan fixture parser yang menyertakan `existing`/`selisih` di `AbkHeadcount`.
- `tests/proyeksi-perencanaan.test.ts` — cek fixture `PetaJabatanFormasiSnapshot`/`existing`.
- `tests/kesehatan-data-pegawai.test.ts:46,48` dan `tests/pohon-unit-kerja.test.ts:59,61` — fixture `PetaFormasi`/`FormasiRow` di test ini menyertakan `existingManual`/`gapManual` walau topik test-nya bukan validasi; hapus dua field itu dari objek fixture.

Jalankan `pnpm test` penuh setelah perubahan — daftar di atas adalah titik awal yang sudah terverifikasi lewat pencarian simbol persis, bukan daftar final; test lain yang gagal karena perubahan tipe akan kelihatan dari output `tsc`/`vitest`.

## 5. Urutan implementasi yang disarankan

Ikuti urutan lapisan standar di `AGENTS.md`: entity/port domain → test use
case/helper → adapter Prisma+mapper → schema Zod → wiring composition → Route
V2 → UI. Konkretnya:

1. Migrasi skema (§4.1) — paling akhir dijalankan (butuh `DATABASE_URL`
   diverifikasi), tapi urutan logis kerja dimulai dari sini karena semua
   lapisan lain menyesuaikan tipe yang dihasilkan Prisma Client
   (`pnpm db:generate` setelah migrasi).
2. Domain (§4.2) — entity, repository interface, use case, hapus
   `ValidasiExisting`.
3. Infrastructure (§4.3) — repository Prisma, parser, import database, plan
   builder.
4. Validasi Zod (§4.4 bagian schema) + composition + route.
5. UI (§4.5) — form, tabel Peta Jabatan, formasi detail, Ringkasan.
6. Seed (§4.6), lalu `pnpm db:seed` ke `menara_dev` (perlu izin eksplisit,
   sesuai `AGENTS.md`).
7. ADR + docs (§4.7).
8. Test (§4.8), lalu `pnpm type-check && pnpm lint && pnpm test` penuh.

## 6. ADR baru (ringkasan isi, ditulis penuh sebagai berkas terpisah oleh
   pelaksana di §4.7)

**Judul:** "`existing` manual retired — `PenugasanJabatan` aktual satu-satunya
sumber terisi."
**Konteks:** ringkas §1-§2 dokumen ini.
**Keputusan:** §3 dokumen ini.
**Konsekuensi positif:** satu sumber kebenaran, admin tidak perlu mengetik
angka yang sudah bisa dihitung dari penugasan nyata, fitur "perlu validasi"
yang membingungkan (dua angka beda arti tapi mirip nama) hilang.
**Konsekuensi negatif:** histori "apa yang tercatat di workbook saat impor"
tidak lagi tersimpan di DB — kalau suatu saat perlu audit terhadap workbook
sumber, harus buka file impor asli (tidak masalah, sesuai memory
"Menara menggantikan workbook": workbook cuma pengisian awal, bukan sumber
kebenaran berkelanjutan).

## 7. Di luar lingkup

- `RekonsiliasiPegawaiPanel`
  (`src/app/(dashboard)/perencanaan/formasi/[id]/rekonsiliasi-pegawai-panel.tsx`)
  — fitur rekomendasi kandidat pegawai untuk mengisi formasi kosong. Namanya
  mengandung "rekonsiliasi" tapi ini fitur berbeda total (saran penempatan,
  bukan pembanding existing manual vs aktual) — **tidak disentuh**.
- Perubahan working tree lain yang sedang berjalan di branch ini (breadcrumb
  global, `InsightBand` di Ringkasan Perencanaan, refactor
  `abk-charts`/`rantai-rekonsiliasi`) — jangan bercampur dengan commit
  pekerjaan ini.
- Penyeragaman konvensi tanda `gapAktual` (positif=surplus di `PetaJabatan.ts`
  vs `selisihRiil` positif=kekurangan di `RekapSelisih.ts`) — inkonsistensi
  ini sudah ada sebelum dokumen ini dan tidak diperbaiki di sini; disebut di
  §4.2 murni sebagai catatan, bukan tugas.
- Menghapus route `GET /api/v1/dashboard/rekap-abk` itu sendiri — cuma field
  `validasi` di response-nya yang hilang (§3 keputusan #8).
- Tidak ada commit, push, merge, atau migrasi database oleh agent tanpa izin
  eksplisit di titik itu.

## 8. Verifikasi

Ikuti matriks `AGENTS.md`:

| Perubahan | Verifikasi |
|---|---|
| Entity/use case (`KebutuhanPegawai`, `SetKebutuhanTahunan`, `RekapSelisih`, `PetaJabatan`, `ProyeksiPerencanaan`) | Test unit terarah + boundary case; `pnpm type-check` |
| Route (`kebutuhan-pegawai`, `dashboard/rekap-abk`) | Test route, status+envelope; `pnpm type-check`; `pnpm lint` |
| Migrasi Prisma | `db:generate`; integration test hanya ke `menara_test`; review SQL migrasi |
| ABK import (parser, plan, database) | Parser/plan/database-import test; verifikasi preview/apply masih idempoten |
| UI (form, Peta Jabatan, formasi detail, Ringkasan) | Test presenter relevan; lint+type-check; cek manual responsif/empty-state |
| Lintas fitur | `pnpm test`, `pnpm type-check`, `pnpm lint` penuh |
