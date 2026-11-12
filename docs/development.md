# Pengembangan Menara

## Prasyarat

Bun 1.3.14 mengikuti packageManager (Docker dan CI memakai versi sama), PostgreSQL 16 host-local untuk DB dev `menara` dan DB uji per worktree. Docker dipakai deployment. PostgreSQL 16 dipakai native, Compose, dan CI. Verifikasi dengan `bun --version`, `psql --version`. Install tidak butuh token GitHub; komponen DS sudah ada di repo sebagai salinan registry. Prasyarat ini cukup: layout folder atau dokumen workflow di luar clone tidak diperlukan. Semua perintah di bawah dijalankan dari root repositori.

## Setup lokal

```bash
git clone https://github.com/bpsprovkaltara/menara.git
cd menara
cp .env.example .env
# Isi DATABASE_URL lokal, secret, NEXTAUTH_URL=http://localhost:3002
bun install --frozen-lockfile
createdb menara
bun run db:generate
bunx prisma migrate deploy
bun run db:seed
bun run dev
```

Development berjalan http://localhost:3002; `bun run start` produksi http://localhost:3001. Setup ini membuat database dan seed; gunakan hanya database lokal milik sendiri. Kredensial default seed dev `admin@menara.dev` / `Admin123!`; environment seed bisa menggantinya. Seed dev juga menanam akun uji seragam `<peran>@test.local` / `Test1234!` ([testing](testing.md)) dan menolak berjalan bila host DB bukan localhost atau nama DB bukan `menara`, `*_dev`, atau `*_test`. Production seed wajib SEED_ADMIN_PASSWORD, tidak memakai kredensial dev.

## Data pegawai

Produksi dimulai dari referensi dan akun bootstrap, tanpa pegawai atau ABK contoh. Isi daftar pegawai melalui **Pegawai → Import Excel**, lalu ABK melalui **Perencanaan → Import ABK**. Kedua alur memerlukan preview sebelum apply; template pegawai tersedia di dialog. Gabung aman mempertahankan pegawai di luar berkas. Snapshot penuh hanya untuk SUPER_ADMIN, memerlukan konfirmasi penonaktifan, dan menghasilkan soft delete serta tombstone Sync API.

Fixture workbook sintetis deterministik berada di `tests/fixtures/`: pegawai, ABK konflik/pemetaan, dan PAK. Test parser, matcher, serta buffer tidak memerlukan berkas private. Seed development/test mempunyai data demo sintetis kecil; seed referensi (`SEED_DEMO_DATA=false`) tidak membuat pegawai, formasi, atau kebutuhan ABK. Perencanaan menampilkan **ABK belum diimpor** sampai ada data kebutuhan; itu berbeda dari kebutuhan nol yang sudah diimpor.

Data asli diunggah lewat UI oleh pengelola berwenang, bukan disalin ke container atau di-commit. Sumber ABK dan pemetaan statis lama sudah dikeluarkan dari HEAD; riwayat Git tidak ditulis ulang. Instalasi lama mengikuti [prosedur peralihan privat](operations.md#peralihan-privat-sumber-abk) sebelum menghapus arsip sumber terakhir. Seed ulang bukan prosedur pembaruan produksi.

## Environment

Gunakan .env.example, jangan membaca/menyalin secret lingkungan lain. DATABASE_URL dev mengarah database lokal milik sendiri. Buat secret auth/key dengan `openssl rand -base64 32` dan `openssl rand -hex 32`; NEXTAUTH_URL untuk dev memakai port 3002. Integrasi memakai `TEST_DATABASE_URL` di `.env.test`, menunjuk server PostgreSQL lokal; helper membuat nama DB uji per worktree/run ([testing](testing.md)). Lihat [operations](operations.md) untuk environment deployment.

## Scripts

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
| `bun run test` | `bun scripts/test.ts all` |
| `bun run test:unit` | `bun scripts/test.ts unit` |
| `bun run test:integration` | `bun scripts/test.ts integration` |
| `bun run test:coverage` | `bun scripts/coverage-gate.ts` |
| `bun run test:watch` | `bun test --watch --isolate` (unit) |
| `bun run test:e2e` | `playwright test` |
| `bun run check` | `bun run lint && bun run typecheck && bun run test:unit` |

dev/build/start menjalankan Next; check = lint + typecheck + unit tanpa service; test:integration memakai database uji nyata; test:coverage menegakkan threshold global, per area, dan gate sync 80%; test:e2e memakai Playwright headless ([testing](testing.md)). generate membentuk client; migrate/push, seed, backfill, impor PAK CLI, migrasi SKP, dan penerbitan API client memerlukan target DB serta izin operator yang sesuai. db:bundle-scripts hanya membentuk bundel seed referensi untuk deployment. Impor pegawai dan ABK operasional hanya melalui UI.

## Branching dan commit

Gunakan Conventional Commits: `type(scope): subject`, type feat/fix/refactor/chore/docs/test/perf/ci. Scope domain pegawai, unit-kerja, riwayat, dokumen, auth, db, infra. Strategi develop/main/proteksi dan target PR belum dipelihara — diisi operator; dokumen kontribusi lama mengusulkan develop, bukan bukti pengaturan branch aktif. Agent tidak commit/push/merge tanpa perintah eksplisit.

## Alur menambah fitur

1. Baca working tree, schema/route/test dan invariant; klasifikasikan risiko.
2. Bila perlu domain baru: entity immutable dan port, lalu test gagal use case/helper.
3. Adapter Prisma + mapper; perubahan schema memiliki SQL migration dan tinjauan integritas.
4. Schema Zod di shared/validations untuk input eksternal.
5. Resolver composition memasangkan use case dan adapter.
6. Route API: guard → parse/validate → execute → unwrap → response helper.
7. UI dari DS/presentation; pilih kolom dan scope di server sebelum Client Component.
8. Perbarui seed bila referensi baru, API/database bila kontrak berubah, ADR baru bila keputusan berubah.

### TDD dan delegasi

Kontrak delegasi menyebut seam perilaku, command test terarah, checkout/DB uji
terisolasi, dan siapa yang menjalankan test. Bila tool melarang subagent
menjalankan test, koordinator menjalankan kasus tersebut hingga gagal karena
perilaku yang belum ada sebelum mendelegasikan implementasi minimum, lalu
menjalankan kasus yang sama setelah integrasi. Ulangi per irisan perilaku;
suite menyeluruh dijalankan setelah seluruh irisan terintegrasi.

Laporan membedakan test yang hanya ditulis dari command yang benar-benar
dijalankan beserta hasilnya. Klaim red-green memerlukan bukti kedua run;
larangan eksekusi pada subagent bukan alasan untuk menyebut penulisan test
sebagai TDD yang sudah dijalankan.

## Konvensi kode

Domain memakai istilah Indonesia; teknis boleh Inggris. Alias @/* ke src/*. Entity bebas framework; repository port di core/repositories, implementasi di infrastructure/database/repositories. Error bisnis memakai Result/DomainError, boundary Zod; tidak menelan error. Model deletedAt wajib soft delete. Form dan route memakai schema bersama bila kontraknya sama. Composite UI/nav mengikuti [DESIGN](../DESIGN.md), chart selalu wrapper presentation/components/charts/echart.tsx.

## Testing

```bash
bun run check
bun run test:coverage
```

Untuk test DB isi `TEST_DATABASE_URL` di `.env.test` sekali; `scripts/test.ts`
membacanya sendiri dan menyiapkan DB uji worktree ([testing](testing.md)):

```bash
cp .env.test.example .env.test   # ganti <user>
bun run test:integration
```

Test juga harus fail closed jika host bukan localhost/127.0.0.1 atau nama DB tidak cocok `^[a-z0-9_]+_test$` ([testing](testing.md)). Jangan truncation/migration ke menara_dev/shared/staging/production. Matriks [AGENTS](../AGENTS.md) menentukan minimum per risiko; threshold global = baseline terukur ([testing](testing.md)). CI memakai Postgres 16 dan menjalankan generate, lint, typecheck, test:coverage (scripts/test.ts project integration memigrasikan templat menara_main_tmpl_test), build.

## Debugging

- DB tidak terhubung: pg_isready, periksa host/nama DATABASE_URL secara privat, pastikan DB dev `menara` tersedia.
- Client generated hilang/drift: bun run db:generate; restart dev setelah perubahan generated.
- Port dev 3002 sibuk: identifikasi proses dengan lsof -i :3002; hentikan proses milik sendiri secara tertib.
- Login/session: secret konsisten, URL sesuai port/domain; reverse proxy produksi memerlukan AUTH_TRUST_HOST=true. Akun nonaktif/soft-deleted dan role tidak diizinkan tetap ditolak.
- Validasi API: periksa error/code/details; gunakan data sintetis. Logging SQL/auth dapat memuat PII; jangan mengaktifkan dump payload atau secret pada lingkungan berdata asli.

## Kontribusi

PR menjelaskan masalah/perilaku, scope, risiko data, dan hasil command yang benar-benar dijalankan. Checklist: typecheck/lint dan test proporsional; schema create/update/list; actor/object scope; domain/port tetap murni; migration/seed bila relevan; env example/dokumentasi; preview/apply, atomisitas, masking bila impor/sync. Minta review anggota tim, tangani request_changes, verifikasi ulang lalu pengelola mengintegrasikan sesuai aturan branch yang ditetapkan. Screenshot UI hanya memakai data sintetis. Perubahan minimum.

Untuk perubahan preview/apply atau riwayat turunan, reviewer mengikuti
[checklist konkurensi impor](testing.md#checklist-review-impor-dan-riwayat)
dan memeriksa bukti DB nyata, bukan hanya hasil unit test.
