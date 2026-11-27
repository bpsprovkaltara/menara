# Plan v4: Kanal Konsultasi dan Permintaan Layanan Kepegawaian
> **Catatan 2026-11-27 (#77, #80):** modul tim kerja Menara sudah dihapus (ADR 0018). Petugas layanan sekarang daftar `petugas_layanan` yang ditetapkan ADMIN per satker, bukan anggota Tim SDM atau pemangku ketua tim organik. Penyebutan Tim SDM, tim organik, dan keanggotaan tim di bawah adalah catatan keputusan lama dan tidak lagi menggambarkan sistem yang berjalan.

> **Catatan 2026-10-08:** refactor `requireScoped` sudah di-merge (#14), jadi prasyarat §0 butir 1–2 terpenuhi; tanda [KOTOR] pada berkas bisa sudah basi, verifikasi ulang dengan `git status`. Spec: `docs/modules/layanan-konsultasi-spec.md`.

- **Spec:** `docs/modules/layanan-konsultasi-spec.md` (v4). Penanda §, D*, KT*, dan nomor kriteria (#) merujuk ke spec itu.
- **Repo:** `/Users/fachri/Projects/01-active/menara`. Semua path relatif terhadap root repo.
- **Tanda berkas:**
  - **[BARU]**: diperiksa dengan `ls` pada 2026-10-06 dan belum ada.
  - **[UBAH]**: sudah ada dan bersih di working tree.
  - **[KOTOR]**: sedang diubah orang lain, belum di-commit.
- **⛔** = titik berhenti untuk keputusan atau tindakan manusia. AGENTS.md mewajibkan permintaan eksplisit untuk migrasi, seed, mutasi DB, dan perubahan kontrak.
- **Urutan di dalam tiap irisan** mengikuti AGENTS.md: domain/port → test use case → adapter + mapper → Zod → composition → Route V2 → UI. Setiap langkah ditulis test-first.

---

## 0. Prasyarat dan urutan terhadap pekerjaan lain

1. **Refactor `requireScoped` yang belum di-commit.** Refactor ini menyentuh sekitar 77 berkas, antara lain `src/shared/lib/authz.ts`, `src/app/api/v1/notifikasi/route.ts`, `tests/authz.test.ts`, dan banyak `page.tsx`.
   - Cabang modul ini dibuat dari `main` **setelah** refactor itu di-merge.
   - Ketergantungannya tidak keras. Modul ini memakai `requireSession()` dan `requirePageRole()`, yang sudah ada di HEAD (`git show HEAD:src/shared/lib/authz.ts`) dan tidak diubah oleh refactor tersebut.
   - Modul ini sengaja tidak memakai `requireScoped` (D7).
   - Modul ini tidak menyentuh `authz.ts` maupun `notifikasi/route.ts`.
2. HEAD lokal `fbd3e47` berada satu commit di depan `origin/main`. Pemilik yang memutuskan push.
3. Gunakan worktree baru, misalnya `git worktree add ../menara-layanan -b feature/layanan-r1 main`. Jangan checkout di tree yang kotor.
4. Berkas yang [KOTOR] dan perlu koordinasi dengan pemiliknya: `docs/layanan-kepegawaian.md`, `AGENTS.md`, `README.md`. Selain itu, semua berkas yang disentuh di bawah bersih per `git status --short` pada 2026-10-06.
5. KT1 dibatalkan (2026-10-13). Mekanisme gerbang (2026-10-18): R1 tidak di-merge sendirian. R1 dan R4 di-merge dan dirilis bersama beserta migrasinya, tanpa flag env, karena kategori kepegawaian Suaraku ditutup pada hari yang sama (kontrak §12). Tanpa migrasi, lonceng memanggil `/api/v1/layanan/pemberitahuan` di setiap pindah halaman dan gagal di server.

## 1. Irisan dan titik berhenti

| Irisan | Cabang | ⛔ sebelum mulai | ⛔ di tengah | ⛔ sebelum merge |
|---|---|---|---|---|
| R1 Konsultasi | `feature/layanan-r1` | – | Migrasi `layanan_r1_konsultasi` dijalankan pemilik | Prasyarat data §5; di-merge bersama R4 |
| R4 Lampiran | `feature/layanan-r4`, ditumpuk di atas R1 | Spec lampiran terpisah (ADR 0015 sudah memutuskan penyimpanan) | Migrasi lampiran | Gerbang produksi dibuka bersama rilis ini |
| R2 Perubahan data | `feature/layanan-r2` | Entri kontrak §11 (sudah ditulis 2026-10-13) di-merge | Migrasi `layanan_r2_permintaan` | – |
| R3 Nomor SK | `feature/layanan-r3` | Pengecekan tata naskah dinas (§5 spec) | Migrasi `layanan_r3_buku_nomor` | Seed buku 6500 dijalankan pemilik |

Urutan: R1 → R4 → R2 → R3. R4 ditumpuk di atas R1 dan keduanya di-merge bersama; irisan berikutnya dikerjakan setelah irisan sebelumnya di-merge.

**Prosedur migrasi** (berlaku untuk setiap irisan, memenuhi audit T2):

- (a) ⛔ Pemilik menjalankan `pnpm exec prisma migrate dev --create-only --name <nama>`.
- (b) Agent menempel SQL tambahan dari spec §7.1 ke `prisma/migrations/<ts>_<nama>/migration.sql`, lalu meninjau **sebelum** migrasi diterapkan. Daftar periksa:
  - hanya ada `CREATE` / `ALTER … ADD` (tabel lama tidak diubah kecuali relasi);
  - FK `ON DELETE RESTRICT`;
  - `text[]` untuk `dikecualikan_pegawai_ids`;
  - setiap CHECK memakai `::text`;
  - `ALTER TYPE … ADD VALUE` tidak dipakai sebagai nilai enum di migrasi yang sama;
  - tidak ada `DROP`.
- (c) ⛔ Pemilik memeriksa bahwa `DATABASE_URL` mengarah ke DB pengembangan lokal, lalu menjalankan `pnpm db:migrate`. Sesudahnya `pnpm exec prisma migrate dev --create-only --name cek_drift` harus melaporkan tidak ada perubahan. Bila ternyata membuat migrasi kosong atau berisi drift, hapus folder itu dan laporkan.
- (d) ⛔ Pemilik menjalankan `DATABASE_URL=postgresql://<user>:<pass>@localhost:5432/menara_test pnpm exec prisma migrate deploy`.
- (e) Agent menjalankan `pnpm db:generate` (codegen lokal, bukan mutasi DB).

CI (`.github/workflows/ci.yml`) menjalankan `prisma migrate deploy` ke `menara_test`, lalu `pnpm test`. Artinya test integrasi berjalan di CI.

---

## R1: Konsultasi

### R1.1 Domain murni

1. **Test dulu:** `tests/tiket-transisi.test.ts` **[BARU]**
   - Konsultasi `TERBUKA→SELESAI` oleh `PENJAWAB` lolos (`null`). Oleh `PEMILIK` menghasilkan `AKTOR`. Dengan `aktor: null` juga `AKTOR`.
   - `SELESAI→SELESAI` dan `SELESAI→TERBUKA` menghasilkan `TIKET_DITUTUP`. Ini diperiksa sebelum `TIDAK_TERDAFTAR`.
   - `TERBUKA→TERBUKA` menghasilkan `TIDAK_TERDAFTAR`.
   - `bolehMembalasTiket("TERBUKA") === true` dan `bolehMembalasTiket("SELESAI") === false`.
   - `transisiTersedia("KONSULTASI", null, "TERBUKA", "PENJAWAB")` menghasilkan `["SELESAI"]`. Untuk `"PEMILIK"` menghasilkan `[]`. Untuk status `"SELESAI"` menghasilkan `[]`.
   - Assert tipe: `periksaTransisiTiket` tidak menerima parameter `AppRole`. Gunakan `// @ts-expect-error` pada pemanggilan dengan properti `role`.
2. **Implementasi:** `src/core/services/tiket-transisi.ts` **[BARU]**

   ```ts
   export type LaciTiket = "KONSULTASI";                       // R2: | "PERMINTAAN"
   export type JenisPermintaan = never;                        // R2: "PERUBAHAN_DATA"; R3: | "NOMOR_SK"
   export type StatusTiket = "TERBUKA" | "SELESAI";            // R2: + DIKABULKAN DITOLAK DITERUSKAN DIBATALKAN
   export type AktorTiket = "PEMILIK" | "PENJAWAB";
   export type AlasanTransisiDitolak = "TIKET_DITUTUP" | "TIDAK_TERDAFTAR" | "AKTOR" | "CATATAN_WAJIB";
   export const STATUS_AKHIR: ReadonlySet<StatusTiket>;
   export const TRANSISI_TIKET: ReadonlyArray<{ laci: LaciTiket; jenis: JenisPermintaan | null; ke: StatusTiket; aktor: AktorTiket; catatanWajib: boolean }>;
   export function periksaTransisiTiket(i: { laci: LaciTiket; jenis: JenisPermintaan | null; dari: StatusTiket; ke: StatusTiket;
     aktor: AktorTiket | null; catatan?: string | null }): AlasanTransisiDitolak | null;   // urutan spec §9.1
   export function transisiTersedia(laci, jenis, status, aktor): StatusTiket[];
   export function bolehMembalasTiket(status: StatusTiket): boolean;
   ```

3. **Test dulu:** `tests/akses-tiket.test.ts` **[BARU]**
   - **Kesetaraan.** Bangun pembaca dari kombinasi `adminProvinsi` × `superAdmin` × `kepalaSatker` × `kepalaBagianUmum`, dan `pegawaiId` ∈ {pemilik, petugas satker tiket, ADMIN di snapshot, orang luar}. `petugasDiSatkerId` diambil dari gerbang konsisten. Bangun tiket dari kombinasi jalur SATKER/PROVINSI × satker provinsi/kab × snapshot kosong/berisi. Untuk setiap pasangan, `evaluasiKriteria(kriteriaAksesTiket(p), t)` harus sama dengan `{ terlihat: bolehMelihatTiket(...), dapatDijawab: bolehMenjawabTiket(...) }`.
   - **Kasus eksplisit:**
     - Kasubbag Umum kab adalah PENJAWAB untuk tiket SATKER satkernya.
     - Kasubbag Umum yang juga ADMIN provinsi tidak melihat tiket PROVINSI dari satkernya.
     - Kepala BPS Provinsi, Kepala BPS Kab, Kabag Umum, dan SUPER_ADMIN tertutup.
     - ADMIN provinsi dengan `petugasDiSatkerId = null` melihat tiket PROVINSI dari semua satker.
     - `kriteriaAksesTiket` dengan `pegawaiId: null` mengembalikan `null`.
   - `petugasDiSatker(p, gerbang)` mengembalikan `p.satkerId` hanya bila `p.pegawaiId ∈ gerbang.petugas`. Untuk gerbang tertutup hasilnya `null`.
4. **Implementasi:** `src/core/services/akses-tiket.ts` **[BARU]**: `PembacaTiketBerkapasitas`, `petugasDiSatker`, `KriteriaAksesTiket`, `kriteriaAksesTiket`, `evaluasiKriteria`. Rumusnya ada di spec §7.3, dan fungsi ini mengimpor tipe dari `./gerbang-layanan`.
5. `src/core/services/gerbang-layanan.ts` **[UBAH]**: tambahkan satu baris konstanta kode eksternal Bagian Umum (sejarah; sudah tidak dipakai) tepat di bawah `KODE_EKSTERNAL_SUBBAGIAN_UMUM`. Fungsi tidak diubah.
6. `src/core/services/audit-log.ts` **[UBAH]**: tambahkan `| "tiket"` ke `AuditEntityName`.

### R1.2 Port

1. `src/core/repositories/IPembacaTiketQuery.ts` **[BARU]**

   ```ts
   import type { PembacaTiket } from "@/core/services/gerbang-layanan";
   export interface PembacaTiketTermuat extends PembacaTiket { satkerId: string | null }
   export interface IPembacaTiketQuery {
     muatPembaca(userId: string): Promise<PembacaTiketTermuat>;              // penurunan spec §7.2; user tak ada ⇒ semua null/false
     muatKandidatPenjawab(petugasPegawaiIds: readonly string[]): Promise<PembacaTiket[]>;  // spec §7.2
   }
   ```

2. `src/core/repositories/ITiketStore.ts` **[BARU]**

   ```ts
   export interface TiketRow { id: string; laci: LaciTiket; judul: string; pemilikPegawaiId: string; satkerId: string;
     jalur: "SATKER" | "PROVINSI"; dikecualikanPegawaiIds: string[]; status: StatusTiket; menungguPetugasSejak: Date | null;
     aktivitasPemilikTerakhir: Date; aktivitasPetugasTerakhir: Date | null; ditutupPada: Date | null; createdAt: Date; updatedAt: Date }
   export interface EntriRow { id: string; jenis: "PESAN" | "PERUBAHAN_STATUS"; isi: string | null; statusLama: StatusTiket | null;
     statusBaru: StatusTiket | null; createdAt: Date; pengirim: { pegawaiId: string; nama: string } }
   export interface DaftarTiketItem extends Pick<TiketRow, "id" | "laci" | "judul" | "status" | "jalur" | "satkerId"
     | "pemilikPegawaiId" | "dikecualikanPegawaiIds" | "menungguPetugasSejak" | "createdAt" | "updatedAt"> { pemilikNama: string }
   export interface AuditTiket { actorUserId: string; action: "CREATE" | "STATUS"; before: object | null; after: object | null }
   export interface ITiketStore {
     cariTiket(id: string): Promise<TiketRow | null>;
     muatUtas(tiketId: string): Promise<EntriRow[]>;                         // ORDER BY createdAt, id
     daftarTiket(k: KriteriaAksesTiket, mode: "SAYA" | "ANTREAN",
       f: { kelompok: "TERBUKA" | "DITUTUP"; skip: number; take: number }): Promise<{ rows: DaftarTiketItem[]; total: number }>;
     buatTiket(i: { laci; judul; uraian; pemilikPegawaiId; dibuatOlehPegawaiId; satkerId; jalur; dikecualikanPegawaiIds: readonly string[];
       pada: Date; audit: AuditTiket }): Promise<{ id: string }>;          // tx: tiket + entri PESAN + bacaan pembuat + audit
     /** tx: CAS `WHERE id AND status = 'TERBUKA'` (set stempel/status) → 0 baris ⇒ null; lalu entri, bacaan penulis, audit opsional. */
     tulisPadaTiketTerbuka(i: { tiketId; penulisPegawaiId; entri: { jenis; isi: string | null; statusLama?; statusBaru? };
       set: { menungguPetugasSejak?: "now" | "coalesce-now" | null; aktivitasPemilikTerakhir?: "now"; aktivitasPetugasTerakhir?: "now";
              status?: StatusTiket; ditutupPada?: "now" }; pada: Date; audit?: AuditTiket }): Promise<{ entriId: string } | null>;
     tandaiDibaca(tiketId: string, pegawaiId: string, pada: Date): Promise<void>;   // upsert
     hitungPemberitahuan(k: KriteriaAksesTiket): Promise<{ tanggapanUntukPemilik: number; menungguPenjawab: number }>;
   }
   ```

   Urutan daftar:
   - `ANTREAN`: `menungguPetugasSejak ASC NULLS LAST, createdAt ASC`.
   - `SAYA`: `updatedAt DESC`.

   Filter `kelompok`:
   - `TERBUKA` berarti `status = TERBUKA`.
   - `DITUTUP` berarti status selain itu.

### R1.3 Adapter dan mapper (test dulu, dengan mock Prisma mengikuti `tests/nilai-gerbang-layanan.test.ts`)

1. **Test:** `tests/pembaca-tiket-query.test.ts` **[BARU]**
   - Argumen `select` di setiap `vi.fn()` tidak memuat `password`, `nip`, atau `email`, dan tidak memakai `include`.
   - User nonaktif atau terhapus menghasilkan `pegawaiId: null` dan semua flag `false`.
   - `superAdmin` bernilai `true` bila ada `UserRole` SUPER_ADMIN, walaupun `activeRole = ADMIN`.
   - `adminProvinsi` bernilai `false` untuk ADMIN yang pegawainya di satker KABUPATEN, dan `true` untuk ADMIN di satker PROVINSI.
   - `kepalaSatker` bernilai `true` lewat `kepalaId` saja, dan juga lewat `jabatanKepalaId` saja.
   - `kepalaBagianUmum` bernilai `true` bila jabatan sama dengan `jabatanKetuaId` tim `92100` dan satker PROVINSI. Untuk satker KABUPATEN dengan jabatan yang sama, hasilnya `false`.
   - `muatKandidatPenjawab` memaksa `adminProvinsi: true` untuk pemilik `UserRole` ADMIN provinsi yang `activeRole`-nya PEGAWAI.
   - Pegawai CUTI tetap punya `pegawaiId` (status tidak difilter).
2. **Test:** `tests/tiket-store-mapping.test.ts` **[BARU]**
   - `petakanWhereAkses` untuk enam kriteria berikut menghasilkan objek `where` yang persis sama dengan spec §7.3:
     - hanya pemilik;
     - tertutup (`null`);
     - petugas satker;
     - ADMIN provinsi dengan `petugasDiSatkerId = null` (tidak ada kunci `satkerId` di cabang PROVINSI);
     - ADMIN provinsi yang juga petugas provinsi;
     - kriteria tanpa cabang (`null`).
   - `buatTiket` memanggil `tiket.create`, `tiketEntri.create`, `tiketBacaan.upsert`, dan `auditLog.create` di dalam callback `$transaction`. Audit `after` sama persis dengan `{ laci: "KONSULTASI", jenisPermintaan: null }`, dan `catatan` null.
   - `tulisPadaTiketTerbuka` dengan `updateMany.count === 0` mengembalikan `null` tanpa `tiketEntri.create` atau `auditLog.create`. Bila count 1, urutan pemanggilannya `updateMany` → `tiketEntri.create` → `tiketBacaan.upsert` → `auditLog.create`.
   - `hitungPemberitahuan` memanggil `$queryRaw` dengan `Prisma.Sql`. Assert: `values` memuat `pegawaiId`, `strings` memuat `IS DISTINCT FROM`, dan bila `petugasDiSatkerId` null tidak ada `satker_id = NULL`.
   - `daftarTiket` memilih `pemilik: { select: { namaLengkap: true } }` saja.
3. **Implementasi:**
   - `src/infrastructure/database/repositories/PrismaPembacaTiketQuery.ts` **[BARU]**
   - `src/infrastructure/database/repositories/PrismaTiketStore.ts` **[BARU]** (berisi `export function petakanWhereAkses`). Audit memakai `recordAuditLog(tx, { entity: "tiket", ... })` dari `src/core/services/audit-log.ts`.

### R1.4 Skema dan migrasi

- `prisma/schema.prisma` **[UBAH]**: tambahkan model dan enum R1 serta relasi balik dari spec §7.1. Jangan ada relasi ke `User`.
- Jalankan ⛔ prosedur migrasi §1 dengan `<nama>` = `layanan_r1_konsultasi` dan SQL tambahan R1.

### R1.5 Test integrasi (`menara_test`)

1. `tests/helpers/menara-test-db.ts` **[BARU]**: `export function safeTestDatabaseUrl(): string | null`, disalin dari `tests/periode-finalisasi-race.test.ts:21-28`. Berkas lama tidak diubah. Direktori `tests/helpers/` dibuat baru.
2. `tests/layanan.integration.test.ts` **[BARU]**: `describe.runIf(safeTestDatabaseUrl())`. Data sintetis berupa satker provinsi, satker kab, dan pegawai bernama `uji-<uuid>`. Tim SDM dan Subbagian Umum dibuat dengan `kodeEksternal` berimbuhan uji supaya tidak bentrok. Isi test:
   - **Kesetaraan akses DB.** Seed tiket matriks (jalur × satker × snapshot) dan pembaca, termasuk ADMIN provinsi dengan `petugasDiSatkerId = null`. Untuk setiap pembaca, himpunan id dari `daftarTiket(k, "SAYA" | "ANTREAN", { kelompok: "TERBUKA", skip: 0, take: 100 })` harus sama dengan penyaringan baris seed menurut `bolehMelihatTiket`/`bolehMenjawabTiket` dengan gerbang dari `PrismaGerbangLayananQuery`. Untuk ANTREAN, tiket milik sendiri dibuang. `hitungPemberitahuan` sama dengan perhitungan manual rumus spec §12.
   - **Balas ∥ tutup.** Jalankan `Promise.all([tulis PESAN, tulis status SELESAI])` 20 kali. Assert tidak pernah ada entri `PESAN` dengan `createdAt` setelah entri `PERUBAHAN_STATUS` ke `SELESAI`, dan tepat satu entri status akhir.
   - **Tutup ∥ tutup.** Satu sukses dan satu `null`.
   - **Teardown:** hapus baris uji.
3. Jalankan ⛔: `DATABASE_URL=postgresql://<user>:<pass>@localhost:5432/menara_test pnpm vitest run tests/layanan.integration.test.ts`. Tanpa URL yang sah, suite ini ter-skip, dan harus dilaporkan sebagai skip.

### R1.6 Use case (test dulu)

Fake port ada di `tests/helpers/layanan-fakes.ts` **[BARU]**: `buatFakeTiketStore()` (in-memory; `daftarTiket` memakai `evaluasiKriteria`), `buatFakePembacaQuery(map)`, `buatFakeGerbangQuery(map)`. Semua use case berada di `src/core/use-cases/layanan/` (direktori **[UBAH]**). Konstruktor menerima port dan `jam: () => Date = () => new Date()`. Input aktor hanya `{ userId }`. Semua use case mengembalikan `Promise<Result<T, DomainError>>`.

| Berkas [BARU] | Test [BARU] | Perilaku yang di-assert |
|---|---|---|
| `muat-tiket-berizin.ts` (`muatTiketBerizin`, `muatPembacaBerkapasitas`) | dicakup `get-tiket.test.ts` dan `layanan-idor.test.ts` | Tiket tidak ada, `bolehMelihatTiket` false, atau pembaca tanpa pegawai yang bukan pemilik: `NotFoundError("Tiket tidak ditemukan")` dengan pesan seragam. Bila `muatKonteks` null, gerbang dianggap tertutup. Mengembalikan `{ tiket, pembaca, gerbang, peranSaya }` |
| `KapasitasLayanan.ts` | `tests/kapasitas-layanan.test.ts` | Mengembalikan `{ punyaPegawai, gerbang: GerbangAntrean \| null, alasanTertutup, bolehAntrean }`. `bolehAntrean = !tertutup && (adminProvinsi \|\| petugasDiSatkerId !== null)`. Satker `jenisSatker` null menghasilkan `alasanTertutup = "SATKER_TIDAK_TERDATA"` |
| `BuatTiket.ts` | `tests/buat-tiket.test.ts` | Urutan spec §8.3. Tanpa pegawai: `AuthorizationError`. Gerbang tertutup: `ConflictError({ alasan })` **dan store tidak dipanggil**. Pegawai CUTI lolos. Petugas yang membuat tiket mendapat jalur PROVINSI dengan snapshot berisi petugas. Tidak ada penjawab (hanya Kabag Umum di Tim SDM, atau tanpa ADMIN provinsi di luar Tim SDM): `LAYANAN_BELUM_DAPAT_MENJAWAB`. Kandidat ADMIN yang berperan aktif PEGAWAI tetap dihitung. Stempel sesuai §7.4. Audit `after` sama persis dengan `{ laci, jenisPermintaan: null }` |
| `BalasTiket.ts` | `tests/balas-tiket.test.ts` | PEMBACA (ADMIN provinsi di jalur SATKER): `AuthorizationError` dengan alasan `AKTOR`. Status akhir: `ConflictError` `TIKET_DITUTUP`. Pemilik membalas: `menungguPetugasSejak: "coalesce-now"`, `aktivitasPemilikTerakhir: "now"`. Penjawab membalas: `menungguPetugasSejak: null`, `aktivitasPetugasTerakhir: "now"`. Store mengembalikan `null` → `TIKET_DITUTUP`. Pemilik tetap boleh membalas walaupun gerbang tertutup |
| `UbahStatusTiket.ts` | `tests/ubah-status-tiket.test.ts` | `aktor = PEMILIK` bila pemilik, `PENJAWAB` bila `bolehMenjawabTiket`, selain itu `null`. Pemetaan alasan ke error mengikuti spec §10.4. Entri `PERUBAHAN_STATUS` dengan `isi = catatan ?? null`. Audit `{ status }` sebelum dan sesudah, catatan null. Store `null` → `STATUS_SUDAH_BERUBAH` |
| `GetTiket.ts` | `tests/get-tiket.test.ts` | Mengembalikan `{ tiket, utas, peranSaya, bolehMembalas, transisi, gerbangKosong }`. Setiap entri utas memuat nama pengirim. `gerbangKosong = gerbang.petugas.length === 0` |
| `ListTiketSaya.ts` | `tests/list-tiket.test.ts` | `daftarTiket(k, "SAYA", ...)`. Tanpa pegawai: `{ rows: [], total: 0, punyaPegawai: false }`. Paginasi: `take = 20`, `skip = (page - 1) * 20` |
| `ListAntreanTiket.ts` | `tests/list-tiket.test.ts` | Tanpa kapasitas: `AuthorizationError`. Baris dilengkapi `peranSaya` dari `evaluasiKriteria`. Urutan diteruskan dari store |
| `TandaiTiketDibaca.ts` | `tests/tandai-tiket-dibaca.test.ts` | `muatTiketBerizin`, lalu `tandaiDibaca(tiketId, pembaca.pegawaiId, jam())`. Bila tidak berhak: `NotFoundError` dan store tidak menulis |
| `RingkasanPemberitahuanLayanan.ts` | `tests/pemberitahuan-layanan.test.ts` | Item dengan count 0 dibuang. Key dan href mengikuti spec §12. Label cocok dengan `/^\d+ tiket (Anda mendapat tanggapan\|menunggu tanggapan Anda)$/`. Tanpa pegawai: `{ items: [], total: 0 }`. Tipe `NotifikasiItem` diimpor dari `src/core/use-cases/dashboard/NotifikasiRingkasan.ts` |

`tests/layanan-idor.test.ts` **[BARU]** memakai satu set fixture:
- pemilik kab;
- Kasubbag Umum kab;
- Kepala BPS kab;
- Kepala BPS Provinsi;
- Kabag Umum;
- ADMIN provinsi non-Tim-SDM;
- anggota Tim SDM yang juga ADMIN;
- akun yang memiliki SUPER_ADMIN (dengan `activeRole` ADMIN);
- pegawai kab lain.

Untuk `GetTiket`, `BalasTiket`, `UbahStatusTiket`, dan `TandaiTiketDibaca`, assert setiap baris R1 matriks spec §8.1: 404, 403, atau sukses.

`tests/layanan-arsitektur.test.ts` **[BARU]** membaca teks `src/core/use-cases/layanan/*.ts` dan `src/infrastructure/database/repositories/PrismaTiketStore.ts`, lalu meng-assert:
- tidak ada `pegawai.(create|update|upsert|delete)`;
- tidak ada impor `pegawai-change-log`;
- tidak ada `tiket.update` atau `tiket.updateMany` yang objek `data`-nya memuat `jalur`, `dikecualikanPegawaiIds`, `satkerId`, `pemilikPegawaiId`, atau `dibuatOlehPegawaiId` (regex atas blok `data:`);
- tidak ada `tiketEntri.(update|delete)`.

### R1.7 Zod

1. **Test:** `tests/layanan-validation.test.ts` **[BARU]**
   - `buatTiketSchema` R1 menolak `laci: "PERMINTAAN"`.
   - `.strict()` menolak `pemilikPegawaiId`, `satkerId`, `jalur`, dan `status`.
   - Judul kurang dari 5 atau lebih dari 150 ditolak. Uraian lebih dari 5000 ditolak. Spasi saja ditolak. Teks berisi `\u0000` ditolak.
   - `ubahStatusTiketSchema` R1 hanya menerima `ke: "SELESAI"`.
2. **Implementasi:** `src/shared/validations/layanan.validation.ts` **[BARU]**: helper `tanpaNul`, `teks`, `judul`, `uraian`, `catatan`, `konsultasi`, serta `buatTiketSchema = konsultasi` (R1), `balasTiketSchema`, `ubahStatusTiketSchema` (R1: `ke: z.literal("SELESAI")`), dan tipe `z.infer` masing-masing.

### R1.8 Composition

`src/application/composition/layanan.ts` **[UBAH]**: pertahankan `resolveNilaiGerbangLayananUseCase`, lalu tambahkan:
- `resolveKapasitasLayananUseCase`
- `resolveBuatTiketUseCase`
- `resolveBalasTiketUseCase`
- `resolveUbahStatusTiketUseCase`
- `resolveGetTiketUseCase`
- `resolveListTiketSayaUseCase`
- `resolveListAntreanTiketUseCase`
- `resolveTandaiTiketDibacaUseCase`
- `resolveRingkasanPemberitahuanLayananUseCase`

Setiap resolver memasang `new PrismaTiketStore(prisma)`, `new PrismaPembacaTiketQuery(prisma)`, dan `new PrismaGerbangLayananQuery(prisma)`.

### R1.9 Route V2

Sebelum menulis route dan halaman, baca dokumentasi versi terpasang:
- `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`
- `node_modules/next/dist/docs/01-app/02-guides/prefetching.md`
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md`
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/not-found.md`
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/redirect.md`

1. **Test:** `tests/layanan-routes.test.ts` **[BARU]** dengan pola `vi.hoisted` dan `vi.mock` seperti `tests/unit-kerja-kepala-routes.test.ts`. Mock `@/shared/lib/authz` (`requireSession`) dan `@/application/composition/layanan`. Untuk setiap route R1:
   - mock melempar `AuthenticationError` → 401;
   - body bukan JSON atau ada field tambahan → 400 `VALIDATION_ERROR`;
   - `err(NotFoundError)` → 404, `AuthorizationError` → 403, `ConflictError` → 409 dengan `details.alasan`;
   - sukses → 201, 200, atau 204;
   - argumen `execute` hanya berisi `userId`, params, dan data Zod (tidak ada `role`);
   - assert statis bahwa berkas route tidak memuat `NextResponse`.
2. **Implementasi** (direktori `src/app/api/v1/layanan/` **[BARU]**):
   - `src/app/api/v1/layanan/tiket/route.ts`: `POST` → `BuatTiket` → `created({ id })`
   - `src/app/api/v1/layanan/tiket/[id]/balasan/route.ts`: `POST` → `created({ id })`
   - `src/app/api/v1/layanan/tiket/[id]/status/route.ts`: `POST` → `ok({ status })`
   - `src/app/api/v1/layanan/tiket/[id]/dibaca/route.ts`: `POST` → `noContent()`
   - `src/app/api/v1/layanan/pemberitahuan/route.ts`: `GET` → `ok(data)`

   Pola mengikuti spec §10.1. `ValidationError` diimpor dari `@/application/errors/ValidationError`. Helper respons berasal dari `@/interface-adapters/http/api-response`, `unwrap` dari `@/interface-adapters/http/unwrap`, dan `withErrorMapping` dari `@/interface-adapters/http/with-error-mapping`.

### R1.10 Presenter, halaman, navigasi, lonceng

1. **Test:** `tests/layanan-presenter.test.ts` **[BARU]**
   - `statusTiketLabel` dan `statusTiketVariant` (TERBUKA → "Terbuka"/`pending`, SELESAI → "Selesai"/`approved`). Variant termasuk `VariantKey` di `src/app/(dashboard)/kenaikan-pangkat/usulan/status-variants.ts`.
   - `labelMenunggu({ status, menungguPetugasSejak }, peranSaya)` menghasilkan "Menunggu petugas", "Menunggu Anda", atau "Ditutup".
   - `kodePendek("3f2a9c1e-...") === "#3f2a9c1e"`.
   - `fmtWaktuWita(new Date("2026-07-21T16:30:00Z"))` memuat "22".
   - `ALASAN_GERBANG_LABEL` memuat keempat alasan, termasuk `SATKER_TIDAK_TERDATA`.
   - `tabLayanan({ bolehAntrean: false })` menghasilkan satu tab, dan `tabLayanan({ bolehAntrean: true })` menghasilkan dua.
   - Teks SIPECUT. Teks "lampiran belum tersedia" (KT1) tidak dipakai: gerbang belum diaktifkan untuk pegawai sebelum R4.
2. **Implementasi:** `src/shared/constants/layanan.ts` **[BARU]**. Berkas ini tanpa impor Prisma; tipe diambil dari `@/core/services/tiket-transisi`.
3. **Halaman** (direktori `src/app/(dashboard)/layanan/` **[BARU]**):
   - `layout.tsx`
   - `loading.tsx` (`PageSkeleton variant="table"`)
   - `page.tsx`
   - `baru/page.tsx`
   - `baru/buat-tiket-form.tsx` (client)
   - `antrean/page.tsx`
   - `[id]/page.tsx`
   - `[id]/balas-form.tsx` (client)
   - `[id]/aksi-status.tsx` (client, `ConfirmDialog`)
   - `[id]/tandai-dibaca.tsx` (client)

   Isi setiap halaman mengikuti spec §11. Larangan:
   - tidak ada `<a href>` mentah dan tidak ada `window.location`;
   - tidak ada impor Prisma (hanya tipe dari core);
   - `ds-link.tsx` tidak diubah;
   - tidak membuat komponen tanggal baru.
4. **Navigasi:**
   - `src/presentation/components/layout/nav-config.tsx` **[UBAH]**: tambahkan `"layanan"` ke `NavIconKey`, tambahkan `layanan: MessagesSquare` ke `NAV_ICONS` (impor dari `lucide-react`), dan tambahkan entri `NAV_DEFS` sesuai spec §11.
   - `src/presentation/components/layout/breadcrumb-config.ts` **[UBAH]**: tambahkan `layanan: "Layanan Kepegawaian"`, `antrean: "Antrean"`, `baru: "Ajukan"`.
   - **Test (UBAH):** `tests/dashboard-shell.test.ts` dan `tests/breadcrumb-config.test.ts`. Baca dulu gaya assertion yang sudah ada, lalu tambahkan bahwa `/layanan` muncul untuk keempat peran dan label segmennya benar.
5. **Lonceng:**
   - **Test:** `tests/notification-bell-helpers.test.ts` **[BARU]**. `gabungNotifikasi(a, b)` menjumlahkan total, menggabungkan item dengan urutan a lalu b, dan menerima `null` (sumber gagal) sebagai kosong.
   - **Implementasi:** `src/presentation/components/layout/notification-bell-helpers.ts` **[BARU]**.
   - `src/presentation/components/layout/notification-bell.tsx` **[UBAH]** sesuai spec §12: hapus guard PEGAWAI di baris 25 dan 49, gunakan dua `fetch`, dan ambil ulang saat `usePathname()` berubah.
6. **Halaman audit:** `src/app/(dashboard)/sistem/audit/page.tsx` **[UBAH]**: tambahkan `ENTITAS_LABEL.tiket = "Tiket Layanan"`.

### R1.11 Dokumen

- `docs/adr/0016-layanan-tiket.md` **[BARU]** (0015 sudah dipakai ADR lampiran bytea), format ADR 0001. Isinya: rewrite PR #13 di atas gerbang, D7 (tanpa scope KEPALA), D12 (tanpa kode tahunan), D13 (CAS), D14 (pemberitahuan turunan), D22/D23 (sumber peran), dan penggantian `PengelolaSapaSdm` oleh gerbang, serta bagian "Hubungan dengan Suaraku" (kontrak §12).
- `docs/database.md` **[UBAH]**: tabel `tiket`, `tiket_entri` (append-only), `tiket_bacaan`, dan CHECK constraint.
- `docs/api.md` **[UBAH]**: lima endpoint R1.
- `docs/operations.md` **[UBAH]**: prasyarat data (§5 di bawah) dan prosedur akses DB langsung ke tabel tiket yang harus tercatat (§4 kontrak).
- `docs/glossary.md` **[UBAH]**: istilah tiket, konsultasi, jalur, dikecualikan, petugas.
- `docs/layanan-kepegawaian.md` **[KOTOR]**: hanya baris Status ("Irisan 2 R1 aktif"). Koordinasikan dengan pemilik diff.
- `AGENTS.md` **[KOTOR]**: usulan satu baris invariant ("Tiket layanan tidak menulis `Pegawai`; Kepala dan SUPER_ADMIN tertutup dari isi tiket"). Koordinasikan dengan pemilik diff.

### Verifikasi R1 (tabel Verifikasi AGENTS.md: helper/use case, route/authz, Prisma, UI, lintas fitur)

```bash
pnpm db:generate
pnpm vitest run tests/tiket-transisi.test.ts tests/akses-tiket.test.ts tests/gerbang-layanan.test.ts tests/nilai-gerbang-layanan.test.ts \
  tests/pembaca-tiket-query.test.ts tests/tiket-store-mapping.test.ts tests/kapasitas-layanan.test.ts tests/buat-tiket.test.ts \
  tests/balas-tiket.test.ts tests/ubah-status-tiket.test.ts tests/get-tiket.test.ts tests/list-tiket.test.ts tests/tandai-tiket-dibaca.test.ts \
  tests/pemberitahuan-layanan.test.ts tests/layanan-idor.test.ts tests/layanan-arsitektur.test.ts tests/layanan-validation.test.ts \
  tests/layanan-routes.test.ts tests/layanan-presenter.test.ts tests/notification-bell-helpers.test.ts tests/dashboard-shell.test.ts \
  tests/breadcrumb-config.test.ts tests/authz.test.ts tests/roles.test.ts
DATABASE_URL=postgresql://<user>:<pass>@localhost:5432/menara_test pnpm vitest run tests/layanan.integration.test.ts   # ⛔
pnpm vitest run --coverage --coverage.include='src/core/services/{tiket-transisi,akses-tiket}.ts' \
  --coverage.include='src/core/use-cases/layanan/**' tests/tiket-transisi.test.ts tests/akses-tiket.test.ts \
  tests/buat-tiket.test.ts tests/balas-tiket.test.ts tests/ubah-status-tiket.test.ts tests/get-tiket.test.ts tests/list-tiket.test.ts \
  tests/tandai-tiket-dibaca.test.ts tests/pemberitahuan-layanan.test.ts tests/kapasitas-layanan.test.ts tests/layanan-idor.test.ts
bun run test && bun run typecheck && bun run lint && git diff --check
git diff --stat main -- src/app/api/sync src/core/services/pegawai-change-log.ts proxy.ts src/shared/lib/authz.ts \
  src/presentation/lib/ds-link.tsx src/app/api/v1/notifikasi package.json pnpm-lock.yaml   # harus kosong
```

Target cakupan ≥ 80% untuk kode baru. Angka ini dinilai, bukan gate config. `bun run test:coverage` tidak diwajibkan karena permukaan sync tidak disentuh; buktinya `git diff --stat` di atas.

Pemeriksaan manual dilakukan dengan `pnpm dev` (port 3002) lewat Chrome yang sudah terbuka:
- lebar 390px dan 1366px;
- keyboard dan fokus `ConfirmDialog`, termasuk Escape untuk menutup;
- fokus kembali ke entri baru setelah membalas;
- tampilan loading, empty, dan error;
- akun tanpa pegawai;
- gerbang tertutup;
- lonceng untuk PEGAWAI dan petugas;
- tidak ada scroll horizontal pada body.

Repo tidak punya E2E.

---

## R2: Perubahan data

⛔ Mulai hanya setelah R4 (lampiran) selesai dan entri kontrak §11 (`docs/layanan-kepegawaian.md`, ditulis 2026-10-13) di-merge.

1. **Domain (test dulu):** `tests/tiket-transisi.test.ts` **[UBAH]**
   - Seluruh baris R2 tabel spec §9.1.
   - `DITERUSKAN` hanya untuk `PERUBAHAN_DATA` dengan catatan. Pada konsultasi hasilnya `TIDAK_TERDAFTAR`.
   - `DIKABULKAN` dan `DITOLAK` tanpa catatan menghasilkan `CATATAN_WAJIB`.
   - `DIBATALKAN` oleh `PENJAWAB` menghasilkan `AKTOR`.
   - Status akhir apa pun menghasilkan `TIKET_DITUTUP`.

   Implementasi di `src/core/services/tiket-transisi.ts` **[UBAH]**:
   - `LaciTiket` ditambah `"PERMINTAAN"`.
   - `JenisPermintaan = "PERUBAHAN_DATA" | "SALINAN_SK"` (keputusan pemilik 2026-10-22; `SALINAN_SK` DIKABULKAN wajib lampiran petugas, `LAMPIRAN_PETUGAS_WAJIB`).
   - `KategoriPerubahanData = "PRESENSI" | "DATA_KEPEGAWAIAN"`.
   - `StatusTiket` ditambah empat status.
2. **Skema dan migrasi:** `prisma/schema.prisma` **[UBAH]** sesuai spec §7.1 R2. Jalankan ⛔ prosedur migrasi dengan `layanan_r2_permintaan`.
3. **Port dan adapter:**
   - `ITiketStore` **[UBAH]**:
     - `TiketRow` ditambah `jenisPermintaan`, `kategoriPerubahanData`, `asalTiketId`.
     - `buatTiket` menerima `jenisPermintaan`, `kategoriPerubahanData`, `asalTiketId`.
     - Metode baru `muatTautan(tiketId): Promise<{ asal: TiketRingkasTautan | null; turunan: TiketRingkasTautan[] }>`, dengan `TiketRingkasTautan = { id, judul, status, pemilikPegawaiId, jalur, dikecualikanPegawaiIds, satkerId }`.
   - `tests/tiket-store-mapping.test.ts` **[UBAH]**: audit `after = { laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA" }`.
4. **Use case (test dulu):**
   - `BuatTiket` **[UBAH]** / `tests/buat-tiket.test.ts` **[UBAH]**: `PERUBAHAN_DATA` wajib kategori.
   - `UbahStatusTiket` **[UBAH]** / `tests/ubah-status-tiket.test.ts` **[UBAH]**: `DITERUSKAN` dan `DIKABULKAN` menyimpan catatan di entri. Stempel status akhir. Pemilik membatalkan: `aktivitasPemilikTerakhir: "now"`.
   - `BukaPermintaanDariKonsultasi.ts` **[BARU]** / `tests/buka-permintaan.test.ts` **[BARU]**:
     - Aktor harus penjawab konsultasi asal.
     - Asal harus `KONSULTASI` yang `TERBUKA`, selain itu `ASAL_BUKAN_KONSULTASI_TERBUKA`.
     - Tiket baru mewarisi `pemilikPegawaiId`, `satkerId`, `jalur`, `dikecualikanPegawaiIds`.
     - `asalTiketId` terisi dan `dibuatOlehPegawaiId` = penjawab.
     - Stempel sesuai §7.4.
     - Test kebocoran: asal jalur PROVINSI → permintaan juga PROVINSI dengan snapshot sama, dan Kasubbag Umum mendapat `NotFoundError` pada tiket baru.
   - `GetTiket` **[UBAH]** / `tests/get-tiket.test.ts` **[UBAH]**: mengembalikan `tautan: { asal, turunan }` yang disaring `bolehMelihatTiket` per tautan. Tautan yang tidak terlihat dibuang.
   - `tests/layanan-idor.test.ts` **[UBAH]**: baris R2 matriks §8.1, termasuk Kepala yang tidak bisa membaca tiket `DITERUSKAN`.
5. **Zod:** `layanan.validation.ts` **[UBAH]**: `perubahanData`, `buatTiketSchema` R2, `ubahStatusTiketSchema` lima nilai, `bukaPermintaanSchema`. Test di `tests/layanan-validation.test.ts` **[UBAH]**: `CUTI_IZIN` dan `PERBAIKAN_PRESENSI` ditolak; `SALINAN_SK` diterima di R2 dan DIKABULKAN tanpa lampiran petugas ditolak; kategori wajib.
6. **Composition:** tambahkan `resolveBukaPermintaanDariKonsultasiUseCase`.
7. **Route:** `src/app/api/v1/layanan/tiket/[id]/permintaan/route.ts` **[BARU]**. Test ditambahkan ke `tests/layanan-routes.test.ts` **[UBAH]**.
8. **UI:**
   - `baru/buat-tiket-form.tsx` **[UBAH]**: radio laci, jenis, kategori, teks presensi.
   - `[id]/aksi-status.tsx` **[UBAH]**: tombol Teruskan, Kabulkan, Tolak, dan Batalkan (untuk pemilik).
   - `[id]/buka-permintaan.tsx` **[BARU]**.
   - Tautan asal dan turunan di `[id]/page.tsx` **[UBAH]**.
   - Presenter **[UBAH]**: label dan variant untuk empat status baru dan kategori. Test di `tests/layanan-presenter.test.ts` **[UBAH]**.
9. **Integrasi:** `tests/layanan.integration.test.ts` **[UBAH]**: CHECK `tiket_diteruskan_hanya_perubahan_data` menolak insert mentah `DITERUSKAN` untuk konsultasi.
10. **Dokumen:** `docs/api.md`, `docs/database.md`, dan ADR 0016 **[UBAH]**: kolom R2 dan endpoint permintaan.

**Verifikasi R2:**

```bash
pnpm db:generate
pnpm vitest run tests/tiket-transisi.test.ts tests/buat-tiket.test.ts tests/ubah-status-tiket.test.ts tests/buka-permintaan.test.ts \
  tests/get-tiket.test.ts tests/layanan-idor.test.ts tests/layanan-validation.test.ts tests/layanan-routes.test.ts \
  tests/layanan-presenter.test.ts tests/tiket-store-mapping.test.ts tests/layanan-arsitektur.test.ts
DATABASE_URL=…/menara_test pnpm vitest run tests/layanan.integration.test.ts   # ⛔
bun run test && bun run typecheck && bun run lint && git diff --check
```

---

## R3: Buku nomor SK dan `NOMOR_SK`

⛔ Mulai setelah R2 selesai, entri kontrak §11 di-merge, dan pengecekan tata naskah dinas selesai (spec §5).

1. **Domain (test dulu):** `tests/nomor-sk.test.ts` **[BARU]**
   - `normalisasiNomor` untuk masukan berikut menghasilkan nilai yang sama: `" 0722002/6500/kpg "`, `"0722002 / 6500 / KPG"`, `"0722002​/6500/KPG"`, dan `"０722002/6500/KPG"`. Semuanya menjadi `"0722002/6500/KPG"`.
   - `periksaTanggalNomor({ tanggal: "2015-01-01", hariIniWita: "2026-10-06" })` mengembalikan `null` (mundur boleh). Tanggal `"2026-11-05"` (+30 hari) mengembalikan `null`. Tanggal `"2026-11-06"` mengembalikan `"TANGGAL_DI_LUAR_JENDELA"`.
   - `tahunDariTanggal("2025-07-22") === 2025`.
   - `periksaPembatalanNomor("DICATAT", "salah ketik") === null`. `periksaPembatalanNomor("DICATAT", " ab ") === "ALASAN_WAJIB"`. `periksaPembatalanNomor("BATAL", "apa saja") === "STATUS_SUDAH_BERUBAH"`.
   - `isiEntriNomorDicatat("0722002/6500/KPG", 2025, "2025-07-22")` memuat nomor dan "TAHUN 2025".
   - `isiEntriNomorDibatalkan(n)` **tidak** memuat alasan.

   Implementasi: `src/core/services/nomor-sk.ts` **[BARU]** dengan isi:
   - `JenisSk`, `StatusNomorSk`;
   - `normalisasiNomor`, `BATAS_TANGGAL_KE_DEPAN_HARI = 30`, `periksaTanggalNomor`, `tahunDariTanggal`, `periksaPembatalanNomor`, `isiEntriNomorDicatat`, `isiEntriNomorDibatalkan`.

   Tanggal hari ini WITA dihitung dengan `formatAbkSnapshotDate(jam())` dari `src/core/use-cases/abk/workforce-snapshot.ts:84-95` (helper yang sudah ada; tidak membuat helper WITA kedua).

   `tests/tiket-transisi.test.ts` **[UBAH]** menambah kasus berikut. `JenisPermintaan` ditambah `"NOMOR_SK"`, dan `periksaTransisiTiket` menerima `lewatCatatNomor?: boolean`.
   - `NOMOR_SK → DIKABULKAN` tanpa `lewatCatatNomor` menghasilkan `GUNAKAN_CATAT_NOMOR`. Dengan `lewatCatatNomor: true` lolos tanpa catatan.
   - `transisiTersedia` untuk `NOMOR_SK` tidak memuat `DIKABULKAN`.
2. **Skema dan migrasi:** `prisma/schema.prisma` **[UBAH]** sesuai spec §7.1 R3. Jalankan ⛔ prosedur migrasi dengan `layanan_r3_buku_nomor`, termasuk dua partial unique index dan CHECK. Pemeriksaan drift (c) wajib, karena partial index ditulis sebagai SQL mentah.
3. **Port:** `src/core/repositories/IBukuNomorStore.ts` **[BARU]**

   ```ts
   export interface BukuNomorRow { id: string; satkerId: string; nama: string; kodeKlasifikasi: string; polaContoh: string | null; aktif: boolean }
   export interface NomorSkRow { id: string; bukuNomorId: string; nomor: string; tanggal: string; tahun: number; perihal: string; jenisSk: JenisSk;
     status: StatusNomorSk; alasanBatal: string | null; tiketId: string | null; pemohon: { pegawaiId: string; nama: string };
     dicatatOleh: { pegawaiId: string; nama: string }; createdAt: Date }
   export type HasilCatat = { ok: true; nomorSkId: string } | { ok: false; alasan: "NOMOR_SUDAH_TERCATAT" | "STATUS_SUDAH_BERUBAH" };
   export interface IBukuNomorStore {
     daftarBukuAktifSatker(satkerId: string): Promise<BukuNomorRow[]>;
     cariBuku(id: string): Promise<BukuNomorRow | null>;
     cariNomor(id: string): Promise<NomorSkRow | null>;
     daftarNomorTiket(tiketId: string): Promise<NomorSkRow[]>;
     daftarRegister(bukuNomorId: string, f: { tahun?: number; skip: number; take: number }): Promise<{ rows: NomorSkRow[]; total: number }>;
     daftarNomorPemohon(pemohonPegawaiId: string): Promise<NomorSkRow[]>;
     /** tx: (bila tiket) CAS tiket `status = statusTiketHarus` (set status/stempel) → 0 baris ⇒ STATUS_SUDAH_BERUBAH;
      *  insert nomor_sk (P2002 nomor_sk_unik_dicatat ⇒ NOMOR_SUDAH_TERCATAT; P2002 nomor_sk_satu_per_tiket ⇒ STATUS_SUDAH_BERUBAH);
      *  (bila tiket) entri PERUBAHAN_STATUS / PESAN + bacaan penulis; audit nomor_sk CREATE (+ tiket STATUS bila status berubah). */
     catat(i: { bukuNomorId; nomor; nomorNormal; tanggal: string; tahun: number; perihal; jenisSk; pemohonPegawaiId; dicatatOlehPegawaiId;
       tiket?: { tiketId; statusTiketHarus: "TERBUKA" | "DIKABULKAN"; ubahKeDikabulkan: boolean; entriIsi: string };
       pada: Date; actorUserId: string }): Promise<HasilCatat>;
     /** tx: CAS nomor `status = 'DICATAT'` → BATAL (+alasan, pembatal, waktu) → 0 baris ⇒ null; bila tiketId: CAS tiket
      *  `status = 'DIKABULKAN'` set aktivitasPetugasTerakhir + entri PESAN `entriIsi` + bacaan penulis; audit nomor_sk STATUS. */
     batalkanBila(i: { nomorSkId; alasan; olehPegawaiId; entriIsi: string; pada: Date; actorUserId: string }): Promise<{ ok: true } | null>;
   }
   ```

   Port **tidak** punya metode lain yang mengubah atau menghapus nomor (D28).
4. **Adapter (test dulu):** `tests/buku-nomor-store-mapping.test.ts` **[BARU]**
   - **Mode tiket TERBUKA:** urutan pemanggilan di dalam `$transaction` adalah `tiket.updateMany` (CAS) → `nomorSk.create` → `tiketEntri.create` → `tiketBacaan.upsert` → `auditLog.create` ×2.
   - Bila CAS menghasilkan 0 baris: `{ ok: false, alasan: "STATUS_SUDAH_BERUBAH" }` dan `nomorSk.create` tidak dipanggil.
   - `PrismaClientKnownRequestError` P2002 dengan target atau constraint `nomor_sk_unik_dicatat` menghasilkan `NOMOR_SUDAH_TERCATAT`. Bila `nomor_sk_satu_per_tiket`, hasilnya `STATUS_SUDAH_BERUBAH`. Hasil tidak memuat `prismaCode` maupun `target`.
   - Audit `after` sama persis dengan `{ bukuNomorId, nomor, tahun, tanggal, tiketId }` (tanpa `perihal`) dan `catatan` null.
   - `batalkanBila` dengan CAS nomor 0 baris menghasilkan `null`. Audit `STATUS` tidak memuat alasan.
   - `daftarRegister` memilih nama pemohon dan pencatat (`namaLengkap`) saja.

   Implementasi: `src/infrastructure/database/repositories/PrismaBukuNomorStore.ts` **[BARU]**. Bentuk `error.meta` P2002 di bawah `@prisma/adapter-pg` dikunci oleh test integrasi butir 9. Bila meta tidak membawa nama indeks, bedakan kedua indeks dengan memeriksa ulang di dalam transaksi `nomorSk.findFirst({ where: { tiketId, status: "DICATAT" } })`.

   `src/core/services/audit-log.ts` **[UBAH]**: tambahkan `| "nomor_sk"`. `src/app/(dashboard)/sistem/audit/page.tsx` **[UBAH]**: tambahkan `ENTITAS_LABEL.nomor_sk = "Nomor SK"`.
5. **Use case (test dulu):**

   | Berkas [BARU] | Test [BARU] | Perilaku yang di-assert |
   |---|---|---|
   | `muat-nomor-berizin.ts` | `tests/buku-nomor-akses.test.ts` | `bolehKelolaBuku(pembaca, buku, gerbangBuku)`: pembaca termasuk `gerbangBuku.petugas` dan tidak tertutup. `bolehBacaRegister`: `bolehKelolaBuku` **atau** ADMIN provinsi tidak tertutup. `muatNomorBerizin`: pemohon nomor itu atau `bolehBacaRegister`, selain itu `NotFoundError("Nomor tidak ditemukan")`. Kepala dan SUPER_ADMIN menghasilkan `NotFoundError` |
   | `CatatNomorSk.ts` | `tests/catat-nomor-sk.test.ts` | **Mode tiket:** jalankan `muatTiketBerizin`. Tiket harus `NOMOR_SK`. Aktor harus `PENJAWAB` **dan** `bolehKelolaBuku(buku)`, dengan `buku.satkerId = tiket.satkerId` dan `aktif`; selain itu `AuthorizationError`. ADMIN provinsi menghasilkan `AuthorizationError`. Untuk tiket `TERBUKA`: `ubahKeDikabulkan: true`, `statusTiketHarus: "TERBUKA"`. Untuk tiket `DIKABULKAN` tanpa nomor `DICATAT` aktif (koreksi): `ubahKeDikabulkan: false`, `statusTiketHarus: "DIKABULKAN"`. Tiket `DIKABULKAN` yang masih punya nomor aktif menghasilkan `STATUS_SUDAH_BERUBAH`. Status akhir lain menghasilkan `TIKET_DITUTUP`. `pemohonPegawaiId = tiket.pemilikPegawaiId` dalam semua kasus. **Mode langsung:** `bolehKelolaBuku`, `pemohon = pencatat`, tanpa tiket. **Keduanya:** `periksaTanggalNomor` (`TANGGAL_DI_LUAR_JENDELA` → `ValidationError`; tanggal 2015 lolos), `tahun = tahunDariTanggal(tanggal)`, `nomorNormal = normalisasiNomor(nomor)`, dan `{ ok: false, alasan }` → `ConflictError({ alasan })`. Nomor berformat bebas (misalnya `"84/BPS/6500.92120/07/2025"`) diterima |
   | `BatalkanNomorSk.ts` | `tests/batalkan-nomor-sk.test.ts` | `muatNomorBerizin`. `bolehKelolaBuku` wajib; pemohon dan ADMIN provinsi mendapat `AuthorizationError`. `periksaPembatalanNomor`: `ALASAN_WAJIB` → `ValidationError`, `STATUS_SUDAH_BERUBAH` → `ConflictError`. `entriIsi = isiEntriNomorDibatalkan(nomor)`. Store `null` → `STATUS_SUDAH_BERUBAH` |
   | `ListRegisterNomor.ts` | `tests/list-register-nomor.test.ts` | Hanya bila `bolehBacaRegister`, selain itu `AuthorizationError` untuk ADMIN kab/kota dan pemohon. Filter tahun, `take` 20 |
   | `ListNomorSaya.ts` | `tests/list-register-nomor.test.ts` | Mengembalikan `pemohonPegawaiId = pembaca.pegawaiId` saja, dengan field `{ nomor, tanggal, tahun, perihal, status }` |

   `KapasitasLayanan` **[UBAH]** menambah `bukuSatkerSaya` dan `bolehBukuNomor`. `BuatTiket` **[UBAH]** menambah syarat `NOMOR_SK` (spec §8.3 butir 3): `BUKU_TIDAK_TERSEDIA` dan `CATAT_LANGSUNG`. `GetTiket` **[UBAH]** menambah `nomorSk` (semua baris tiket, termasuk BATAL), `bukuSatker` (untuk select), dan `bolehCatatNomor`. Semuanya dengan test **[UBAH]**. `tests/layanan-idor.test.ts` **[UBAH]** menambah baris R3. `tests/layanan-arsitektur.test.ts` **[UBAH]** memastikan tidak ada `nomorSk.(update|delete|deleteMany)` selain `updateMany` di `batalkanBila`, dan kolom `data`-nya hanya `status | alasanBatal | dibatalkanOlehPegawaiId | dibatalkanPada`.
6. **Zod:** `layanan.validation.ts` **[UBAH]**: `nomor`, `jenisSk`, `tanggalIso = z.iso.date()`, `nomorSk` di `buatTiketSchema`, `catatNomorDariTiketSchema`, `catatNomorLangsungSchema` (tanpa `tiketId`), `batalkanNomorSchema`. `tests/layanan-validation.test.ts` **[UBAH]**:
   - `2025-02-31` ditolak;
   - `0722002/6500/KPG TAHUN 2025` ditolak;
   - karakter non-ASCII setelah NFKC (misalnya `"０７２２"` menjadi ASCII dan diterima, sedangkan emoji ditolak);
   - `tiketId` di skema langsung ditolak (`strict`);
   - `NOMOR_SK` dengan `kirimKeProvinsi` ditolak.
7. **Composition:** tambahkan `resolveCatatNomorSkUseCase`, `resolveBatalkanNomorSkUseCase`, `resolveListRegisterNomorUseCase`, `resolveListNomorSayaUseCase`, dengan `new PrismaBukuNomorStore(prisma)`.
8. **Route (test dulu, di `tests/layanan-routes.test.ts` [UBAH]):**
   - `src/app/api/v1/layanan/tiket/[id]/nomor-sk/route.ts` **[BARU]**
   - `src/app/api/v1/layanan/buku-nomor/[bukuId]/nomor/route.ts` **[BARU]**
   - `src/app/api/v1/layanan/nomor-sk/[id]/batal/route.ts` **[BARU]**
9. **Integrasi:** `tests/layanan.integration.test.ts` **[UBAH]**
   - Dua `catat` paralel untuk nomor yang sama setelah normalisasi (berbeda huruf besar/kecil dan ZWSP) di buku dan tahun yang sama: satu sukses, satu `NOMOR_SUDAH_TERCATAT`.
   - Batalkan, lalu catat ulang nomor yang sama: sukses. Register berisi satu baris `BATAL` dan satu `DICATAT`.
   - Dua `catat` paralel ke satu tiket `TERBUKA` dengan nomor berbeda: satu sukses, dan yang kalah **selalu** `STATUS_SUDAH_BERUBAH`. Hanya satu nomor aktif.
   - Koreksi: batalkan nomor tiket, lalu catat pengganti lewat mode tiket. Pemohon tetap pemilik tiket, dan `aktivitas_petugas_terakhir` naik dua kali.
   - CHECK `nomor_sk_tahun_sesuai_tanggal` dan `nomor_sk_batal_beralasan` menolak insert mentah yang salah.
10. **Seed (test dulu):**
    - `tests/buku-nomor-seed.test.ts` **[BARU]**: fungsi pemetaan murni `petakanBukuNomorSeed(rows, satkerByKodeBps)` melempar error bila `kodeBps` tidak ada. Pola mengikuti `tests/tim-sdm-seed.test.ts`.
    - `prisma/seed-data/buku-nomor.json` **[BARU]**: `[{ "kodeBpsSatker": "6500", "nama": "SK Kepala BPS Provinsi Kalimantan Utara", "kodeKlasifikasi": "KPG", "polaContoh": "0722002/6500/KPG" }]`. Nilai `6500` cocok dengan `prisma/seed-data/satker.json`.
    - `prisma/seed.ts` **[UBAH]**: tambahkan `seedBukuNomor` dengan pola find-then-create berdasarkan `(satkerId, kodeKlasifikasi)`, mengikuti `prisma/seed-tim-organik.ts`.
    - ⛔ Pemilik menjalankan `pnpm db:seed` setelah memeriksa `DATABASE_URL`.
11. **UI:**
    - Presenter **[UBAH]**: label `JenisSk` dan `StatusNomorSk` (`DICATAT` → "Tercatat", `BATAL` → "Batal"), `nomorTampil(nomor, tahun) = "NOMOR " + nomor + " TAHUN " + tahun`. Test di `tests/layanan-presenter.test.ts` **[UBAH]**.
    - `baru/buat-tiket-form.tsx` **[UBAH]**: jenis Nomor SK.
    - `[id]/catat-nomor.tsx` **[BARU]**: `DateInput` dari `src/presentation/components/forms/inputs.tsx`.
    - `[id]/page.tsx` **[UBAH]**: tampilan nomor dan tombol batal.
    - `page.tsx` **[UBAH]**: kartu "Nomor saya".
    - Halaman baru: `buku-nomor/page.tsx` **[BARU]**, `buku-nomor/catat-langsung.tsx` **[BARU]**, `buku-nomor/batalkan-nomor.tsx` **[BARU]**.
    - Navigasi: `tabLayanan` **[UBAH]** menambah tab Buku Nomor, dan `breadcrumb-config.ts` **[UBAH]** menambah `buku-nomor: "Buku Nomor SK"`.
12. **Dokumen:**
    - `docs/database.md` **[UBAH]**: partial unique, tanpa `deletedAt`.
    - `docs/api.md` **[UBAH]**: tiga endpoint.
    - `docs/operations.md` **[UBAH]**: larangan menghapus `nomor_sk` lewat DB, dan prosedur koreksi (batal lalu catat pengganti).
    - ADR 0016 **[UBAH]**.
    - `docs/glossary.md` **[UBAH]**: buku nomor SK.

**Verifikasi R3:**

```bash
pnpm db:generate
pnpm vitest run tests/nomor-sk.test.ts tests/tiket-transisi.test.ts tests/buku-nomor-store-mapping.test.ts tests/buku-nomor-akses.test.ts \
  tests/catat-nomor-sk.test.ts tests/batalkan-nomor-sk.test.ts tests/list-register-nomor.test.ts tests/buat-tiket.test.ts \
  tests/get-tiket.test.ts tests/kapasitas-layanan.test.ts tests/layanan-idor.test.ts tests/layanan-arsitektur.test.ts \
  tests/layanan-validation.test.ts tests/layanan-routes.test.ts tests/layanan-presenter.test.ts tests/buku-nomor-seed.test.ts
DATABASE_URL=…/menara_test pnpm vitest run tests/layanan.integration.test.ts   # ⛔
bun run test && bun run typecheck && bun run lint && git diff --check
```

Pemeriksaan manual:
- `DateInput` dengan keyboard;
- catat, lalu batal, lalu catat pengganti dari halaman tiket;
- register untuk ADMIN provinsi (baca saja);
- pemohon melihat nomornya.

---

## R4: Lampiran (`SALINAN_SK` dibuka di R2)

⛔ Dikerjakan sesudah R1 dan sebelum R2. Penyimpanan sudah diputuskan: `bytea` (ADR 0015). Spec terpisah ditulis lebih dulu. Isi minimum yang sudah diketahui dari kontrak (§5, §11):

- batas: PDF/JPEG/PNG, 5 MB per berkas, 3 berkas per pesan, tidak dapat dihapus;
- query metadata tiket tidak boleh memuat kolom `bytea`;
- pembaca berkas sama dengan pembaca tiket (§5);
- `SALINAN_SK` (§6) bukan bagian R4: jenis itu dibuka di R2, dengan syarat dikabulkan memiliki lampiran petugas;
- validasi unggahan mengikuti pola `src/app/api/v1/pegawai/sync/preview/route.ts` (`formData`, batas ukuran, allowlist MIME, magic bytes);
- unduhan berizin lewat `muatTiketBerizin`.

---

## 5. Prasyarat data sebelum merge R1 (diperiksa operator)

⛔ Agent tidak menjalankan query ke DB produksi. Operator memastikan:

1. Setiap satker yang melayani punya minimal satu petugas layanan berlaku (`petugas_layanan`).
2. Ada minimal satu akun pemilik peran ADMIN, aktif, berpegawai di satker provinsi, dan **tidak** termasuk petugas layanan provinsi. Akun itu juga bukan SUPER_ADMIN, bukan Kepala BPS Provinsi, dan bukan Kabag Umum.
3. Satker tanpa petugas layanan berlaku tampil "belum dibuka".
4. Tidak ada petugas layanan provinsi yang juga Kepala BPS Provinsi, Kabag Umum, atau pemilik peran SUPER_ADMIN, karena orang seperti itu tidak bisa menjawab.

## 6. Urutan merge dan rollback

Urutan:
1. Refactor `requireScoped`.
2. ⛔ Entri kontrak §11 (PR dokumen; sudah ditulis 2026-10-13, perlu di-merge).
3. R1 dan R4 (lampiran) di-merge dan dirilis bersama, masing-masing dengan ⛔ migrasinya, setelah prasyarat §5 terpenuhi. Gerbang produksi terbuka saat rilis ini; kategori kepegawaian Suaraku ditutup di hari yang sama (kontrak §12).
4. R2, dengan ⛔ migrasi.
5. ⛔ Pengecekan tata naskah dinas.
6. R3, dengan ⛔ migrasi dan seed.

Rollback:
- Revert PR irisan untuk menghapus route, halaman, dan menu. Tabel dan data tetap utuh.
- Tidak ada down-migration (repo tidak memakainya).
- Tabel `tiket*` dan `nomor_sk` tidak dihapus tanpa keputusan pemilik dan ekspor data lebih dulu, karena isinya konsultasi pribadi dan register resmi.
- Revert R2 atau R3 tidak memerlukan revert skema. Kolom dan enum tambahan bersifat aditif dan tidak dipakai lagi.

## 7. PR #13 dan komunikasi

- Tutup PR #13 tanpa merge, rebase, atau cherry-pick harfiah. Pola yang diambil (spec §4.2) ditulis ulang.
- Komentar penutup diposting pemilik (agent tidak memposting ke GitHub). Isinya menghargai IDOR guard, filter pemilik, Zod, dan urutan Route V2, menyebut bahwa usulan nomor SK dan perubahan data kini menjadi jenis resmi (R2, R3), serta menautkan kontrak dan spec.
- Kredit: trailer `Co-authored-by: eddy0695 <email>` pada commit R2 atau R3, bila pemilik setuju. Email ditanyakan ke intern, tidak ditebak.
- Opsional: intern mengerjakan presenter dan halaman R2 di bawah reviu.

## 8. Cek silang kriteria penerimaan (spec §14) ke langkah plan

| # | Dipenuhi oleh |
|---|---|
| 1, 2, 5 | R1.6 `layanan-idor`, R1.1 `akses-tiket`, R1.5 integrasi |
| 3 | R1.6 `buat-tiket` (`LAYANAN_BELUM_DAPAT_MENJAWAB`) |
| 4 | R1.6 `buat-tiket` (store tidak dipanggil), `kapasitas-layanan` (`SATKER_TIDAK_TERDATA`), R1.10 halaman |
| 6 | R1.1 `tiket-transisi`, R1.6 `ubah-status-tiket`, `balas-tiket` |
| 7 | R1.5 integrasi balas ∥ tutup |
| 8 | R1.3 `pembaca-tiket-query` (CUTI), R1.6 `buat-tiket` |
| 9 | R1.6 `pemberitahuan-layanan`, R1.10 `notification-bell-helpers`, pemeriksaan manual |
| 10 | R1.3 `tiket-store-mapping`, R1.6 `buat-tiket` |
| 11 | R1.3 `pembaca-tiket-query`, `tiket-store-mapping` |
| 12 | R1.5 kesetaraan akses DB |
| 13 | `git diff --stat` verifikasi R1 |
| 14 | R1.6 `layanan-arsitektur` |
| 15, 16 | R2.1, R2.4, R2.5 |
| 17 | R2.4 `buka-permintaan`, `get-tiket` |
| 18 | R2.4 `layanan-idor` |
| 19 | R3.5 `buat-tiket`, `kapasitas-layanan` |
| 20 | R3.1 `tiket-transisi`, R3.5 `catat-nomor-sk` |
| 21 | R3.1 `nomor-sk`, R3.9 integrasi |
| 22 | R3.1, R3.6 `layanan-validation`, R3.5 `catat-nomor-sk` |
| 23 | R3.5 `batalkan-nomor-sk`, `catat-nomor-sk`, R3.9 koreksi |
| 24 | R3.5 `buku-nomor-akses`, `list-register-nomor`, `catat-nomor-sk` |
| 25 | R3.4 `buku-nomor-store-mapping` |
