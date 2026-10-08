# Arsitektur Menara — Kontrak Operasional

Kerangka arsitektur menara mengikuti pola yang sama dengan Suaraku (layering
Clean Architecture + composition root + Result), dengan pengecualian yang
didokumentasikan di bawah. Dokumen ini adalah kontrak yang **ditegakkan
lint**: pelanggaran layer akan gagal `pnpm lint`, bukan sekadar ditegur
review.

## Peta layer dan invariant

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

## Status tegakan (September 2026)

- `APP_LAYER_ALLOWLIST` **kosong** (`APP_LAYER_MAX = 0`): seluruh `src/app`
  non-API bebas impor `@/infrastructure/database/prisma/client`. Page dan
  server action mengakses data **hanya** lewat resolver
  `resolveXxxUseCase()` dari composition root.
- `CORE_LAYER_ALLOWLIST` **kosong**: `src/core/` bebas impor infrastruktur.
- `SIZE_ALLOWLIST` masih memuat 2 file (page detail pegawai 700+ baris dan
  pipeline impor SKP) sebagai pengecualian `max-lines` — bukan pengecualian
  layer.

## Gate lint

`eslint.legacy-allowlist.mjs` di root menegakkan tiga halaman allowlist di
atas lewat aturan `no-restricted-imports` + counter. Kunci aturan:

1. **Delivery dilarang mengimpor Prisma** kecuali path di
   `APP_LAYER_ALLOWLIST` (sekarang nol). Route API v1 sync dan pipeline
   impor adalah pengecualian **bernama**, bukan preseden — jangan
   menambahkan entri baru tanpa ADR.
2. **Core dilarang mengimpor infrastruktur/Next/React**.
3. `APP_LAYER_MAX`/`CORE_LAYER_MAX` harus sama dengan panjang list —
   menambah entri tanpa menaikkan max (atau sebaliknya) gagal lint.

Saat menghapus entri, **edit list secara scoped** — pernah terjadi entri
`SIZE_ALLOWLIST` ikut terhapus oleh filter prefix dan menutupi error
`max-lines`.

## Alur baku

### Route HTTP (V2)

```
proxy.ts → route handler → withErrorMapping
  → requireSession/requireWrite/requireRole (typed error, lempar — bukan return response)
  → schema.safeParse(...) → throw ValidationError
  → unwrap(await resolveXxxUseCase().execute(input))
  → ok(data, meta?) / created / noContent
```

### Page / Server Action

```
requirePageRole / requireRole → (scope KEPALA: requireScoped / requireScopedPage)
  → resolveXxxUseCase().execute(...) → unwrap
  → revalidatePath / redirect (untuk action)
```

Page tidak membangun repository, tidak mengimpor `NextResponse`, dan tidak
menyusun `where` Prisma. Query gabungan multi-tabel milik satu layar
dibungkus satu use case page-data (`GetX...PageData`) supaya scope union
dan filter terjadi di core, bukan di page.

## Pengecualian menara (relatif terhadap kerangka suaraku)

1. **Pipeline impor ABK/PAK** (`src/app/api/v1/import/*/_service.ts`) dan
   **route sync** (`src/app/api/sync/v1/`) mengorkestrasi Prisma langsung —
   orkestrasi khusus yang sudah ada, bukan pola umum. Jangan ditiru untuk
   route CRUD.
2. **Transactional outbox** `src/core/services/pegawai-change-log.ts`:
   mutasi pegawai + changelog wajib satu transaksi dengan advisory lock.
3. **Proxy, bukan middleware**: coarse gate ada di `proxy.ts` dengan matcher
   `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`;
   authorization per-route tetap wajib termasuk object-level scope.
4. **Client Prisma digenerate** ke `src/generated/prisma` dan diimpor
   sebagai `@/generated/prisma/client` (adapter `@prisma/adapter-pg`).
5. **`src/presentation/components/`** (bukan `src/components/`) memuat
   composite UI lokal: `ui/`, `layout/`, `charts/` (wrapper ECharts),
   `forms/`, `import/`.
6. PII: entity `Pegawai` membawa data pribadi; jangan membawanya mentah ke
   Client Component — gunakan port opsi/page query yang memilih kolom.
