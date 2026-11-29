# Arsitektur Menara

Kontrak arsitektur merujuk source saat ini, termasuk WIP; ADR menyimpan keputusan historis tanpa mengubah isinya.

## Prinsip

- Domain bebas framework; port repository menghadap domain, adapter mengimplementasikan port.
- Composition root memasangkan use case dan adapter; delivery meminta hasil, bukan membuat repository.
- Kegagalan bisnis memakai `Result<T, DomainError>`; typed error dibuka di boundary HTTP.
- Entity immutable: factory `create/reconstitute`, perubahan menghasilkan instance baru.
- Query scope dilakukan sebelum data masuk Client Component; PII tidak dibawa mentah.

## Tech stack

| Teknologi | Versi terkunci / sumber |
|---|---|
| Next.js / React | 16.4.4 / 19.2.8 |
| Prisma / adapter-pg | 7.8.0 / 7.8.0 |
| Design System | Salinan shadcn registry BPS (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.0 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.3.14) |
| ECharts / Zod | 6.1.0 / 4.6.7 |
| Bun | 1.3.14 (packageManager; pnpm/npm ditolak `preinstall`) |
| Runtime / PostgreSQL | Docker `oven/bun:1.3.14-slim` / Postgres 17; CI Bun 1.3.14 / Postgres 16 |

Versi dependency di atas berasal dari `bun.lock`; rentang manifest bukan versi resolved. Alias `@/*` menunjuk `src/*`.

## System context

```mermaid
flowchart LR
    Pengguna[Admin, Kepala, Pegawai] --> Menara[Menara HR]
    Menara --> DB[(PostgreSQL)]
    Workbook[Workbook SIMPEG, ABK, PAK] --> Menara
    Menara -->|snapshot dan changes pegawai| Kinara[Kinara dan konsumen API]
    Kinara -->|snapshot dan changes tim, Sync API Kinara| Menara
```

Menara memiliki fakta kepegawaian/organisasi; Kinara memiliki pekerjaan dan kinerja. Login keduanya terpisah. Kinara juga penulis data tim kerja; Menara tidak menulis tim dan hanya memegang salinan baca keanggotaan tim, ditulis layanan sinkronisasi (`SinkronkanTim`: snapshot awal, lalu changes dari cursor; tombol `/sistem/sinkronisasi-tim` dan `POST /api/cron/sinkronisasi-tim` memakai pintu yang sama) lewat `KinaraTimHttpClient` (port `IKinaraTimClient`) dan `PrismaKinaraTimSyncStore` (port `IKinaraTimSyncStore`, penulis tunggal). Arah data berlawanan dengan sync pegawai: Menara memanggil Kinara dengan Bearer `KINARA_SYNC_API_KEY`. Dasar keputusan: [ADR 0018](adr/0018-kinara-penulis-tim-petugas-layanan-berdiri-sendiri.md).

## Struktur dan lapisan

| Lapisan | Lokasi | Invariant |
|---|---|---|
| Domain | `src/core/` | Entity, use case, port repository, domain error, service domain. Bebas framework: tidak mengimpor Next.js, React, HTTP, maupun Prisma client. |
| Shared kernel | `src/shared-kernel/` | `Result<T, DomainError>` murni tanpa dependensi. |
| Application | `src/application/composition/<domain>.ts` | Composition root — satu-satunya tempat use case dipasangkan dengan adapter Prisma. Boleh mengimpor domain + infrastruktur; itu tugasnya. |
| HTTP adapter | `src/interface-adapters/http/` | `withErrorMapping`, `mapErrorToHttp`, `unwrap`, `ok`/`created`/`noContent`. |
| Infrastructure | `src/infrastructure/` | Implementasi port (Prisma repository/query), mapper record → entity, auth, pipeline workbook. |
| Delivery | `src/app/`, `src/presentation/components/`, `src/shared/`, `src/types/` | Route, page, server action, komponen, schema Zod, helper presentasi. **Tidak boleh mengimpor Prisma** — lihat gate di bawah. |

Arah dependensi selalu ke dalam. Eksekusi boleh melintasi layer keluar
(route memanggil use case), tetapi impor tidak boleh menembus ke dalam dari
luar batasnya.

UI berada di `src/presentation/components/{ui,layout,charts,forms,import}`; hook/lib/provider di `src/presentation/`. Validasi Zod di `src/shared/validations`, helper lintas fitur di `src/shared`, Result di `src/shared-kernel`. Client Prisma generated di `src/generated/prisma`, diimpor `@/generated/prisma/client`.

## Aliran request

```mermaid
sequenceDiagram
    actor Pemakai
    participant Proxy as proxy.ts
    participant Route as Route handler
    participant Auth as Guard dan scope
    participant Root as Composition
    participant UseCase as Use case
    participant Repo as Port / Prisma adapter
    participant DB as PostgreSQL
    Pemakai->>Proxy: Request
    Proxy->>Route: Coarse gate
    Route->>Auth: Session aktif, role, izin objek
    Route->>Route: Zod safeParse
    Route->>Root: resolveXxxUseCase
    Root->>UseCase: execute(input)
    UseCase->>Repo: Akses lewat port
    Repo->>DB: Query / transaksi
    DB-->>Repo: Record
    Repo-->>UseCase: Entity / DTO
    UseCase-->>Route: Result
    Route-->>Pemakai: unwrap + ok/created/noContent
```

Guard `requireSession/requireWrite/requireRole` melempar typed error, bukan `NextResponse`. Page memakai `requirePageRole` untuk redirect. Data berscope KEPALA memakai `requireScoped(roles)` / `requireScopedPage(roles)`; tri-state `scope` (`null` tanpa batas, `[]` kosong sah, `string[]` subtree) hanya ditafsirkan lewat `scopeKepalaKosong`. `scopeUntukSession` khusus halaman dengan guard sendiri (`/dashboard`). `withErrorMapping` memetakan error 400/401/403/404/409 dan exception tak dikenal menjadi 500. Page/server action memakai resolver composition; action melakukan revalidate/redirect sesudah mutasi.

Mutasi pegawai dan PegawaiChangeLog satu transaksi dengan advisory transaction lock. Impor ABK/PAK selalu preview → plan tanpa blocker → apply atomik; PAK memakai SHA-256 batch dan `alreadyApplied`. Konsumen snapshot menyimpan satu snapshotCursor; konsumen changes commit upsert lokal sebelum nextCursor.

## Model keamanan

Role aplikasi: SUPER_ADMIN, ADMIN, KEPALA, PEGAWAI. Session JWT dari NextAuth tetap diverifikasi terhadap akun aktif dan activeRole database. WRITE_ROLES hanya SUPER_ADMIN/ADMIN. KEPALA memakai subtree unit yang dipimpin; `[]` scope sah dan empty state eksplisit, `null` tanpa batas untuk role non-KEPALA yang berizin. Actor dan scope objek harus diperiksa bersama.

Proxy matcher: `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`; setiap route tetap mengotorisasi sendiri. Sync memakai Bearer API key hash dengan scope pegawai:read. Internal lookup mendukung Bearer serta header legacy X-Internal-Api-Key; payload keduanya memakai minimisasi sync. Tidak mengekspos alamat, tanggal lahir, agama, role, kinaraUserId; nomorHp terbatas. Jangan log payload, NIP utuh, atau credential.

## Integrasi eksternal

- Komponen DS adalah salinan shadcn registry BPS (`https://design.kaltarastats.id/r`) yang di-commit di repo (`src/presentation/components/ui/`, `.../patterns/`, `src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`, `src/presentation/lib/utils.ts`, `src/styles/bps-tokens.css`). Install, CI, dan Docker tidak butuh token; registry hanya diakses saat `bunx shadcn@4.22.1 add @bps/<item> --overwrite`.
- Workbook gagal parsing, referensi tidak dikenal, konflik, atau canonical drift menjadi laporan/blocker sebelum apply.
- Kinara Sync API tim: konfigurasi `KINARA_BASE_URL`/`KINARA_SYNC_API_KEY` (salah satu kosong = mati tanpa panggilan keluar). Satu penulis sekaligus (lease dengan fencing token); halaman changes ditulis dan cursor dimajukan dalam satu transaksi. Payload dan kunci tidak dicatat. Riwayat tim dibaca `PrismaRiwayatTimQuery` dari salinan; hak baca tiket layanan memakai daftar `petugas_layanan`, bukan tim.
- Sync memakai snapshot state idempoten dan tombstone, bukan diff atau hard-delete; jangan advance cursor ketika transaksi replika gagal.
- Database gagal memberi GET /api/health 503 degraded; endpoint publik ini tidak memakai envelope domain.

## Kontrak lint

Source: `eslint.config.mjs`, `eslint.legacy-allowlist.mjs`. CORE_LAYER_ALLOWLIST dan APP_LAYER_ALLOWLIST kosong, MAX 0. API_ORCHESTRATION_ALLOWLIST memuat 11 path bernama; SIZE_ALLOWLIST memuat 2 path. List/MAX harus konsisten dan pengecualian legacy hanya menyusut; pengecualian orkestrasi permanen tidak boleh bertambah tanpa keputusan.

Pagar memakai no-restricted-imports dan counter. `(group)`/`[param]` harus di-escape untuk minimatch. Edit entri scoped; jangan menghapus SIZE_ALLOWLIST ketika membersihkan pengecualian layer.

## Design decisions

- Clean Architecture menjaga domain SDM dapat diuji tanpa DB/Next.js.
- Credentials + bcrypt/JWT menyediakan login mandiri; session tetap refresh role/status dari DB.
- pg adapter memberi koneksi PostgreSQL lewat Prisma 7; client generated tidak ditrack.
- Referensi numerik/regulasi ditabelkan; proyeksi/selisih dihitung, data tahunan disimpan long format.
- Kosakata domain Indonesia menjaga kecocokan dengan nomenklatur kantor.
- Katalog jabatan/alias kanonis membedakan ejaan dari pergantian nomenklatur. Jabatan resmi pegawai dan kursi formasi bisa sah berbeda.
- Menara tidak menyimpan data tim kerja (dihapus, ADR 0018); alamat organisasi pegawai hanya satker, dan Bagian/Subbagian bukan alamat unit kedua.

Detail historis: [ADR](adr/); keputusan aktif kepala unit: [ADR 0014](adr/0014-kepala-unit-dari-jabatan-resmi.md); arah fondasi berikutnya: [fondasi](fondasi-kepegawaian.md).

## Pengecualian

Pengecualian orkestrasi bernama di lint meliputi health, internal pegawai, sync snapshot/changes, audit, dashboard statistik SDM, pipeline ABK/PAK, dan roster pegawai sync/preview/apply. Ini bukan preseden CRUD baru. `src/core/services/pegawai-change-log.ts` adalah layanan transactional outbox yang harus tetap atomik/advisory-locked. Query gabungan layar dibungkus use case page-data agar filter/scope tidak pindah ke page.

Kontrak visual/nav ada di [DESIGN](../DESIGN.md); kontrak API di [api](api.md) dan [sync-api](sync-api.md).
