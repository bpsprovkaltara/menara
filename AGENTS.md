# Panduan Agent — Menara

Sistem Informasi Kepegawaian BPS Provinsi Kalimantan Utara: data pegawai,
ABK/formasi, kenaikan pangkat dan PAK, mutasi, tugas belajar, dokumen
kepegawaian, dan dashboard pimpinan. Berlaku untuk seluruh repositori, agent
mana pun. Perubahan sekecil mungkin, keamanan data diutamakan, Clean
Architecture dijaga.

## Identitas proyek

Menara adalah sistem informasi kepegawaian BPS Provinsi Kalimantan Utara dengan Next.js App Router, domain TypeScript, Prisma/PostgreSQL, dan Design System BPS. Panduan ini berlaku untuk agent mana pun.

## Stack

| Teknologi | Versi terkunci / sumber |
|---|---|
| Next.js / React | 16.4.4 / 19.2.8 |
| Prisma / adapter-pg | 7.8.0 / 7.8.0 |
| Design System | Salinan shadcn registry BPS (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.0 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.3.14) |
| ECharts / Zod | 6.1.0 / 4.6.7 |
| Bun | 1.3.14 (packageManager; pnpm/npm ditolak `preinstall`) |
| Runtime / PostgreSQL | Docker `oven/bun:1.3.14-slim` / Postgres 16; CI Bun 1.3.14 / Postgres 16 |

Versi dependency di atas berasal dari `bun.lock`; rentang manifest bukan versi resolved. Alias `@/*` menunjuk `src/*`.

## Perintah

| Script | Perintah verbatim |
|---|---|
| `bun run dev` | `bun --bun next dev -p 3002` |
| `bun run build` | `NODE_ENV=production bun --bun next build --webpack` |
| `bun run start` | `bun --bun next start -p 3001` |
| `bun run lint` | `eslint` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run db:generate` | `prisma generate` |
| `bun run db:push` | `prisma db push` |
| `bun run db:migrate` | `prisma migrate dev` |
| `bun run db:seed` | `bun prisma/seed.ts` |
| `bun run db:bundle-scripts` | `bun scripts/bundle-db-scripts.mjs` |
| `bun run db:backfill-katalog-jabatan` | `bun scripts/backfill-katalog-jabatan.ts` |
| `bun run db:import-pak` | `bun scripts/import-pak.ts` |
| `bun run db:backfill-changelog` | `bun prisma/backfill-pegawai-changelog.ts` |
| `bun run db:migrate-skp` | `bun scripts/migrate-skp-to-ak-bulanan.ts` |
| `bun run api-client:create` | `bun prisma/create-api-client.ts` |
| `bun run db:studio` | `prisma studio` |
| `bun run test` | `bun scripts/test.ts all` (`bun test --isolate`, lane `unit` + `integration`) |
| `bun run test:unit` | `bun scripts/test.ts unit` |
| `bun run test:integration` | `bun scripts/test.ts integration` |
| `bun run test:coverage` | `bun scripts/coverage-gate.ts` (gate yang dijalankan CI) |
| `bun run test:watch` | `bun test --watch --isolate` (unit) |
| `bun run test:e2e` | `playwright test` |
| `bun run check` | `bun run lint && bun run typecheck && bun run test:unit` |

Semua perintah dijalankan dari root repositori. Prasyarat: Bun 1.3.14, PostgreSQL di host (database pengembangan `menara` dan DB uji per worktree terpisah). Install tidak butuh token GitHub. Langkah salin environment ada di `README.md` dan `docs/development.md`.

`db:migrate`, `db:push`, seed/import/backfill, dan pembuatan API client
**mengubah state eksternal**. Terdaftar di sini bukan berarti boleh dijalankan;
butuh permintaan eksplisit dan verifikasi `DATABASE_URL` lebih dulu.

Pengisian pegawai dan ABK operasional melalui UI preview/apply. Seed produksi
hanya referensi/bootstrap; peralihan sumber lama mengikuti
`docs/operations.md` → Peralihan privat sumber ABK.

## Sumber kebenaran

Urutan saat sumber berbeda: (1) permintaan pengguna saat ini dan invariant
keamanan di dokumen ini; (2) `package.json`, `bun.lock`, `next.config.ts`,
`tsconfig.json`, `prisma.config.ts`, `prisma/schema.prisma`, migrasi,
`bunfig.toml`, `scripts/test.ts`, `scripts/coverage-gate.ts`, `scripts/coverage-thresholds.json`; (3) implementasi dan test aktual di `src/` dan `tests/`;
(4) `README.md` dan ADR.

Dokumen lama bisa tertinggal. Contoh nyata: rujukan `middleware.ts` atau guard
yang mengembalikan `NextResponse` **bukan** pola aplikasi saat ini. Ikuti
kode/config aktif dan laporkan dokumen yang perlu diperbarui. Jangan mengarang
fitur, command, endpoint, gate CI, atau jaminan coverage.

## Struktur / Lapisan

Aturan dependensi Clean Architecture: domain ada di paling dalam dan tidak
mengetahui UI, HTTP, Next.js, maupun Prisma repository konkret. Arah eksekusi
bukan arah dependensi.

| Lapisan | Lokasi dan invariant |
|---|---|
| Domain | `src/core/{entities,repositories,use-cases,errors,services}/` — entity dan aturan bisnis bebas framework; repository hanya port/interface |
| Result | `src/shared-kernel/result.ts` — use case mengembalikan `Promise<Result<T, DomainError>>`; kegagalan bisnis yang diharapkan tidak dilempar |
| Application | `src/application/composition/<domain>.ts` — composition root yang memasangkan use case dengan repository Prisma; route CRUD tidak membuat repository sendiri |
| HTTP adapter | `src/interface-adapters/http/` — `withErrorMapping`, `mapErrorToHttp`, `unwrap`, helper `ok`/`created`/`noContent` |
| Infrastructure | `src/infrastructure/` — implementasi port, mapper record Prisma → entity, auth, pipeline workbook |
| Delivery/UI | `src/app/`, `src/presentation/components/`, `src/shared/` — route, page, komponen, schema Zod, hook, helper presentasi |

Composition root memang boleh mengimpor domain dan adapter konkret; itu memang
tugasnya. Seluruh page dan server action di `src/app` non-API mengakses data
hanya lewat resolver composition — **tidak ada lagi impor Prisma di delivery
layer**, dan itu ditegakkan lint lewat `eslint.legacy-allowlist.mjs`
(`APP_LAYER_ALLOWLIST` kosong, `APP_LAYER_MAX = 0`). Kontrak lengkap layer,
alur baku, dan pengecualian ada di `docs/architecture.md`. Pipeline impor di `app/api/v1/import/*/_service.ts` dan route sync di
`app/api/sync/v1/` adalah orkestrasi khusus yang sudah ada — **jangan
menjadikannya preseden** untuk route CRUD yang mengakses Prisma langsung.

Alur request normal:
`proxy.ts → route handler → authz → Zod → resolver/composition → use case → repository port → Prisma adapter → unwrap → response helper`

## Invariant dan alur

### Navigasi Design System

Navigasi in-app memakai adapter `src/presentation/lib/ds-link.tsx`
(`renderNavLink`, `AppLinkButton`, `RowDetail`, `AppTablePagination`). Jangan
`href` mentah pada `RowDetailLink` / `LinkButton` / `FilterChips` /
`TablePagination` dari design system — itu menjadi `<a>` dan me-reload dokumen.
Konfirmasi destruktif memakai `ConfirmDialog`. Tab sibling route memakai
`SectionTabs`. Jangan fork pola yang sudah ada di design system
(`SectionCard`, overlay, pagination). Kontrak chrome ada di repositori design-system, `docs/consumer-chrome.md` (https://github.com/bpsprovkaltara/design-system). Berkas itu tidak ikut salinan registry; bila tidak tersedia, ikuti `src/presentation/lib/ds-link.tsx` dan `DESIGN.md`.

### Route API

`proxy.ts` di root adalah coarse gate — **bukan** `middleware.ts`. Matcher saat
ini `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`. Proxy bukan
pengganti authorization: setiap route dan Server Function tetap memeriksa izin
sendiri, termasuk object-level.

Route baru di `src/app/api/v1/` mengikuti urutan
`guard → parse/validate → resolve/execute → unwrap → response helper`:

- `requireSession`, `requireWrite`, `requireRole` melempar
  `AuthenticationError`/`AuthorizationError` terketik; guard tidak mengembalikan
  response.
- Route tidak mengimpor `NextResponse`. Sukses lewat `ok`/`created`/`noContent`,
  error dipetakan `withErrorMapping`. `NextResponse` hanya detail di response
  adapter dan proxy.
- Query: `schema.safeParse(Object.fromEntries(req.nextUrl.searchParams))`.
- Entity diserialisasi `toJSON()`; metadata list jadi argumen kedua `ok(data, meta)`.
- Error code stabil → 400/401/403/404/409; throw tak dikenal → 500.
- Server Component memakai `requirePageRole()` yang melakukan redirect. Route
  HTTP memakai typed error guard. **Jangan menukar semantik keduanya.**

### Auth, role, dan scope KEPALA

Role aktif `SUPER_ADMIN`, `ADMIN`, `KEPALA`, `PEGAWAI`. Guard membaca ulang
`activeRole` dari database dan menolak user nonaktif/soft-deleted.
`SUPER_ADMIN` write penuh termasuk aksi superadmin-only · `ADMIN` HR read/write
dan mengelola role KEPALA/PEGAWAI · `KEPALA` dashboard dan workflow pimpinan
yang eksplisit, **bukan anggota `WRITE_ROLES`** · `PEGAWAI` area
employee-facing, terutama `/saya`, tanpa akses dashboard administratif implisit.

Untuk KEPALA, data yang harus dibatasi diambil lewat gerbang
`requireScoped(roles)` (route/Server Function) atau `requireScopedPage(roles)`
(Server Component), yang mengembalikan `{ session, scope }`; cek scope kosong
hanya dengan `scopeKepalaKosong(scope)`. `string[]` = subtree unit yang dipimpin. `[]` adalah **scope kosong
yang sah** — tampilkan `scope-empty-state` eksplisit; jangan pernah mengubahnya
jadi query tak terbatas dan jangan menampilkan tabel kosong tanpa penjelasan.
`null` berarti tanpa pembatasan dan hanya relevan untuk role non-KEPALA yang
diizinkan. Untuk rekomendasi dan usulan kenaikan pangkat, izin actor dan scope
objek diperiksa **bersama**.

`unit_kerja.kepala_id` hanya ditulis lewat `TetapkanKepalaUnit` (aksi admin tercatat audit). Calon harus aktif, terdaftar di unit itu, dan `Pegawai.jabatanId === UnitKerja.jabatanKepalaId`. Flag `Jabatan.pimpinanUnit` adalah atribut katalog; flag lama `kepalaSatker` sudah dicabut. Syarat definitif masih keputusan bagian fondasi berikutnya, bukan gate aktif. Drift kepala diperingatkan, bukan pencabutan akses otomatis. Lihat [ADR 0014](docs/adr/0014-kepala-unit-dari-jabatan-resmi.md).

### Sync API, transactional outbox, tombstone, dan PII

Menara adalah source of truth data pegawai. Konsumen memakai Bearer API key per
client yang disimpan sebagai hash, dengan scope `pegawai:read`.

- Initial load `GET /api/sync/v1/pegawai/snapshot`, keyset pagination —
  `snapshotCursor` dari halaman pertama **dipertahankan sama** sampai semua
  halaman selesai.
- Incremental `GET /api/sync/v1/pegawai/changes?since=<cursor>`. Cursor desimal
  monotonik; cursor di depan high-water mark adalah validation error.
- Payload changes adalah **snapshot state, bukan diff**. Konsumen upsert
  idempoten → commit transaksi lokal → baru menyimpan `nextCursor`.
- Mutasi pegawai dan entry `PegawaiChangeLog` **wajib ditulis dalam transaksi
  database yang sama** lewat `src/core/services/pegawai-change-log.ts`.
  Advisory transaction lock menjaga urutan cursor sesuai urutan commit. Ini pola
  transactional outbox — jangan memisahkan write data dan changelog, dan jangan
  menulis mutasi pegawai di luar pola ini.
- Soft delete dikirim sebagai **tombstone** `action: "DELETE"` / `deleted: true`.
  Konsumen menandai nonaktif, **tidak** hard delete, karena relasi historis
  harus tetap valid.
- Data minimization: alamat, tanggal lahir, dan agama tidak diekspos; `nomorHp`
  data terbatas. Menambah field internal atau PII butuh kebutuhan nyata, threat
  review, scope, dan perubahan kontrak. Jangan log payload sync atau credential.

### Impor ABK dan PAK

Multipart field `file`, hanya `.xls`/`.xlsx`, maksimal 20 MB, runtime Node,
hanya `SUPER_ADMIN`/`ADMIN`. Alurnya selalu `preview` sebelum `apply`; `apply`
membangun ulang plan dari file dan gagal bila masih ada blocker.

- **ABK** — parser di `src/infrastructure/abk/`; pencocokan pegawai exact match
  atau override yang disetujui, dengan deteksi konflik satker dan unmatched.
  Plan mencakup formasi, kebutuhan beserta detail jenjang, dan penugasan. Apply
  hanya tanpa blocker, seluruhnya dalam satu transaksi Prisma.
- **PAK** — validasi anchor, referensi jabatan/golongan/AK, konflik, rejected
  rows, dan drift kanonis. **SHA-256 file adalah identitas batch**: batch
  `APPLIED` yang sama menghasilkan `alreadyApplied`, bukan duplikasi. Update
  reference, pembuatan anchor `PenetapanPak`, audit log, dan status batch berada
  dalam satu transaksi.
- Report tersimpan dan response preview **wajib masking NIP/PII**.

### Katalog jabatan

Nama jabatan adalah **referensi**, bukan teks. `Jabatan` (nama kanonis unik,
rumpun, jenis, jenjang) plus `JabatanAlias` (ejaan alternatif yang sudah
dinormalkan) adalah satu-satunya sumber. `rumpun` adalah nama tanpa jenjang —
tiga jenjang Statistisi berbagi rumpun "Statistisi" — dan dipakai untuk
mengelompokkan struktur pegawai per bidang keahlian. `FormasiJabatan.jabatanId` wajib dan tabel itu
**tidak lagi menyimpan** `namaJabatan`/`jenisJabatan`/`jenjangJabatanId` —
ketiganya dibaca lewat relasi, jadi setiap query yang menampilkan nama kursi
wajib menyertakan `jabatan`. `Pegawai.jabatanId` nullable permanen karena
sebagian roster hanya menuliskan "Staf ...".

`UnitKerja.jabatanKepalaId` menunjuk jabatan resmi kepala unit dengan flag `Jabatan.pimpinanUnit`. Bagian/Subbagian Umum adalah tim organik, memakai `TimKerja.jabatanKetuaId`; pegawai tetap beralamat pada satker melalui `unitKerjaId`. Scope ketua tim belum memperluas scope KEPALA satker.

Seluruh penurunan jenis/jenjang dan normalisasi ejaan ada di
`src/shared/utils/jabatan.ts` — jangan membuat tabel ejaan baru di tempat lain.
Nama sumber yang belum dikenal saat impor adalah **blocker**, bukan baris
katalog baru; selesaikan dengan menambah alias lewat `/perencanaan/jabatan`.
Penempatan pegawai **tidak pernah** diturunkan dari teks `Pegawai.jabatan`.
Lihat `docs/adr/0010-katalog-jabatan-kanonis.md`.

## Keamanan

Secret hanya dari environment — jangan hardcode, cetak, log, atau memasukkan
`.env` ke diff. Query lewat Prisma/parameterized; raw SQL wajib parameterized.
Verifikasi authentication, authorization actor, object-level scope, dan status
soft delete. **Jangan melemahkan `proxy.ts`, guard route, API-client scope,
validasi upload, atau masking hanya supaya test lewat.** Mutasi PAK/ABK, audit
log, outbox, dan perubahan status yang saling terkait harus atomik. Error publik
tidak boleh membocorkan stack, SQL, credential, atau PII; detail diagnostik
hanya di server dan tetap tanpa PII.

Integration test database hanya di localhost/127.0.0.1, bernama
`menara_<slug>_test` yang diturunkan `scripts/test.ts` dari worktree
(`tests/helpers/menara-test-db.ts`, guard `^[a-z0-9_]+_test$`) — bukan
development bersama, bukan production. Lihat `docs/testing.md`.

UI: bangun dari design system BPS, composite lokal di
`src/presentation/components/app/`, chrome layout di
`src/presentation/components/layout/`. Semua chart
lewat wrapper `src/presentation/components/charts/echart.tsx` — jangan mengimpor `echarts`
langsung di page/feature. Satu schema Zod dari `src/shared/validations/` dipakai
bersama form dan route bila kontraknya sama. Jaga semantic HTML, label,
keyboard/focus, kontras, loading/empty/error state, responsif, dan
reduced-motion. Side toolbar atau tombol tepi kanan harus flush ke batas kanan
viewport dengan efek seolah sebagian terpotong. Jangan membawa data tanpa scope
ke Client Component — filter di server/use case dulu.

Komponen design system adalah **salinan shadcn registry BPS**
(`https://design.kaltarastats.id/r`, ADR 0003 di repo design-system), bukan
paket npm: `src/presentation/components/ui/`, `src/presentation/components/patterns/`,
`src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`,
`src/presentation/lib/utils.ts`, dan `src/styles/bps-tokens.css`. Salinan itu
diabaikan ESLint dan coverage, dan **jangan diedit di sini**: perbaiki di repo
design-system, lalu tarik dengan
`bunx shadcn@4.22.1 add @bps/<item> --overwrite` dan tinjau diff-nya. Impor per
modul, misalnya `import { Button } from "@/presentation/components/ui/button";`.
Komponen khusus Menara ditulis di `src/presentation/components/app/` atau folder
fitur lain, bukan di `ui/`.

Pelaporan kerentanan melalui kanal privat pengelola; kontak resmi dan SLA belum dipelihara — diisi operator. Jangan membuka issue publik berisi detail eksploitasi, credential, NIP, atau data pegawai. Laporan privat mencakup komponen, langkah reproduksi dengan data sintetis, dampak, dan environment tanpa secret. Jangan mengklaim rate limit, CORS, atau kontak pelaporan yang belum dikonfigurasi.

## Cara kerja

Alur minimum: pahami konteks, lakukan perubahan terarah, verifikasi sesuai
dampak, reviu, lalu laporkan hasil dan batasnya. Tool atau skill yang kebetulan
terpasang boleh membantu mencapai hasil itu. Kolega menyelesaikan pekerjaan
yang sama lewat perintah dan proses di repo ini.

- Pahami konteks dari kode, test, package script, dan diff sebelum mengubah.
  Cari dulu; jangan membaca file besar utuh bila pencarian sudah cukup. Jika
  indeks `.codegraph/` ada di root, pakai untuk mencari simbol. Jika tidak ada,
  pakai pencarian teks di repo.
- Nyatakan asumsi yang bisa mengubah hasil. Bila ketidakjelasan menyentuh
  kontrak, data, izin, atau arsitektur: berhenti dan minta keputusan.
- Periksa working tree sebelum mengedit; perubahan yang sudah ada milik orang
  lain, jangan ditimpa.
- TDD untuk bug dan logika baru: reproduksi gagal → implementasi minimum →
  refactor tanpa mengubah perilaku.
- Urutan implementasi yang berlaku di repo ini: entity/port domain (hanya bila
  domain memang butuh) → test use case/helper → adapter Prisma + mapper →
  schema Zod → wiring di `application/composition/` → Route API → UI.
- **Jangan menjawab dari ingatan API Next.js versi lama.** Versi terpasang
  `16.4.4`. Sebelum menyentuh route handler, Server/Client Component,
  cache/revalidation, proxy, navigation, atau build config: baca dokumentasi
  yang dikirim bersama versi terpasang di `node_modules/next/dist/docs/`, lalu
  periksa implementasi aktual di `src/app/api/`, `proxy.ts`, dan test. Bila
  `node_modules` tidak tersedia, nyatakan keterbatasannya dan minta izin memakai
  dokumentasi resmi versi yang tepat.
- Validasi input di boundary, pertahankan objek domain immutable, pakai typed
  error, jangan menelan error.
- Ikuti struktur heading yang sudah ada di tiap dokumen. Artefak sesi tidak
  di-commit.
- Jalankan test paling sempit dahulu, lalu pemeriksaan yang proporsional.
  Matriks lengkap ada di [Verifikasi](#verifikasi). Laporkan command yang
  benar-benar dijalankan, hasilnya, skip, dan blocker. Jangan mengklaim
  pemeriksaan yang tidak dijalankan.

### Workflow lintas-agent

Jika `../../WORKFLOW.md` ada, repo ini berada di workspace pemilik: baca dan ikuti aturan workspace yang relevan sebagai tambahan. Jika tidak ada, instruksi dalam repo ini sudah cukup; ketiadaan dokumen atau tool workspace bukan penghalang untuk mengembangkan proyek.

Invariant, keamanan, dan verifikasi di file ini tetap berlaku di kedua
lingkungan. Jika aturan tambahan bertentangan dengan aturan repo, jelaskan
konfliknya. Jangan melemahkan invariant, keamanan, atau verifikasi.

Reviu independen sebelum serah terima. Jika sesi berjalan di herdr, reviu
lewat annotator dan tangani `request_changes` atau `reject` sebelum
melanjutkan.

## Verifikasi

| Perubahan | Verifikasi minimum |
|---|---|
| Pure helper/entity/use case | test unit terarah + invalid/boundary case; `bun run check` |
| Route, validation, authz | test route/guard, status dan envelope error/success; `bun run check` |
| Prisma repository/schema/migrasi | test mapping/integritas; `db:generate` bila schema berubah; `bun run test:integration` hanya ke DB uji worktree; review SQL migrasi |
| Sync payload/route/outbox | contract/route test + `bun run test:coverage` (gate sync 80%); bila locking/transaksi berubah, `bun run test:integration` |
| ABK/PAK import | parser, plan, boundary, database-import test; verifikasi preview/apply, blocker, idempotensi, transaksi, masking PII |
| Role/scope KEPALA | `tests/authz.test.ts`, `tests/roles.test.ts`, actor/scope test, dan empty-scope behavior |
| UI/chart/form | test presenter/helper relevan, `bun run check`, pemeriksaan manual responsif/keyboard/loading/empty/error; perubahan peran/navigasi: `bun run test:e2e` (smoke matriks peran) |
| Lintas fitur | pemeriksaan terarah dulu, lalu `bun run check` dan `bun run test:coverage` |

`scripts/coverage-gate.ts` menegakkan dua gate coverage lewat `bun run test:coverage`
(ADR workspace 0003; hanya lines dan functions, karena `bun test --coverage` tidak
melaporkan branches maupun statements): threshold global untuk seluruh `src/` dan
`proxy.ts` ditambah floor per area (awalan path) di `scripts/coverage-thresholds.json`, sebesar baseline terukur
(lihat `docs/testing.md`; promosi sampai target 80% lewat suntingan yang ditinjau,
CI tidak menulis ulang angka), dan threshold 80% lines/functions khusus
`src/core/services/pegawai-change-log.ts` dan
`src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`. Target >=80%
berlaku untuk kode baru/berubah; global 80% belum tercapai.


Untuk dokumentasi saja: `git diff --check`, urutan heading, tautan di dalam repo, dan kecocokan perintah dengan manifest serta CI. Tidak perlu build atau test aplikasi.

## Definition of Done

Requirement dan acceptance criteria terpenuhi tanpa perubahan di luar lingkup ·
boundary input, authorization, object scope, typed error, transaksi, dan data
sensitif ditangani sesuai risiko · test baru/berubah mencakup happy path,
invalid input, dan edge case relevan · target >=80% kode baru/berubah dinilai,
dan gate sync 80% tetap hijau bila permukaan sync disentuh · test terarah lulus,
typecheck/lint/full test dijalankan sesuai matriks atau setiap skip dijelaskan ·
diff bebas whitespace error, secret, PII, generated noise, dan perubahan pihak
lain · dokumentasi/ADR diperbarui bila kontrak atau keputusan arsitektur berubah ·
tidak ada commit, push, merge, operasi destruktif, atau mutasi database oleh
agent · laporan akhir menyebut file yang berubah dan bukti verifikasi aktual.

## Rujukan

[README.md](README.md) adalah peta seluruh dokumentasi mendalam — arsitektur, model
data, API, kontrak Sync API, glosarium domain, dokumen per modul, dan ADR.
Kontrak sync lengkap ada di `docs/sync-api.md`, tetapi implementasi dan contract
test tetap sumber keputusan akhir.

Dokumen operasional: [development](docs/development.md), [testing](docs/testing.md), [operations](docs/operations.md), [database](docs/database.md), [arsitektur](docs/architecture.md), [PRODUCT](PRODUCT.md), [DESIGN](DESIGN.md).

Dokumen lain di `docs/`:

- [API](docs/api.md) — endpoint `/api/v1` dan `/api/sync/v1`, envelope sukses/error, dan status auth per route.
- [Sync API](docs/sync-api.md) — kontrak snapshot/changes untuk konsumen replika data pegawai.
- [Glosarium](docs/glossary.md) — istilah domain yang dipakai di nama use case, tipe, dan variabel.
- [Fondasi kepegawaian](docs/fondasi-kepegawaian.md) — catatan keputusan kepemilikan fakta pegawai dan jabatan; status implementasi di dalamnya bisa tertinggal dari kode.
- [Layanan kepegawaian](docs/layanan-kepegawaian.md) — catatan keputusan kontrak produk layanan (antrean, konsultasi, permintaan, pustaka); status implementasi di dalamnya bisa tertinggal dari kode.
- [`docs/modules/`](docs/modules/) — spec dan catatan per modul; berkas `*-plan.md` adalah artefak rencana, bukan kontrak.
- [`docs/adr/`](docs/adr/) — keputusan arsitektur; ADR yang digantikan tetap disimpan sebagai riwayat.
- [`docs/agents/`](docs/agents/) — konfigurasi skill Matt: issue tracker, label triage, dan dokumen domain.

<!-- SKILL-ROUTING:START -->
## Skills

`.claude/skills/` tidak ikut clone, kecuali `verify-menara` yang dilacak git.
Blok ini dirawat manual. Pakai skill hanya jika terpasang. Pekerjaan di kolom kanan tetap dilakukan tanpa skill itu.
Perubahan visual mengikuti [DESIGN.md](DESIGN.md) dan design system BPS
(salinan registry di `src/presentation/components/ui/`).

| Skill | Pekerjaan |
|---|---|
| `prisma-cli` | Migrasi, seed, `db push`, dan generate memakai skrip `bun run db:*` serta `docs/development.md`. Mutasi database tetap butuh permintaan eksplisit dan pemeriksaan `DATABASE_URL`. |
| `prisma-client-api` | Query yang menyentuh relasi, `$transaction`, atau tipe hasil mengikuti adapter serta mapper yang ada dan `docs/database.md`. Jangan menyusunnya dari ingatan versi lain. |
| `vercel-composition-patterns` | API komponen yang dipakai ulang lintas modul mengikuti komponen di `src/presentation/` dan `DESIGN.md`. |
| `verify-menara` | Membuktikan fitur seperti dipakai pengguna: launch di port bebas dengan DB uji `_verify`, Playwright headless, bukti di `test-results/verify/<feature-id>/`. Wajib untuk tier complex/high-risk. Bukti drive hanya boleh dipakai ulang bila revisi sumber (termasuk diff lokal), cakupan, dan environment sama serta artefak asli tersedia. Peta fitur di `.claude/skills/verify-menara/features/`. |
| `vercel-react-best-practices` | Performa Server/Client Component: hindari waterfall fetch, re-render yang tidak perlu, dan bundle klien yang memuat kerja server. Ukur dari pola yang sudah ada di `src/app` dan `src/presentation`. |

<!-- SKILL-ROUTING:END -->

## Agent skills

Konfigurasi untuk skill engineering Matt Pocock (`to-tickets`, `to-spec`,
`triage`, `grill-with-docs`, `improve-codebase-architecture`, `wayfinder`).
Invariant repo di atas tetap berlaku; file di bawah hanya menyatakan di mana
issue, label, dan dokumen domain berada.

### Issue tracker

GitHub Issues di `bpsprovkaltara/menara` lewat `gh`. Lihat `docs/agents/issue-tracker.md`.

### Triage labels

Lima label default: `needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`. Lihat `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` di root (belum ada, dibuat lazily oleh
`domain-modeling`), glosarium di `docs/glossary.md`, ADR di `docs/adr/`.
Lihat `docs/agents/domain.md`.

<!-- NEXT-AGENTS-MD-START -->[Next.js Docs Index]|root: ./node_modules/next/dist/docs|STOP. What you remember about Next.js is WRONG for this project. Always search docs and read before any task.|If those docs are missing, run bun install from the repo root so node_modules/next/dist/docs exists. Do not regenerate this file; that would overwrite the project instructions above.|01-app:{04-glossary.md}|01-app/01-getting-started:{01-installation.md,02-project-structure.md,03-layouts-and-pages.md,04-linking-and-navigating.md,05-server-and-client-components.md,06-fetching-data.md,07-mutating-data.md,08-caching.md,09-revalidating.md,10-error-handling.md,11-css.md,12-images.md,13-fonts.md,14-metadata-and-og-images.md,15-route-handlers.md,16-proxy.md,17-deploying.md,18-upgrading.md}|01-app/02-guides:{adopting-partial-prefetching.md,ai-agents.md,analytics.md,authentication-with-cache-components.md,authentication.md,backend-for-frontend.md,building.md,caching-without-cache-components.md,cdn-caching.md,ci-build-caching.md,content-security-policy.md,css-in-js.md,custom-server.md,data-security.md,debugging.md,deploying-to-platforms.md,draft-mode.md,environment-variables.md,forms.md,how-revalidation-works.md,incremental-static-regeneration-cache-components.md,incremental-static-regeneration.md,instant-navigation.md,instrumentation.md,interactive-apps.md,internationalization.md,json-ld.md,lazy-loading.md,local-development.md,mcp.md,mdx.md,memory-usage.md,migrating-to-cache-components.md,multi-tenant.md,multi-zones.md,offline-support.md,open-telemetry.md,optimizing-prefetching.md,package-bundling.md,ppr-platform-guide.md,prefetching.md,preserving-ui-state.md,preventing-flash-before-hydration.md,production-checklist.md,progressive-web-apps.md,public-static-pages.md,redirecting.md,rendering-philosophy.md,sass.md,scripts.md,self-hosting.md,server-actions.md,server-and-client-boundary.md,single-page-applications.md,static-exports.md,streaming.md,tailwind-v3-css.md,third-party-libraries.md,videos.md,view-transitions.md}|01-app/02-guides/client-side-data-fetching:{swr.md,tanstack-query.md}|01-app/02-guides/migrating:{app-router-migration.md,from-create-react-app.md,from-vite.md}|01-app/02-guides/testing:{cypress.md,jest.md,playwright.md,vitest.md}|01-app/02-guides/upgrading:{codemods.md,version-14.md,version-15.md,version-16.md}|01-app/03-api-reference:{07-edge.md,08-turbopack.md}|01-app/03-api-reference/01-directives:{use-cache-private.md,use-cache-remote.md,use-cache.md,use-client.md,use-server.md}|01-app/03-api-reference/02-components:{font.md,form.md,image.md,link.md,script.md}|01-app/03-api-reference/03-file-conventions/01-metadata:{app-icons.md,manifest.md,opengraph-image.md,robots.md,sitemap.md}|01-app/03-api-reference/03-file-conventions/02-route-segment-config:{dynamicParams.md,instant.md,maxDuration.md,preferredRegion.md,prefetch.md,runtime.md}|01-app/03-api-reference/03-file-conventions:{default.md,dynamic-routes.md,error.md,forbidden.md,instrumentation-client.md,instrumentation.md,intercepting-routes.md,layout.md,loading.md,mdx-components.md,middleware.md,not-found.md,page.md,parallel-routes.md,proxy.md,public-folder.md,route-groups.md,route.md,src-folder.md,template.md,unauthorized.md}|01-app/03-api-reference/04-functions:{after.md,cacheLife.md,cacheTag.md,catchError.md,connection.md,cookies.md,draft-mode.md,fetch.md,forbidden.md,generate-image-metadata.md,generate-metadata.md,generate-sitemaps.md,generate-static-params.md,generate-viewport.md,headers.md,image-response.md,io.md,next-request.md,next-response.md,next-root-params.md,not-found.md,permanentRedirect.md,redirect.md,refresh.md,revalidatePath.md,revalidateTag.md,unauthorized.md,unstable_cache.md,unstable_noStore.md,unstable_rethrow.md,updateTag.md,use-link-status.md,use-offline.md,use-params.md,use-pathname.md,use-report-web-vitals.md,use-router.md,use-search-params.md,use-selected-layout-segment.md,use-selected-layout-segments.md,userAgent.md}|01-app/03-api-reference/05-config/01-next-config-js:{adapterPath.md,allowedDevOrigins.md,appDir.md,assetPrefix.md,authInterrupts.md,basePath.md,cacheComponents.md,cacheHandlers.md,cacheLife.md,cacheMaxMemorySize.md,compress.md,crossOrigin.md,cssChunking.md,deploymentId.md,devIndicators.md,distDir.md,env.md,expireTime.md,exportPathMap.md,generateBuildId.md,generateEtags.md,headers.md,htmlLimitedBots.md,httpAgentOptions.md,images.md,incrementalCacheHandlerPath.md,inlineCss.md,instrumentationClientInject.md,logging.md,mdxRs.md,onDemandEntries.md,optimizePackageImports.md,output.md,outputHashSalt.md,pageExtensions.md,partialPrefetching.md,poweredByHeader.md,prefetchInlining.md,productionBrowserSourceMaps.md,proxyClientMaxBodySize.md,reactCompiler.md,reactMaxHeadersLength.md,reactStrictMode.md,redirects.md,rewrites.md,sassOptions.md,serverActions.md,serverComponentsHmrCache.md,serverExternalPackages.md,staleTimes.md,staticGeneration.md,supportsImmutableAssets.md,taint.md,trailingSlash.md,transpilePackages.md,turbopack.md,turbopackChunking.md,turbopackFileSystemCache.md,turbopackIgnoreIssue.md,turbopackLocalPostcssConfig.md,turbopackMemoryEviction.md,turbopackRustReactCompiler.md,typedRoutes.md,typescript.md,urlImports.md,useLightningcss.md,useOffline.md,useTypeScriptCli.md,webVitalsAttribution.md,webpack.md}|01-app/03-api-reference/05-config:{02-typescript.md,03-eslint.md}|01-app/03-api-reference/06-cli:{create-next-app.md,next.md}|01-app/03-api-reference/07-adapters:{01-configuration.md,02-creating-an-adapter.md,03-api-reference.md,04-testing-adapters.md,05-routing-with-next-routing.md,06-implementing-ppr-in-an-adapter.md,07-runtime-integration.md,08-invoking-entrypoints.md,09-output-types.md,10-routing-information.md,11-use-cases.md,12-immutable-static-assets.md}|02-pages/01-getting-started:{01-installation.md,02-project-structure.md,04-images.md,05-fonts.md,06-css.md,11-deploying.md}|02-pages/02-guides:{analytics.md,authentication.md,babel.md,ci-build-caching.md,content-security-policy.md,css-in-js.md,custom-server.md,debugging.md,draft-mode.md,environment-variables.md,forms.md,incremental-static-regeneration.md,instrumentation.md,internationalization.md,lazy-loading.md,mdx.md,multi-zones.md,open-telemetry.md,package-bundling.md,post-css.md,preview-mode.md,production-checklist.md,redirecting.md,sass.md,scripts.md,self-hosting.md,static-exports.md,tailwind-v3-css.md,third-party-libraries.md}|02-pages/02-guides/migrating:{app-router-migration.md,from-create-react-app.md,from-vite.md}|02-pages/02-guides/testing:{cypress.md,jest.md,playwright.md,vitest.md}|02-pages/02-guides/upgrading:{codemods.md,version-10.md,version-11.md,version-12.md,version-13.md,version-14.md,version-9.md}|02-pages/03-building-your-application/01-routing:{01-pages-and-layouts.md,02-dynamic-routes.md,03-linking-and-navigating.md,05-custom-app.md,06-custom-document.md,07-api-routes.md,08-custom-error.md}|02-pages/03-building-your-application/02-rendering:{01-server-side-rendering.md,02-static-site-generation.md,04-automatic-static-optimization.md,05-client-side-rendering.md}|02-pages/03-building-your-application/03-data-fetching:{01-get-static-props.md,02-get-static-paths.md,03-get-server-side-props.md,05-client-side.md}|02-pages/03-building-your-application/06-configuring:{12-error-handling.md}|02-pages/04-api-reference:{06-edge.md,08-turbopack.md}|02-pages/04-api-reference/01-components:{font.md,form.md,head.md,image-legacy.md,image.md,link.md,script.md}|02-pages/04-api-reference/02-file-conventions:{instrumentation.md,proxy.md,public-folder.md,src-folder.md}|02-pages/04-api-reference/03-functions:{catchError.md,get-initial-props.md,get-server-side-props.md,get-static-paths.md,get-static-props.md,next-request.md,next-response.md,use-params.md,use-report-web-vitals.md,use-router.md,use-search-params.md,userAgent.md}|02-pages/04-api-reference/04-config/01-next-config-js:{adapterPath.md,allowedDevOrigins.md,assetPrefix.md,basePath.md,bundlePagesRouterDependencies.md,compress.md,crossOrigin.md,deploymentId.md,devIndicators.md,distDir.md,env.md,exportPathMap.md,generateBuildId.md,generateEtags.md,headers.md,httpAgentOptions.md,images.md,logging.md,onDemandEntries.md,optimizePackageImports.md,output.md,pageExtensions.md,poweredByHeader.md,productionBrowserSourceMaps.md,proxyClientMaxBodySize.md,reactStrictMode.md,redirects.md,rewrites.md,serverExternalPackages.md,trailingSlash.md,transpilePackages.md,turbopack.md,turbopackChunking.md,typescript.md,urlImports.md,useLightningcss.md,useTypeScriptCli.md,webVitalsAttribution.md,webpack.md}|02-pages/04-api-reference/04-config:{01-typescript.md,02-eslint.md}|02-pages/04-api-reference/05-cli:{create-next-app.md,next.md}|02-pages/04-api-reference/06-adapters:{01-configuration.md,02-creating-an-adapter.md,03-api-reference.md,04-testing-adapters.md,05-routing-with-next-routing.md,06-runtime-integration.md,07-invoking-entrypoints.md,08-output-types.md,09-routing-information.md,10-use-cases.md}|03-architecture:{accessibility.md,fast-refresh.md,nextjs-compiler.md,supported-browsers.md}|04-community:{01-contribution-guide.md,02-rspack.md}<!-- NEXT-AGENTS-MD-END -->
