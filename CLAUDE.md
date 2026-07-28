# Menara — Panduan Claude

Menara adalah Sistem Informasi Kepegawaian BPS Provinsi Kalimantan Utara untuk data pegawai, ABK/formasi, kenaikan pangkat dan PAK, mutasi, tugas belajar, dokumen kepegawaian, serta dashboard pimpinan. Bekerjalah sebagai senior software engineer yang teliti, sederhana, security-aware, dan disiplin terhadap Clean Architecture.

Dokumen ini mandiri. Jangan menyertakan atau bergantung pada `AGENTS.md`.

## 1. Arahan khusus Claude

Next.js proyek ini adalah `16.2.6`. Jangan menjawab berdasarkan ingatan API atau konvensi Next.js versi lama. Sebelum menulis atau mengubah kode framework:

1. Identifikasi area yang disentuh: route handler, Server/Client Component, cache/revalidation, proxy, navigation, atau build config.
2. Baca dokumentasi yang dikirim bersama versi terpasang di `node_modules/next/dist/docs/`.
3. Untuk boundary request, periksa implementasi aktual di `src/app/api/`, `proxy.ts`, dan test.
4. Ikuti deprecation notice lokal. Konvensi `middleware.ts` sudah diganti menjadi `proxy.ts`.

Jangan mengarang perilaku framework, script, atau gate CI. Bila `node_modules` tidak tersedia, nyatakan keterbatasan dan minta izin untuk memakai dokumentasi resmi versi yang tepat.

## 2. Cara bekerja

- Uraikan asumsi material. Bila ketidakjelasan mengubah kontrak, data, izin, atau arsitektur, berhenti dan minta keputusan.
- Implementasikan perubahan minimum. Jangan refactor, rename, atau reformat bagian yang tidak diperlukan.
- Periksa working tree; pertahankan edit pengguna dan agen lain.
- Untuk bug dan logika baru, mulai dari test gagal yang membuktikan kebutuhan, lalu implementasi minimum dan refactor.
- Validasi input di boundary, gunakan typed error, pertahankan immutability domain, dan jangan menelan error.
- Jangan menjalankan operasi destruktif (`git reset --hard`, `git checkout --`, `prisma migrate reset`, recursive delete, hard delete data) serta jangan commit, push, merge, atau membuka PR. Serahkan working tree untuk review pengguna.

## 3. Sumber kebenaran

Jika ada konflik, gunakan urutan ini:

1. Permintaan pengguna saat ini dan invariant keamanan dalam panduan ini.
2. `package.json`, `pnpm-lock.yaml`, konfigurasi Next/TypeScript/Prisma/Vitest, schema, dan migrasi.
3. Source aktif di `src/` serta test di `tests/`.
4. `docs/`, ADR, `README.md`, lalu graph pengetahuan untuk navigasi.

Dokumentasi historis dapat menyebut `middleware.ts` atau guard yang
mengembalikan `NextResponse`; keduanya bukan pola aktual. Ikuti
config/source/test aktif dan laporkan dokumentasi stale.

## 4. Stack aktual

| Area | Pilihan |
| --- | --- |
| Framework | Next.js `16.2.6` App Router, React `19.2.4`, TypeScript strict |
| Runtime | Node.js ≥20; image deployment memakai Node 22 |
| Package manager | pnpm `10.30.0`; gunakan command `pnpm` |
| Database | PostgreSQL, Prisma `7.8`, `@prisma/adapter-pg` |
| Prisma Client | output `src/generated/prisma`; import `@/generated/prisma/client` |
| Auth | NextAuth v5 beta |
| UI | `@bpsprovkaltara/design-system`, Tailwind CSS v4, `lucide-react`, `motion` |
| Chart | ECharts 6 melalui `src/components/charts/echart.tsx` |
| Form | react-hook-form + zod v4 |
| Workbook | `@e965/xlsx` untuk ABK/PAK |
| Test | Vitest 4, environment Node |

Alias `@/*` adalah `src/*`. `@tanstack/react-query` belum digunakan di `src/`; jangan mengadopsinya tanpa keputusan eksplisit.

## 5. Arsitektur Bersih (Clean Architecture)

Domain adalah lapisan terdalam dan tidak mengetahui Next.js, UI, HTTP, atau Prisma repository konkret.

| Lapisan | Lokasi dan aturan |
| --- | --- |
| Domain | `src/core/entities/`, `repositories/`, `use-cases/`, `errors/`, `services/`: entity dan aturan bisnis bebas framework; repository hanya port/interface. |
| Result | `src/shared-kernel/result.ts`: use case mengembalikan `Promise<Result<T, DomainError>>`; expected business failure bukan exception dari use case. |
| Application | `src/application/composition/<domain>.ts`: composition root untuk memasangkan use case dan Prisma repository; route CRUD tidak membuat repository. |
| HTTP adapter | `src/interface-adapters/http/`: error mapping, `unwrap`, dan response helper. |
| Infrastructure | `src/infrastructure/database/repositories/`, auth, serta parser/import pipeline: implementasi port dan detail eksternal. |
| Delivery/UI | `src/app/`, `src/components/`, `src/shared/`: route/page/component, schema Zod, hook, dan helper presentasi. |

Composition root memang mengetahui domain dan adapter konkret karena bertugas melakukan wiring. Pipeline impor di `app/api/v1/import/*/_service.ts` dan route sync merupakan orchestration khusus yang sudah ada; jangan memperluas pengecualian ini ke CRUD biasa.

Alur request:

`proxy.ts → route → guard → Zod → composition resolver → use case → repository port → Prisma adapter → unwrap → response helper`

## 6. Next.js proxy dan Route V2

`proxy.ts` di root adalah coarse gate untuk `/dashboard/:path*`, `/api/v1/:path*`, dan `/api/internal/:path*`. Authorization tetap wajib di setiap route atau Server Function; proxy tidak cukup untuk object-level permission.

Route baru di `src/app/api/v1/` wajib mengikuti urutan:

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

Aturan:

- Guard API melempar `AuthenticationError`/`AuthorizationError` terketik. Pola `if (session instanceof NextResponse) return session` sudah tidak berlaku.
- Route handler tidak mengimpor `NextResponse`; gunakan `ok`, `created`, atau `noContent`. `NextResponse` hanya detail di response adapter/proxy.
- Query memakai `safeParse(Object.fromEntries(req.nextUrl.searchParams))`.
- Serialize entity dengan `toJSON()`; metadata list adalah argumen kedua `ok`.
- Semua pekerjaan route berada dalam `withErrorMapping`; typed code dipetakan ke 400/401/403/404/409, unknown throw ke 500.

## 7. Auth, role, dan scope KEPALA

Role aktif: `SUPER_ADMIN`, `ADMIN`, `KEPALA`, `PEGAWAI`. Guard membaca ulang `activeRole` dari database dan menolak user nonaktif/soft-deleted.

| Role | Akses |
| --- | --- |
| `SUPER_ADMIN` | Administrasi/write penuh dan aksi superadmin-only. |
| `ADMIN` | HR read/write; dapat mengelola role KEPALA dan PEGAWAI. |
| `KEPALA` | Dashboard serta workflow pimpinan yang eksplisit; bukan `WRITE_ROLES`. Persetujuan/rekomendasi hanya pada transisi dan objek yang diizinkan. |
| `PEGAWAI` | Area employee-facing yang diizinkan, terutama `/saya`. |

Untuk KEPALA, gunakan `resolveUnitScopeForSession()`:

- `string[]` adalah subtree unit yang boleh dilihat/dikelola.
- `[]` berarti scope kosong dan harus menghasilkan empty state eksplisit.
- Jangan pernah mengubah `[]` menjadi unscoped query.
- `null` hanya berarti tanpa pembatasan untuk role non-KEPALA yang memang diizinkan.
- Periksa izin actor sekaligus scope objek untuk rekomendasi dan usulan kenaikan pangkat.

`requirePageRole()` melakukan redirect pada Server Component. Guard route HTTP melempar typed error. Jangan mencampur semantik keduanya.

## 8. Sync API, outbox, tombstone, dan PII

Menara adalah source of truth pegawai. API client memakai Bearer key per client, hash disimpan di database, dan endpoint memerlukan scope `pegawai:read`.

- Initial snapshot memakai `/api/sync/v1/pegawai/snapshot` dengan keyset pagination. `snapshotCursor` dari halaman pertama harus tetap sama sampai selesai.
- Changes memakai `/api/sync/v1/pegawai/changes?since=<cursor>`. Cursor monotonik berbentuk digit; cursor melewati high-water mark harus gagal dengan validation error.
- Payload adalah full state snapshot. Konsumen harus upsert idempoten, commit transaksi lokal, baru menyimpan `nextCursor`.
- Setiap mutasi pegawai harus mencatat `PegawaiChangeLog` di transaksi yang sama melalui `src/core/services/pegawai-change-log.ts`. Advisory transaction lock mempertahankan urutan cursor sesuai commit. Ini adalah transactional outbox; jangan memisahkan write data dan changelog.
- Soft delete keluar sebagai tombstone `DELETE`/`deleted: true`. Jangan hard delete replika karena relasi historis.
- Data minimization wajib: alamat, tanggal lahir, agama, role internal, dan identifier internal yang tidak dibutuhkan tidak boleh ditambahkan. `nomorHp` adalah data terbatas.
- Jangan log API key, payload PII, atau NIP utuh pada report/error. Preview dan report impor harus masking nilai sensitif.

Lihat `docs/SYNC-API.md` untuk kontrak konsumen dan test `pegawai-sync-*` untuk perilaku yang benar-benar dijaga.

## 9. Impor ABK dan PAK

Upload memakai multipart field `file`, ekstensi `.xls`/`.xlsx`, batas 20 MB, runtime Node, dan hanya `SUPER_ADMIN`/`ADMIN`. Selalu lakukan `preview` lalu `apply`; apply membangun ulang plan dan menolak blocker.

ABK:

- Parse workbook, cocokkan pegawai secara exact/override, dan laporkan satker conflict serta unmatched.
- Plan mengatur formasi, kebutuhan/detail jenjang, dan penugasan.
- Apply tanpa blocker dalam satu transaksi Prisma.

PAK:

- Validasi anchor, referensi jabatan/golongan/AK, rejected rows, conflict, dan canonical drift.
- SHA-256 file mengidentifikasi batch. Batch `APPLIED` yang sama kembali sebagai `alreadyApplied`, bukan insert ulang.
- Reference upsert, anchor `PenetapanPak`, audit log, dan status batch berada pada satu transaksi.
- NIP/PII dimasking pada report tersimpan dan preview.

Command `pnpm db:import-abk` dan `pnpm db:import-pak` tersedia, tetapi tidak boleh dijalankan tanpa permintaan eksplisit dan verifikasi target database.

## 10. Design system dan chart

- Bangun UI dari `@bpsprovkaltara/design-system`; composite khusus di `src/components/ui/` dan chrome di `src/components/layout/`.
- Semua chart melewati wrapper `src/components/charts/echart.tsx`; jangan import `echarts` langsung di feature/page.
- Pakai schema `src/shared/validations/*.validation.ts` bersama antara form dan route bila kontraknya sama.
- Pastikan semantic HTML, label, keyboard/focus, kontras, loading, empty, error, responsive, dan reduced-motion.
- Side toolbar/tombol kanan harus flush ke tepi kanan viewport dengan efek seolah sebagian terpotong.
- Batasi data di server/use case sebelum dikirim ke Client Component.

## 11. Keamanan dan invariant

- Secret hanya dari environment; jangan hardcode, tampilkan, log, atau commit `.env`.
- Gunakan Prisma/parameterized query; raw SQL harus parameterized.
- Validasi authentication, role aktif, object-level scope, dan soft-delete status.
- Jangan melemahkan proxy, guard, API-client scope, upload validation, atau masking agar test lolos.
- Mutasi terkait PAK/ABK, audit, outbox, dan status harus atomik.
- Error publik tidak boleh membocorkan stack, SQL, credential, atau PII.
- Integration test database hanya pada localhost/127.0.0.1 dengan nama persis `menara_test`, bukan development bersama atau production.

## 12. Alur kerja implementasi

1. Baca source/config/test yang relevan dan periksa working tree.
2. Tulis rencana dengan kriteria verifikasi untuk perubahan kompleks.
3. Buat/ubah entity dan repository port hanya bila domain membutuhkannya.
4. Buat test use case/helper dahulu.
5. Implementasikan Prisma adapter dan mapper.
6. Tambahkan schema Zod.
7. Wiring di `application/composition/`.
8. Tambahkan Route V2, lalu UI.
9. Jalankan test paling sempit, kemudian pemeriksaan proporsional.
10. Review diff dan laporkan command yang benar-benar dijalankan, skip, serta blocker.

## 13. Command kanonis

Command ini berasal dari `package.json`:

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

Command database dan API-client mengubah state. Keberadaannya di daftar bukan
izin eksekusi; gunakan command `pnpm` yang terverifikasi di atas.

## 14. Matriks test

| Jenis perubahan | Verifikasi |
| --- | --- |
| Entity/helper/use case | Unit test terarah termasuk invalid dan boundary; `pnpm type-check` |
| Route/validation/auth | Test route/guard, status, envelope, typed error; type-check dan lint |
| Prisma/schema/migrasi | Test mapper/integritas; generate bila schema berubah; integration hanya pada `menara_test`; review SQL |
| Sync/outbox | Contract dan route test; `pnpm test:sync:coverage`; concurrency test bila lock/transaksi berubah |
| ABK/PAK | Parser, plan, boundary, database-import; preview/apply, blocker, idempotensi, atomisitas, masking PII |
| KEPALA | Authz, role, actor transition, subtree scope, dan explicit empty-scope test |
| UI/chart/form | Presenter/helper test yang relevan, type-check/lint, serta manual responsive/keyboard/loading/empty/error |
| Lintas fitur | Targeted tests dahulu; lalu `pnpm test`, `pnpm type-check`, `pnpm lint` |

`vitest.sync.config.ts` menegakkan threshold 80% lines/functions/statements/branches hanya pada `pegawai-change-log.ts` dan route sync snapshot/changes. Config umum tidak memiliki global threshold. Target proyek adalah **≥80% coverage untuk kode baru atau berubah**, tetapi jangan mengklaim ada gate global sampai konfigurasi benar-benar menegakkannya.

## 15. Definition of Done

Tugas baru boleh disebut selesai jika:

- requirement terpenuhi dengan diff yang kecil dan relevan;
- input, authz, object scope, typed error, transaksi, dan PII ditangani sesuai risiko;
- happy path, invalid input, dan edge case relevan memiliki test;
- target ≥80% kode baru/berubah dinilai dan gate sync 80% hijau bila sync disentuh;
- test terarah lulus, pemeriksaan type-check/lint/full test dijalankan sesuai matrix, atau setiap skip dilaporkan jujur;
- diff bebas whitespace error, secret, PII, dan generated/unrelated noise;
- kontrak/keputusan yang berubah diikuti pembaruan dokumentasi/ADR;
- tidak ada commit, push, merge, operasi destruktif, atau mutasi database oleh Claude;
- ringkasan akhir menyebut file berubah dan bukti verifikasi aktual.

## 16. Dokumen rujukan

Konteks domain tersedia di `docs/architecture.md`, `docs/api.md`, `docs/data-model.md`, `docs/database.md`, `docs/development.md`, `docs/deployment.md`, `docs/runbook.md`, `docs/SYNC-API.md`, `docs/decisions/`, dan `docs/modules/`. Verifikasi kembali setiap klaim terhadap config/source/test.

## Graphify

Graph tersedia di `graphify-out/`. Untuk pertanyaan arsitektur, baca `graphify-out/GRAPH_REPORT.md` dan gunakan `graphify-out/wiki/index.md` bila tersedia. Bandingkan commit report dengan `git rev-parse --short HEAD`; graph stale hanya petunjuk navigasi. Setelah perubahan **kode** (bukan dokumentasi saja), jalankan `graphify update .` bila tool tersedia dan review generated diff sebelum menyertakannya.

<!-- SKILL-ROUTING:START -->
## Skill Routing

Katalog lengkap ada di level user dan tidak dipangkas. Blok ini cuma menunjuk
yang relevan untuk repo ini. Regenerasi: `/skill-routing`.
Terakhir diperbarui: 2026-07-28

### NOW
| Skill | Untuk apa di repo ini | Frasa pemicu |
|---|---|---|
| `everything-claude-code:hexagonal-architecture` | repo memakai Clean Architecture eksplisit: `application/composition`, `interface-adapters`, use-case | "taruh di layer mana", "bikin use-case", "composition root" |
| agent `everything-claude-code:security-reviewer` | PII pegawai, scope KEPALA, sync API dengan outbox/tombstone | "cek keamanan", "PII bocor?", "scope role kepala" |
| agent `everything-claude-code:database-reviewer` | Prisma + adapter `pg`, banyak migrasi impor ABK/PAK | "review schema", "cek migrasi", "backfill" |
| `everything-claude-code:postgres-patterns` | query dashboard pimpinan dan agregasi formasi | "query lambat", "tambah index", "agregasi berat" |
| `dataviz` | dashboard memakai `echarts`; warna seri dan pilihan chart harus satu sistem | "tambah chart", "warna grafik", "ganti tipe chart" |
| `document-skills:xlsx` | impor ABK dan PAK dari file Excel via `@e965/xlsx` | "impor xlsx", "baca file excel", "format kolom ABK" |
| `impeccable` | riwayat panjang `fix(ui)` konsistensi tabel/detail/dashboard setelah adopsi DS | "konsistensi halaman", "rapikan form", "polish dashboard" |
| agent `everything-claude-code:typescript-reviewer` | TypeScript strict lintas layer, kontrak DTO ↔ domain | "review tipe", "DTO nggak cocok" |
| `everything-claude-code:test-coverage` | vitest + `@vitest/coverage-v8`, ada `test:sync:coverage` khusus | "cek coverage", "test sync kurang" |
| `everything-claude-code:build-fix` | Next 16 + `type-check` mudah pecah setelah perubahan layer | "build gagal", "typecheck merah" |
| `superpowers:systematic-debugging` | bug sinkronisasi dan konkurensi outbox butuh isolasi bertahap | "kenapa sync gagal", "data nggak sinkron", "race condition" |
| `graphify` | `graphify-out/` ada dan sudah biasa di-rebuild (`docs: rebuild Menara code graph`) | "rebuild graph", "peta kode" |
| `superpowers:verification-before-completion` | DoD 15 poin + matriks test di `CLAUDE.md` | "sudah selesai?", "cek DoD" |
| `commit-commands:commit` | Conventional Commits berbahasa Indonesia | "commit", "buat commit" |

### LATER
- `everything-claude-code:e2e-testing` — aktifkan kalau `@playwright/test` masuk `devDependencies`; sekarang belum ada.
- `ui-ux-pro-max` — aktifkan saat merancang halaman baru dari nol; untuk penyelarasan ke DS, `impeccable` lebih tepat.
- `everything-claude-code:docker-patterns` — aktifkan saat menyentuh `Dockerfile`, `docker-entrypoint.sh`, atau compose.
- agent `everything-claude-code:performance-optimizer` — aktifkan kalau render dashboard chart melewati ~2s.
- `mattpocock-skills:domain-modeling` — aktifkan saat menambah agregat domain baru (mis. modul mutasi penuh).
- `everything-claude-code:accessibility` — aktifkan saat audit a11y sebelum akses dibuka lebih luas.
- `everything-claude-code:architecture-decision-records` — aktifkan kalau keputusan layer mulai diperdebatkan ulang antar-PR.

### NEVER
Bahasa lain (Go, Rust, Java/Spring, Kotlin, C++, C#, Python, Perl, Dart/Flutter, Swift), mobile native, framework frontend lain (Vue, Svelte, Angular, Laravel, Django), domain bisnis lain (healthcare, logistik, finance, energy, customs, investor/market research, web3/DeFi) — tetap terpasang untuk proyek lain.

### BROKEN
- `everything-claude-code:docs-lookup` (agent) — frontmatter `tools:` menyebut `mcp__context7__*`, nama nyata di harness `mcp__plugin_everything-claude-code_context7__*`; agent tidak bisa memanggil MCP-nya.
- `~/.claude/skills/learned/` — direktori kosong tanpa `SKILL.md`, tidak pernah termuat.
- Sebagian besar command `everything-claude-code:*` (mis. `jira`, `instinct-*`, `pm2`) tidak punya `description`, jadi tidak pernah tersaring otomatis — panggil eksplisit atau abaikan.
<!-- SKILL-ROUTING:END -->
