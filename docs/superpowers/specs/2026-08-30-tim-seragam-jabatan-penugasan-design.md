# Tim Seragam + Jabatan Penugasan — Evolusi Modul Tim Kerja

- **Tanggal:** 2026-08-30
- **Status:** Accepted
- **Branch/base:** `feat/katalog-jabatan-kanonis` (working tree ABK UI **bukan** lingkup dokumen ini)
- **Lingkup:** Evolusi schema/domain/API/UI modul tim kerja. Fase 1 non-breaking terhadap Sync API
- **Menggantikan:** `docs/superpowers/specs/2026-08-29-tim-terpadu-amanat-design.md` (ditarik: model Amanat ditolak)
- **Merevisi:** PRIMARY/SECONDARY, enum `PeranTim`, dan `TimKerja.unitKerjaId` di spec `2026-08-24-tim-kerja-design.md` serta keputusan #2/#4 ADR `docs/decisions/2026-08-24-tim-kerja-sumbu-kedua.md`
- **Tidak menggantikan:** sumbu kedua itu sendiri (tim sebagai sumbu penempatan terpisah dari unit kerja / jabatan resmi)

Dokumen ini ditulis untuk dieksekusi tanpa konteks percakapan. Asal keputusan:
koreksi desain 2026-08-30 atas brainstorming OpenCode `ses_fba06c2f2ffeZoSVgW5EAmP6bD`.

---

## 1. Context

### 1.1 Masalah

Modul Tim Kerja (2026-08-24) sudah berdiri, tapi tiga kenyataan operasional
salah rumah:

1. **`Pegawai.jabatanPenugasan` adalah string bebas satu kolom per pegawai.**
   Isinya mencampur nama tim, peran dalam tim, dan mandat (PPK/Garda) — lihat
   §1.2. Form pegawai, impor roster, Sync API, dan panel rekonsiliasi ABK
   membaca kolom itu seolah satu atribut, padahal satu orang bisa ketua di
   beberapa tim sekaligus (`"Ketua Tim ISO, IPDS, PEKPPP"`).
2. **Keanggotaan memaksa `PRIMARY`/`SECONDARY`.** Pegawai nyata anggota
   beberapa tim tanpa penanda “utama”. Anomali `LUAR_SATKER` dan use case
   pindah-tim hanya hidup karena pemisahan itu. Enum `PeranTim` memuat `WAKIL`
   yang tidak dipakai di data.
3. **`TimKerja` terikat satu `unitKerjaId`.** Admin harus membuat “Tim Sosial”
   berulang untuk setiap satker. Yang diinginkan: definisi **sekali** (termasuk
   jabatan penugasan yang berlaku di tim itu), diterapkan ke satker sesuai
   cakupan jenis (`PROVINSI` / `KABUPATEN` / `KOTA`), anggota berbeda per
   satker. Tim UKK hanya relevan di provinsi — tidak boleh muncul di kab/kota.

Model Amanat (`JenisAmanat` + `AmanatPegawai`) yang sempat diusulkan **ditolak**.
PPK, Garda, Bendahara, Pengelola Aplikasi menempel sebagai **jabatan
penugasan pada suatu tim**, bukan entitas terpisah.

### 1.2 Data aktual `Pegawai.jabatanPenugasan` hari ini

Kolom ini **bukan katalog**. Hanya 8 dari 193 baris `prisma/seed-data/pegawai.json`
yang terisi; plus 2 nilai demo di `prisma/seed.ts`. Tidak ada baris “Anggota”
atau “Wakil” — anggota biasa tidak tercatat di kolom ini.

| Nama (roster) | Jabatan resmi | `jabatanPenugasan` teks | Satker (`kodeOrg`) |
|---|---|---|---|
| Yuni Satriyani | Statistisi Ahli Madya BPS Provinsi | Ketua Tim MR | 92000 Provinsi |
| Mat Bandri | Statistisi Ahli Madya BPS Provinsi | Ketua Tim Neraca | 92000 Provinsi |
| Risna Yuliani | Statistisi Ahli Muda BPS Provinsi | Ketua Tim Produksi | 92000 Provinsi |
| Annisa Yuli Pratiwi | Pranata Komputer Ahli Muda BPS Provinsi | Ketua Tim ISO, IPDS, PEKPPP | 92000 Provinsi |
| Dede Kurniyawan | Statistisi Ahli Muda BPS Provinsi | Ketua Tim Distribusi, PSS | 92000 Provinsi |
| Chairunnisa Julfadlina | Statistisi Ahli Muda BPS Provinsi | Ketua Tim Sosial | 92000 Provinsi |
| Zulfa Mufakkir Habibi | Statistisi Ahli Pertama BPS Provinsi | Garda | 92000 Provinsi |
| Erma Maslahatul Umami | Analis Pengelolaan Keuangan APBN Ahli Muda | PPK | 92100 Bagian Umum |
| (demo) Nadya Prameswari | Statistisi Ahli Muda | Ketua Tim Statistik Sosial | seed.ts |
| (demo) Rizki Fadilah | Pranata Komputer Ahli Pertama | Pengelola Aplikasi Internal | seed.ts |

Pola yang terlihat:

| Pola teks | Artinya di model baru | Bukan |
|---|---|---|
| `Ketua Tim Sosial` | keanggotaan: jabatan penugasan **Ketua** di definisi **Tim Sosial** | satu item katalog bernama “Ketua Tim Sosial” |
| `Ketua Tim ISO, IPDS, PEKPPP` | **tiga** keanggotaan Ketua (Tim ISO, Tim IPDS, Tim PEKPPP) | satu string yang tetap digabung |
| `Ketua Tim Distribusi, PSS` | dua keanggotaan Ketua | satu tim bernama “Distribusi, PSS” kecuali admin memang menggabungkan |
| `Garda` / `PPK` / `Pengelola Aplikasi Internal` | jabatan penugasan katalog, menempel pada tim wadah (mis. Tim Sekretariat / Tim IPDS) | Amanat di luar tim |
| *(kosong, 185/193)* | bukan ketua dan bukan mandat — anggota tim diisi lewat keanggotaan, bukan kolom ini | “tidak punya tim” |

**Seed katalog jabatan penugasan** (kode immutable; nama bisa diubah admin):

| kode | nama | Asal |
|---|---|---|
| `KETUA` | Ketua | pola “Ketua Tim …” |
| `ANGGOTA` | Anggota | tidak muncul di kolom teks; wajib ada karena keanggotaan biasa |
| `GARDA` | Garda | roster |
| `PPK` | PPK | roster |
| `PENGELOLA_APLIKASI` | Pengelola Aplikasi Internal | seed demo |
| `BENDAHARA_PENGELUARAN` | Bendahara Pengeluaran | contoh produk (belum ada di roster) |

Tidak ada `WAKIL`. Admin boleh menambah item katalog baru (mis. Koordinator
Lapangan) tanpa migrasi.

### 1.3 Hasil yang dituju

| Konsep | Rumah | Contoh |
|---|---|---|
| Jabatan resmi | `Jabatan` kanonis (+ teks `Pegawai.jabatan` legacy) | Statistisi Ahli Muda |
| Definisi tim | `TimKerja` org-wide + cakupan jenis satker | Tim Sosial (semua jenis); Tim UKK (Provinsi saja) |
| Slot di tim | `TimJabatanPenugasan` (multi-select saat create) | Tim Sosial: Ketua, Anggota; Tim Sekretariat: Ketua, Anggota, PPK, Bendahara |
| Isi per satker | `KeanggotaanTim` | Chairunnisa = Ketua Tim Sosial di Provinsi |

Kolom teks `Pegawai.jabatanPenugasan` di-freeze (keluar form tulis, tetap di
Sync fase 1). Drop kolom = fase 2 terpisah.

### 1.4 Di luar lingkup rilis ini

- Hapus kolom `Pegawai.jabatanPenugasan` dari schema dan Sync API (fase 2)
- Hak akses berbasis ketua / pemegang PPK (sumbu authorization baru)
- Impor massal keanggotaan dari Excel
- Rekonsiliasi KIPAPP / sync Kinara untuk tim
- Cherry-pick cakupan per-kabupaten (hanya `JenisSatker`, bukan daftar unit)
- Unique-slot Ketua/PPK di schema (`slotUnik` ditunda)
- Perubahan working tree ABK ringkasan UI

---

## 2. Glosarium

| Istilah | Arti dalam spec ini |
|---|---|
| **Definisi tim** | Satu baris `TimKerja` org-wide. Bukan instance per satker |
| **Cakupan** | `berlakuPadaJenisSatker`: subset `PROVINSI` / `KABUPATEN` / `KOTA`. Tim hanya tampil dan hanya bisa diisi di satker jenis itu |
| **Satker** | Baris `UnitKerja` dengan `jenisSatker` terisi (level satuan kerja BPS, bukan bidang di bawahnya) |
| **Jabatan penugasan** | Item katalog (`JabatanPenugasan`): Ketua, Anggota, Garda, PPK, … Menggantikan enum `PeranTim` |
| **Slot tim** | Relasi M2M: definisi tim memakai subset katalog (hasil multi-select). Keanggotaan hanya boleh memakai slot yang dipilih |
| **Keanggotaan** | Baris berperiode: pegawai X di satker Y memegang jabatan penugasan Z pada definisi tim T. Semua keanggotaan **setara** — tidak ada PRIMARY/SECONDARY |
| **Freeze kolom teks** | `Pegawai.jabatanPenugasan` tetap di DB + Sync, keluar dari form tulis, hanya display/legacy sampai fase 2 |

---

## 3. Keputusan yang sudah final

| # | Keputusan | Alasan |
|---|---|---|
| 1 | Tidak ada model Amanat | Ditolak produk; mandat menempel sebagai jabatan penugasan pada tim wadah |
| 2 | Hapus `JenisKeanggotaan` (`PRIMARY`/`SECONDARY`). Semua tim dan semua keanggotaan setara | Tidak ada “tim utama” |
| 3 | Hapus enum `PeranTim` termasuk `WAKIL`. Peran = FK katalog `JabatanPenugasan` | Data aktual tidak memakai Wakil; katalog tidak terbatas Ketua/Anggota |
| 4 | `TimKerja` **tidak** punya `unitKerjaId`. Satu definisi untuk seluruh organisasi | Admin membuat sekali |
| 5 | `TimKerja.berlakuPadaJenisSatker` wajib ≥1 nilai `JenisSatker` | UKK hanya Provinsi; Tim Sosial semua jenis |
| 6 | `KeanggotaanTim.unitKerjaId` = satker tempat slot diisi (`jenisSatker` not null, harus ∈ cakupan tim) | Anggota berbeda per satker |
| 7 | Create tim wajib multi-select ≥1 jabatan penugasan (`TimJabatanPenugasan`) | Admin mendefinisikan slot sebelum mengisi orang |
| 8 | Satu pegawai boleh aktif di banyak definisi tim | Annisa ketua di ISO + IPDS + PEKPPP |
| 9 | Satu pegawai tidak boleh dua keanggotaan **aktif** di **tim yang sama pada satker yang sama** | Satu slot per orang per tim per satker |
| 10 | `jabatanPenugasanId` keanggotaan harus termasuk slot tim itu | Tidak bisa jadi PPK di tim yang tidak memilih PPK |
| 11 | Lintas satker ditolak: `Pegawai.unitKerjaId` harus berada di subtree satker slot | Tidak ada SECONDARY sebagai jalan pintas |
| 12 | Write: `SUPER_ADMIN`/`ADMIN`. “Admin provinsi buat sekali” = ADMIN org (tidak ada role baru). `KEPALA` baca + scope | Konsisten `WRITE_ROLES` |
| 13 | `fungsiTimId` nullable; immutable setelah create (termasuk tetap null) | Tim kegiatan tidak mencemari katalog fungsi |
| 14 | `TimKerja.tglMulai` / `tglSelesai` opsional | Masa bakti definisi, terpisah dari keanggotaan |
| 15 | Anomali `LUAR_SATKER` dan use case pindah-tim **dihapus** | Tidak ada objek PRIMARY |
| 16 | Fase 1: freeze kolom teks + migrasi ke keanggotaan. Fase 2 (spec terpisah): drop kolom + Sync breaking | Kontrak konsumen |
| 17 | ADR + glossary PRIMARY/SECONDARY/`PeranTim` direvisi di PR implementasi yang sama | Dokumen tidak boleh bertentangan dengan schema |

### 3.1 Asumsi

- Masa aktif definisi tim opsional (null–null = tanpa batas).
- Working tree ABK tidak ikut PR ini.
- Banyak pemegang Ketua/PPK di satu satker **tidak** ditolak schema di rilis ini.

---

## 4. Model data

### 4.1 Prisma

```prisma
enum SumberKeanggotaan {
  MANUAL
  PENGAJUAN
  KIPAPP
}

/// Katalog jabatan penugasan. Bukan enum — admin menambah tanpa migrasi.
model JabatanPenugasan {
  id        String    @id @default(uuid())
  kode      String    // immutable setelah create; pola FungsiTim.kode
  nama      String
  deskripsi String?
  sortOrder Float     @default(65535) @map("sort_order")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  slotTim     TimJabatanPenugasan[]
  keanggotaan KeanggotaanTim[]

  @@unique([kode])
  @@map("jabatan_penugasan")
}

model TimKerja {
  id                       String        @id @default(uuid())
  fungsiTimId              String?       @map("fungsi_tim_id")
  nama                     String
  deskripsi                String?
  kodeEksternal            String?       @map("kode_eksternal")
  berlakuPadaJenisSatker   JenisSatker[] @map("berlaku_pada_jenis_satker")
  tglMulai                 DateTime?     @map("tgl_mulai") @db.Date
  tglSelesai               DateTime?     @map("tgl_selesai") @db.Date
  createdAt                DateTime      @default(now()) @map("created_at")
  updatedAt                DateTime      @updatedAt @map("updated_at")
  deletedAt                DateTime?     @map("deleted_at")

  fungsi      FungsiTim?              @relation(fields: [fungsiTimId], references: [id])
  slot        TimJabatanPenugasan[]
  keanggotaan KeanggotaanTim[]

  @@index([fungsiTimId])
  @@map("tim_kerja")
}

model TimJabatanPenugasan {
  timKerjaId          String @map("tim_kerja_id")
  jabatanPenugasanId  String @map("jabatan_penugasan_id")

  tim               TimKerja          @relation(fields: [timKerjaId], references: [id])
  jabatanPenugasan  JabatanPenugasan  @relation(fields: [jabatanPenugasanId], references: [id])

  @@id([timKerjaId, jabatanPenugasanId])
  @@map("tim_jabatan_penugasan")
}

model KeanggotaanTim {
  id                  String            @id @default(uuid())
  timKerjaId          String            @map("tim_kerja_id")
  unitKerjaId         String            @map("unit_kerja_id") // satker, jenisSatker NOT NULL
  pegawaiId           String            @map("pegawai_id")
  jabatanPenugasanId  String            @map("jabatan_penugasan_id")
  sumber              SumberKeanggotaan @default(MANUAL)
  tglMulai            DateTime          @map("tgl_mulai") @db.Date
  tglSelesai          DateTime?         @map("tgl_selesai") @db.Date
  keterangan          String?
  createdAt           DateTime          @default(now()) @map("created_at")
  updatedAt           DateTime          @updatedAt @map("updated_at")

  tim               TimKerja         @relation(fields: [timKerjaId], references: [id])
  unitKerja         UnitKerja        @relation(fields: [unitKerjaId], references: [id])
  pegawai           Pegawai          @relation(fields: [pegawaiId], references: [id])
  jabatanPenugasan  JabatanPenugasan @relation(fields: [jabatanPenugasanId], references: [id])

  @@index([pegawaiId])
  @@index([timKerjaId])
  @@index([unitKerjaId])
  @@map("keanggotaan_tim")
}
```

`enum PeranTim` dan `enum JenisKeanggotaan` **dihapus**.

`TimKerja.unitKerjaId` **dihapus** (relasi `UnitKerja.timKerja` ikut hilang;
relasi baru lewat `KeanggotaanTim`).

Partial unique index (raw SQL, idiom yang sama dengan keanggotaan sekarang):

```sql
CREATE UNIQUE INDEX keanggotaan_tim_aktif_per_pegawai_tim_satker
  ON keanggotaan_tim (tim_kerja_id, unit_kerja_id, pegawai_id)
  WHERE tgl_selesai IS NULL;
```

`KeanggotaanTim` tetap tanpa `deletedAt` (append-only praktis).

### 4.2 Kolom teks `Pegawai.jabatanPenugasan`

Tetap di schema fase 1. Tidak ada migrasi drop. Perilaku form/UI di §6.

---

## 5. Domain & use case

### 5.1 Katalog jabatan penugasan

Pola `FungsiTim`: `List` / `Create` / `Update` / soft-delete bila tidak dipakai
slot aktif. `kode` immutable. Composition: perluas `tim-kerja.ts` atau berkas
`jabatan-penugasan.ts` di composition root — **rekomendasi berkas terpisah**.

### 5.2 Definisi tim

| Use case | Perubahan |
|---|---|
| `CreateTimKerja` | Tanpa `unitKerjaId`. Wajib `berlakuPadaJenisSatker` ≥1. Wajib `jabatanPenugasanIds` ≥1. `fungsiTimId` opsional. Masa aktif opsional |
| `UpdateTimKerja` | Nama/deskripsi/masa aktif/cakupan. Slot boleh ditambah. **Tidak boleh** cabut slot yang masih punya keanggotaan aktif (409). `fungsiTimId` immutable |
| `DeleteTimKerja` | Soft-delete; tolak bila ada keanggotaan aktif |
| `ListTimKerja` | Filter opsional `jenisSatker` / satker: hanya definisi yang cakupannya memuat jenis satker itu |

### 5.3 Keanggotaan

| Use case | Perubahan |
|---|---|
| `TambahkanAnggotaTim` | Argumen: `pegawaiId`, `unitKerjaId` (satker), `jabatanPenugasanId`, tanggal. Hapus `jenis` dan `peran` enum. Validasi: satker `jenisSatker ∈ cakupan`; slot termasuk M2M; pegawai di subtree satker; unique aktif |
| `KeluarkanPegawaiDariTim` | Tetap tutup baris (`tglSelesai`) |
| `UbahJabatanPenugasanAnggota` | Ganti `UbahPeranAnggota`: tutup-buka baris, slot baru harus ∈ M2M tim |
| Pindah-tim | **Dihapus** |
| Anomali | Drop `LUAR_SATKER`. Sisa: `PEGAWAI_TIDAK_AKTIF`, `PEGAWAI_DIHAPUS` |

Entity `KeanggotaanTim`: hapus `peran`, `jenis`, getter `utama`. Tambah
`unitKerjaId`, `jabatanPenugasanId`.

Entity `TimKerja`: hapus `unitKerjaId`; `fungsiTimId: string | null`; tambah
cakupan + masa aktif.

Scope `KEPALA`: `resolveUnitScopeForSession()` memfilter **keanggotaan** dan
daftar satker yang terlihat. Definisi tim yang cakupannya tidak memuat jenis
satker mana pun di scope **tidak** ditampilkan (UKK tidak muncul bagi KEPALA
kabupaten). `[]` = empty state, bukan query tak terbatas.

---

## 6. HTTP & UI

### 6.1 Route V2

- CRUD katalog `/api/v1/jabatan-penugasan` (write `requireWrite`, read dashboard)
- `POST /api/v1/tim-kerja` body: `{ nama, fungsiTimId?, berlakuPadaJenisSatker, jabatanPenugasanIds, tglMulai?, tglSelesai?, deskripsi? }`
- `PATCH /api/v1/tim-kerja/:id` — tanpa `fungsiTimId`
- `POST /api/v1/tim-kerja/:id/anggota` — `{ pegawaiId, unitKerjaId, jabatanPenugasanId, tanggalEfektif, keterangan? }`
- Hapus endpoint pindah-tim bila ada
- Query list: `jenisSatker`, `unitKerjaId` (satker)

Zod `.strict()`, tanggal `YYYY-MM-DD` → UTC midnight (pola
`tim-kerja.validation.ts`).

### 6.2 UI

- Master katalog jabatan penugasan (halaman kecil, pola fungsi tim).
- Form buat tim: nama, fungsi (opsional), **multi-select cakupan jenis satker**,
  **multi-select jabatan penugasan** (wajib ≥1), masa aktif opsional.
- Daftar tim: satu baris per **definisi**. Filter satker hanya menampilkan tim
  yang cakupannya memuat jenis satker itu.
- Detail tim: tab/bagian per satker dalam cakupan; satker tanpa anggota =
  “belum diisi”, bukan error.
- Form anggota: pilih satker (hanya yang ∈ cakupan) + jabatan penugasan (hanya
  slot tim) + pegawai. Tanpa radio PRIMARY/SECONDARY. Tanpa Wakil.
- Form pegawai: kolom teks `jabatanPenugasan` **bukan input**. Tampilkan
  keanggotaan aktif terstruktur (tim + jabatan penugasan + satker). Teks legacy
  boleh disebut “data lama” sampai dikosongkan.

### 6.3 Sync API

Fase 1: field string `jabatanPenugasan` **tetap** di snapshot/changes. Tidak
menambah array keanggotaan ke payload.

Fase 2 (dokumen terpisah): drop field + major version.

---

## 7. Migrasi data

Urutan dalam satu rilis (skrip eksplisit, dry-run + laporan sebelum apply):

1. Seed katalog jabatan penugasan (§1.2).
2. Collapse `TimKerja` lama yang sejenis lintas satker (kunci: `fungsiTimId` +
   nama dinormalisasi) menjadi satu definisi. `berlakuPadaJenisSatker` diisi
   dari `jenisSatker` unik satker asal; bila tidak ketahuan → ketiga jenis
   (aman, terlalu luas lebih baik daripada terlalu sempit — admin bisa
   mengecilkan).
3. Slot default definisi hasil collapse: `KETUA` + `ANGGOTA`. Admin menambah
   PPK/Garda/dll lewat PATCH.
4. `KeanggotaanTim` lama: `unitKerjaId` ← `TimKerja.unitKerjaId` lama (naikkan
   ke satker bila baris unit adalah anak); `jabatanPenugasanId` ← map enum
   `KETUA`→Ketua, `ANGGOTA`/`WAKIL`→Anggota; drop `jenis`/`peran`.
5. Backfill dari kolom teks (§1.2):
   - `Ketua Tim X` / `Ketua Tim A, B, C` → keanggotaan Ketua di definisi yang
     namanya cocok (buat definisi bila belum ada, cakupan dari satker pegawai).
   - `Garda` / `PPK` / `Pengelola Aplikasi Internal` / `Bendahara Pengeluaran`
     → keanggotaan pada tim wadah yang sudah memilih slot itu; bila belum ada
     tim wadah → laporan unmatched (jangan auto-buat “Tim Artifisial”).
   - unmatched tetap di kolom teks.
6. Jangan null-kan kolom teks kecuali `--clear-mapped`.
7. Perbarui `prisma/seed.ts` + demo: jangan lagi menulis peran ketua hanya di
   kolom teks.

---

## 8. Dokumentasi yang wajib ikut di PR implementasi

- ADR baru atau amandemen `docs/decisions/2026-08-24-tim-kerja-sumbu-kedua.md`
  (PRIMARY/SECONDARY, `LUAR_SATKER`, `TimKerja` per unit).
- `docs/glossary.md` — hapus Keanggotaan Utama; tambah Definisi tim, Cakupan,
  Jabatan penugasan.
- `docs/data-model.md`.
- Banner di `2026-08-24-tim-kerja-design.md` dan stub di
  `2026-08-29-tim-terpadu-amanat-design.md`.

---

## 9. Urutan implementasi (untuk writing-plans)

1. Schema + migrasi SQL (katalog, M2M, drop `unitKerjaId`/`peran`/`jenis`/enum,
   array cakupan, `fungsiTimId` nullable, masa aktif, `KeanggotaanTim.unitKerjaId`
   + `jabatanPenugasanId`, partial unique baru) + `db:generate`.
2. Entity/port/use case katalog + definisi tim + test.
3. Use case keanggotaan (tanpa PRIMARY/peran enum) + test.
4. Zod + composition + Route V2.
5. UI katalog, form tim (multi-select slot + cakupan), daftar/detail per satker,
   freeze form pegawai.
6. Skrip migrasi + seed.
7. Revisi ADR/glossary/data-model.
8. Verifikasi: test terarah, `pnpm type-check`, `pnpm lint`; contract sync
   memastikan field teks masih ada (fase 1).

---

## 10. Risiko

| Risiko | Mitigasi |
|---|---|
| Dirty working tree ABK | Jangan campur berkas ABK ke PR ini |
| Collapse tim sejenis salah gabung (nama beda ejaan) | Laporan calon merge di dry-run; admin konfirmasi |
| `Ketua Tim ISO, IPDS, PEKPPP` gagal di-parse | Split pada koma; unmatched masuk laporan |
| PPK/Garda tanpa tim wadah | Unmatched; admin pilih tim lalu PATCH slot |
| Konsumen Sync masih baca string | Fase 1 tidak mengubah payload |

---

## 11. Acceptance criteria

1. Admin membuat “Tim Sosial” sekali, cakupan ketiga jenis satker, slot Ketua+Anggota; setiap satker dalam cakupan bisa diisi anggota berbeda.
2. “Tim UKK” cakupan `[PROVINSI]` tidak tampil di daftar/filter kabupaten/kota dan menolak keanggotaan ke satker kab/kota (validasi).
3. Tidak ada route/UI/use case yang menerima PRIMARY/SECONDARY atau peran Wakil.
4. Create tim tanpa slot jabatan penugasan ditolak.
5. Satu pegawai boleh Ketua di ISO dan Ketua di IPDS sekaligus; tidak boleh dua baris aktif di Tim Sosial pada satker yang sama.
6. Form pegawai tidak mengedit kolom teks; Sync fase 1 masih mengirim field tersebut.
7. Skrip migrasi memetakan 6 pola “Ketua Tim …” dan 2 mandat roster; unmatched tercatat.
8. ADR + glossary selaras. Test domain/route relevan hijau; type-check & lint bersih pada berkas yang disentuh.
