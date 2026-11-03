# Menara — Sistem Informasi Kepegawaian

Menara adalah sistem informasi kepegawaian BPS Provinsi Kalimantan Utara. Ia
mengelola data pegawai, ABK dan formasi jabatan, kenaikan pangkat beserta PAK,
mutasi, tugas belajar, dokumen kepegawaian, dan dashboard pimpinan.

Menara adalah **source of truth data pegawai**. Aplikasi lain — terutama
[Kinara](https://github.com/bpsprovkaltara/kinara-app) — mengonsumsi datanya
lewat Sync API, bukan menyalin database. Kinara adalah repositori terpisah
dan bukan dependensi build.

## Fitur

- **Data pegawai** dengan riwayat jabatan, unit kerja berjenjang, dan dokumen
  kepegawaian.
- **ABK dan formasi**: kebutuhan pegawai per jenjang, penugasan jabatan, dan
  rekap ABK.
- **Kenaikan pangkat dan PAK**: penetapan PAK, AK bulanan, periode kenaikan
  pangkat, usulan, rekomendasi, dan proyeksi PAK.
- **Penilaian mutasi dan tugas belajar** dengan skor terhitung serta rescore
  batch.
- **Impor Excel ABK dan PAK** dua tahap — `preview` lalu `apply` — dengan
  deteksi konflik, blocker, dan idempotensi berbasis SHA-256 berkas.
- **Dashboard pimpinan**: statistik SDM, rekap ABK, dan proyeksi kenaikan
  pangkat.
- **Sync API** untuk konsumen eksternal: snapshot berpaginasi keyset ditambah
  aliran perubahan berbasis cursor, dengan transactional outbox dan tombstone.
- **RBAC empat peran** dengan pembatasan subtree unit kerja untuk peran KEPALA.

### Peran dan akses

| Peran | Akses |
|---|---|
| `SUPER_ADMIN` | Administrasi dan tulis penuh, termasuk aksi khusus superadmin |
| `ADMIN` | Baca/tulis HR; dapat mengelola peran KEPALA dan PEGAWAI |
| `KEPALA` | Dashboard dan alur kerja pimpinan yang eksplisit. **Bukan** peran tulis umum |
| `PEGAWAI` | Area employee-facing, terutama `/saya` |

Untuk KEPALA, cakupan unit dibaca lewat `requireScoped()` / `requireScopedPage()`
(`{ session, scope }`). Nilai
`[]` berarti cakupan kosong dan harus menghasilkan empty state eksplisit — jangan
pernah diubah menjadi query tanpa batas. Guard membaca ulang `activeRole` dari
database dan menolak pengguna nonaktif atau ter-soft-delete.

## Teknologi

| Teknologi | Versi terkunci / sumber |
|---|---|
| Next.js / React | 16.3.3 / 19.2.8 |
| Prisma / adapter-pg | 7.8.0 / 7.8.0 |
| Design System | @bpsprovkaltara/design-system 4.8.1 |
| Tailwind / TypeScript | 4.3.0 / 5.9.3 |
| NextAuth / Vitest | 5.0.0-beta.32 / 4.1.8 |
| ECharts / Zod | 6.1.0 / 4.4.3 |
| Bun | 1.3.14 (packageManager; pnpm/npm ditolak `preinstall`) |
| Runtime / PostgreSQL | Docker `oven/bun:1.3.14-slim` / Postgres 16; CI Bun 1.3.14 / Postgres 16 |

Versi dependency di atas berasal dari `bun.lock`; rentang manifest bukan versi resolved. Alias `@/*` menunjuk `src/*`.

### Arsitektur

Clean Architecture. Domain adalah lapisan terdalam dan tidak mengetahui Next.js,
UI, HTTP, maupun repository Prisma konkret.

| Lapisan | Lokasi |
|---|---|
| Domain | `src/core/` — entities, repositories (port), use-cases, errors, services |
| Result | `src/shared-kernel/result.ts` — use case mengembalikan `Promise<Result<T, DomainError>>` |
| Application | `src/application/composition/<domain>.ts` — composition root |
| Adapter HTTP | `src/interface-adapters/http/` — error mapping, `unwrap`, response helper |
| Infrastructure | `src/infrastructure/` — implementasi Prisma, auth, pipeline impor |
| Delivery/UI | `src/app/`, `src/presentation/components/`, `src/shared/` |

Alur request:

```text
proxy.ts → route → guard → Zod → composition resolver → use case
        → repository port → Prisma adapter → unwrap → response helper
```

> Konvensi `middleware.ts` **sudah tidak dipakai**; gate kasar ada di `proxy.ts`
> di root. Proxy hanya gate kasar — otorisasi tingkat objek tetap wajib di setiap
> route dan Server Function.

Kegagalan bisnis yang terduga dikembalikan sebagai `Result`, bukan exception.
Route handler tidak mengimpor `NextResponse`; ia memakai `ok()`, `created()`,
atau `noContent()` di dalam `withErrorMapping()`.

## Mulai cepat

### Prasyarat

- Bun 1.3.14 (versi pasti di `packageManager`, `package.json`).
- PostgreSQL di host, dengan database pengembangan dan pengujian terpisah.
- Token GitHub (scope `read:packages`) untuk mengambil paket
  `@bpsprovkaltara/design-system` dari GitHub Packages. `.npmrc` proyek hanya
  memuat registry; simpan token di `~/.npmrc` user sekali saja (Bun membacanya):
  `echo "//npm.pkg.github.com/:_authToken=$GITHUB_TOKEN" >> ~/.npmrc`.

Prasyarat di atas cukup untuk mengembangkan repo dari clone di direktori mana pun. Workflow atau layout folder di luar repo ini tidak diperlukan.

`docker-compose.yml` hanya untuk staging dan produksi.

```bash
cp .env.example .env
# Isi DATABASE_URL=postgresql://localhost:5432/menara?schema=public
# Isi NEXTAUTH_SECRET, INTERNAL_API_KEY, NEXTAUTH_URL=http://localhost:3002
# Ekspor GITHUB_TOKEN privat terlebih dahulu:
echo "//npm.pkg.github.com/:_authToken=$GITHUB_TOKEN" >> ~/.npmrc   # sekali per mesin
bun install --frozen-lockfile
createdb menara
bun run db:generate
bunx prisma migrate deploy
bun run db:seed
bun run dev
```

Dev server berjalan **http://localhost:3002**; `bun run start` produksi port **3001**. Buat secret melalui `openssl rand -base64 32` / `openssl rand -hex 32`. Setup/seed ini hanya ke DB lokal milik sendiri. Login awal seed dev `admin@menara.dev` / `Admin123!` (ganti melalui SEED_ADMIN_EMAIL/PASSWORD, wajib pada production), plus akun uji seragam `<peran>@test.local` / `Test1234!` — lihat [testing](docs/testing.md). Detail setup dan script lengkap: [development](docs/development.md).

### Variabel lingkungan

| Variabel | Wajib | Default | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | ya | — | Koneksi PostgreSQL |
| `NEXTAUTH_SECRET` | ya | — | Kunci penandatangan JWT (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | ya | — | URL kanonis. Untuk `bun run dev` isi `http://localhost:3002`. `.env.example` memakai `http://localhost:3001` karena itu port `bun run start` dan image |
| `INTERNAL_API_KEY` | ya | — | Secret bersama untuk panggilan service-to-service |
| `GITHUB_TOKEN` | ya saat install | — | Akses GitHub Packages untuk design system |
| `NODE_ENV` | tidak | `development` | `development` / `production` |
| `PORT` | tidak | `3001` | Port server produksi |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | tidak | — | Dipakai deployment container |

Database pengembangan dan pengujian harus host-local dan terpisah. Untuk
pengujian, salin `.env.test.example` menjadi `.env.test` yang di-ignore dan
isi `TEST_DATABASE_URL` (server saja); nama DB uji diturunkan dari worktree.

Secret hanya boleh datang dari environment — jangan di-hardcode, ditampilkan,
di-log, atau di-commit.

### Perintah

| Perintah | Kegunaan |
|---|---|
| `bun run dev` | Dev server pada port 3002 |
| `bun run build` / `bun run start` | Build dan jalankan produksi (port 3001) |
| `bun run lint` | ESLint |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run check` | Lint + typecheck + unit test, tanpa service |
| `bun run test:unit` / `bun run test:integration` | Vitest project `unit` / `integration` (DB uji) |
| `bun run test` / `bun run test:watch` | Vitest, kedua project |
| `bun run test:coverage` | Kedua project dengan gate coverage (dijalankan CI) |
| `bun run test:e2e` | Playwright E2E headless (smoke matriks peran + axe) |
| `bun run db:generate` | Generate Prisma client |
| `bun run db:push` / `bun run db:migrate` | Terapkan skema |
| `bun run db:seed` | Isi data awal |
| `bun run db:studio` | Prisma Studio |
| `bun run db:import` | Impor pegawai |
| `bun run db:import-abk` / `bun run db:import-pak` | Impor workbook ABK / PAK |
| `bun run db:backfill-changelog` | Backfill `PegawaiChangeLog` |
| `bun run db:migrate-skp` | Migrasi SKP ke AK bulanan |
| `bun run api-client:create` | Buat API client beserta kuncinya |

> Perintah database dan `api-client:create` **mengubah state**. Verifikasi target
> database sebelum menjalankannya.

### Struktur direktori

```text
menara/
├── proxy.ts                   # Gate kasar /dashboard, /api/v1, /api/internal
├── prisma/                    # schema.prisma, migrasi, seed, skrip impor
├── src/
│   ├── app/
│   │   ├── (dashboard)/       # Halaman terautentikasi
│   │   ├── login/
│   │   └── api/
│   │       ├── auth/          # Handler NextAuth
│   │       ├── health/
│   │       ├── v1/            # REST API admin (dilindungi session)
│   │       ├── internal/      # Service-to-service (dilindungi API key)
│   │       └── sync/v1/       # Sync API pegawai (Bearer key + scope)
│   ├── core/                  # entities/, repositories/, use-cases/, errors/, services/
│   ├── application/           # composition/ — perangkaian use case ke adapter
│   ├── interface-adapters/    # http/ — error mapping, unwrap, response helper
│   ├── infrastructure/        # database/ (Prisma), auth/, pipeline impor
│   ├── presentation/          # components/{ui,layout,charts,forms,import}, hooks/, lib/, providers/
│   ├── shared/                # constants/, lib/, utils/, validations/ (Zod)
│   ├── shared-kernel/         # result.ts
│   ├── types/                 # Augmentasi tipe NextAuth
│   └── generated/prisma/      # Prisma client (gitignored)
├── tests/                     # Vitest
├── docs/                      # Dokumentasi + decisions/ (ADR) + modules/
├── scripts/                   # import-abk, import-pak, migrate-skp
└── vitest.config.ts           # project unit + integration, coverage
```

### API

Tiga permukaan dengan trust boundary berbeda:

| Permukaan | Base path | Autentikasi |
|---|---|---|
| Admin | `/api/v1/` | Session NextAuth + policy per route |
| Internal | `/api/internal/` | `INTERNAL_API_KEY` |
| Sync | `/api/sync/v1/` | Bearer key per client, hash tersimpan di database, butuh scope `pegawai:read` |

Domain `/api/v1/`: `pegawai`, `unit-kerja`, `riwayat-jabatan`,
`dokumen-kepegawaian`, `formasi-jabatan`, `kebutuhan-pegawai`,
`penugasan-jabatan`, `penetapan-pak`, `ak-bulanan`, `periode-kenaikan-pangkat`,
`usulan-kenaikan-pangkat`, `rekomendasi`, `penilaian-mutasi`,
`penilaian-tugas-belajar`, `profil-pengembangan`, `skenario-proyeksi`,
`ranking`, `notifikasi`, `audit`, `import/{abk,pak}`, dan
`dashboard/{statistik-sdm,rekap-abk,kenaikan-pangkat}`.

Kontrak lengkap ada di [docs/api.md](docs/api.md); kontrak konsumen Sync API di
[docs/sync-api.md](docs/sync-api.md).

#### Sync API

- Snapshot awal lewat `/api/sync/v1/pegawai/snapshot` dengan keyset pagination.
  `snapshotCursor` dari halaman pertama harus dipertahankan sampai selesai.
- Perubahan lewat `/api/sync/v1/pegawai/changes?since=<cursor>`. Cursor bersifat
  monotonik; cursor melewati high-water mark ditolak sebagai validation error.
- Payload berupa full state snapshot. Konsumen harus melakukan upsert idempoten,
  commit transaksi lokal, **baru** menyimpan `nextCursor`.
- Setiap mutasi pegawai menulis `PegawaiChangeLog` dalam transaksi yang sama —
  ini transactional outbox, jangan dipisah.
- Soft delete keluar sebagai tombstone `DELETE` / `deleted: true`. Replika tidak
  boleh melakukan hard delete karena ada relasi historis.
- Minimisasi data wajib: alamat, tanggal lahir, agama, peran internal, dan
  identifier internal yang tidak dibutuhkan tidak ikut dikirim. `nomorHp`
  tergolong data terbatas.

### Impor ABK dan PAK

Unggahan memakai multipart field `file`, ekstensi `.xls`/`.xlsx`, batas 20 MB,
runtime Node, dan hanya untuk `SUPER_ADMIN`/`ADMIN`. Alurnya selalu `preview`
lalu `apply`; tahap apply membangun ulang rencana dan menolak bila ada blocker.

- **ABK** — mencocokkan pegawai secara exact atau override, melaporkan konflik
  satker dan baris tak terpetakan, lalu menerapkan formasi, kebutuhan per
  jenjang, dan penugasan dalam satu transaksi.
- **PAK** — memvalidasi anchor, referensi jabatan/golongan/AK, baris ditolak,
  konflik, dan canonical drift. SHA-256 berkas mengidentifikasi batch; batch
  berstatus `APPLIED` yang diunggah ulang kembali sebagai `alreadyApplied`.

NIP dan PII dimasking pada preview maupun laporan tersimpan.

### Pengujian

```bash
bun run check
bun run test:coverage
```

| Jenis perubahan | Verifikasi |
|---|---|
| Entity / helper / use case | Unit test terarah termasuk input invalid dan boundary; `bun run check` |
| Route / validasi / auth | Test route dan guard: status, envelope, typed error; `bun run check` |
| Prisma / skema / migrasi | Test mapper dan integritas; generate bila skema berubah; integrasi hanya pada DB uji worktree; review SQL |
| Sync / outbox | Contract dan route test; `bun run test:coverage` (gate sync 80%); `bun run test:integration` bila lock atau transaksi berubah |
| ABK / PAK | Parser, plan, boundary, impor database; preview/apply, blocker, idempotensi, atomisitas, masking PII |
| KEPALA | Authz, peran, transisi actor, cakupan subtree, dan uji empty-scope eksplisit |
| UI / chart / form | Test presenter dan helper; `bun run check`; cek manual responsif, keyboard, loading, empty, error |
| Lintas fitur | Uji terarah dulu, lalu `bun run check` dan `bun run test:coverage` |

`vitest.config.ts` menegakkan threshold global sebesar baseline terukur
(`docs/testing.md`, hanya boleh naik menuju 80%) dan threshold 80%
(lines/functions/statements/branches) khusus `pegawai-change-log.ts` serta
route sync snapshot/changes. Global 80% belum tercapai.

Uji integrasi hanya boleh menunjuk database di `localhost`/`127.0.0.1` bernama
`menara_<slug>_test` (lihat [testing](docs/testing.md)).

## Deployment

Dockerfile standalone menjalankan Bun (`oven/bun:1.3.14-slim`) di port 3001; Compose menyediakan PostgreSQL 16. Production yang tercatat memakai Coolify dan domain `https://menara.kaltarastats.id`. Rincian, migrasi saat startup, health, backup, dan rollback: [operations](docs/operations.md).

## Kontribusi

Baca [docs/development.md](docs/development.md). Ringkasnya:

- Terapkan perubahan minimum; jangan refactor, rename, atau reformat bagian yang
  tidak diperlukan.
- Untuk bug dan logika baru, mulai dari uji gagal yang membuktikan kebutuhan.
- Bangun UI dari design system; semua chart lewat wrapper
  `src/presentation/components/charts/echart.tsx`, jangan mengimpor `echarts` langsung.
- Perbarui dokumentasi atau ADR bila kontrak dan keputusan berubah.

## Keamanan

- Secret hanya dari environment. Jangan hardcode, tampilkan, log, atau commit
  `.env`.
- Gunakan Prisma atau query berparameter; raw SQL wajib parameterized.
- Validasi autentikasi, peran aktif, cakupan tingkat objek, dan status soft
  delete di setiap route.
- Jangan melemahkan proxy, guard, scope API client, validasi unggahan, atau
  masking demi meloloskan test.
- Mutasi terkait PAK/ABK, audit, outbox, dan status harus atomik.
- Error publik tidak boleh membocorkan stack, SQL, kredensial, atau PII. Jangan
  me-log API key, payload PII, atau NIP utuh.

Pelaporan kerentanan melalui kanal privat pengelola; kontak resmi belum dipelihara — diisi operator. Sertakan reproduksi dengan data sintetis, dampak, dan environment tanpa secret. Jangan membuka issue publik untuk kerentanan.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [AGENTS](AGENTS.md), [CLAUDE](CLAUDE.md) | Invariant dan workflow agent; CLAUDE adalah symlink |
| [PRODUCT](PRODUCT.md), [DESIGN](DESIGN.md) | Fakta produk dan bahasa visual/token |
| [Arsitektur](docs/architecture.md) | Lapisan, request, integrasi, kontrak lint |
| [API](docs/api.md), [Sync API](docs/sync-api.md) | Endpoint dan protokol konsumen |
| [Database](docs/database.md) | Model, relasi, indeks, migrasi, akses data |
| [Development](docs/development.md), [Testing](docs/testing.md), [Operations](docs/operations.md) | Setup/kontribusi, DB uji/akun uji, dan deploy/insiden |
| [Glosarium](docs/glossary.md) | Istilah domain |
| [Profil SDM](docs/modules/profil-sdm.md) | Model dan alur profil/statistik |
| [Perencanaan ABK](docs/modules/perencanaan-abk.md) | Formasi, kebutuhan, pengisian, periode |
| [Proyeksi PAK](docs/modules/proyeksi-pak.md) | Anchor, angka kredit, kelayakan |
| [Mutasi/tugas belajar](docs/modules/mutasi-tugas-belajar.md) | Input dan skor analisis |
| [Fondasi kepegawaian](docs/fondasi-kepegawaian.md) | Kepemilikan fakta dan keputusan produk; status implementasi dipisahkan |
| [Layanan kepegawaian](docs/layanan-kepegawaian.md) | Kontrak produk antrean/konsultasi/permintaan/pustaka |
| [Keputusan arsitektur](docs/adr/) | ADR 0001–0015; isi immutable |

Artefak sesi tidak di-commit. Tidak ada roadmap tersendiri; keputusan produk durabel ada di dua dokumen fondasi/layanan di atas.

### Proyek terkait

Repositori terpisah. Clone Menara tidak membutuhkan checkout di folder sebelah.

- [Kinara](https://github.com/bpsprovkaltara/kinara-app) — aplikasi kinerja pegawai yang mengonsumsi Sync API Menara.
- [`@bpsprovkaltara/design-system`](https://github.com/bpsprovkaltara/design-system) — sumber paket UI. Pemasangan lewat GitHub Packages dengan token `read:packages`, bukan lewat folder saudara.

### Lisensi

Privat — penggunaan internal BPS Provinsi Kalimantan Utara. Tidak ada lisensi
publik yang diberikan.
