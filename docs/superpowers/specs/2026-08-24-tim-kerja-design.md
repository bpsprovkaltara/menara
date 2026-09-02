> **Superseded in part (2026-09-03).** PRIMARY/SECONDARY, enum PeranTim, dan
> `TimKerja.unitKerjaId` diganti spec
> `2026-08-30-tim-seragam-jabatan-penugasan-design.md`. Sumbu kedua (tim
> terpisah dari unit kerja) tetap berlaku.

# Modul Tim Kerja — Pengelompokan Pegawai Lintas Sumbu Jabatan

- **Tanggal:** 2026-08-24 (revisi v2, hari yang sama)
- **Status:** Disetujui, implementasi ditunda
- **Branch/base:** belum dibuat. Rencana `feat/tim-kerja`, base `main`
- **Lingkup:** Fitur baru penuh — schema, domain, API, UI. Sync API tidak disentuh
- **Menggantikan:** v1 dokumen ini. Perubahan utama v2 ada di §17

Dokumen ini ditulis untuk dieksekusi tanpa konteks percakapan apa pun. Semua
rujukan berkas dan baris sudah diverifikasi langsung terhadap kode di `main` per
tanggal di atas.

---

## 1. Context

### 1.1 Masalah

Menara memodelkan penempatan pegawai lewat satu sumbu: `Pegawai.unitKerjaId`
(hierarki `UnitKerja`) ditambah jabatan dan formasi (`FormasiJabatan`,
`PenugasanJabatan`). Realita kerja di BPS punya sumbu kedua yang belum terwakili
sama sekali — **tim kerja**: tim sosial, produksi, nerwilis, IPDS, humas, dan
seterusnya. Pegawai bekerja di dalam tim, dipindahkan antar tim sesuai kebutuhan,
dan kerap ditarik ke satgas lintas satker sambil tetap memegang tim utamanya.

Grep atas `tim|kelompok|gugus|satgas|poklak|seksi` di `prisma/schema.prisma` dan
`src/` tidak menemukan entitas apa pun. Satu-satunya kemunculan adalah string data
kriteria skoring `"Pengalaman Ketua Tim"` di
`src/core/use-cases/tugas-belajar/HitungSkorTugasBelajar.ts:56` dan bucket
statistik `KELOMPOK_USIA`/`KELOMPOK_GOLONGAN` di
`src/core/use-cases/dashboard/RingkasanStatistikSDM.ts`. Keduanya tidak relevan.
Ini greenfield, bukan perluasan modul yang ada.

### 1.2 Akibatnya

Pertanyaan operasional harian tidak terjawab oleh sistem:

- Siapa saja anggota tim produksi Bulungan hari ini, dan siapa ketuanya?
- Kapan seorang pegawai pindah dari tim sosial ke tim IPDS?
- Bagaimana komposisi tim nerwilis pada semester lalu?
- Berapa jumlah pegawai di rumpun fungsi "sosial" se-Kaltara?
- Siapa saja yang ditarik ke satgas provinsi tanpa meninggalkan tim asalnya?

### 1.3 Hasil yang dituju

Tim kerja menjadi entitas kelas satu dengan riwayat keanggotaan berperiode,
dikelola admin, mendukung keanggotaan utama sekaligus penugasan tambahan lintas
satker, dan bisa dirollup lintas satker lewat dimensi "fungsi tim" — tanpa
menyentuh kontrak Sync API maupun tabel `pegawai`.

### 1.4 Dua sumbu, sengaja dipisah

Tim milik satu `UnitKerja`, tapi punya dimensi kedua `FungsiTim` yang dipakai
bersama lintas satker. Inilah yang membuat "tim sosial provinsi" dan "tim sosial
Bulungan" dikenali sebagai satu rumpun teknis meski dua tim berbeda — sesuai
kenyataan bahwa kedua tim itu berkomunikasi langsung soal pekerjaan teknis.

Pemisahan ini mengikuti semangat ADR `docs/decisions/2026-08-23-dua-sumbu-periode.md`
yang sudah ada di repo: dua sumbu yang berbeda tidak dipaksa menyatu, tapi
dihubungkan lewat turunan.

### 1.5 Posisi terhadap KIPAPP dan Kinara

Sumber kebenaran tim kerja sebenarnya adalah **KIPAPP**, aplikasi BPS pusat. KIPAPP
sudah memuat tim, anggota, dan penanda ketua, dan Kinara sudah menelan data itu
lewat impor `tim_matriks`. Menara tetap membangun master tim sendiri karena akses
KIPAPP milik organisasi ini **terbatas satker provinsi**, sedangkan Menara butuh
seluruh satker Kaltara; KIPAPP juga berada di balik SSO dan VPN FortiClient
sehingga hanya bisa diambil manual oleh admin.

Konsekuensinya untuk rilis pertama:

- Menara adalah master de-facto sumbu tim, diisi admin secara manual.
- Rekonsiliasi terhadap KIPAPP **ditunda**, tapi kolom kunci eksternalnya sudah
  disiapkan di migrasi pertama (§4.1).
- Integrasi ke Kinara **ditunda**. Modelnya dirancang supaya sync menyusul sebagai
  perubahan aditif, bukan pembongkaran (§18).

Analisis lengkap beserta temuan terhadap Kinara ada di §17.

---

## 2. Glosarium

| Istilah | Arti dalam spec ini |
|---|---|
| **Fungsi tim** | Kategori teknis tim yang berlaku lintas satker: sosial, produksi, nerwilis, IPDS, humas, dan seterusnya. Tabel referensi |
| **Tim kerja** | Instance konkret sebuah fungsi tim di satu unit kerja. "Tim Sosial BPS Bulungan" |
| **Keanggotaan** | Satu baris berperiode yang menyatakan pegawai X berada di tim Y dengan peran Z dan jenis J, dari `tglMulai` sampai `tglSelesai` |
| **Keanggotaan aktif** | Baris keanggotaan dengan `tglSelesai IS NULL` |
| **Keanggotaan `PRIMARY`** | Tim utama pegawai. Maksimal satu yang aktif; wajib berada di dalam subtree unit kerja tim |
| **Keanggotaan `SECONDARY`** | Penugasan tambahan: satgas, gugus tugas, tim lintas satker. Boleh lebih dari satu aktif, boleh lintas satker |
| **Pindah tim** | Satu transaksi yang menutup keanggotaan `PRIMARY` aktif dan membuka `PRIMARY` baru di tim lain. Baris `SECONDARY` tidak ikut tertutup |
| **Anomali** | Keadaan data yang tidak konsisten tapi sengaja tidak diperbaiki otomatis, hanya dilaporkan. Mengikuti pola `drift` di `src/shared/lib/kepemimpinan-unit.ts` |

---

## 3. Keputusan yang sudah final

| # | Keputusan | Alasan |
|---|---|---|
| 1 | Tim milik satu `UnitKerja`; dimensi kedua `FungsiTim` dipakai bersama lintas satker | Mencerminkan struktur nyata dan memungkinkan rollup lintas satker |
| 2 | Pegawai punya **maksimal satu keanggotaan `PRIMARY` aktif**, ditambah nol atau lebih `SECONDARY` aktif. Boleh tanpa tim sama sekali | Satgas dan tim lintas nyata ada. Pegawai struktural dan staf umum boleh tanpa tim |
| 3 | Satu pegawai tidak boleh punya dua keanggotaan aktif di tim yang sama | Peran ganda dalam satu tim tidak punya makna operasional |
| 4 | Riwayat keanggotaan penuh berperiode (`tglMulai`/`tglSelesai`) | Perlu menjawab "siapa anggota tim X pada tanggal Y" |
| 5 | Peran per keanggotaan `KETUA`/`WAKIL`/`ANGGOTA`, **bukan** sumbu authorization baru | Riwayat "pernah jadi ketua" ikut terekam. Menambah sumbu izin akan menyentuh invariant keamanan dan bukan kebutuhan sekarang |
| 6 | Ketua tim wajib berasal dari keanggotaan `PRIMARY` | Ketua bertanggung jawab penuh atas tim; `SECONDARY` didesain untuk penugasan tambahan, termasuk dari satker lain |
| 7 | Write hanya `SUPER_ADMIN` + `ADMIN`; `KEPALA` baca saja, dibatasi `resolveUnitScopeForSession()` | Konsisten dengan `WRITE_ROLES`. `KEPALA` memang bukan anggota `WRITE_ROLES` |
| 8 | `FungsiTim` tabel referensi yang di-seed dan dikelola admin, bukan enum | Fungsi baru (mis. tim digitalisasi) tidak perlu migrasi + deploy |
| 9 | Sync API dan tabel `pegawai` tidak disentuh | Menghindari perubahan kontrak eksternal. Integrasi Kinara ditunda; §18 menjelaskan kaitnya |
| 10 | Anggota `PRIMARY` lintas satker **ditolak**; anggota `SECONDARY` lintas satker **diizinkan** | Konsisten dengan keputusan #1 untuk tim utama, sekaligus mengakomodasi satgas provinsi yang menarik pegawai kab/kota |
| 11 | Pegawai mutasi keluar satker: keanggotaan dibiarkan terbuka dan dilaporkan sebagai **anomali** | Mengikuti pola `drift` yang sudah ada. Sistem tidak diam-diam mengubah data historis |
| 12 | Kolom kunci eksternal (`kodeEksternal`) dan asal baris (`sumber`) ikut di migrasi pertama meski belum dipakai | Dua modul lanjutan (§18) butuh keduanya. Menambahkannya nanti berarti migrasi di atas data yang sudah diketik manual untuk seluruh satker |

### 3.1 Di luar lingkup rilis pertama

- Kolom "Tim" di tabel daftar pegawai dan filter tim di `pegawai/filter-bar.tsx`.
- Ekspos tim ke Sync API (`PegawaiSyncPayload`) dan outbox tim tersendiri.
- Impor keanggotaan tim massal dari Excel.
- Rekonsiliasi terhadap KIPAPP.
- Pengajuan riwayat tim oleh pegawai (spec kedua, lihat §18.1).
- Dashboard/statistik komposisi tim.
- Hak akses berbasis tim untuk ketua tim.

---

## 4. Model data

Tiga tabel baru dan tiga enum baru di `prisma/schema.prisma`.

### 4.1 Prisma

```prisma
enum PeranTim {
  KETUA
  WAKIL
  ANGGOTA
}

/// PRIMARY: tim utama pegawai, maksimal satu aktif, wajib dalam subtree unit tim.
/// SECONDARY: penugasan tambahan (satgas, tim lintas), boleh banyak dan lintas satker.
enum JenisKeanggotaan {
  PRIMARY
  SECONDARY
}

/// Asal baris keanggotaan. MANUAL untuk input admin di rilis pertama.
/// PENGAJUAN dan KIPAPP disiapkan untuk modul lanjutan (lihat §18).
enum SumberKeanggotaan {
  MANUAL
  PENGAJUAN
  KIPAPP
}

/// Kategori teknis tim, dipakai bersama lintas satker.
/// Tim sosial provinsi dan tim sosial Bulungan menunjuk baris yang sama di sini.
model FungsiTim {
  id        String    @id @default(uuid())
  kode      String    // "SOSIAL", "PRODUKSI", "NERWILIS", "IPDS", "HUMAS"
  nama      String
  deskripsi String?
  sortOrder Float     @default(65535) @map("sort_order")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  tim TimKerja[]

  @@map("fungsi_tim")
}

/// Instance sebuah fungsi tim di satu unit kerja.
model TimKerja {
  id            String    @id @default(uuid())
  unitKerjaId   String    @map("unit_kerja_id")
  fungsiTimId   String    @map("fungsi_tim_id")
  nama          String
  deskripsi     String?
  /// Kunci tim di sistem luar (KIPAPP `timkerjaid`). Kosong di rilis pertama;
  /// disediakan sejak awal supaya rekonsiliasi KIPAPP dan sync Kinara aditif.
  kodeEksternal String?   @map("kode_eksternal")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")
  deletedAt     DateTime? @map("deleted_at")

  unitKerja   UnitKerja        @relation(fields: [unitKerjaId], references: [id])
  fungsi      FungsiTim        @relation(fields: [fungsiTimId], references: [id])
  keanggotaan KeanggotaanTim[]

  @@index([unitKerjaId])
  @@index([fungsiTimId])
  @@map("tim_kerja")
}

/// Keanggotaan berperiode. Append-only secara praktik: perubahan peran dan
/// perpindahan tim menutup baris lama lalu membuka baris baru.
model KeanggotaanTim {
  id         String            @id @default(uuid())
  timKerjaId String            @map("tim_kerja_id")
  pegawaiId  String            @map("pegawai_id")
  peran      PeranTim          @default(ANGGOTA)
  jenis      JenisKeanggotaan  @default(PRIMARY)
  sumber     SumberKeanggotaan @default(MANUAL)
  tglMulai   DateTime          @map("tgl_mulai") @db.Date
  tglSelesai DateTime?         @map("tgl_selesai") @db.Date
  keterangan String?
  createdAt  DateTime          @default(now()) @map("created_at")
  updatedAt  DateTime          @updatedAt @map("updated_at")

  tim     TimKerja @relation(fields: [timKerjaId], references: [id])
  pegawai Pegawai  @relation(fields: [pegawaiId], references: [id])

  @@index([pegawaiId])
  @@index([timKerjaId])
  @@map("keanggotaan_tim")
}
```

Relasi balik yang ikut ditambahkan: `UnitKerja.timKerja TimKerja[]` dan
`Pegawai.keanggotaanTim KeanggotaanTim[]`.

`KeanggotaanTim` sengaja **tanpa `deletedAt`**: baris tidak pernah dihapus, hanya
ditutup dengan `tglSelesai`. Id-nya tidak pernah dipakai ulang. Dua sifat inilah
yang membuat tabel ini bisa dipakai sebagai sumber outbox di kemudian hari tanpa
backfill (§18.3).

### 4.2 Migrasi

`prisma/migrations/20260824000000_add_tim_kerja/migration.sql`, SQL tulis tangan
mengikuti gaya `20260818000000_add_periode_perencanaan/`: `CREATE TABLE` manual,
`ON DELETE RESTRICT ON UPDATE CASCADE`, dan komentar SQL yang menjelaskan
keputusan desain.

Invariant ditegakkan di DB lewat partial index. Ini **berbeda** dari idiom
`RencanaPenugasan.periodeId` yang sengaja nullable murni tanpa constraint — di sana
ada baris legacy pra-periode yang harus ditoleransi. Di sini semua tabel baru dan
tidak ada baris lama, jadi constraint aman dan tetap aditif.

```sql
-- Kunci invariant "maksimal satu keanggotaan PRIMARY aktif per pegawai".
-- Juga yang menyerialisasi dua permintaan pindah tim bersamaan: transaksi yang
-- kalah balapan dapat unique violation, bukan data ganda.
-- SECONDARY sengaja tidak dibatasi: satgas boleh lebih dari satu.
CREATE UNIQUE INDEX keanggotaan_tim_primary_aktif_key
  ON keanggotaan_tim (pegawai_id) WHERE tgl_selesai IS NULL AND jenis = 'PRIMARY';

-- Satu pegawai tidak boleh punya dua keanggotaan aktif di tim yang sama,
-- terlepas dari jenisnya.
CREATE UNIQUE INDEX keanggotaan_tim_pegawai_tim_aktif_key
  ON keanggotaan_tim (tim_kerja_id, pegawai_id) WHERE tgl_selesai IS NULL;

-- Maksimal satu ketua aktif per tim.
CREATE UNIQUE INDEX keanggotaan_tim_ketua_aktif_key
  ON keanggotaan_tim (tim_kerja_id) WHERE tgl_selesai IS NULL AND peran = 'KETUA';

-- Satu unit kerja tidak boleh punya dua tim dengan fungsi yang sama.
CREATE UNIQUE INDEX tim_kerja_unit_fungsi_key
  ON tim_kerja (unit_kerja_id, fungsi_tim_id) WHERE deleted_at IS NULL;

-- Kunci eksternal unik bila diisi. Kosong di rilis pertama.
CREATE UNIQUE INDEX tim_kerja_kode_eksternal_key
  ON tim_kerja (kode_eksternal) WHERE kode_eksternal IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX fungsi_tim_kode_key
  ON fungsi_tim (kode) WHERE deleted_at IS NULL;

ALTER TABLE keanggotaan_tim ADD CONSTRAINT keanggotaan_tim_periode_check
  CHECK (tgl_selesai IS NULL OR tgl_selesai >= tgl_mulai);
```

Catatan: partial index hanya menjaga baris aktif. Tumpang tindih antar baris
historis tidak bisa dijaga index dan **wajib** dicegah di use case lewat validasi
`tanggalEfektif`. Aturannya spesifik per jenis:

- Dua baris `PRIMARY` milik pegawai yang sama **tidak boleh** beririsan periode.
- Baris `SECONDARY` **boleh** beririsan dengan `PRIMARY` maupun `SECONDARY` lain —
  memang itu maksudnya.
- Dua baris di tim yang sama untuk pegawai yang sama tidak boleh beririsan.

### 4.3 Semantik batas tanggal

`effectiveOnDate()` di `src/core/use-cases/abk/workforce-snapshot.ts:51` memakai
batas **inklusif** di kedua ujung:

```ts
return (start === null || start <= target) && (end === null || end >= target);
```

Konsekuensinya, pindah tim menutup keanggotaan lama di **`tanggalEfektif − 1 hari`**
dan membuka yang baru di `tanggalEfektif`. Kalau `tglSelesai` diisi `tanggalEfektif`,
pegawai terhitung berada di dua tim pada hari perpindahan.

`effectiveOnDate()` dan `formatAbkSnapshotDate()` (timezone `Asia/Makassar`) dipakai
ulang apa adanya. Jangan membuat varian baru.

### 4.4 Seed

`prisma/seed-data/fungsi-tim.json` berisi daftar awal (sosial, produksi, nerwilis,
IPDS, humas, dan lainnya sesuai kebutuhan), dimuat lewat helper `load<T>(name)` yang
sudah ada. Langkah upsert idempoten bernomor ditambahkan ke `prisma/seed.ts`,
memakai `stableUuid()` supaya id deterministik lintas run, dengan `where` pada
natural key `kode`. Tidak ada seed tim atau keanggotaan — itu data operasional,
bukan referensi.

---

## 5. Lapisan domain

Urutan implementasi wajib repo: entity/port → test use case → adapter Prisma → Zod →
composition → route → UI.

### 5.1 Entity — `src/core/entities/`

`FungsiTim.ts`, `TimKerja.ts`, `KeanggotaanTim.ts`. Pola persis
`PeriodePerencanaan.ts`: interface `XProps` diekspor, `private constructor`,
`static reconstitute(props)`, satu getter per field, `toJSON(): XProps`.

Computed getter domain yang dibawa entity:

- `KeanggotaanTim.get aktif(): boolean` → `tglSelesai === null`
- `KeanggotaanTim.get utama(): boolean` → `jenis === "PRIMARY"`
- `KeanggotaanTim.berlakuPada(tanggal: Date): boolean` → delegasi ke `effectiveOnDate()`

### 5.2 Repository port — `src/core/repositories/`

**`IFungsiTimRepository.ts`**

```ts
findById(id): Promise<FungsiTim | null>
findByKode(kode): Promise<FungsiTim | null>
list(filter?: { search?: string }): Promise<FungsiTim[]>
create(dto: CreateFungsiTimDTO): Promise<FungsiTim>
update(id, dto: UpdateFungsiTimDTO): Promise<FungsiTim>
softDelete(id): Promise<void>
countTimAktif(fungsiTimId): Promise<number>
```

**`ITimKerjaRepository.ts`**

```ts
interface TimKerjaFilter {
  unitKerjaId?: string;
  unitKerjaIds?: string[];   // scope KEPALA, meniru PegawaiFilter
  fungsiTimId?: string;
  search?: string;
  skip?: number;
  take?: number;
}

findById(id): Promise<TimKerja | null>
findAll(filter): Promise<{ rows: TimKerja[]; total: number }>
create(dto): Promise<TimKerja>
update(id, dto): Promise<TimKerja>
softDelete(id): Promise<void>
countAnggotaAktif(timKerjaId): Promise<{ total: number; primary: number; secondary: number }>
```

`unitKerjaIds` disediakan terpisah dari `unitKerjaId` mengikuti `PegawaiFilter` di
`IPegawaiRepository.ts`; scope KEPALA mengisi `unitKerjaIds`, tidak menimpa
`unitKerjaId`.

**`IKeanggotaanTimRepository.ts`**

```ts
findAktifByPegawai(pegawaiId): Promise<KeanggotaanTim[]>          // semua jenis
findPrimaryAktifByPegawai(pegawaiId): Promise<KeanggotaanTim | null>
findAktifByPegawaiDanTim(pegawaiId, timKerjaId): Promise<KeanggotaanTim | null>
findByTim(timKerjaId, opts: { pada?: Date; termasukRiwayat?: boolean }): Promise<KeanggotaanTim[]>
findRiwayatByPegawai(pegawaiId): Promise<KeanggotaanTim[]>
findKetuaAktif(timKerjaId): Promise<KeanggotaanTim | null>
```

Mutasi keanggotaan **tidak** lewat port ini — semuanya bertransaksi dan ditangani
use case yang menerima `PrismaClient` langsung (§5.3).

### 5.3 Use case — `src/core/use-cases/tim-kerja/`

Semua mengembalikan `Promise<Result<T, DomainError>>` dari `@/shared-kernel/result`.
Clock di-inject `private readonly clock: () => Date = () => new Date()` supaya test
deterministik, mengikuti `EnsurePeriodePerencanaanAktifDanBerikutnya`.

**Fungsi tim**

| Use case | Kontrak |
|---|---|
| `ListFungsiTim` | `{ search? }` → `FungsiTim[]` |
| `CreateFungsiTim` | `{ kode, nama, deskripsi?, sortOrder? }` → `FungsiTim`. Kode duplikat → `ConflictError` |
| `UpdateFungsiTim` | `{ id, nama?, deskripsi?, sortOrder? }`. `kode` tidak boleh diubah |
| `DeleteFungsiTim` | `{ id }`. Masih dipakai tim non-deleted → `ConflictError` |

**Tim kerja**

| Use case | Kontrak |
|---|---|
| `ListTimKerja` | `{ unitKerjaId?, unitKerjaIds?, fungsiTimId?, search?, page }` → `{ rows, total }` dengan ringkasan ketua + jumlah anggota aktif (total, primary, secondary) |
| `GetTimKerja` | `{ id, pada? }` → tim + anggota berlaku pada tanggal acuan + daftar anomali |
| `CreateTimKerja` | `{ unitKerjaId, fungsiTimId, nama?, deskripsi? }`. `nama` kosong diturunkan dari `fungsi.nama` + nama unit. Kombinasi unit+fungsi sudah ada → `ConflictError` |
| `UpdateTimKerja` | `{ id, nama?, deskripsi? }`. `unitKerjaId` dan `fungsiTimId` **tidak** dapat diubah — pindah satker berarti tim baru. `kodeEksternal` tidak diekspos di rilis pertama |
| `DeleteTimKerja` | `{ id }`. Masih ada anggota aktif (jenis apa pun) → `ConflictError` |

**Keanggotaan** — semua bertransaksi, menerima `PrismaClient` langsung mengikuti
preseden `src/core/use-cases/unit-kerja/TetapkanKepalaSatker.ts`, dan menulis
`recordAuditLog(tx, …)` di transaksi yang sama.

`TambahkanAnggotaTim` — inti fitur. Untuk `jenis: PRIMARY` inilah aksi pindah tim.

```
Input:  { timKerjaId, pegawaiId, peran, jenis, tanggalEfektif, keterangan?, actorId }
Output: KeanggotaanTim (baris baru)
```

Urutan di dalam satu `$transaction`:

1. Muat tim (non-deleted) → tidak ada: `NotFoundError`.
2. Muat pegawai (non-deleted) → tidak ada: `NotFoundError`.
3. `pegawai.status !== AKTIF` → `ValidationError`.
4. Validasi satker, bercabang per jenis:
   - `jenis === PRIMARY` dan `pegawai.unitKerjaId` bukan `tim.unitKerjaId` maupun
     turunannya → `ValidationError` "keanggotaan utama lintas satker tidak
     diizinkan".
   - `jenis === SECONDARY` → tanpa pemeriksaan satker.
5. `peran === KETUA` dan `jenis !== PRIMARY` → `ValidationError` "ketua tim harus
   keanggotaan utama" (keputusan #6).
6. Sudah ada keanggotaan aktif pegawai di tim ini → `ConflictError` (no-op eksplisit,
   bukan diam-diam sukses).
7. Bila `jenis === PRIMARY`: muat keanggotaan `PRIMARY` aktif pegawai.
   - `tanggalEfektif <= primaryAktif.tglMulai` → `ValidationError`.
   - Tutup baris itu: `tglSelesai = tanggalEfektif − 1 hari`.
   - Baris `SECONDARY` pegawai **tidak** disentuh.
8. `peran === KETUA` dan tim sudah punya ketua aktif → `ConflictError`.
9. Insert keanggotaan baru: `tglMulai = tanggalEfektif`, `sumber = MANUAL`.
10. `recordAuditLog`: `UPDATE` pada baris lama bila ada, `CREATE` pada baris baru.

`KeluarkanPegawaiDariTim`

```
Input:  { keanggotaanId, tanggalEfektif, keterangan?, actorId }
```

Set `tglSelesai = tanggalEfektif`, tanpa membuka baris baru. Berlaku sama untuk
`PRIMARY` dan `SECONDARY`. `tanggalEfektif < tglMulai` → `ValidationError`. Baris
sudah tertutup → `ConflictError`.

`UbahPeranAnggota`

```
Input:  { keanggotaanId, peranBaru, tanggalEfektif, actorId }
```

Tutup baris lama di `tanggalEfektif − 1 hari`, buka baris baru di tim yang sama
dengan peran baru; `jenis` dan `sumber` diwarisi dari baris lama. Ini yang membuat
riwayat "pernah jadi ketua tim X" terekam. Naik ke `KETUA` sementara ketua aktif
lain masih ada → `ConflictError`. Naik ke `KETUA` dari baris `SECONDARY` →
`ValidationError`.

`ListRiwayatTimPegawai`

```
Input:  { pegawaiId }  →  KeanggotaanTim[] urut tglMulai desc, disertai nama tim,
                          fungsi, jenis, dan peran
```

### 5.4 Deteksi anomali

Fungsi murni `ringkasAnomaliTim(anggota, tim, pegawai)` di
`src/shared/lib/anomali-tim.ts`, mengikuti bentuk `ringkasKepemimpinanUnit()` di
`src/shared/lib/kepemimpinan-unit.ts`. Mengembalikan per anggota:

| Kode anomali | Kondisi |
|---|---|
| `LUAR_SATKER` | **Hanya untuk baris `PRIMARY`**: `pegawai.unitKerjaId` bukan lagi `tim.unitKerjaId` atau turunannya. Baris `SECONDARY` lintas satker adalah keadaan sah, bukan anomali |
| `PEGAWAI_TIDAK_AKTIF` | `pegawai.status !== AKTIF` |
| `PEGAWAI_DIHAPUS` | `pegawai.deletedAt !== null` |

Anomali **hanya dilaporkan**, tidak diperbaiki otomatis — sama seperti `drift`
kepemimpinan unit. Anggota beranomali tetap tampil di daftar dengan badge, tidak
disembunyikan, karena menyembunyikannya justru bikin data hilang tanpa jejak.

### 5.5 Audit

`src/core/services/audit-log.ts` — `AuditEntityName` adalah union tertutup di baris
3. Tambahkan `"fungsi_tim"`, `"tim_kerja"`, `"keanggotaan_tim"`. Nilai `AuditAction`
yang dipakai: `CREATE`, `UPDATE`, `DELETE` (enum di `prisma/schema.prisma:816`).

---

## 6. Infrastructure

`src/infrastructure/database/repositories/`:
`PrismaFungsiTimRepository.ts`, `PrismaTimKerjaRepository.ts`,
`PrismaKeanggotaanTimRepository.ts`.

Pola wajib repo:

- Tipe row diturunkan, bukan ditulis tangan:
  `type TimKerjaRow = Awaited<ReturnType<PrismaClient["timKerja"]["findFirstOrThrow"]>>`
- Fungsi modul-level `mapToEntity(raw)` → entity lewat `reconstitute()`.
- Semua mutasi dibungkus `withPrismaErrorMapping()` dari
  `src/infrastructure/database/prisma/map-prisma-error.ts`, sehingga unique violation
  dari partial index keluar sebagai `ConflictError`.
- Query list selalu mulai dari `{ deletedAt: null }`; search pakai `OR` + `contains`
  + `mode: "insensitive"`.

Resolusi subtree unit kerja untuk validasi `PRIMARY` lintas satker memakai ulang
logika BFS `parentId` yang ada di `src/shared/lib/kepala-scope.ts`. Berkas itu saat
ini hanya mengekspor `resolveKepalaUnitScope()` yang terikat sesi KEPALA, jadi
ekstrak fungsi murni `kumpulkanSubtreeUnit(units, rootId)` dan pakai bersama —
refactor terarah, bukan perombakan.

---

## 7. Composition root

`src/application/composition/tim-kerja.ts` — `buildFungsiTimRepository()`,
`buildTimKerjaRepository()`, `buildKeanggotaanTimRepository()` sebagai fungsi
private, lalu satu `resolveXxxUseCase()` yang diekspor per use case. Use case
bertransaksi menerima instance `prisma` dari
`src/infrastructure/database/prisma/client`.

---

## 8. Validasi Zod

`src/shared/validations/tim-kerja.validation.ts`. Semua schema `.strict()`,
mengikuti `unit-kerja.validation.ts` yang sengaja menolak field tak dikenal dengan
400 alih-alih mengabaikannya diam-diam.

| Schema | Isi |
|---|---|
| `createFungsiTimSchema` | `kode` uppercase A–Z dan `_`, 2–32 char · `nama` 1–120 · `deskripsi?` ≤500 · `sortOrder?` number |
| `updateFungsiTimSchema` | `nama?`, `deskripsi?`, `sortOrder?`. `kode` **tidak** ada |
| `createTimKerjaSchema` | `unitKerjaId` uuid · `fungsiTimId` uuid · `nama?` ≤160 · `deskripsi?` |
| `updateTimKerjaSchema` | `nama?`, `deskripsi?` saja |
| `tambahAnggotaSchema` | `pegawaiId` uuid · `peran` enum `PeranTim` · `jenis` enum `JenisKeanggotaan` default `PRIMARY` · `tanggalEfektif` `YYYY-MM-DD` · `keterangan?` |
| `ubahPeranSchema` | `peran` enum · `tanggalEfektif` |
| `keluarkanAnggotaSchema` | `tanggalEfektif` · `keterangan?` |
| `listTimKerjaQuerySchema` | `unitKerjaId?`, `fungsiTimId?`, `q?`, `page?` coerce number |

Tanggal divalidasi sebagai string `YYYY-MM-DD` lalu dikonversi ke `Date` di boundary,
konsisten dengan kolom `@db.Date`.

---

## 9. API

Semua di `src/app/api/v1/`, urutan wajib `guard → parse/validate → resolve/execute →
unwrap → response helper`. Route tidak mengimpor `NextResponse`. Header docblock
`Modul:` / `Tanggung jawab:`.

| Method & path | Guard | Body/Query | Sukses |
|---|---|---|---|
| `GET /fungsi-tim` | `requireHrRead()` | `q?` | `ok(FungsiTimProps[])` |
| `POST /fungsi-tim` | `requireWrite()` | `createFungsiTimSchema` | `created(...)` |
| `PATCH /fungsi-tim/[id]` | `requireWrite()` | `updateFungsiTimSchema` | `ok(...)` |
| `DELETE /fungsi-tim/[id]` | `requireWrite()` | — | `noContent()` |
| `GET /tim-kerja` | `requireHrRead()` + scope | `listTimKerjaQuerySchema` | `ok(rows, meta)` |
| `POST /tim-kerja` | `requireWrite()` | `createTimKerjaSchema` | `created(...)` |
| `GET /tim-kerja/[id]` | `requireHrRead()` + scope | `pada?` | `ok({ tim, anggota, anomali })` |
| `PATCH /tim-kerja/[id]` | `requireWrite()` | `updateTimKerjaSchema` | `ok(...)` |
| `DELETE /tim-kerja/[id]` | `requireWrite()` | — | `noContent()` |
| `POST /tim-kerja/[id]/anggota` | `requireWrite()` | `tambahAnggotaSchema` | `created(...)` |
| `PATCH /tim-kerja/[id]/anggota/[keanggotaanId]` | `requireWrite()` | `ubahPeranSchema` | `ok(...)` |
| `DELETE /tim-kerja/[id]/anggota/[keanggotaanId]` | `requireWrite()` | `keluarkanAnggotaSchema` | `ok(...)` |
| `GET /pegawai/[id]/riwayat-tim` | `requireHrRead()` + scope | — | `ok(...)` |

`POST /tim-kerja/[id]/anggota` dengan `jenis: PRIMARY` **adalah** aksi pindah tim:
kalau pegawai sudah punya keanggotaan `PRIMARY` aktif di tim lain, use case
menutupnya di transaksi yang sama. Dengan `jenis: SECONDARY` tidak ada baris yang
ditutup. Tidak ada endpoint "pindah" terpisah — satu aksi, satu makna.

Query parameter diparse
`schema.safeParse(Object.fromEntries(req.nextUrl.searchParams))`. Entity
diserialisasi `toJSON()`; metadata list jadi argumen kedua `ok(data, meta)`.

### 9.1 Pemetaan error

| Kondisi | Error domain | HTTP |
|---|---|---|
| Body/query tidak valid | `ValidationError` | 400 |
| Pegawai non-aktif, PRIMARY lintas satker, ketua dari baris SECONDARY, tanggal mundur | `ValidationError` | 400 |
| Belum login | `AuthenticationError` | 401 |
| Role tidak berwenang | `AuthorizationError` | 403 |
| Tim/pegawai/fungsi tidak ditemukan | `NotFoundError` | 404 |
| Ketua ganda, dua PRIMARY aktif, sudah anggota tim ini, tim masih berisi, fungsi masih dipakai, race pindah tim | `ConflictError` | 409 |

Pesan error tidak boleh membocorkan NIP atau data pribadi.

### 9.2 Scope KEPALA

GET yang melisting tim memanggil `resolveUnitScopeForSession(session)` dan
meneruskan hasilnya sebagai `unitKerjaIds`. `null` berarti tanpa pembatasan
(non-KEPALA yang berwenang). `[]` adalah scope kosong yang sah — halaman
menampilkan `scope-empty-state`, **tidak** boleh diubah jadi query tak terbatas dan
tidak boleh jadi tabel kosong tanpa penjelasan. `GET /tim-kerja/[id]` juga memeriksa
object-level: tim di luar scope → `NotFoundError`, bukan 403, supaya keberadaan tim
tidak bocor.

Scope dihitung dari `tim.unitKerjaId`, bukan dari unit anggotanya. KEPALA satker A
yang pegawainya ditarik sebagai `SECONDARY` ke satgas provinsi **tidak** otomatis
melihat tim provinsi itu; keterlibatan pegawainya terlihat lewat riwayat tim di
detail pegawai yang memang ada dalam scope-nya.

---

## 10. UI

Direktori `src/app/(dashboard)/(kepegawaian)/tim-kerja/`.

### 10.1 Daftar tim — `page.tsx`

Async Server Component. `requirePageRole([SUPER_ADMIN, ADMIN, KEPALA])`; `canWrite`
diturunkan dari role. Struktur render mengikuti `(kepegawaian)/pegawai/page.tsx`:

```
<PageHeader title="Tim Kerja" description action={canWrite && <TimCreateButton/>} />
<SatkerFilterChips label items selectedId onSelect />   // item pertama "Seluruh Kaltara"
<TimFilterBar />                                        // filter fungsi + search
<DataTableCard footer={<TablePagination hideWhenSinglePage hrefForPage={pageHref} />}>
  <Table className="table-polished"> … </Table>          // <TableEmpty icon={SearchX}/> saat kosong
</DataTableCard>
```

Kolom: **Nama tim · Fungsi · Satker · Ketua · Jumlah anggota · aksi
(`RowDetailLink`)**. Kolom jumlah anggota menampilkan total aktif, dengan angka
`SECONDARY` sebagai keterangan kecil bila lebih dari nol. `PAGE_SIZE = 20`.
`pageHref(target)` merakit ulang `URLSearchParams` dari filter aktif.

Scope KEPALA `[]` → render `src/app/(dashboard)/kepala/scope-empty-state.tsx`.

### 10.2 Detail tim — `[id]/page.tsx`

- Header: nama tim, badge fungsi, unit kerja, ketua aktif.
- Tabel anggota aktif: Nama · NIP · Jabatan · Peran · **Jenis** · TMT · aksi.
  Jenis ditampilkan sebagai badge teks (`Utama` / `Tambahan`), bukan warna saja.
  Anggota beranomali diberi badge (`Luar satker`, `Tidak aktif`) dengan tooltip
  penjelas, tidak disembunyikan.
- Anggota `SECONDARY` dari satker lain menampilkan nama satker asalnya di kolom
  Jabatan supaya keadaannya terbaca sebagai sah, bukan salah data.
- Tab riwayat: seluruh keanggotaan termasuk yang tertutup, urut `tglMulai` desc,
  menampilkan rentang tanggal, peran, dan jenis.
- Aksi (hanya `canWrite`): Tambah anggota · Ubah peran · Keluarkan dari tim.

### 10.3 Komponen client

| Berkas | Peran |
|---|---|
| `tim-filter-bar.tsx` | `"use client"`, digerakkan URL lewat `useFilterNavigation("/tim-kerja")` dari `src/shared/hooks/use-filter-navigation.ts`. Hanya input search yang punya state lokal |
| `tim-form-drawer.tsx` | `FormDrawer` + `react-hook-form` + `useApiSubmit` ke `/api/v1/tim-kerja` |
| `tim-form-shared.ts` | `EMPTY` defaults + `buildPayload(values, isEdit, options)`, murni dan bisa di-unit-test |
| `anggota-drawer.tsx` | Pilih jenis keanggotaan lebih dulu; `PRIMARY` membatasi daftar pegawai ke subtree satker tim, `SECONDARY` membuka seluruh Kaltara. Lalu peran dan tanggal efektif. Peringatan "pegawai sudah punya tim utama, keanggotaan itu akan ditutup" hanya muncul untuk `PRIMARY`, beserta nama tim asalnya. Pilihan peran `KETUA` dinonaktifkan saat jenis `SECONDARY`, dengan penjelasan teks |
| `anggota-row-actions.tsx` | Ubah peran, keluarkan dari tim |
| `fungsi/page.tsx` + `fungsi-form-drawer.tsx` | CRUD master fungsi tim |

Semua mutasi lewat `useApiSubmit` ke `/api/v1/...` diikuti `router.refresh()`, plus
`StatusBanner` dan `SubmitButton` dari `src/components/forms/`. Tidak ada Server
Action untuk mutasi utama — konsisten dengan modul lain.

### 10.4 Detail pegawai

Panel "Riwayat Tim" di `src/app/(dashboard)/(kepegawaian)/pegawai/[id]/`: tim utama
saat ini di atas, penugasan tambahan aktif di bawahnya, lalu riwayat tertutup.
Tanpa aksi tulis di sini — perpindahan dilakukan dari halaman tim tujuan supaya
validasi satker jelas konteksnya.

### 10.5 Registrasi navigasi

Lima berkas wajib disentuh, masing-masing punya test yang ikut diperbarui:

- `src/app/(dashboard)/layout.tsx` — `NAV_DEFS`
- `src/components/layout/nav-config.tsx` — ikon dan grup
- `src/components/layout/section-tab-config.ts` — `SECTION_TAB_GROUPS`, grup
  `kepegawaian` (saat ini `/pegawai`, `/unit-kerja`, `/pegawai/status-data`)
- `src/components/layout/breadcrumb-config.ts`
- `src/components/layout/global-search-config.ts`

### 10.6 Aksesibilitas

Semantic HTML dan label eksplisit di seluruh form; badge anomali dan badge jenis
tidak mengandalkan warna saja (ada teks); drawer punya focus trap dan kembalikan
focus ke trigger saat ditutup; tabel punya loading, empty, dan error state; layout
responsif; hormati `prefers-reduced-motion`.

---

## 11. Edge case

| Kasus | Penanganan | Alasan |
|---|---|---|
| Pegawai mutasi satker, keanggotaan `PRIMARY` masih terbuka | Dibiarkan, ditandai anomali `LUAR_SATKER` di detail tim | Pola `drift` `kepemimpinan-unit.ts`. Sistem tidak mengubah data historis diam-diam |
| Pegawai satker lain jadi anggota `SECONDARY` | Sah, tanpa anomali | Justru tujuan jenis `SECONDARY` |
| Pegawai mutasi satker, punya `SECONDARY` di satgas provinsi | Tidak berubah, tidak beranomali | Satgas memang lintas satker |
| Pegawai pensiun / `NON_AKTIF` | Ditandai `PEGAWAI_TIDAK_AKTIF`, tetap tampil | Riwayat harus utuh |
| Pegawai soft-deleted | Ditandai `PEGAWAI_DIHAPUS`, dikecualikan dari hitungan anggota aktif | Konsisten dengan modul lain |
| Pegawai ditambahkan ke tim yang sudah diikutinya | `ConflictError` | Keputusan #3 |
| Pindah tim utama sementara punya dua satgas | Hanya baris `PRIMARY` yang ditutup; `SECONDARY` tetap terbuka | Penugasan tambahan tidak bergantung tim utama |
| Menetapkan `KETUA` pada baris `SECONDARY` | `ValidationError` | Keputusan #6 |
| Tim dihapus, masih ada anggota aktif | `ConflictError` | Mencegah keanggotaan menggantung |
| Fungsi tim dihapus, masih dipakai tim | `ConflictError` | Sama |
| Dua permintaan pindah tim bersamaan | Partial unique index `keanggotaan_tim_primary_aktif_key` menolak yang kalah → `ConflictError` | Serialisasi dijamin DB, bukan hanya cek aplikasi |
| Pindah tim mundur ke tanggal sebelum `tglMulai` baris `PRIMARY` aktif | `ValidationError` | Mencegah periode negatif dan tumpang tindih historis |
| Ketua keluar dari tim | Diizinkan; tim boleh tanpa ketua sementara | Realita transisi |
| Unit kerja tim dihapus | FK `ON DELETE RESTRICT` menolak; unit kerja pakai soft delete sehingga praktis tim ikut tersembunyi lewat filter | Tidak ada penghapusan berantai diam-diam |

---

## 12. Test

Semua flat di `tests/`, `node:assert/strict` + vitest, fake repo in-memory, clock
di-inject. Route test pakai `vi.hoisted` + `vi.mock` sebelum import handler (pola
`tests/periode-perencanaan-routes.test.ts`).

**`tests/tim-kerja.test.ts`** — use case keanggotaan
- pindah tim utama menutup keanggotaan lama tepat di `tanggalEfektif − 1 hari`
- `effectiveOnDate` tidak pernah cocok dua tim `PRIMARY` pada hari perpindahan
- `tanggalEfektif` ≤ `tglMulai` keanggotaan `PRIMARY` aktif → `ValidationError`
- `PRIMARY` lintas satker → `ValidationError`
- `SECONDARY` lintas satker → sukses
- pindah tim utama **tidak** menutup baris `SECONDARY` pegawai yang sama
- dua `SECONDARY` aktif di dua tim berbeda → sukses
- pegawai ditambahkan ke tim yang sudah diikutinya → `ConflictError`
- pegawai `NON_AKTIF`/soft-deleted → `ValidationError`
- `peran: KETUA` dengan `jenis: SECONDARY` → `ValidationError`
- `UbahPeranAnggota` menghasilkan baris baru mewarisi `jenis`, baris lama tertutup
- ketua kedua saat ketua aktif masih ada → `ConflictError`
- `KeluarkanPegawaiDariTim` pada baris yang sudah tertutup → `ConflictError`
- audit log tercatat di transaksi yang sama (stub `$transaction`, pola
  `tests/kepala-satker.test.ts`)

**`tests/tim-kerja-crud.test.ts`** — CRUD tim & fungsi
- hapus tim yang masih punya anggota aktif → `ConflictError`
- hapus fungsi yang masih dipakai → `ConflictError`
- kombinasi `unit + fungsi` duplikat → `ConflictError`
- `nama` kosong diturunkan dari fungsi + unit
- `countAnggotaAktif` memisahkan `primary` dan `secondary` dengan benar

**`tests/tim-kerja-scope.test.ts`**
- KEPALA hanya melihat tim di subtree unitnya
- tim provinsi yang menarik pegawai KEPALA sebagai `SECONDARY` **tidak** muncul di
  daftar tim KEPALA
- scope `[]` tidak pernah jadi query tak terbatas
- `GET /tim-kerja/[id]` di luar scope → 404, bukan 403

**`tests/tim-kerja-routes.test.ts`** dan **`tests/fungsi-tim-routes.test.ts`**
- status code dan envelope untuk tiap endpoint
- body tak dikenal ditolak 400 karena `.strict()`
- `jenis` tak dikenal ditolak 400
- `PEGAWAI` dan `KEPALA` ditolak pada endpoint tulis

**`tests/anomali-tim.test.ts`** — fungsi murni deteksi anomali, tiap kode dan
kombinasinya, termasuk pembuktian `LUAR_SATKER` tidak pernah muncul untuk baris
`SECONDARY`.

**`tests/tim-kerja-form-shared.test.ts`** — `buildPayload`.

**Diperbarui**: `tests/section-tab-config.test.ts` dan test navigasi terkait.

**Regresi yang wajib tetap hijau meski tak disentuh**:
`tests/pegawai-sync-contract.test.ts` — bukti kontrak sync tidak bergeser.

Target cakupan ≥80% untuk kode baru, sesuai Definition of Done repo. Gate coverage
80% yang ditegakkan `vitest.sync.config.ts` hanya berlaku pada berkas sync dan tidak
tersentuh fitur ini.

---

## 13. Milestone

Tiap tahap bisa diverifikasi sendiri sebelum lanjut.

| # | Tahap | Verifikasi |
|---|---|---|
| 0 | Worktree `feat/tim-kerja` dari `main`; `pnpm install` | Working tree bersih dan terisolasi dari perubahan yang belum di-commit |
| 1 | Schema + migrasi + seed fixture | `pnpm db:generate`; review manual SQL migrasi, terutama empat partial index. Migrasi **tidak** dijalankan agent |
| 2 | Entity + port + use case + test | `pnpm vitest run tests/tim-kerja*.test.ts tests/anomali-tim.test.ts`, `pnpm type-check`. Tanpa DB |
| 3 | Adapter Prisma + Zod + composition + route + test route | Test route hijau, `pnpm lint` |
| 4 | UI daftar & detail tim + registrasi navigasi | Test navigasi hijau; pemeriksaan manual |
| 5 | Aksi tambah anggota (PRIMARY & SECONDARY), ubah peran, keluarkan + panel riwayat di detail pegawai | Pemeriksaan manual alur lengkap |
| 6 | Master fungsi tim | Pemeriksaan manual CRUD |

---

## 14. Verifikasi akhir

- Terarah: `pnpm vitest run tests/tim-kerja.test.ts tests/tim-kerja-crud.test.ts tests/tim-kerja-scope.test.ts tests/tim-kerja-routes.test.ts tests/fungsi-tim-routes.test.ts tests/anomali-tim.test.ts`
- Menyeluruh: `pnpm test`, `pnpm type-check`, `pnpm lint`
- Non-regresi sync: `pnpm vitest run tests/pegawai-sync-contract.test.ts`
- Manual di `pnpm dev`:
  1. Buat fungsi tim baru, lalu buat tim di dua satker berbeda dengan fungsi itu.
  2. Tambah anggota `PRIMARY`, tetapkan ketua, coba tetapkan ketua kedua → harus 409.
  3. Pindahkan pegawai ke tim lain sebagai `PRIMARY`; buka riwayat, pastikan dua
     baris tanpa tumpang tindih dan tanggal tutup tepat sehari sebelum tanggal buka.
  4. Coba tambah anggota `PRIMARY` dari satker lain → harus ditolak.
  5. Tambah pegawai satker lain sebagai `SECONDARY` → harus diterima, tanpa badge
     anomali, dan tim utamanya di satker asal tetap terbuka.
  6. Coba tetapkan `SECONDARY` sebagai ketua → harus ditolak dengan pesan jelas.
  7. Ubah unit kerja pegawai yang masih anggota `PRIMARY` → badge anomali muncul di
     detail tim, data tidak berubah sendiri.
  8. Login sebagai `KEPALA`: hanya tim di subtree yang muncul; tim provinsi yang
     menarik pegawainya sebagai `SECONDARY` tidak muncul; akun tanpa unit
     memunculkan `scope-empty-state`; endpoint tulis ditolak.
  9. Keyboard-only melalui drawer tambah anggota; cek focus, label, dan urutan
     "pilih jenis dulu, baru daftar pegawai menyesuaikan".
- Migrasi database diserahkan ke pemilik repo. Agent tidak menjalankan
  `pnpm db:migrate`, `db:push`, atau `db:seed`.

---

## 15. Dokumentasi yang ikut diperbarui

Setelah implementasi berjalan (bukan sekarang):

- ADR `docs/decisions/2026-08-24-tim-kerja-sumbu-kedua.md` — kenapa tim jadi tabel
  terpisah dan bukan kolom di `pegawai`; kenapa partial unique index dipakai padahal
  idiom repo cenderung menegakkan invariant di use case; kenapa anomali dilaporkan
  alih-alih diperbaiki otomatis; kenapa keanggotaan dipecah `PRIMARY`/`SECONDARY`
  dengan aturan lintas satker yang berbeda; dan kenapa integrasi Kinara ditunda meski
  audit merekomendasikan sebaliknya.
- `docs/glossary.md` — entri fungsi tim, tim kerja, keanggotaan utama, keanggotaan
  tambahan.
- `docs/data-model.md` dan `docs/api.md` — tabel dan endpoint baru.
- `docs/README.md` — indeks.

---

## 16. Risiko dan hal yang perlu diputuskan nanti

| Risiko | Mitigasi |
|---|---|
| Data tim awal harus diisi manual untuk seluruh satker | Rilis pertama sengaja tanpa impor massal. Kalau volumenya besar, impor Excel jadi kandidat rilis kedua dengan alur `preview` → `apply` seperti ABK/PAK |
| Riwayat sebelum sistem dipakai tidak terekam | Modul pengajuan riwayat oleh pegawai (§18.1) menutup celah ini tanpa membebani admin mengetik seluruh masa lalu |
| Anomali menumpuk kalau admin tidak menindaklanjuti | Detail tim menampilkan hitungan anomali menonjol. Ringkasan lintas satker bisa menyusul |
| `SECONDARY` dipakai sebagai jalan pintas menghindari validasi satker | Daftar tim menampilkan jumlah `SECONDARY` terpisah sehingga tim yang isinya mayoritas tambahan langsung terlihat |
| Satgas lintas satker suatu saat butuh ketua dari satker lain | Keputusan #6 sengaja menolak sekarang. Kalau muncul, itu perubahan aturan tersendiri, bukan tambalan di use case |
| Kebutuhan "ketua tim melihat data anggotanya" bisa muncul | Sengaja ditolak sekarang. Kalau muncul, itu perubahan sumbu authorization yang butuh threat review sendiri |
| Kinara terus menumbuhkan data tim dari KIPAPP selama integrasi ditunda, sehingga cutover makin mahal | `kodeEksternal` ada sejak migrasi pertama supaya pemetaan tim Menara ↔ tim KIPAPP di Kinara bisa dilakukan tanpa migrasi baru. Temuan drift-nya dicatat di §17.2 untuk pemilik Kinara |

---

## 17. Evaluasi terhadap audit integrasi Menara–Kinara

Bagian ini merekam kenapa audit
`docs/audits/2026-08-24-menara-kinara-tim-kerja-integration-audit.md` tidak diikuti
bulat-bulat. Ditulis untuk pembaca berikutnya, bukan untuk dieksekusi.

### 17.1 Premis audit yang gugur

Audit merekomendasikan "Menara satu-satunya *source of truth* fakta organisasi;
Kinara tidak boleh jadi writer kedua keanggotaan". Kenyataannya ada **writer ketiga
yang sudah aktif** dan tidak disebut audit: impor KIPAPP di Kinara membuat dan
mengubah `Tim`, `AnggotaTim`, dan `isKetua`.

| Bukti | Rujukan |
|---|---|
| Payload `tim_matriks` membawa tim **beserta** `anggota[]` dan `isketua` | `kinara/src/shared/validations/kipapp.validation.ts:23-45` |
| Upsert `Tim` dengan kunci `kipappTimId` = `timkerjaid` KIPAPP | `kinara/src/application/services/kipapp/kipapp-import-service.ts:203-224` |
| Upsert `AnggotaTim` dan `isKetua` | `kinara/src/application/services/kipapp/kipapp-import-service.ts:245-260` |
| Jalur kedua pembuatan `Tim` dari payload proyek | `kinara/src/application/services/kipapp/kipapp-import-service.ts:329-345` |

KIPAPP adalah sumber kebenaran tim kerja di lingkungan BPS. Tapi akses KIPAPP milik
organisasi ini terbatas satker provinsi dan berada di balik SSO + VPN FortiClient,
sementara Menara butuh seluruh satker Kaltara. Karena itu Menara tetap membangun
master sendiri (§1.5), dan rekomendasi utama audit tidak bisa dijadikan acceptance
criteria sekarang.

### 17.2 Temuan tambahan terhadap Kinara

Lima hal berikut ditemukan saat menilai audit dan tidak ada di dokumen audit.
Tindak lanjutnya keputusan pemilik Kinara, bukan lingkup spec ini.

| # | Temuan | Rujukan |
|---|---|---|
| 1 | Impor KIPAPP **additive-only**: anggota yang hilang dari payload tidak pernah ditutup atau dihapus, hanya `create`/update `isKetua`. Drift keanggotaan pasti menumpuk tiap impor | `kipapp-import-service.ts:245-260` |
| 2 | `ensurePegawai()` pada impor KIPAPP membuat `Pegawai` lokal — jalur kedua penciptaan pegawai di samping sync Menara, sumber konflik NIP dan duplikat | `kipapp-import-service.ts:231-241` |
| 3 | `Tim.indukTimId` (hierarki tim provinsi → kab/kota) tidak dibahas audit. Sumbu `FungsiTim` Menara adalah padanan yang lebih tepat; pemetaannya harus diputuskan sebelum sync | `kinara/prisma/schema.prisma:297-313` |
| 4 | Peran `WAKIL` Menara tidak punya wadah di Kinara (`AnggotaTim.isKetua` boolean). Proyeksi akan lossy | `kinara/prisma/schema.prisma:317-333` |
| 5 | Bukti untuk open question audit #2 (tim persistent vs per periode): impor KIPAPP memperlakukan `Tim` sebagai persistent dan **menimpa** `periodeId` ke periode terbaru. Opsi uniqueness `(menaraTimKerjaId, periodeId)` akan bertabrakan dengan data yang sudah ada | `kipapp-import-service.ts:203-224` |

### 17.3 Rekomendasi audit yang diadopsi

- **Multi-tim** — audit benar, v1 spec keliru. Jadi keputusan #2.
- **Aturan lintas satker dibedakan per jenis** — jadi keputusan #10.
- **Tim tidak masuk payload pegawai** — audit §8.1 dan spec sudah sepakat sejak v1;
  tidak ada perubahan.
- **Keanggotaan berperiode append-only** — dipertahankan, dan alasannya diperkuat:
  inilah yang membuat outbox bisa dibangun belakangan tanpa backfill.

### 17.4 Rekomendasi audit yang ditolak atau ditunda

| Rekomendasi audit | Sikap | Alasan |
|---|---|---|
| Outbox tim + endpoint `/api/sync/v1/tim-kerja/*` + scope `tim-kerja:read` | Ditunda | Integrasi ditunda; §18.3 menjelaskan kaitnya |
| `TimKerjaProjection`, `TimKinerja`, `WorkAssignment`, `WorkLock` | Di luar lingkup | Seluruhnya sisi Kinara |
| Hapus efek samping "ketua → role global `ATASAN`", pakai `leadTimIds` per tim | Di luar lingkup, tetap dicatat | Sisi Kinara. Temuan High yang sah dan berdiri sendiri tanpa integrasi Menara |
| `Kinara.ATASAN` = proyeksi ketua Menara | Ditunda | Bergantung pada integrasi yang ditunda |
| Uniqueness `(menaraTimKerjaId, periodeId)` | Ditunda | Bertabrakan dengan perilaku KIPAPP yang sudah berjalan (§17.2 temuan 5) |
| "Menara satu-satunya writer membership organisasi" sebagai acceptance criteria | Ditolak untuk saat ini | KIPAPP berada di atas Menara dan aksesnya terbatas provinsi (§17.1) |

---

## 18. Kait untuk modul lanjutan

Tiga modul berikut **tidak** dikerjakan di rilis ini. Yang dikerjakan sekarang hanya
kaitnya, karena semuanya menyentuh schema dan mahal ditambahkan setelah data tim
diketik manual untuk seluruh satker.

### 18.1 Pengajuan riwayat tim oleh pegawai (spec kedua)

Kebutuhan: riwayat tim sebelum sistem ini dipakai tidak ada yang memasukkan. Pegawai
mengajukan sendiri riwayat timnya beserta periode, admin memverifikasi.

Keputusan yang sudah diambil dan mengikat spec kedua:

- Pengajuan **wajib menunjuk `TimKerja` terdaftar**. Kalau tim historisnya belum ada,
  admin membuat timnya lebih dulu. Riwayat teks bebas ditolak karena tidak bisa
  dirollup lewat sumbu fungsi tim.
- Persetujuan admin menulis baris `keanggotaan_tim` biasa dengan
  `sumber = PENGAJUAN`, melewati validasi periode yang sama dengan §5.3.
- Karena riwayat lama selalu tertutup (`tglSelesai` terisi), baris hasil pengajuan
  tidak menyentuh partial index baris aktif; yang wajib dijaga use case adalah aturan
  tumpang tindih di §4.2.

Kait yang disiapkan sekarang: kolom `keanggotaan_tim.sumber`. Tidak ada migrasi lain
yang dibutuhkan modul ini di tabel yang sudah ada.

### 18.2 Rekonsiliasi KIPAPP

Scraping manual oleh admin, terbatas satker provinsi. Hasilnya memetakan tim Menara
ke `timkerjaid` KIPAPP.

Kait yang disiapkan sekarang: kolom `tim_kerja.kode_eksternal` beserta partial unique
index-nya. Kolom ini tidak diekspos di form maupun API rilis pertama.

### 18.3 Sync tim ke Kinara

Kalau integrasi jadi dikerjakan, bentuknya mengikuti audit §8: resource sync
terpisah dari pegawai, cursor sendiri, scope API key sendiri — **bukan** menyisipkan
tim ke `PegawaiSyncPayload`.

Kait yang disiapkan sekarang bukan kolom, melainkan sifat tabel: `keanggotaan_tim`
append-only, tanpa hard delete, id tidak pernah dipakai ulang, dan setiap perubahan
peran maupun perpindahan selalu berupa baris baru. Artinya tabel ini **sudah**
berbentuk log kejadian berperiode, sehingga outbox dan event `MEMBERSHIP_STARTED`,
`MEMBERSHIP_ENDED`, `MEMBERSHIP_ROLE_CHANGED`, dan `TEAM_LEAD_CHANGED` bisa
diturunkan darinya tanpa backfill mahal. Yang harus dijaga selama rilis pertama:
jangan pernah menambahkan `deletedAt` ke `keanggotaan_tim`, dan jangan pernah
meng-`update` `tglMulai` baris yang sudah ada.
