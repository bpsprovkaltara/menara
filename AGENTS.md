# Panduan Agen Codex — Menara

Menara adalah Sistem Informasi Kepegawaian BPS Provinsi Kalimantan Utara untuk data pegawai, ABK/formasi, kenaikan pangkat dan PAK, mutasi, tugas belajar, dokumen kepegawaian, serta dashboard pimpinan. Bertindaklah sebagai senior software engineer yang mengutamakan ketepatan, perubahan kecil, keamanan data, dan Clean Architecture.

Dokumen ini mandiri. Jangan mengandalkan instruksi silang dari `CLAUDE.md`.

## 1. Cara bekerja

- Pahami permintaan dan nyatakan asumsi yang dapat mengubah hasil. Jika pilihan yang belum ditentukan berdampak material, berhenti dan minta keputusan.
- Buat perubahan minimum yang memenuhi tujuan. Jangan merapikan, mengganti nama, atau memformat kode di luar lingkup.
- Periksa working tree sebelum mengedit. Perubahan yang sudah ada adalah milik pengguna atau agen lain; jangan ditimpa atau dibatalkan.
- Gunakan test-driven development untuk bug dan logika baru: buat reproduksi gagal, implementasi minimum, lalu refaktor tanpa mengubah perilaku.
- Validasi input di batas sistem, pertahankan objek domain immutable, dan jangan menelan error.
- Jangan membuat fitur, command, endpoint, gate CI, atau jaminan coverage yang tidak ada.
- Jangan menjalankan operasi destruktif (`git reset --hard`, `git checkout --`, `prisma migrate reset`, penghapusan rekursif, hard delete data) serta jangan commit, push, merge, atau membuka PR. Tinggalkan perubahan di working tree untuk ditinjau pengguna.

## 2. Sumber kebenaran

Gunakan urutan berikut ketika sumber berbeda:

1. Permintaan pengguna saat ini dan invariant keamanan dalam panduan ini.
2. Manifest dan konfigurasi: `package.json`, `pnpm-lock.yaml`, `next.config.ts`, `tsconfig.json`, `prisma.config.ts`, `prisma/schema.prisma`, migrasi, serta `vitest*.config.ts`.
3. Implementasi dan test aktual di `src/` dan `tests/`.
4. Dokumen domain di `docs/`, ADR, `README.md`, lalu graph pengetahuan sebagai alat navigasi.

Dokumen lama dapat tertinggal dari implementasi. Contohnya, rujukan
`middleware.ts` atau guard yang mengembalikan `NextResponse` bukan pola aplikasi
saat ini. Jika menemukan konflik, ikuti kode/config yang aktif dan laporkan
dokumentasi yang perlu diperbarui.

## 3. Stack yang berlaku

| Area | Pilihan aktual |
| --- | --- |
| Framework | Next.js `16.2.6` App Router, React `19.2.4`, TypeScript strict |
| Runtime | Node.js ≥20; image deployment memakai Node 22 |
| Package manager | pnpm `10.30.0`; gunakan command `pnpm` |
| Database | PostgreSQL, Prisma `7.8`, `@prisma/adapter-pg` |
| Prisma Client | generator `prisma-client` ke `src/generated/prisma`; gunakan `@/generated/prisma/client` |
| Auth | NextAuth v5 beta |
| UI | `@bpsprovkaltara/design-system`, Tailwind CSS v4, `lucide-react`, `motion` |
| Chart | ECharts 6 melalui wrapper `src/components/charts/echart.tsx` |
| Form/validasi | react-hook-form, zod v4, `@hookform/resolvers` |
| Workbook | `@e965/xlsx` untuk impor ABK/PAK |
| Test | Vitest 4, environment Node |

Alias `@/*` menunjuk ke `src/*`. Jangan memperkenalkan penggunaan `@tanstack/react-query`; paket itu ada di manifest tetapi belum digunakan di `src/`, sehingga adopsinya memerlukan keputusan eksplisit.

## 4. Arsitektur Bersih (Clean Architecture)

Aturan dependensi utamanya: domain tetap di dalam dan tidak mengetahui UI, HTTP, Next.js, atau Prisma repository konkret. Alur eksekusi tidak boleh disalahartikan sebagai arah dependensi.

| Lapisan | Lokasi dan invariant |
| --- | --- |
| Domain | `src/core/entities/`, `repositories/`, `use-cases/`, `errors/`, `services/`. Entity dan aturan bisnis bebas framework. Repository adalah port/interface. |
| Result | `src/shared-kernel/result.ts`. Use case mengembalikan `Promise<Result<T, DomainError>>`; kegagalan bisnis yang diharapkan tidak dilempar dari use case. |
| Application | `src/application/composition/<domain>.ts` adalah composition root yang memasangkan use case dengan Prisma repository. Route CRUD tidak membuat repository sendiri. |
| HTTP adapter | `src/interface-adapters/http/`: `withErrorMapping`, `mapErrorToHttp`, `unwrap`, serta helper `ok`/`created`/`noContent`. |
| Infrastructure | `src/infrastructure/database/repositories/` mengimplementasikan port domain dan memetakan record Prisma ke entity; auth dan pipeline workbook berada di `src/infrastructure/`. |
| Delivery/UI | `src/app/`, `src/components/`, dan `src/shared/` berisi route, page, komponen, schema Zod, hook, dan helper presentasi. |

Composition root boleh mengimpor domain dan implementation adapter untuk wiring. Pipeline impor yang sudah ada di `app/api/v1/import/*/_service.ts` mengorkestrasi parser dan transaksi khusus; jangan menjadikannya preseden untuk route CRUD yang mengakses Prisma langsung. Route sync di `app/api/sync/v1/` adalah pengecualian terbatas karena membaca changelog/outbox.

Alur request normal:

`proxy.ts → route handler → authz → Zod → resolver/composition → use case → repository port → Prisma adapter → unwrap → response helper`

## 5. Next.js 16 dan Route V2

- Entry point coarse gate adalah `proxy.ts` di root, bukan `middleware.ts`.
- Matcher saat ini mencakup `/dashboard/:path*`, `/api/v1/:path*`, dan `/api/internal/:path*`.
- Proxy bukan pengganti authorization pada route atau Server Function. Setiap boundary tetap memeriksa izin.
- Jangan mengandalkan ingatan versi Next.js lama; periksa dokumentasi lokal yang sesuai di `node_modules/next/dist/docs/`, terutama konvensi file, route handler, caching, dan proxy.

Semua route baru di `src/app/api/v1/` mengikuti urutan:

`guard → parse/validate → resolve/execute → unwrap → response helper`

```ts
import { type NextRequest } from "next/server";
import { ValidationError } from "@/application/errors/ValidationError";
import { resolveCreateXxxUseCase } from "@/application/composition/xxx";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { requireWrite } from "@/shared/lib/authz";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const session = await requireWrite();
    const parsed = createXxxSchema.safeParse(
      await req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const item = unwrap(
      await resolveCreateXxxUseCase().execute({
        ...parsed.data,
        createdById: session.user.id,
      }),
    );
    return created(item.toJSON());
  });
}
```

Invariant route:

- `requireSession`, `requireWrite`, dan `requireRole` melempar `AuthenticationError`/`AuthorizationError` terketik. Jangan menguji `session instanceof NextResponse` dan jangan mengembalikan response dari guard.
- Route tidak perlu mengimpor `NextResponse`; success memakai `ok`, `created`, atau `noContent`, sedangkan error dipetakan `withErrorMapping`.
- Query memakai `schema.safeParse(Object.fromEntries(req.nextUrl.searchParams))`.
- Entity diserialisasi dengan `toJSON()`. Metadata list diberikan sebagai argumen kedua `ok(data, meta)`.
- Error code stabil dipetakan menjadi 400/401/403/404/409; throw yang tidak dikenal menjadi 500.

## 6. Auth, role, dan scope KEPALA

Role aktif adalah `SUPER_ADMIN`, `ADMIN`, `KEPALA`, atau `PEGAWAI`. Guard API membaca ulang `activeRole` dari database dan menolak user nonaktif/soft-deleted.

| Role | Hak utama |
| --- | --- |
| `SUPER_ADMIN` | Administrasi dan write penuh, termasuk operasi yang secara eksplisit dibatasi ke superadmin. |
| `ADMIN` | HR read/write melalui `requireHrRead`/`requireWrite`; dapat mengelola role `KEPALA` dan `PEGAWAI`. |
| `KEPALA` | Akses dashboard dan workflow pimpinan yang diizinkan secara eksplisit; bukan anggota `WRITE_ROLES`. Dapat menjalankan transisi persetujuan/rekomendasi yang memang mengizinkan KEPALA. |
| `PEGAWAI` | Akses employee-facing yang diizinkan, terutama `/saya`; tidak memperoleh akses dashboard administratif secara implisit. |

Untuk `KEPALA`, selalu panggil `resolveUnitScopeForSession()` pada data yang harus dibatasi:

- `null` berarti tidak dibatasi dan hanya relevan untuk role non-KEPALA yang diizinkan.
- `string[]` berisi subtree unit yang dipimpin.
- `[]` adalah scope kosong yang sah. Tampilkan `scope-empty-state` eksplisit; jangan menggantinya dengan query tak terbatas dan jangan tampilkan tabel kosong tanpa penjelasan.
- Authorization actor dan scope objek harus diperiksa bersama untuk rekomendasi dan usulan kenaikan pangkat.

Server Component memakai `requirePageRole()` yang redirect. Route HTTP memakai typed error guard. Jangan menukar kedua perilaku itu.

## 7. Sync API dan transactional outbox

Menara adalah source of truth data pegawai. Konsumen menggunakan Bearer API key per client yang disimpan dalam bentuk hash dan memerlukan scope `pegawai:read`.

- Initial load: `GET /api/sync/v1/pegawai/snapshot`. Gunakan keyset pagination; pertahankan `snapshotCursor` yang sama sampai semua halaman selesai.
- Incremental: `GET /api/sync/v1/pegawai/changes?since=<cursor>`. Cursor desimal monotonik; cursor di depan high-water mark adalah validation error.
- Payload changes adalah snapshot state, bukan diff. Konsumen melakukan upsert idempoten, commit transaksi lokal, baru menyimpan `nextCursor`.
- Mutasi pegawai dan entry `PegawaiChangeLog` harus ditulis dalam transaksi database yang sama melalui helper `src/core/services/pegawai-change-log.ts`. Advisory transaction lock menjaga urutan cursor sesuai urutan commit. Jangan menulis mutasi pegawai di luar pola transactional outbox.
- Soft delete dikirim sebagai tombstone `action: "DELETE"`/`deleted: true`. Konsumen menandai nonaktif dan tidak melakukan hard delete karena relasi historis harus tetap valid.
- Terapkan data minimization: jangan menambah field internal atau PII tanpa kebutuhan, threat review, scope, dan perubahan kontrak. Alamat, tanggal lahir, dan agama tidak diekspos. `nomorHp` adalah data terbatas. Jangan log payload sync atau credential.
- NIP dan PII pada error/report impor harus dimasking; jangan mengembalikan detail sensitif pada error publik.

Kontrak lengkap berada di `docs/SYNC-API.md`, tetapi implementation dan contract tests tetap menjadi sumber keputusan akhir.

## 8. Impor ABK dan PAK

Endpoint impor menerima multipart field `file`, hanya `.xls`/`.xlsx`, maksimal 20 MB, runtime Node, dan hanya `SUPER_ADMIN`/`ADMIN`. Alurnya selalu `preview` sebelum `apply`; `apply` harus membangun ulang plan dari file dan gagal bila masih ada blocker.

ABK:

- Parser berada di `src/infrastructure/abk/`; pencocokan pegawai menggunakan exact match atau override yang disetujui dan mendeteksi konflik satker/unmatched.
- Plan mencakup formasi, kebutuhan beserta detail jenjang, dan penugasan.
- Apply hanya dilakukan tanpa blocker dan seluruh perubahan dijalankan dalam satu transaksi Prisma.

PAK:

- Parser dan plan memvalidasi anchor, referensi jabatan/golongan/AK, konflik, rejected rows, serta drift kanonis.
- SHA-256 file menjadi identitas batch. Batch `APPLIED` yang sama menghasilkan `alreadyApplied`, bukan duplikasi.
- Update reference, pembuatan anchor `PenetapanPak`, audit log, dan status batch berada dalam satu transaksi.
- Report yang disimpan dan response preview wajib masking NIP/PII.

CLI `pnpm db:import-abk` dan `pnpm db:import-pak` tersedia untuk operasi terkontrol. Jangan menjalankan impor atau migrasi terhadap database apa pun tanpa permintaan eksplisit dan verifikasi `DATABASE_URL`.

## 9. UI dan design system

- Gunakan `@bpsprovkaltara/design-system` sebagai primitive utama. Composite lokal berada di `src/components/ui/`, chrome layout di `src/components/layout/`.
- Semua chart harus melalui `src/components/charts/echart.tsx`. Jangan mengimpor `echarts` langsung di page/feature.
- Gunakan satu schema Zod dari `src/shared/validations/` untuk form dan route bila kontraknya sama.
- Pertahankan aksesibilitas: label, focus state, keyboard, semantic HTML, kontras, loading/empty/error state, dan layout responsif.
- Side toolbar atau tombol tepi kanan harus flush ke batas kanan viewport dengan efek visual seolah sebagian terpotong.
- Jangan membawa data tanpa scope ke Client Component; filter di server/use case terlebih dahulu.

## 10. Keamanan dan invariant data

- Jangan hardcode, mencetak, atau commit secret/API key/password. `.env` tidak boleh masuk diff.
- Gunakan query Prisma/parameterized query; raw SQL wajib parameterized.
- Verifikasi authentication, authorization actor, object-level scope, dan status soft delete.
- Jangan melemahkan `proxy.ts`, guard route, API-client scope, atau validasi upload untuk membuat test lewat.
- PAK/ABK, audit log, outbox, dan perubahan status yang saling terkait harus atomik.
- Sanitasi pesan error publik; detail diagnostik hanya di server dan tetap tanpa PII.
- Untuk test database gunakan database bernama tepat `menara_test` pada localhost/127.0.0.1. Jangan arahkan test ke development bersama atau production.

## 11. Alur kerja Codex dan RTK

1. Baca instruksi repo dan status working tree.
2. Cari dengan `rg`/`rg --files`; gunakan source/config/test, bukan asumsi.
3. Untuk pekerjaan kompleks, tulis rencana singkat dengan kriteria verifikasi.
4. Semua command shell harus diawali `rtk`, misalnya `rtk git status --short` dan `rtk pnpm test`.
5. Edit file dengan `apply_patch`; pertahankan perubahan pihak lain.
6. Jalankan test paling sempit dahulu, lalu pemeriksaan yang proporsional.
7. Tinjau `rtk git diff --check`, `rtk git diff -- <files>`, dan status akhir.
8. Laporkan command yang benar-benar dijalankan, hasilnya, skip, dan blocker. Jangan mengklaim pemeriksaan yang tidak dijalankan.

## 12. Command kanonis

Command berikut diverifikasi dari `package.json`:

```bash
pnpm dev
pnpm build
pnpm start
pnpm type-check
pnpm lint
pnpm test
pnpm test:watch
pnpm test:sync:concurrency
pnpm test:sync:coverage

pnpm db:generate
pnpm db:migrate
pnpm db:push
pnpm db:seed
pnpm db:studio
pnpm db:import
pnpm db:import-abk
pnpm db:import-pak
pnpm db:backfill-changelog
pnpm db:migrate-skp
pnpm api-client:create
```

`db:migrate`, `db:push`, seed/import/backfill, dan pembuatan API client mengubah state eksternal. Daftar command bukan izin untuk menjalankannya.

## 13. Matriks verifikasi

| Perubahan | Verifikasi minimum |
| --- | --- |
| Pure helper/entity/use case | Test unit terarah; tambah invalid/boundary case; `pnpm type-check` |
| Route, validation, authz | Test route/guard terkait, status dan envelope error/success; `pnpm type-check`; `pnpm lint` |
| Prisma repository/schema/migrasi | Test mapping/integritas terkait; generate bila schema berubah; integration hanya ke `menara_test`; review SQL migrasi |
| Sync payload/route/outbox | Contract/route test terkait dan `pnpm test:sync:coverage`; jika locking/transaksi berubah, `pnpm test:sync:concurrency` dengan DB test yang tervalidasi |
| ABK/PAK import | Parser, plan, boundary, database-import test; verifikasi preview/apply, blocker, idempotensi, transaksi, masking PII |
| Role/scope KEPALA | `tests/authz.test.ts`, `tests/roles.test.ts`, actor/scope test terkait, serta empty-scope behavior |
| UI/chart/form | Test presenter/helper yang relevan, lint/type-check, dan pemeriksaan manual responsive, keyboard, loading/empty/error; jangan mengarang script E2E yang tidak ada |
| Perubahan lintas fitur | Pemeriksaan terarah dahulu, lalu `pnpm test`, `pnpm type-check`, dan `pnpm lint` |

`vitest.sync.config.ts` benar-benar memberlakukan threshold 80% untuk lines/functions/statements/branches pada service changelog dan route snapshot/changes. Config Vitest umum tidak menetapkan global threshold. Targetkan coverage **≥80% untuk kode baru atau berubah**, tetapi jangan menyebutnya gate global yang sudah ditegakkan bila belum ada konfigurasi yang membuktikannya.

## 14. Definition of Done

Sebuah tugas selesai bila:

- requirement dan acceptance criteria terpenuhi tanpa perubahan di luar lingkup;
- boundary input, authorization, scope, error, dan data sensitive ditangani;
- test baru/berubah mencakup happy path, invalid input, dan edge case yang relevan;
- target ≥80% untuk kode baru/berubah telah dinilai; gate sync 80% tetap hijau bila permukaan sync disentuh;
- test terarah lulus, lalu type-check/lint/full test dijalankan sesuai matrix atau skip dijelaskan;
- diff bebas whitespace error dan tidak berisi secret, PII, generated noise tak perlu, atau perubahan pihak lain;
- dokumentasi/ADR diperbarui bila kontrak atau keputusan arsitektur berubah;
- tidak ada commit, push, merge, operasi destruktif, atau perubahan database yang dilakukan oleh agen;
- laporan akhir menyebut file yang berubah dan bukti verifikasi aktual.

## 15. Dokumen rujukan

Gunakan `docs/architecture.md`, `docs/api.md`, `docs/data-model.md`, `docs/database.md`, `docs/development.md`, `docs/deployment.md`, `docs/runbook.md`, `docs/SYNC-API.md`, `docs/decisions/`, dan `docs/modules/` untuk konteks. Selalu cek kembali terhadap source/config/test aktual.

## Graphify

Graph tersedia di `graphify-out/`. Sebelum pertanyaan arsitektur besar, baca `graphify-out/GRAPH_REPORT.md`; jika `graphify-out/wiki/index.md` tersedia, gunakan sebagai indeks. Bandingkan commit pada report dengan `rtk git rev-parse --short HEAD`; graph yang stale hanya boleh menjadi petunjuk navigasi, bukan source of truth. Setelah mengubah **kode** (bukan hanya dokumentasi), perbarui dengan `rtk graphify update .` bila command tersedia, lalu tinjau perubahan graph agar generated noise tidak ikut tanpa sengaja.

<!-- SKILL-ROUTING:START -->
## Skill Routing — Codex dan Pi

Terakhir diaudit: 2026-07-29

Repository instructions override skills. Classify effects as `READ_ONLY`, `LOCAL_WRITE`, `EXTERNAL_WRITE`, or `DESTRUCTIVE`; the last two need explicit approval. Lifecycle: standards/context → elaborate-spec/plan-work → develop-tdd or diagnose-root → domain work → audit-code → verify-work.

### Codex Skills

`hexagonal-architecture`, `api-design`, `database-migrations`, `postgres-patterns`, `documentation-lookup`, `frontend-patterns`, `impeccable`, `vercel-react-best-practices`, `vercel-composition-patterns`, `accessibility`, `browser-qa`, `nextjs-turbopack`, `docker-patterns`, `deployment-patterns`, dan `graphify`. `xlsx` hanya untuk artefak/kontrak workbook, bukan pipeline impor ABK/PAK.

### Pemicu repo

| Kelompok | Pemicu repo | Rute dan alasan |
|---|---|---|
| Arsitektur/backend | “layer use-case”, “outbox”, “API pegawai” | Clean/hexagonal dan `api-design`. |
| Data/security | “migrasi Prisma”, “PII”, “impor ABK/PAK” | PostgreSQL/migrasi; review keamanan. |
| Frontend | “tabel/dashboard BPS”, “polish form” | UI visual mengikuti konteks desain produk. |
| QA/ops | “sync gagal”, “Docker”, “peta kode” | debugging, deploy, atau Graphify. |

### Codex Agents

Only callable Codex roles: `reviewer`, `explorer`, and `docs_researcher`; use `reviewer` for code, database, and security-sensitive review.

### Codex Commands

Explicit-only: `/prompts:ecc-build-fix`, `/prompts:ecc-test-coverage`, `/prompts:ecc-refactor-clean`, and built-in `/review`.

### Pi Fallback

Use exact names from the active Pi manifest/personal surfaces: `elaborate-spec`, `plan-work`, `develop-tdd`, `diagnose-root`, and `verify-work`. Active project skills: `hexagonal-architecture`, `api-design`, `database-migrations`, `postgres-patterns`, `frontend-patterns`, `impeccable`, `accessibility`, `browser-qa`, `nextjs-turbopack`, `docker-patterns`, `deployment-patterns`, dan `xlsx` sesuai batas workbook. Use `.agents` `documentation-lookup` and `graphify`; delegate only to `pi-subagents` `reviewer`, `researcher`, or `planner`. `/code-review` and `/commit` are explicit-only. Codex-only roles remain `reviewer`, `explorer`, and `docs_researcher`.

### LATER

- `e2e-testing` hanya setelah suite Playwright dipelihara.
- `xlsx` hanya ketika deliverable workbook/kontrak workbook benar-benar diminta.
- Regenerasi `graphify` hanya jika pengguna meminta tindakan `LOCAL_WRITE`.

### Conditional and anti-routing rules

Frontend order when relevant: `frontend-patterns` → `impeccable` → `vercel-react-best-practices` → `vercel-composition-patterns` for component APIs → `accessibility` → `browser-qa` → maintained-suite `e2e-testing` only → `verify-work`. `impeccable` is for visual/UX work and requires product/design context (initialize it when absent), not nonvisual client API, transforms, state, or types. Do not default-route `tdd-workflow`; use `develop-tdd`. `verification-loop` is broad-QA explicit-only. Graphify reports are read-only; regeneration is explicit `LOCAL_WRITE`. Do not default-route AI/eval/content/media/social/investor skills. `security-scan` audits agent configuration; dashboard skills are not product UI; notification-ops skills operate live services.
<!-- SKILL-ROUTING:END -->
