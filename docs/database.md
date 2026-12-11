# Basis data Menara

## Overview

PostgreSQL17 di Compose, PostgreSQL16 di CI; Prisma7.8.0 dengan adapter-pg7.8.0. Schema otoritatif `prisma/schema.prisma`, config `prisma.config.ts`, client generated `src/generated/prisma`. Terdapat 39 model Prisma dan 39 direktori migration saat standardisasi; hitungan bukan janji tetap. Dokumen ini menggabungkan konsep domain lama dengan schema aktif; artefak lama diarsipkan, termasuk istilah historis skp_tahunan/existing/kepalaSatker yang tidak lagi aktif.

## Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ UserRole : memiliki
  Pegawai o|--o| User : akun
  UnitKerja ||--o{ Pegawai : alamat
  UnitKerja o|--o{ UnitKerja : parent
  Jabatan ||--o{ JabatanAlias : ejaan
  Jabatan ||--o{ FormasiJabatan : kanonis
  UnitKerja ||--o{ FormasiJabatan : kursi
  FormasiJabatan ||--o{ KebutuhanPegawai : tahunan
  KebutuhanPegawai ||--o{ KebutuhanPegawaiDetail : jenjang
  FormasiJabatan ||--o{ PenugasanJabatan : pengisian
  Pegawai ||--o{ PenugasanJabatan : pengisi
  Pegawai ||--o| ProfilPengembangan : input_skor
  Pegawai ||--o{ PenetapanPak : anchor
  Pegawai ||--o{ AkBulanan : ak
  Pegawai ||--o{ UsulanKenaikanPangkat : usulan
  Pegawai ||--o{ Tiket : pemilik
  UnitKerja ||--o{ Tiket : satker
  Tiket ||--o{ TiketEntri : utas
  Tiket ||--o{ TiketBacaan : bacaan
  Tiket |o--o{ Tiket : asal
  UnitKerja ||--o{ PetugasLayanan : satker
  Pegawai ||--o{ PetugasLayanan : petugas
  Pegawai o|--o{ KinaraTimKeanggotaan : salinan_baca
  UnitKerja o|--o{ KinaraTimKeanggotaan : salinan_baca
```

ERD meringkas relasi utama; semua FK, onDelete dan nullability tetap dibaca di schema, bukan diasumsikan dari gambar.

## Tables

### `users` — `User`

Akun login, activeRole, legacyRole, tautan pegawai, status aktif dan soft delete.

PK/unique field: `id         String    @id @default(uuid())`; `email      String    @unique(where: { deletedAt: null })`; `pegawaiId  String?   @unique(where: { deletedAt: null }) @map("pegawai_id")`.


### `user_roles` — `UserRole`

Role yang dimiliki akun; pasangan user/role unik, terpisah dari activeRole.

PK/unique field: `id        String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([userId, role])`.

### `unit_kerja` — `UnitKerja`

Pohon enam satker, wilayah, jabatan resmi kepala dan penetapan kepalaId.

PK/unique field: `id              String       @id @default(uuid())`; `kodeBps         String?      @unique(where: { deletedAt: null }) @map("kode_bps")`.

Constraint/index eksplisit: `@@unique([code], where: { deletedAt: null })`; `@@unique([kodeOrg, wilayah], where: { deletedAt: null }, map: "unit_kerja_kode_org_wilayah_aktif_key")`; `@@index([jabatanKepalaId])`.

### `golongan` — `Golongan`

Referensi golongan PNS/PPPK; ambang AK PNS opsional untuk PPPK.

PK/unique field: `id            String        @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([jenis, kode])`.

### `jabatan` — `Jabatan`

Katalog jabatan kanonis, rumpun, jenis, jenjang, pimpinanUnit, digantikanOleh.

PK/unique field: `id               String       @id @default(uuid())`; `nama             String       @unique`.

Constraint/index eksplisit: `@@index([jenisJabatan])`; `@@index([rumpun])`; `@@index([digantikanOlehId])`.

### `jabatan_alias` — `JabatanAlias`

Ejaan alternatif ternormalisasi bagi satu jabatan; berbeda dari pergantian nomenklatur.

PK/unique field: `id        String   @id @default(uuid())`; `alias     String   @unique`.

Constraint/index eksplisit: `@@index([jabatanId])`.

### `jenjang_jabatan` — `JenjangJabatan`

Kategori keterampilan/keahlian dan koefisien tahunan bersama ABK/PAK.

PK/unique field: `id               String          @id @default(uuid())`; `nama             String          @unique // "Ahli Madya", "Terampil"`.


### `predikat_skp` — `PredikatSkp`

Nilai/pengali predikat kinerja.

PK/unique field: `id        String   @id @default(uuid())`; `nama      String   @unique // "Sangat Baik" … "Sangat Kurang"`.


### `ak_fungsional` — `AkFungsional`

Tabel lookup ambang/AK per kombinasi kategori, jenjang, golongan.

PK/unique field: `id             String   @id @default(uuid())`; `gabungan       String   @unique // "Pemula II/a"`.


### `parameter_poin` — `ParameterPoin`

Kriteria/rentang/bobot skor MUTASI/TBIB; status regulasi tidak diatur.

PK/unique field: `id        String    @id @default(uuid())`.


### `pegawai` — `Pegawai`

Master identitas, kontak, unit satker, atasan, jabatan, golongan, pendidikan dan TMT. kinaraUserId/jabatanId nullable; PII sensitif.

PK/unique field: `id                 String             @id @default(uuid())`; `kinaraUserId       String?            @unique(where: { deletedAt: null }) @map("kinara_user_id")`; `nip                String             @unique(where: { deletedAt: null })`; `nipBps             String?            @unique(where: { deletedAt: null }) @map("nip_bps")`; `email              String             @unique(where: { deletedAt: null })`; `username           String?            @unique(where: { deletedAt: null })`.

Constraint/index eksplisit: `@@index([unitKerjaId])`; `@@index([status])`; `@@index([jenisJabatan])`; `@@index([jabatanId])`.

### `profil_pengembangan` — `ProfilPengembangan`

Input keluarga, pengalaman, peran dan status tugas belajar untuk skor; 1:1 pegawai.

PK/unique field: `id                 String   @id @default(uuid())`; `pegawaiId          String   @unique @map("pegawai_id")`.


### `riwayat_jabatan` — `RiwayatJabatan`

Riwayat jabatan/unit/golongan per rentang tanggal; tanpa deletedAt.

PK/unique field: `id          String    @id @default(uuid())`.


### `dokumen_kepegawaian` — `DokumenKepegawaian`

Metadata berkas pegawai: jenis, fileUrl, ukuran/MIME, uploader; soft delete.

PK/unique field: `id           String       @id @default(uuid())`.


### `formasi_jabatan` — `FormasiJabatan`

Kursi ABK per satker dan jabatanId wajib. Nama/jenis/jenjang dari relasi jabatan.

PK/unique field: `id        String    @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([satkerId, jabatanId], where: { deletedAt: null }, map: "formasi_jabatan_aktif_satker_jabatan_key")`; `@@index([satkerId])`; `@@index([jabatanId])`.

### `kebutuhan_pegawai` — `KebutuhanPegawai`

Kebutuhan tahunan per kursi; unique formasi/tahun. existing manual sudah dihapus.

PK/unique field: `id               String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([formasiJabatanId, tahun])`.

### `kebutuhan_pegawai_detail` — `KebutuhanPegawaiDetail`

Detail jumlah per jenjang kebutuhan; tidak melebihi kebutuhan induk.

PK/unique field: `id                 String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([kebutuhanPegawaiId, jenjangJabatanId])`.

### `penugasan_jabatan` — `PenugasanJabatan`

Pengisian kursi oleh pegawai berperiode, status DEFINITIF/PENUGASAN/PLT.

PK/unique field: `id               String          @id @default(uuid())`.

Constraint/index eksplisit: `@@index([pegawaiId])`; `@@index([formasiJabatanId])`.

### `rencana_penugasan` — `RencanaPenugasan`

Rencana multi-tahun promosi/mutasi/pensiun; terpisah realisasi dan periode penguncian.

PK/unique field: `id                   String       @id @default(uuid())`.

Constraint/index eksplisit: `@@index([tahun])`; `@@index([formasiJabatanId])`; `@@index([pegawaiId])`; `@@index([periodeId])`.

### `periode_perencanaan` — `PeriodePerencanaan`

Periode perencanaan berurutan/terkunci; berbeda dari tahun target.

PK/unique field: `id               String    @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([tahun, semester])`; `@@index([finalisasiPada])`.

### `penetapan_pak` — `PenetapanPak`

Anchor penetapan AK (konvensional/integrasi) per pegawai/golongan dan tanggal.

PK/unique field: `id                           String           @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([importBatchId, sourceSheet, sourceRow], map: "penetapan_pak_import_source_key")`; `@@index([pegawaiId])`; `@@index([pegawaiId, periodeAkhir])`; `@@index([jenjangJabatanId])`; `@@index([akFungsionalId])`; `@@index([importBatchId])`.

### `pak_import_batch` — `PakImportBatch`

Batch workbook SHA-256, status, laporan dimasking; idempotensi APPLIED.

PK/unique field: `id           String    @id @default(uuid())`; `fileSha256   String    @unique @map("file_sha256")`.

Constraint/index eksplisit: `@@index([status, createdAt])`.

### `ak_bulanan` — `AkBulanan`

AK per pegawai/tahun/bulan dan sumber; pengganti skp_tahunan.

PK/unique field: `id            String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([pegawaiId, tahun, bulan])`; `@@index([pegawaiId])`.

### `skenario_proyeksi` — `SkenarioProyeksi`

Skenario predikat/AK untuk simulasi; tidak menimpa anchor historis.

PK/unique field: `id               String        @id @default(uuid())`.

Constraint/index eksplisit: `@@index([pegawaiId])`.

### `detail_skenario_proyeksi` — `DetailSkenarioProyeksi`

Rincian per pegawai dari skenario.

PK/unique field: `id            String  @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([skenarioId, tahun, bulan])`.

### `periode_kenaikan_pangkat` — `PeriodeKenaikanPangkat`

Periode usulan kenaikan pangkat, batas dan status.

PK/unique field: `id             String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([tahun, tanggalEfektif])`; `@@index([tanggalEfektif])`.

### `usulan_kenaikan_pangkat` — `UsulanKenaikanPangkat`

Usulan pegawai per periode, golongan tujuan, status/dokumen/uji kompetensi.

PK/unique field: `id                            String              @id @default(uuid())`.

Constraint/index eksplisit: `@@index([pegawaiId])`; `@@index([statusUsulan])`.

### `usulan_status_history` — `UsulanStatusHistory`

Riwayat transisi status dan actor usulan.

PK/unique field: `id         String       @id @default(uuid())`.

Constraint/index eksplisit: `@@index([usulanId, occurredAt])`.

### `penilaian_mutasi` — `PenilaianMutasi`

Hasil total skor mutasi per pegawai/periode; rincian dihitung.

PK/unique field: `id              String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([pegawaiId, periode])`.

### `penilaian_tugas_belajar` — `PenilaianTugasBelajar`

Hasil total skor tugas belajar per pegawai/periode; rincian dihitung.

PK/unique field: `id            String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([pegawaiId, periode])`.

### `audit_log` — `AuditLog`

Aksi, entitas, actor dan metadata audit mutasi.

PK/unique field: `id         String      @id @default(uuid())`.

Constraint/index eksplisit: `@@index([entity, entityId])`.

### `pegawai_change_log` — `PegawaiChangeLog`

Outbox cursor monotonik dan snapshot state/tombstone pegawai.

PK/unique field: `id         BigInt       @id @default(autoincrement())`.

Constraint/index eksplisit: `@@index([pegawaiId])`.

### `api_clients` — `ApiClient`

Identitas konsumen, hash key, scope, revocation dan lastUsedAt; key mentah tidak disimpan.

PK/unique field: `id          String    @id @default(uuid())`; `name        String    @unique // mis. "suaraku", "kinara", "capaian-kinerja"`; `keyHash     String    @unique @map("key_hash") // SHA-256 hex dari API key`.

Constraint/index eksplisit: `@@index([revokedAt])`.

### `rekomendasi_kepala` — `RekomendasiKepala`

Rekomendasi pegawai per periode/pengusul; actor dan object scope dicek bersama.

PK/unique field: `id         String    @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([pegawaiId, periode, modul, pengusulId])`; `@@index([periode, modul])`.

### `tiket` — `Tiket`

Tiket layanan kepegawaian: laci `KONSULTASI` (R1) dan `PERMINTAAN` (R2, `jenis_permintaan` `PERUBAHAN_DATA`/`SALINAN_SK`/`PERMINTAAN_SK`/`SURAT_TUGAS`; `kategori_perubahan_data` hanya untuk perubahan data). `asal_tiket_id` menautkan permintaan ke konsultasi asal, FK RESTRICT ke `tiket` sendiri. Satker, jalur (`SATKER`/`PROVINSI`), dan snapshot `dikecualikan_pegawai_ids` (`text[]`) ditetapkan saat dibuat dan tidak pernah diubah. Stempel `menunggu_petugas_sejak`, `aktivitas_pemilik_terakhir`, `aktivitas_petugas_terakhir` menjadi dasar antrean dan pemberitahuan. Tanpa relasi ke `User`, tanpa `deletedAt`, tanpa kolom kode. Lihat [ADR 0016](adr/0016-layanan-tiket.md).

PK/unique field: `id                       String      @id @default(uuid())`.

Constraint/index eksplisit: `@@index([pemilikPegawaiId, status])`; `@@index([satkerId, jalur, status, menungguPetugasSejak])`; `@@index([asalTiketId])`; CHECK `tiket_ditutup_sesuai_status`: `(status::text IN ('TERBUKA','DIPROSES')) = (ditutup_pada IS NULL)` (migrasi `layanan_diproses_check`). CHECK R2 (migrasi `layanan_r2_permintaan`): `tiket_jenis_sesuai_laci` (jenis terisi tepat bila laci `PERMINTAAN`), `tiket_kategori_sesuai_jenis` (kategori terisi tepat bila `PERUBAHAN_DATA`), `tiket_status_sesuai_laci` (konsultasi hanya `TERBUKA`/`SELESAI`; permintaan `TERBUKA`/`DIPROSES`/`DIKABULKAN`/`DITOLAK`/`DITERUSKAN`/`DIBATALKAN`), `tiket_diteruskan_hanya_perubahan_data`, `tiket_asal_hanya_permintaan`.

Surat tugas: `surat_tugas` 1:1 dengan `tiket` (`onDelete: Restrict`) memuat isian pemohon serta `menimbang`/`mengingat` yang disalin saat dibuat. `surat_tugas_penerima` memuat orang yang ditugaskan, unik `(tiket_id, urutan)`, dengan salinan nama, NIP/SOBAT ID, golongan, dan jabatan; baris diganti utuh saat pemohon menyunting. Keunikan pegawai dan SOBAT ID per tiket ditegakkan use case. `unit_kerja.kota_penetapan` dipakai tempat penetapan surat. Sisi petugas ada di baris `surat_tugas` yang sama: `nomor`, `tanggal_surat`, `penandatangan_pegawai_id` (null = kepala satker tiket, FK `Restrict`), `penandatangan_sebutan` (`Plh.`/`Plt.`), `penandatangan_nama` dan `siap_ttd_pada`. `siap_ttd_pada` terisi berarti "Siap ditandatangani": saat dikunci baris pegawai di `surat_tugas_penerima` dibaca ulang dari `pegawai` dan nama penandatangan dibekukan; buka kunci mengosongkan keduanya (baris penerima tetap). Sunting, kunci, dan buka kunci masing-masing satu transaksi yang lebih dulu mengunci baris `tiket` (`status = 'DIPROSES'`), lalu menjaga `siap_ttd_pada` pada baris `surat_tugas`. Naskah DOCX tidak disimpan.

### `tiket_entri` — `TiketEntri`

Utas tiket, append-only: tanpa update, tanpa `deletedAt`. Jenis `PESAN` (isi teks, boleh `NULL` bila berlampiran) atau `PERUBAHAN_STATUS` (status lama/baru). Utas diurutkan `urutan` (`BIGSERIAL`), bukan `created_at` yang berpresisi milidetik dan bisa seri. Sequence dibagikan saat `INSERT`, bukan saat commit; urutan utas sama dengan urutan commit karena setiap penulisan entri terjadi di bawah kunci baris CAS tiket (`tulisPadaTiketTerbuka`). Penulis entri baru wajib melewati kunci yang sama.

PK/unique field: `id                String          @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([id, tiketId])` (target FK `tiket_lampiran`, R4); `@@index([tiketId, urutan])`; CHECK `tiket_entri_bentuk` (dilonggarkan migrasi `layanan_r4_lampiran`): `(jenis::text = 'PESAN' AND status_baru IS NULL) OR (jenis::text = 'PERUBAHAN_STATUS' AND status_baru IS NOT NULL)`. Syarat "teks atau lampiran" ditegakkan use case.

### `tiket_lampiran` — `TiketLampiran`

Lampiran pesan tiket (R4), append-only dan tanpa `deletedAt`. Isi berkas di kolom `isi` (`bytea`) pada tabel terpisah dari metadata ([ADR 0015](adr/0015-lampiran-tiket-bytea.md)); query daftar/detail memakai `SELECT_LAMPIRAN_META` dan hanya `ambilLampiran` yang memuat `isi`. `tiket_id` disimpan ganda (selain lewat entri) supaya pemeriksaan izin unduhan tidak perlu join; composite FK `(entri_id, tiket_id)` → `tiket_entri (id, tiket_id)` menjamin keduanya selalu sama. `nama_tampil` sudah dibersihkan (NFKC, tanpa path dan karakter kontrol, ≤ 120 karakter).

PK/unique field: `id         String   @id @default(uuid())`.

Constraint/index eksplisit: `@@unique([entriId, urutan])` (`urutan` = posisi unggah 0-based; `created_at` seri dalam satu transaksi), CHECK `tiket_lampiran_urutan`: `urutan BETWEEN 0 AND 2`; `@@index([tiketId])`; CHECK `tiket_lampiran_ukuran`: `ukuran BETWEEN 1 AND 5242880 AND octet_length(isi) = ukuran`; CHECK `tiket_lampiran_mime_type`: `mime_type IN ('application/pdf', 'image/jpeg', 'image/png', '<tipe DOCX>')` (kolom `mime_type` `VARCHAR(100)`; melebar dari 40 untuk DOCX, ADR 0015 amandemen 2026-12-10).

### `tiket_bacaan` — `TiketBacaan`

Waktu terakhir tiket dibaca per pegawai; dibandingkan dengan stempel aktivitas untuk angka lonceng. Ditulis lewat `POST .../dibaca` dan oleh penulis entri.

PK/unique field: `@@id([tiketId, pegawaiId])`.

Constraint/index eksplisit: `@@index([pegawaiId])`.

### Konsep lintas modul

Referensi numerik/regulasi berada pada tabel, bukan konstanta kode. Data tahunan long format: menambah tahun menambah baris, bukan kolom. Nama pegawai/jabatan workbook menjadi FK; jabatan asing menjadi blocker, bukan katalog baru otomatis.

Master pegawai menyimpan kolom sumber roster dan kolom milik Menara. kinaraUserId nullable menjaga Menara mandiri. Jabatan resmi pegawai dapat berbeda dari kursi formasinya; jangan menyamakan lewat teks. Golongan raw tetap membantu toleransi sumber; referensi jenis PNS/PPPK menjaga modul kenaikan pangkat menyaring PNS.

Sumber referensi historis: Proyeksi PAK.xlsx (Golongan, Jafung, Nilai SKP, AK_Fungsional); Database Pegawai…Revisi.xlsx (Keterangan Mutasi/TBIB); ABK Kepka182 per satker. Workbook analisis bukan pengganti roster resmi SIMPEG.

Unit kerja dan kursi ABK adalah sumbu terpisah. Data tim kerja tidak disimpan di Menara (tabel tim dihapus, ADR 0018); alamat organisasi hanya pegawai.unitKerjaId satker. Rencana memiliki periode perencanaan dan tahun target terpisah; finalisasi periode membekukan perubahan. Tersedia/pengisian aktual dan selisih dihitung, bukan existing manual.

Proyeksi PAK bulanan dihitung dari anchor + AK, tidak menyimpan tabel hasil proyeksi; AkBulanan menyimpan input AK aktual. Skor mutasi/TBIB berasal dari profil_pengembangan, masa kerja, parameter_poin; hasil total disimpan, rincian dihitung. Jabatan penugasan teks legacy tetap schema/sync fase1, form tidak menulisnya.

### `petugas_layanan` — `PetugasLayanan`

Penetapan pegawai sebagai petugas layanan tiket satker (ADR 0018, #76). Hanya penetapan yang berlaku hari ini (tanggal WITA) yang memberi hak baca tiket satkernya; `tanggal_selesai` eksklusif dan boleh kosong. Ditulis lewat `/api/v1/petugas-layanan` (ADMIN/SUPER_ADMIN), bukan lewat sinkronisasi. Tabel kosong setelah deploy: gerbang layanan tertutup sampai diisi ([operations](operations.md#langkah-setelah-deploy-mengisi-petugas-layanan)).

PK/unique field: `id String @id @default(uuid())`.

Constraint/index eksplisit: `@@index([satkerId])`; `@@index([pegawaiId])`; FK `satker_id` dan `pegawai_id` RESTRICT, `ditetapkan_oleh_id` SET NULL.

### `kinara_tim_keanggotaan` — `KinaraTimKeanggotaan`

Salinan baca keanggotaan tim dari Kinara (ADR 0018). Menara tidak membuat atau mengubah tim; baris ditulis **hanya** oleh `PrismaKinaraTimSyncStore` (layanan sinkronisasi) dan dijaga `tests/kinara-tim-penjaga.test.ts`. Dibaca oleh `PrismaRiwayatTimQuery` untuk riwayat tim di profil pegawai dan `/saya`. `pegawai_id` nullable (belum cocok lewat NIP/`menaraPegawaiId`); `nip` bisa `""` dan `tim_nama` bisa `""` pada baris dari changes yang belum dilengkapi; `dihapus_di_sumber` menandai keanggotaan atau tim yang dihapus di Kinara (tidak ditampilkan, tidak dibuang oleh changes); `putaran_sinkron` dipakai penyapu snapshot. Tidak ada kolom id tim KIPAPP, waktu status berubah, waktu sumber diubah, ataupun rentang periode: payload Kinara belum membawanya ([operations](operations.md#kesenjangan-kontrak-kinara)).

PK/unique field: `id String @id` (id keanggotaan di Kinara).

Constraint/index eksplisit: `@@index([pegawaiId])`; `@@index([nip])`; `@@index([kinaraPegawaiId])`; `@@index([unitKerjaId])`; FK `pegawai_id` dan `unit_kerja_id` SET NULL.

### `kinara_tim_sync_state` — `KinaraTimSyncState`

Satu baris keadaan sinkronisasi (id `tim-keanggotaan`): cursor dan jenisnya (`SNAPSHOT`/`CHANGES`, format Kinara berbeda), status, lease (`lease_expires_at`) dengan `fencing_token`, waktu dan pesan sukses/gagal terakhir, ringkasan. Pesan gagal tidak memuat payload atau kunci API.

PK/unique field: `id String @id`.

## Enums

Role aplikasi AppRole = SUPER_ADMIN, ADMIN, KEPALA, PEGAWAI; AdminRole/OrganizationRole adalah kompatibilitas terpisah dan tidak menjadi sumber izin modern. StatusPegawai = AKTIF/CUTI/PENSIUN/PINDAH/NON_AKTIF. JenisSatker = PROVINSI/KABUPATEN/KOTA. JenisGolongan membedakan PNS/PPPK. StatusPengisian = DEFINITIF/PENUGASAN/PLT. Tiket: LaciTiket = KONSULTASI/PERMINTAAN, StatusTiket = TERBUKA/DIPROSES/SELESAI/DIKABULKAN/DITOLAK/DITERUSKAN/DIBATALKAN (TERBUKA dan DIPROSES terbuka: `STATUS_AKTIF`), JenisPermintaan = PERUBAHAN_DATA/SALINAN_SK (R3 menambah NOMOR_SK), KategoriPerubahanData = PRESENSI/DATA_KEPEGAWAIAN, JalurTiket = SATKER/PROVINSI, JenisEntriTiket = PESAN/PERUBAHAN_STATUS; CHECK membandingkan enum lewat `::text` agar tidak bergantung pada nilai enum yang baru ditambah di transaksi yang sama. Enum PAK/usulan dan seluruh nilai tepat berada di schema.

## Indexing strategy

PK dan unique eksplisit berasal dari schema dan SQL; FK PostgreSQL tidak otomatis mendapat index. Gunakan @@index dan indeks migration sesuai filter/relasi. Partial unique aktif tidak bisa diasumsikan dari nullable composite Prisma.

SQL menjaga formasi aktif per satker/jabatan. CHECK tanggal akhir >= awal pada tabel berwaktu. Index outbox cursor menopang keyset changes. Tinjau SQL migration sebelum perubahan query/constraint.

## Migrations

Direktori kronologis di `prisma/migrations/`:

- `20260522024315_expand_domain_model`
- `20260529030000_add_employee_role_and_user_pegawai_link`
- `20260611155921_add_pegawai_changelog_and_api_clients`
- `20260629000001_add_ak_bulanan`
- `20260629000002_drop_skp_tahunan`
- `20260629000003_add_skenario_proyeksi`
- `20260629000004_add_periode_kenaikan_pangkat`
- `20260629000005_add_usulan_kenaikan_pangkat`
- `20260701000001_add_audit_log`
- `20260703000001_data_integrity_hardening`
- `20260704000001_add_multi_role_access`
- `20260714000001_add_pak_anchor_import_batch`
- `20260714000002_add_keterampilan_golongan`
- `20260714000003_backfill_pak_golongan`
- `20260714000004_align_imported_pak_golongan`
- `20260714000005_mask_pak_import_report_nip`
- `20260718000001_add_rekomendasi_kepala`
- `20260803000001_add_rencana_penugasan`
- `20260804000001_add_rencana_penugasan_realisasi`
- `20260808000000_api_client_management`
- `20260818000000_add_periode_perencanaan`
- `20260823000000_add_formasi_kepala_slot`
- `20260824000000_add_tim_kerja`
- `20260829000000_add_katalog_jabatan`
- `20260829010000_formasi_jabatan_id_wajib`
- `20260829020000_formasi_jabatan_lepas_nama`
- `20260829030000_jabatan_rumpun`
- `20260831113603_drop_kebutuhan_pegawai_existing`
- `20260902000000_jabatan_kepala_satker_flag`
- `20260902010000_drop_unit_kerja_formasi_kepala_slot`
- `20260902163527_tim_seragam_jabatan_penugasan`
- `20260920090000_golongan_jenis_pns_pppk`
- `20260920091000_jabatan_pimpinan_unit`
- `20260920092000_jabatan_digantikan_oleh`
- `20260920093000_pulihkan_penjaga_formasi_kebutuhan`
- `20260922090000_unit_kerja_wilayah_jabatan_kepala`
- `20260922092000_rekomendasi_kepala_per_pengusul`
- `20260922093000_jabatan_cabut_kepala_satker`
- `20260922094000_tim_kerja_jabatan_ketua`
- `20261009153103_layanan_r1_konsultasi`
- `20261021090000_layanan_r4_lampiran`
- `20261127010000_petugas_layanan`
- `20261128010000_unit_kerja_jabatan_kabag_umum`
- `20261128020000_hapus_modul_tim`
- `20261129010000_kinara_tim_salinan`
- `20261129020000_kinara_tim_changes`
- `20261205090000_layanan_status_diproses`
- `20261205090100_layanan_diproses_check`

```bash
bun run db:migrate
bun run db:generate
bunx prisma migrate deploy
```

migrate dev untuk membuat perubahan lokal; deploy menerapkan migration yang sudah direview. db:push hanya eksperimen lokal, tidak untuk produksi. Startup Docker menjalankan migrate deploy. Review SQL backfill, CHECK/partial index dan constraint NOT VALID; status validasi aktual dilihat DB operator, bukan diasumsikan dari file.

## Seeding

`bun run db:seed` mengisi referensi/bootstrap; produksi baru tidak menanam pegawai, formasi, atau kebutuhan ABK contoh. Pengisian pegawai dan ABK melalui UI preview/apply; kebutuhan nol yang diimpor dibedakan dari ABK belum diimpor. Produksi memerlukan `SEED_ADMIN_PASSWORD`; image hanya membawa bundel `seed.mjs`, bukan CLI impor pegawai lama atau data private. Data instalasi lama dipertahankan; pemetaan/conflict dipindahkan secara privat sebelum arsip sumber terakhir dipensiunkan. Backfill katalog tetap memerlukan peninjauan plan. Lihat [development](development.md) dan [operations](operations.md#peralihan-privat-sumber-abk).

## Data access rules

- Model deletedAt dibaca dengan filter deletedAt:null dan dihapus lunak. Riwayat tanpa deletedAt tidak otomatis boleh dihapus; akhir tanggal bukan delete.
- Actor, activeRole dan scope objek diverifikasi. [] scope KEPALA tidak pernah diubah menjadi tanpa batas.
- PegawaiChangeLog dan mutasi pegawai satu transaksi/advisory lock; consumer commit sebelum cursor dan mempertahankan tombstone.
- PAK anchor/audit/batch dan ABK formasi/kebutuhan/detail/penugasan satu transaksi; SHA-256 APPLIED idempoten. Preview/laporan masking NIP/PII.
- `kinara_tim_keanggotaan` dan `kinara_tim_sync_state` ditulis hanya oleh `PrismaKinaraTimSyncStore`; Menara tidak menulis tim. Penjaga: `tests/kinara-tim-penjaga.test.ts` (gagal bila ada penulisan lain di `src/`).
- kepalaId ditulis hanya TetapkanKepalaUnit, tervalidasi aktif/unit/jabatan resmi dan diaudit.
- Query Prisma/SQL parameterized, pilih field minimum bagi client/konsumen. Client import generated sesuai schema.
- Integrasi mutasi hanya DB localhost/127.0.0.1 bernama menara_<slug>_test (docs/testing.md); jangan DB development bersama/production.

## Migration notes

skp_tahunan diganti ak_bulanan; existing manual dihapus; katalog jabatan memindahkan nama/jenis/jenjang kursi ke relasi jabatan. kepalaSatker dicabut dan kepala unit memakai UnitKerja.jabatanKepalaId; pimpinanUnit menandai katalog. Migrasi `20261128020000_hapus_modul_tim` menghapus lima tabel modul tim (daftar di berkas migrasi) dan enum sumber keanggotaan tanpa memindahkan data; tidak dapat dibalik. Kolom teks `pegawai.jabatan_penugasan` tetap. Rencana perubahan roster/fondasi berikutnya belum seluruhnya diterapkan: [fondasi](fondasi-kepegawaian.md). ADR immutable menyimpan sejarah [ADR](adr/).
