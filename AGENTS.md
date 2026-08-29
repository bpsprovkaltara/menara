# Panduan Agent — Menara

Sistem Informasi Kepegawaian BPS Provinsi Kalimantan Utara: data pegawai,
ABK/formasi, kenaikan pangkat dan PAK, mutasi, tugas belajar, dokumen
kepegawaian, dan dashboard pimpinan. Berlaku untuk seluruh repositori, agent
mana pun. Perubahan sekecil mungkin, keamanan data diutamakan, Clean
Architecture dijaga.

## Arsitektur

Next.js `16.2.6` App Router + React `19.2.4`, TypeScript strict, Node >=20
(image deployment Node 22), pnpm `10.30.0`. PostgreSQL lewat Prisma `7.8` +
`@prisma/adapter-pg`; client digenerate ke `src/generated/prisma`, diimpor
sebagai `@/generated/prisma/client`. Auth NextAuth v5 beta. UI
`@bpsprovkaltara/design-system` + Tailwind v4 + `lucide-react` + `motion`.
Chart ECharts 6. Form react-hook-form + zod v4. Workbook `@e965/xlsx`. Test
Vitest 4 environment Node. Alias `@/*` → `src/*`.

`@tanstack/react-query` ada di manifest tapi **belum dipakai di `src/`** —
mengadopsinya butuh keputusan eksplisit, bukan diputuskan sambil lalu.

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
| Delivery/UI | `src/app/`, `src/components/`, `src/shared/` — route, page, komponen, schema Zod, hook, helper presentasi |

Composition root memang boleh mengimpor domain dan adapter konkret; itu memang
tugasnya. Pipeline impor di `app/api/v1/import/*/_service.ts` dan route sync di
`app/api/sync/v1/` adalah orkestrasi khusus yang sudah ada — **jangan
menjadikannya preseden** untuk route CRUD yang mengakses Prisma langsung.

Alur request normal:
`proxy.ts → route handler → authz → Zod → resolver/composition → use case → repository port → Prisma adapter → unwrap → response helper`

## Sumber kebenaran

Urutan saat sumber berbeda: (1) permintaan pengguna saat ini dan invariant
keamanan di dokumen ini; (2) `package.json`, `pnpm-lock.yaml`, `next.config.ts`,
`tsconfig.json`, `prisma.config.ts`, `prisma/schema.prisma`, migrasi,
`vitest*.config.ts`; (3) implementasi dan test aktual di `src/` dan `tests/`;
(4) `docs/README.md` dan ADR.

Dokumen lama bisa tertinggal. Contoh nyata: rujukan `middleware.ts` atau guard
yang mengembalikan `NextResponse` **bukan** pola aplikasi saat ini. Ikuti
kode/config aktif dan laporkan dokumen yang perlu diperbarui. Jangan mengarang
fitur, command, endpoint, gate CI, atau jaminan coverage.

## Perintah

Semua terverifikasi ada di `package.json`.

```bash
pnpm dev · pnpm build · pnpm start
pnpm type-check · pnpm lint
pnpm test · pnpm test:watch
pnpm test:sync:concurrency · pnpm test:sync:coverage

pnpm db:generate · pnpm db:migrate · pnpm db:push · pnpm db:seed · pnpm db:studio
pnpm db:import · pnpm db:import-abk · pnpm db:import-pak
pnpm db:backfill-changelog · pnpm db:migrate-skp · pnpm api-client:create
```

`db:migrate`, `db:push`, seed/import/backfill, dan pembuatan API client
**mengubah state eksternal**. Terdaftar di sini bukan berarti boleh dijalankan;
butuh permintaan eksplisit dan verifikasi `DATABASE_URL` lebih dulu.

## Invariant dan alur

### Route V2

`proxy.ts` di root adalah coarse gate — **bukan** `middleware.ts`. Matcher saat
ini `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`. Proxy bukan
pengganti authorization: setiap route dan Server Function tetap memeriksa izin
sendiri, termasuk object-level.

Route baru di `src/app/api/v1/` mengikuti urutan
`guard → parse/validate → resolve/execute → unwrap → response helper`:

- `requireSession`, `requireWrite`, `requireRole` melempar
  `AuthenticationError`/`AuthorizationError` terketik. Pola
  `if (session instanceof NextResponse) return session` **sudah tidak berlaku**;
  guard tidak mengembalikan response.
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

Untuk KEPALA selalu panggil `resolveUnitScopeForSession()` pada data yang harus
dibatasi. `string[]` = subtree unit yang dipimpin. `[]` adalah **scope kosong
yang sah** — tampilkan `scope-empty-state` eksplisit; jangan pernah mengubahnya
jadi query tak terbatas dan jangan menampilkan tabel kosong tanpa penjelasan.
`null` berarti tanpa pembatasan dan hanya relevan untuk role non-KEPALA yang
diizinkan. Untuk rekomendasi dan usulan kenaikan pangkat, izin actor dan scope
objek diperiksa **bersama**.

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

Seluruh penurunan jenis/jenjang dan normalisasi ejaan ada di
`src/shared/utils/jabatan.ts` — jangan membuat tabel ejaan baru di tempat lain.
Nama sumber yang belum dikenal saat impor adalah **blocker**, bukan baris
katalog baru; selesaikan dengan menambah alias lewat `/perencanaan/jabatan`.
Penempatan pegawai **tidak pernah** diturunkan dari teks `Pegawai.jabatan`.
Lihat `docs/decisions/2026-08-29-katalog-jabatan-kanonis.md`.

## Keamanan dan kontrak

Secret hanya dari environment — jangan hardcode, cetak, log, atau memasukkan
`.env` ke diff. Query lewat Prisma/parameterized; raw SQL wajib parameterized.
Verifikasi authentication, authorization actor, object-level scope, dan status
soft delete. **Jangan melemahkan `proxy.ts`, guard route, API-client scope,
validasi upload, atau masking hanya supaya test lewat.** Mutasi PAK/ABK, audit
log, outbox, dan perubahan status yang saling terkait harus atomik. Error publik
tidak boleh membocorkan stack, SQL, credential, atau PII; detail diagnostik
hanya di server dan tetap tanpa PII.

Integration test database hanya di localhost/127.0.0.1 dengan nama **persis
`menara_test`** — bukan development bersama, bukan production.

UI: bangun dari `@bpsprovkaltara/design-system`, composite lokal di
`src/components/ui/`, chrome layout di `src/components/layout/`. Semua chart
lewat wrapper `src/components/charts/echart.tsx` — jangan mengimpor `echarts`
langsung di page/feature. Satu schema Zod dari `src/shared/validations/` dipakai
bersama form dan route bila kontraknya sama. Jaga semantic HTML, label,
keyboard/focus, kontras, loading/empty/error state, responsif, dan
reduced-motion. Side toolbar atau tombol tepi kanan harus flush ke batas kanan
viewport dengan efek seolah sebagian terpotong. Jangan membawa data tanpa scope
ke Client Component — filter di server/use case dulu.

## Cara kerja

- Nyatakan asumsi yang bisa mengubah hasil. Bila ketidakjelasan menyentuh
  kontrak, data, izin, atau arsitektur: berhenti dan minta keputusan.
- Periksa working tree sebelum mengedit; perubahan yang sudah ada milik orang
  lain, jangan ditimpa.
- TDD untuk bug dan logika baru: reproduksi gagal → implementasi minimum →
  refactor tanpa mengubah perilaku.
- Urutan implementasi yang berlaku di repo ini: entity/port domain (hanya bila
  domain memang butuh) → test use case/helper → adapter Prisma + mapper →
  schema Zod → wiring di `application/composition/` → Route V2 → UI.
- **Jangan menjawab dari ingatan API Next.js versi lama.** Versi terpasang
  `16.2.6`. Sebelum menyentuh route handler, Server/Client Component,
  cache/revalidation, proxy, navigation, atau build config: baca dokumentasi
  yang dikirim bersama versi terpasang di `node_modules/next/dist/docs/`, lalu
  periksa implementasi aktual di `src/app/api/`, `proxy.ts`, dan test. Bila
  `node_modules` tidak tersedia, nyatakan keterbatasannya dan minta izin memakai
  dokumentasi resmi versi yang tepat.
- Validasi input di boundary, pertahankan objek domain immutable, pakai typed
  error, jangan menelan error.
- Jalankan test paling sempit dahulu, lalu pemeriksaan yang proporsional.
- Laporkan command yang benar-benar dijalankan, hasilnya, skip, dan blocker.
  Jangan mengklaim pemeriksaan yang tidak dijalankan.

## Verifikasi

| Perubahan | Verifikasi minimum |
|---|---|
| Pure helper/entity/use case | test unit terarah + invalid/boundary case; `pnpm type-check` |
| Route, validation, authz | test route/guard, status dan envelope error/success; `pnpm type-check`; `pnpm lint` |
| Prisma repository/schema/migrasi | test mapping/integritas; `db:generate` bila schema berubah; integration hanya ke `menara_test`; review SQL migrasi |
| Sync payload/route/outbox | contract/route test + `pnpm test:sync:coverage`; bila locking/transaksi berubah, `pnpm test:sync:concurrency` |
| ABK/PAK import | parser, plan, boundary, database-import test; verifikasi preview/apply, blocker, idempotensi, transaksi, masking PII |
| Role/scope KEPALA | `tests/authz.test.ts`, `tests/roles.test.ts`, actor/scope test, dan empty-scope behavior |
| UI/chart/form | test presenter/helper relevan, lint + type-check, pemeriksaan manual responsif/keyboard/loading/empty/error; jangan mengarang script E2E yang tidak ada |
| Lintas fitur | pemeriksaan terarah dulu, lalu `pnpm test`, `pnpm type-check`, `pnpm lint` |

`vitest.sync.config.ts` benar-benar menegakkan threshold 80%
lines/functions/statements/branches, tapi **hanya** pada
`src/core/services/pegawai-change-log.ts` dan
`src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`. Config Vitest umum
tidak menetapkan global threshold. Target >=80% berlaku untuk kode baru/berubah
— jangan menyebutnya gate global yang sudah ditegakkan.

## Definition of Done

Requirement dan acceptance criteria terpenuhi tanpa perubahan di luar lingkup ·
boundary input, authorization, object scope, typed error, transaksi, dan data
sensitif ditangani sesuai risiko · test baru/berubah mencakup happy path,
invalid input, dan edge case relevan · target >=80% kode baru/berubah dinilai,
dan gate sync 80% tetap hijau bila permukaan sync disentuh · test terarah lulus,
type-check/lint/full test dijalankan sesuai matriks atau setiap skip dijelaskan ·
diff bebas whitespace error, secret, PII, generated noise, dan perubahan pihak
lain · dokumentasi/ADR diperbarui bila kontrak atau keputusan arsitektur berubah ·
tidak ada commit, push, merge, operasi destruktif, atau mutasi database oleh
agent · laporan akhir menyebut file yang berubah dan bukti verifikasi aktual.

## Workflow lintas-agent

- Baca `../../WORKFLOW.md` sebelum memulai perubahan.
- Untuk detail mode/scope dan quality gate, buka `../../PLAYBOOKS.md` bila relevan.
- Berlaku sama di Claude Code dan OpenCode — keduanya membaca file ini dan
  skill di `.claude/skills/`. Jangan menganggap capability tool tersedia tanpa
  memeriksa runtime aktif.
- OpenCode tidak memuat `../../WORKFLOW.md` otomatis; baca sendiri saat memulai.

## Rujukan

`docs/README.md` adalah indeks seluruh dokumentasi mendalam — arsitektur, model
data, API, kontrak Sync API, glosarium domain, dokumen per modul, dan ADR.
Kontrak sync lengkap ada di `docs/SYNC-API.md`, tetapi implementasi dan contract
test tetap sumber keputusan akhir.

<!-- SKILL-ROUTING:START -->
## Skills

Skill khusus repo ini ada di `.claude/skills/` dan otomatis terbaca Claude Code
maupun OpenCode saat sesi dibuka dari root repo ini. Skill metodologi (Superpowers,
`documentation-lookup`, dll.) global — tidak diulang di sini.

| Skill | Kondisi Pemicu (Trigger) |
|---|---|
| `impeccable` | Buka sebelum menyentuh file di `src/components/` atau `src/app/**/page.tsx` yang mengubah tampilan/hierarki/state kosong UI |
| `prisma-cli` | Buka sebelum menjalankan command migrasi, seeding, db push, atau generate Prisma |
| `prisma-client-api` | Buka sebelum menulis query Prisma apa pun yang menyentuh relasi, `$transaction`, atau tipe hasil — jangan menjawab dari ingatan |
| `tanstack-query` | Repo ini punya `@tanstack/react-query` di manifest tapi belum dipakai di `src/`. Buka skill ini hanya kalau adopsinya sudah diputuskan eksplisit |
| `vercel-composition-patterns` | Buka sebelum merancang atau refactoring komponen reusable lintas modul (compound components, render props) |
| `vercel-react-best-practices` | Buka saat mengoptimalkan performa Server/Client Components, re-render, waterfall data fetching, atau bundle size |
<!-- SKILL-ROUTING:END -->
