# Pengembangan Menara

## Prasyarat

Bun 1.3.14 mengikuti packageManager (Docker dan CI memakai versi sama), PostgreSQL 16 host-local untuk DB dev `menara` dan DB uji per worktree. Docker dipakai deployment. PostgreSQL 16 dipakai native, Compose, dan CI. Verifikasi dengan `bun --version`, `psql --version`. Paket DS privat membutuhkan akun/token read:packages. Prasyarat ini cukup: layout folder atau dokumen workflow di luar clone tidak diperlukan. Semua perintah di bawah dijalankan dari root repositori.

## Setup lokal

```bash
git clone https://github.com/bpsprovkaltara/menara.git
cd menara
cp .env.example .env
# Isi DATABASE_URL lokal, secret, NEXTAUTH_URL=http://localhost:3002
# GITHUB_TOKEN sudah diekspor privat ke environment
echo "//npm.pkg.github.com/:_authToken=$GITHUB_TOKEN" >> ~/.npmrc   # sekali per mesin
bun install --frozen-lockfile
createdb menara
bun run db:generate
bunx prisma migrate deploy
bun run db:seed
bun run dev
```

Development berjalan http://localhost:3002; `bun run start` produksi http://localhost:3001. Setup ini membuat database dan seed; gunakan hanya database lokal milik sendiri. Kredensial default seed dev `admin@menara.dev` / `Admin123!`; environment seed bisa menggantinya. Seed dev juga menanam akun uji seragam `<peran>@test.local` / `Test1234!` ([testing](testing.md)) dan menolak berjalan bila host DB bukan localhost atau nama DB bukan `menara`, `*_dev`, atau `*_test`. Production seed wajib SEED_ADMIN_PASSWORD, tidak memakai kredensial dev.

## Data pegawai

Repo hanya memuat roster sintetis: `prisma/seed-data/pegawai.json` berisi "Uji Pegawai NNN" dengan NIP palsu berformat valid (TMT CPNS 2099-01); kolom jabatan, wilayah, kodeOrg, golongan, status, dan pendidikan sama dengan roster asli supaya test katalog jabatan tetap bermakna. Data asli disimpan lokal di `prisma/seed-data/private/` (di-gitignore, jangan di-commit): `pegawai.json`, `Daftar Pegawai_*.xls`, dan workbook sumber `Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx`, `Proyeksi PAK.xlsx`, `Profile SDM Kaltara.xlsx`, `Database Pegawai BPS Se-Kaltara Revisi.xlsx`. Minta salinannya dari pengelola lewat kanal privat.

`db:import`, `db:import-abk`, dan `db:import-pak` memakai berkas di `private/` bila ada; roster jatuh ke versi sintetis, workbook tidak punya pengganti. Test yang membaca workbook atau roster asli (parser ABK, pencocokan ABK, parser buffer, kontrak workbook PAK) di-skip tanpa berkas private, termasuk di CI. Setelah roster asli berubah, jalankan `bun run db:generate-synthetic-pegawai` lalu commit `pegawai.json` hasilnya. `prisma/seed-data/kepka-182-abk.json` dan `kepka-182-name-overrides.json` masih memuat data asli karena dibaca runtime; keduanya dipindah ke database oleh tiket impor via UI.

## Environment

Gunakan .env.example, jangan membaca/menyalin secret lingkungan lain. DATABASE_URL dev mengarah `postgresql://localhost:5432/menara?schema=public`. Buat secret auth/key dengan `openssl rand -base64 32` dan `openssl rand -hex 32`; NEXTAUTH_URL untuk dev harus port 3002 meskipun template deployment port 3001. .env.test.example disalin ke .env.test untuk integrasi; nama database persis menara_test dan host localhost/127.0.0.1. Lihat [operations](operations.md) untuk environment deployment.

## Scripts

| Script | Perintah verbatim |
|---|---|
| `bun run dev` | `next dev -p 3002` |
| `bun run build` | `next build` |
| `bun run start` | `next start -p 3001` |
| `bun run lint` | `eslint` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run db:generate` | `prisma generate` |
| `bun run db:push` | `prisma db push` |
| `bun run db:migrate` | `prisma migrate dev` |
| `bun run db:seed` | `tsx prisma/seed.ts` |
| `bun run db:import` | `tsx prisma/import-pegawai.ts` |
| `bun run db:bundle-scripts` | `node scripts/bundle-db-scripts.mjs` |
| `bun run db:import-abk` | `tsx scripts/import-abk.ts` |
| `bun run db:backfill-katalog-jabatan` | `tsx scripts/backfill-katalog-jabatan.ts` |
| `bun run db:import-pak` | `tsx scripts/import-pak.ts` |
| `bun run db:backfill-changelog` | `tsx prisma/backfill-pegawai-changelog.ts` |
| `bun run db:migrate-skp` | `tsx scripts/migrate-skp-to-ak-bulanan.ts` |
| `bun run api-client:create` | `tsx prisma/create-api-client.ts` |
| `bun run db:studio` | `prisma studio` |
| `bun run test` | `bun --bun vitest run` |
| `bun run test:unit` | `bun --bun vitest run --project unit` |
| `bun run test:integration` | `bun --bun vitest run --project integration` |
| `bun run test:coverage` | `bun --bun vitest run --coverage` |
| `bun run test:watch` | `bun --bun vitest` |
| `bun run test:e2e` | `playwright test` |
| `bun run check` | `bun run lint && bun run typecheck && bun run test:unit` |

dev/build/start menjalankan Next; typecheck/lint memeriksa source; check = lint + typecheck + unit tanpa service; test:integration memakai database uji nyata; test:coverage menegakkan threshold global dan gate sync 80%; test:e2e Playwright headless ([testing](testing.md)). generate membentuk client; migrate membuat/menerapkan migration dev; push hanya eksperimen dev tanpa riwayat; seed/import/backfill/migrate-skp/api-client:create mengubah database. db:bundle-scripts membentuk bundel seed/import deployment; studio membuka DB. Agent memerlukan permintaan eksplisit sebelum mutasi database, termasuk generate bila lingkup tidak mengotorisasi.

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

## Konvensi kode

Domain memakai istilah Indonesia; teknis boleh Inggris. Alias @/* ke src/*. Entity bebas framework; repository port di core/repositories, implementasi di infrastructure/database/repositories. Error bisnis memakai Result/DomainError, boundary Zod; tidak menelan error. Model deletedAt wajib soft delete. Form dan route memakai schema bersama bila kontraknya sama. Composite UI/nav mengikuti [DESIGN](../DESIGN.md), chart selalu wrapper presentation/components/charts/echart.tsx.

## Testing

```bash
bun run check
bun run test:coverage
```

Untuk test DB isi `TEST_DATABASE_URL` di `.env.test` sekali; globalSetup
membacanya sendiri dan menyiapkan DB uji worktree ([testing](testing.md)):

```bash
cp .env.test.example .env.test   # ganti <user>
bun run test:integration
```

Test juga harus fail closed jika host bukan localhost/127.0.0.1 atau nama DB tidak cocok `^[a-z0-9_]+_test$` ([testing](testing.md)). Jangan truncation/migration ke menara_dev/shared/staging/production. Matriks [AGENTS](../AGENTS.md) menentukan minimum per risiko; threshold global = baseline terukur ([testing](testing.md)). CI memakai Postgres 16 dan menjalankan generate, lint, typecheck, test:coverage (globalSetup project integration memigrasikan templat menara_main_tmpl_test), build.

## Debugging

- DB tidak terhubung: pg_isready, periksa host/nama DATABASE_URL secara privat, pastikan DB dev `menara` tersedia.
- Client generated hilang/drift: bun run db:generate; restart dev setelah perubahan generated.
- Port dev 3002 sibuk: identifikasi proses dengan lsof -i :3002; hentikan proses milik sendiri secara tertib.
- Login/session: secret konsisten, URL sesuai port/domain; reverse proxy produksi memerlukan AUTH_TRUST_HOST=true. Akun nonaktif/soft-deleted dan role tidak diizinkan tetap ditolak.
- Validasi API: periksa error/code/details; gunakan data sintetis. Logging SQL/auth dapat memuat PII; jangan mengaktifkan dump payload atau secret pada lingkungan berdata asli.

## Kontribusi

PR menjelaskan masalah/perilaku, scope, risiko data, dan hasil command yang benar-benar dijalankan. Checklist: typecheck/lint dan test proporsional; schema create/update/list; actor/object scope; domain/port tetap murni; migration/seed bila relevan; env example/dokumentasi; preview/apply, atomisitas, masking bila impor/sync. Minta review anggota tim, tangani request_changes, verifikasi ulang lalu pengelola mengintegrasikan sesuai aturan branch yang ditetapkan. Screenshot UI hanya memakai data sintetis. Perubahan minimum.
