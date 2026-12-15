---
name: Menara
description: Antarmuka operasional kepegawaian BPS Kalimantan Utara, navy dan amber pada kanvas hangat.
colors:
  primary: "hsl(211 58% 24%)"
  primary-fg: "hsl(210 40% 98%)"
  accent: "hsl(38 92% 50%)"
  background: "hsl(30 33% 97%)"
  surface: "hsl(0 0% 100%)"
typography:
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontWeight: 400
  display:
    fontFamily: "Fraunces, Georgia, serif"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
rounded:
  default: "0.5rem"
spacing:
  table-cell-x: "1rem"
  table-cell-y: "0.75rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-fg}"
    height: "2.25rem"
    padding: "0 1rem"
  table-surface:
    backgroundColor: "{colors.surface}"
---
# Menara — Design System

## Identitas dan karakter

Dokumen ini menjelaskan bahasa visual Menara **sebagaimana yang benar-benar berjalan di repositori ini**. Setiap klaim di bawah dapat diverifikasi ke `src/app/globals.css`, `src/app/layout.tsx`, dan `src/presentation/components/`. Karakter produk dan identitas merek didefinisikan di `PRODUCT.md`; dokumen ini menjelaskan cara identitas itu diwujudkan dalam kode.

Terakhir diperbarui: 2026-10-04; mempertahankan visual incumbent dari source saat ini.

## Stack visual

| Aspek | Pilihan aktual |
| --- | --- |
| Framework | Next.js `16.3.3` App Router, React `19.2.8`, TypeScript strict |
| CSS | Tailwind CSS **v4** (`@import "tailwindcss"` di `globals.css:1`, termasuk Preflight) |
| Komponen dasar | Salinan shadcn registry design system BPS di `src/presentation/components/ui/` dan `.../patterns/` — bukan shadcn/ui resmi, jangan diedit di Menara |
| Token DS | `src/styles/bps-tokens.css` (salinan item registry `bps-tokens`), diimpor `globals.css` lalu di-override di `:root`. Skala `--navy-*` / `--amber-*` sengaja ditimpa identitas Kinara — update palet DS tidak otomatis terlihat sampai keputusan produk meratakannya. |
| Ikon | `lucide-react` |
| Motion | `motion` (Framer Motion v11+), dibungkus `MotionConfig reducedMotion="user"` |
| Chart | ECharts 6 lewat wrapper `src/presentation/components/charts/echart.tsx` |
| Font | `next/font/google`: IBM Plex Sans, IBM Plex Mono, Fraunces |

`globals.css:2` mengimpor `../styles/bps-tokens.css` tanpa `@source`: salinan komponen ada di `src/`, yang dipindai Tailwind secara otomatis. `bps-tokens.css` tidak membawa preflight sendiri, jadi tidak ada reset ganda. Kinara Token Overrides harus tetap **setelah** impor token.

Salinan registry (`src/presentation/components/ui/`, `.../patterns/`, `src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`, `src/presentation/lib/utils.ts`, `src/styles/bps-tokens.css`) diperbaiki di repo design-system, lalu ditarik dengan `bunx shadcn@4.22.1 add @bps/<item> --overwrite` dan diff-nya ditinjau. Impor per modul, misalnya `import { Button } from "@/presentation/components/ui/button";`.

## Token warna

Semua token disimpan sebagai **channel HSL mentah** (`211 58% 24%`), dibungkus `hsl(var(--token))` saat dipakai, supaya modifier opasitas Tailwind (`bg-primary/90`) tetap bekerja.

### Skala merek

| Skala | Rentang | Peran |
| --- | --- | --- |
| `--navy-50` … `--navy-950` | `210 47% 97%` → `213 64% 11%` | Struktur, navigasi, teks utama |
| `--amber-50` … `--amber-900` | `48 100% 96%` → `22 78% 26%` | Aksen, state aktif, fokus |
| `--warm-50/100/200` | `30 33% 97%`, `30 29% 94%`, `30 20% 88%` | Kanvas kerja, surface tenggelam, pembatas |

### Skala hero hangat

Dipakai khusus untuk hero dashboard: espresso → russet → terracotta, dengan token teks yang sudah dihitung kontrasnya (cream di atas `--warm-900` ≈ 11:1).

| Token | Nilai | Hex acuan |
| --- | --- | --- |
| `--warm-950` | `21 92% 14%` | `#451A03` espresso |
| `--warm-900` | `22 78% 26%` | `#78350F` russet |
| `--warm-800` | `15 79% 34%` | `#9A3412` terracotta |
| `--warm-accent` | `43 96% 56%` | `#FBBF24` |
| `--warm-fg` | `48 100% 96%` | `#FFFBEB` cream |
| `--warm-fg-muted` | `48 97% 77%` | `#FDE68A` |

### Token semantik

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| `--background` / `--surface-canvas` | `30 33% 97%` | Kanvas aplikasi (off-white hangat) |
| `--surface-raised` / `--card` | `0 0% 100%` | Permukaan kartu |
| `--surface-sunken` | `30 29% 94%` | Isian halus, hover |
| `--surface-inverse` | `210 54% 10%` | Permukaan gelap |
| `--content-primary` | `210 50% 10%` | Teks utama |
| `--content-secondary` | `210 15% 45%` | Teks sekunder |
| `--content-tertiary` | `210 15% 55%` | Label, caption |
| `--brand-primary` | `211 58% 24%` | Aksi utama, seleksi |
| `--brand-accent` | `38 92% 50%` | Aksen, indikator aktif |
| `--border-subtle` / `--border-default` | `30 20% 88%` | Border kartu dan input |
| `--border-strong` | `210 15% 75%` | Pembatas tegas |
| `--ring` / `--border-focus` | `211 58% 24%` | Cincin fokus |
| `--chart-1..5` | navy, amber, teal, coral, slate | Seri data ECharts |

Sidebar punya tokennya sendiri (`--sidebar-bg` `210 54% 10%`, `--sidebar-active` `38 92% 50%`, `--sidebar-muted` `210 18% 62%`). `--sidebar-muted` **harus** lebih redup dari `--sidebar-foreground`; kalau tidak, judul grup dan label peran kehilangan hierarki.

`--radius: 0.5rem`.

Frontmatter memakai nilai HSL source untuk tooling dan normatif bagi ringkasan token; tabel berikut memetakan token runtime lengkap. Bila ada drift, sinkronkan dokumentasi terhadap `globals.css` tanpa mengubah visual. `--warm-50/100/200` adalah alias `hsl(var(--warm-*-hsl))`, bukan channel mentah; jangan membungkus alias ini dengan `hsl()` lagi.

## Tipografi

Tiga keluarga, masing-masing punya tugas tunggal (`src/app/layout.tsx:2`):

| Keluarga | Variabel | Tugas |
| --- | --- | --- |
| IBM Plex Sans | `--font-sans` | Seluruh teks UI, kontrol, tabel, prosa, **dan judul halaman** |
| IBM Plex Mono | `--font-mono` | Angka, ID, nilai teknis |
| Fraunces | `--font-display` | Headline editorial opt-in (login hero, total pegawai `DashboardHero`, angka besar `InsightBand`, stat kp-pipeline) lewat kelas `.font-display` — **bukan** untuk header halaman operasional |

`.font-display` mengaktifkan `font-feature-settings: "ss01" 1, "onum" 1` (`globals.css`). Tidak dipakai pada `PageHeader` — judul halaman memakai IBM Plex Sans (DS default `h2 text-foreground`). Pakai `.font-display` hanya untuk headline editorial, bukan setiap heading.

Aturan yang berlaku:

- Skala rem tetap, bukan `clamp()` fluid. Ini antarmuka produk, bukan halaman merek: pengguna melihatnya pada DPI konsisten.
- `tabular-nums` untuk persentase, hitungan, dan nilai bertumpuk di kolom.
- Angka besar hanya di `InsightBand` (`text-5xl`) dan hero dashboard. Halaman list tidak punya angka heroik.

## Layout

### Bentuk dan elevasi

| Elemen | Nilai |
| --- | --- |
| Kartu konten | `rounded-2xl border-border-subtle shadow-elevation-1` |
| Kontrol (tombol, input) | `rounded-md` |
| Chip ikon | `rounded-xl` |
| Badge, avatar | `rounded-full` |

Tinggi kontrol dari `buttonVariants` DS: `xs` `h-6`, `sm` `h-8`, `default` `h-9`, `lg` `h-11`. **`xs` tidak dipakai untuk kontrol interaktif** — 24px tap target dan teks 11px berada di bawah batas aksesibilitas. `FilterChips` memakai `sm`.

Elevasi tetap tipis: `shadow-elevation-1` untuk kartu diam, tingkat lebih tinggi hanya untuk overlay. Tidak ada bayangan berwarna, tidak ada efek kaca dekoratif. Border plus kontras latar lebih diutamakan daripada bayangan.

### Shell aplikasi

```
AppShell (design system)
  Sidebar navy gelap, aksen amber pada item aktif
  Header sticky
  Main — kanvas hangat, kelas .menara-main-scroll
```

`DashboardShell` (`src/presentation/components/layout/dashboard-shell.tsx`) merakit sidebar, pencarian global, lonceng notifikasi, dan breadcrumb. Semua motion dibungkus `MotionConfig reducedMotion="user"`, jadi `prefers-reduced-motion` dihormati untuk motion di subtree dashboard; animasi CSS login memiliki media query sendiri.

Warna scrollbar native diselaraskan ke kanvas (`globals.css:140`) supaya scrollbar Chrome klasik tidak tampak seperti celah putih di layout.

### Navigasi

Tiga lapis, dengan aturan tegas agar tidak saling menduplikasi:

1. **Sidebar** — navigasi utama antar modul.
2. **SectionTabs** (design system BPS, adapter link dari `src/presentation/lib/ds-link.tsx`) — sub-nav untuk route bersaudara dalam satu grup. Berbasis `<Link>`, bukan Radix Tabs, karena tiap klik adalah navigasi route sungguhan. Tab aktif ditentukan oleh **kecocokan href terpanjang**; prefix saja membuat dua tab menyala sekaligus, exact saja membuat halaman anak tidak menyalakan tab mana pun.
3. **AppBreadcrumb** — orientasi untuk halaman bersarang; crumb induk merangkap tombol kembali.

Sumber kebenaran tab ada di `src/presentation/components/layout/section-tab-config.ts`: satu `SECTION_TAB_GROUPS` untuk keempat grup (Kepegawaian, Kenaikan Pangkat, Mutasi, Perencanaan), lengkap dengan label dan filter peran.

**Breadcrumb mundur saat SectionTabs tampil.** `isSectionTabPath(pathname, role)` mengembalikan `true` hanya bila pathname persis sama dengan href tab yang lolos filter peran **dan** grupnya menyisakan lebih dari satu tab — mencerminkan syarat `tabs.length > 1` di tiap layout. Di halaman yang sudah jadi tab, strip tab sudah menyampaikan posisi yang sama; breadcrumb hanya akan menjadi baris kedua yang mengulang.

Filter peran pada tab murni presentasi. Otorisasi sesungguhnya tetap `requirePageRole()` di tiap halaman.

### Tiga arketipe halaman

Setiap halaman dashboard mengikuti salah satu dari tiga anatomi. Tujuannya harmoni, bukan keseragaman kaku: modul boleh berbeda isi, tapi urutan strata dapat ditebak dan tabel tidak terdorong jauh ke bawah.

#### List

```
SectionTabs                       (h1 sr-only bila tab aktif sudah menamai halaman)
ListToolbar  (kartu filter sendiri)
  baris 1: chip cakupan (geser)
  baris 2: cari (melebar) · Filter (n) ▾ · aksi halaman
  baris 3: ringkasan jumlah · badge filter aktif (×) · Reset
DataTableCard
  Table
```

`ListToolbar` (`src/presentation/components/patterns/list-toolbar.tsx`) menggantikan tumpukan lama `PageHeader → FilterChips → filter bar → DataTableCard`, yang mendorong tabel di bawah lipatan. Ia kartu tersendiri di atas `DataTableCard` (jarak `space-y-4`): percobaan menaruhnya di kepala kartu tabel ditolak pemilik karena kontrol dan data tampak menyatu dan kurang rapi. Aturannya:

- **Judul visual dihapus bila tab aktif sudah menamai halaman**; `<h1 className="sr-only">` tetap ada untuk pembaca layar. Halaman tanpa tab (detail, halaman tunggal) tetap memakai `PageHeader`.
- **Chip cakupan satu baris** (`SatkerFilterChips nowrap`) di baris sendiri, di dalam wadah geser horizontal dengan pudar di tepi kanan.
- **Cari selalu terlihat**; filter sekunder (jenis, status, dst.) masuk popover `Filter (n)` dan langsung berlaku (URL), tanpa tombol Terapkan.
- **Filter aktif selalu terbaca** sebagai badge yang bisa dihapus satu per satu, plus `Reset` saat ada filter (termasuk chip) yang aktif. Ini menutup kelemahan popover: filter tidak tersembunyi.
- **Tanpa celah kosong di baris 2**: kolom cari `flex-1` mengisi sisa lebar, tombol Filter selebar `w-44` dengan chevron seperti kontrol pilih, lalu aksi halaman (Tambah, Sinkron) di kanan.

Dipakai di Pegawai, Status Data, PAK per Pegawai, Profil Mutasi per Pegawai, Peta Jabatan, Penempatan, Proyeksi, dan Rencana. Halaman tanpa cari/filter (Penempatan, Proyeksi) hanya memakai baris chip dan ringkasan; baris kedua tidak dirender. Navigasi sibling di bawah tab modul (mis. tab periode Rencana) berada di atas kartu filter. Pola ini kandidat registry design system; sampai masuk ke sana, salinan app ini yang berlaku.

Tidak ada blok KPI terpisah. Angka ringkasan masuk ke prop `summary` `DataTableCard`, bukan grid `StatCard` setinggi ~130px yang mendorong tabel keluar viewport.

#### Ringkasan

```
PageHeader
[FilterChips]
InsightBand
DataTableCard  [header opsional — buang kalau isinya sudah dijelaskan barisnya]
[DataTableCard kondisional — tampil hanya saat ada yang perlu ditindak]
```

`InsightBand` adalah babak pembuka modul dan **eksklusif untuk arketipe ini**. Tingginya ~200px dengan angka `text-5xl`; memakainya di halaman list akan memperparah masalah yang justru ingin dipecahkan. `StatCard` juga hanya boleh di sini.

Angka besar hero harus **berkonteks dalam satu kata** — persen pemenuhan, hitungan diproyeksikan — bukan angka bruto yang butuh headline untuk tahu arahnya.

**Hero jangan mengulang tabel di bawahnya.** Angka besarnya boleh agregat dari baris tabel — itu memang perannya — tapi isian lainnya harus membawa sesuatu yang barisnya tidak punya: arah, lokasi terberat, atau antrean kerja. Kalau kolom kanan hero terasa kosong, jawabannya bukan mengisinya dengan parafrase tabel.

`/perencanaan` (`page.tsx`) adalah eksemplarnya, dan hero-nya **satu kolom**: kicker `PEMENUHAN FORMASI — TAHUN N`, persen pemenuhan `text-5xl` yang count-up, kalimat takeaway dari `ringkasHeadlineAbk` (arah + satker dengan gap terbesar — informasi yang tak terbaca dari satu baris tabel mana pun), lalu **satu deret chip**: chip angka komposisi (Terpetakan, Kurang) diikuti pemisah vertikal tipis, lalu chip kebocoran non-nol yang tiap chip tautan ke halaman kerja terfilter (`peta-jabatan?status=…&tahun=…`). Chip tautan dibedakan bentuknya — bergaris, ada chevron — bukan hanya warnanya. Halaman ini tetap **nol chart**.

Kebocoran itu sempat dipasang di slot `aside`, dan dua chip di tepi kanan menyisakan lubang selebar setengah kartu di antara kalimat takeaway dan chip. **`aside` hanya untuk isi yang memang seberat satu kolom** (mis. `Podium` di `/mutasi`); beberapa chip masuk ke deret chip lewat `chipsExtra`. Segmen `belum terpetakan` dan `konflik` juga tidak diulang sebagai chip angka: angkanya persis chip kebocoran di deret yang sama.

Halaman ini sempat dicoba tanpa hero — ringkasannya diturunkan jadi pita di kepala kartu tabel. Percobaan itu dibatalkan: `InsightBand` adalah babak pembuka yang sama di seluruh modul, dan konsistensi antarmodul mengalahkan penghematan satu kartu. Angka ringkasan tambahan tetap masuk `summary`/`action` `DataTableCard`, bukan grid `StatCard`.

Tabel di arketipe ini bisa flat maupun hierarkis: `/perencanaan` melebur pasangan lama "Selisih per Satuan Kerja" + "Validasi Existing" jadi satu `DataTableCard` flat (`tabel-konsolidasi-satker.tsx`) — baris satker dengan agregat gap, quick-action per baris ke Peta Jabatan terfilter; breakdown per jabatan sudah pindah seluruhnya ke Peta Jabatan, jadi tabel ini tidak lagi punya baris expand. Kartu itu sengaja **tanpa `title`/`description`/`action`**: breakdown per satuan kerja ada di baris-barisnya sendiri, jadi header kartu hanya jadi label kosong. Header `DataTableCard` dipakai kalau ia menerangkan sesuatu yang barisnya tidak jelaskan — bukan sebagai formalitas. Sebuah `DataTableCard` masih boleh kondisional bila modul lain butuh.

Chart **tidak wajib** di arketipe ini. Prop `chips` `InsightBand` juga opsional — buang kalau angkanya sudah diulang di strata bawah. Masukkan chart hanya kalau ia menyampaikan sesuatu yang hero dan tabel tidak: di ringkasan ABK tidak ada (7 satker cukup dibaca di tabel; lintas-tahun ada di `/perencanaan/proyeksi`), jadi halaman itu nol chart. Aturan yang sama berlaku untuk hero: chart maupun kartu yang hanya mengulang tabel di bawahnya adalah keramaian, bukan ringkasan.

#### Kanvas

```
PageHeader
[FilterChips]
[filter bar / rail]
SectionCard berisi visual
```

Untuk matriks proyeksi, peta jabatan, dan permukaan visual lain. Angka ringkasan masuk ke `headerExtra` `SectionCard`.

#### Ritme spasi

Kontrol dikelompokkan rapat, lalu jarak lebih lebar ke konten:

```tsx
<div className="space-y-6">
  <div className="space-y-3">
    <PageHeader … />
    <FilterChips … />
    <XxxFilterBar … />
  </div>
  <DataTableCard … />
</div>
```

`space-y-6` datar untuk semua strata menghasilkan halaman tanpa pengelompokan visual — setiap elemen terlihat sama pentingnya. Jarak adalah materi desain di sini, bukan sisa.

### Responsif

- Sidebar tetap di `md` ke atas; di bawah itu jadi drawer.
- Tabel scroll horizontal **di dalam wadahnya** (`overflow-x-auto` milik `DataTableCard`), bukan menggeser body halaman.
- Strip `summary` dan `FilterChips` wrap alami; tidak ada yang terpotong di 390px.
- Tidak ada penskalaan font berbasis viewport.

## Komponen

Primitif/pattern bersama berasal dari salinan registry DS; composite lokal di `src/presentation/components/app/`:

| Komponen | Tugas | Catatan penting |
| --- | --- | --- |
| `SectionCard` | Wadah konten standar | `title`, `description`, `icon`, `action`, `headerExtra`, `noPadding`. `description` **di-truncate satu baris** — jangan alirkan kalimat panjang atau angka ke sana |
| `DataTableCard` | Wadah tabel | `title`, `description`, `summary`, `action`, `footer`. Membungkus `SectionCard noPadding`; `summary` dirender lewat `headerExtra`; `description` tetap mengikuti truncation SectionCard |
| `FilterChips` | Deret chip filter berbasis link | `label`, `items`, `showLabel`. `LinkButton size="sm"`, `aria-current` pada item aktif; `showLabel` menampilkan label kasat mata; wadah `role="group"` memakai `aria-label` |
| `SatkerFilterChips` / `SatkerFilterChipsNav` | Deret chip filter Satuan Kerja | `items`, `selectedId`, `onSelect`, `variant`. Varian `hero` (pill besar, token warm, dipakai di `DashboardHero`) dan `page` (Button `size="sm"`, dipakai di halaman list). `SatkerFilterChipsNav` = varian URL-driven (`basePath`, memakai `useFilterNavigation`) untuk halaman Server Component (peta jabatan, proyeksi). Menggantikan dropdown `SelectInput` satker pada filter bar dan `PetaJabatanSatkerRail` lama; 7 opsi cukup ringkas untuk chips. Label via `labelSingkatSatker` |
| `SectionTabs` | Sub-nav route | Kotak, bukan pill — satu bahasa dengan komponen `Tabs` DS |
| `PeriodeTabs` | Switcher periode perencanaan | Tab route bergaya `SectionTabs` tapi server component + data dinamis dari DB. Dipakai di detail `/perencanaan/rencana/{periodeId}` — `/perencanaan/rencana` kini redirect ke detail aktif (pola sama dengan `/perencanaan/formasi`). Dua jangkar: `periodeAktifId` (urutan — aktif selalu memimpin) vs `periodeTerpilihId` (highlight — periode yang dilihat). Diletakkan sebaris dengan chips satker di kanan via `headerRight` `RencanaFilterBar`; `flex-wrap` + `ml-auto` menjaganya rata kanan saat jatuh ke baris sendiri di viewport sempit. Sufiks `· Final` menandai periode terkunci (status bukan warna-saja) |
| `InsightBand` | Pembuka modul | Card terang beraksen amber, sengaja berbeda dari gradient gelap `DashboardHero` |
| `KpiCard` | Metrik ringkas | Dari DS, aksen `brand`/`success`/… |
| `FilterBar variant="surface"` | Baris filter | Dipakai bersama hook `useFilterNavigation` |
| `PageSkeleton` | Skeleton loading | Varian `table`, `cards`, `detail` — impor DS |
| `DetailHero` | Header halaman detail | Tanpa afordans kembali sendiri — itu tugas breadcrumb |
| `RowDetail` (`ds-link`) | Aksi baris tabel | `asChild` + Next `Link`, bukan `<a href>` mentah |
| `SelisihBadge` | Badge selisih ABK (kebutuhan − tersedia) | Tanda `+`/`−` selalu di teks; warna senada chart selisih (kekurangan `--chart-4`, kelebihan `--chart-3`), teks pakai token gelap ber-kontras tinggi. Satu bahasa warna untuk konsep selisih lintas `/perencanaan` dan `/kepala/abk` |
| `FormDrawer`, `FormDialog`, `FormStepper` | Permukaan form | |
| `BadgeTooltip`, `TermAbbr` | Anotasi istilah | |

Paket DS 4.8.1 merender judul SectionCard/DataTableCard melalui CardTitle berbentuk `<div>`. Semantik heading layar harus dijaga oleh PageHeader (`h1`) dan heading konteks yang eksplisit bila dibutuhkan; jangan mengklaim judul kartu sudah menjadi `<h2>`.

### Pola `summary`

```tsx
<DataTableCard
  summary={[
    { label: "Master siap", value: "78%" },
    { label: "Total", value: "1.234 pegawai" },
  ]}
  footer={<TablePagination … />}
>
  <Table className="table-polished">…</Table>
</DataTableCard>
```

Dirender sebagai `<dl>` yang wrap alami: `<dt>` `text-xs text-content-tertiary`, `<dd>` `text-sm font-semibold tabular-nums`. Sekitar 40px, dibanding ~130px untuk satu baris grid `StatCard`.

Label harus menjelaskan angkanya. "Master siap 78%" bisa dibaca; "Master 78%" tidak memberi tahu 78% dari apa.

### Chart

Semua chart melewati `src/presentation/components/charts/echart.tsx`. Jangan mengimpor `echarts` langsung di halaman atau komponen fitur. Seri warna memakai `--chart-1` sampai `--chart-5`.

## Motion

DashboardShell memakai MotionConfig `reducedMotion="user"`; provider root hanya TooltipProvider/Toaster. Animasi login dihentikan lewat `prefers-reduced-motion: reduce`; pola motion ada di `src/shared/lib/motion.ts`. Transisi hover tabel berjalan 150ms; tidak boleh menjadi satu-satunya penanda perubahan status.

## Aksesibilitas

Baseline WCAG 2.2 Level AA.

- Kontras teks isi minimal 4.5:1; teks besar 3:1. Token `--content-secondary` dan `--content-tertiary` sudah dihitung terhadap kanvas hangat.
- Target sentuh 44px sebagai sasaran; kontrol DS berkisar `h-8`–`h-9`, dan `xs` (24px) tidak dipakai untuk kontrol interaktif.
- Fokus terlihat lewat `focus-visible:ring-2 ring-ring ring-offset-2` dari `buttonVariants`.
- Status tidak boleh disampaikan lewat warna saja — `StatusBadge` selalu membawa teks.
- `prefers-reduced-motion` ditangani terpusat oleh `MotionConfig reducedMotion="user"`.
- Urutan heading berjenjang: `PageHeader` `h1` → judul kartu `h2`.
- Tombol berikon saja wajib punya nama aksesibel.

## Anti-referensi

- Grid kartu identik yang diulang sebagai kerangka default.
- Kartu di dalam kartu. Kalau isinya sudah berupa kartu (mis. grid tile di `/sistem/kesehatan`), jangan dibungkus `SectionCard` lagi.
- Eyebrow uppercase ber-tracking di atas tiap bagian.
- Hero berukuran besar di halaman operasional.
- Gradient dekoratif, blob, ilustrasi abstrak.
- Teks yang menjelaskan UI, sementara kontrolnya sendiri sudah bisa bicara.
- Menyalin kelas layout antarhalaman. Kalau sebuah pola muncul di lebih dari dua tempat, jadikan komponen di `src/presentation/components/app/`.

## Catatan pemakaian

### Verifikasi visual

Sebuah layar sesuai bahasa visual Menara bila:

- kanvasnya off-white hangat, kartunya putih dengan border halus dan elevasi tipis;
- judul halaman memakai IBM Plex Sans (DS default `h2 text-foreground`); Fraunces via `.font-display` hanya untuk headline editorial (login, total pegawai hero dashboard, InsightBand, kp-pipeline);
- navigasi navy gelap dengan indikator aktif amber;
- breadcrumb dan SectionTabs tidak pernah muncul bersamaan di halaman yang sama;
- tabel mulai terlihat tanpa scroll vertikal pada 1440×900;
- tidak ada scroll horizontal pada body di 390px;
- setiap wadah tabel adalah `DataTableCard`, setiap deret chip adalah `FilterChips` atau `SatkerFilterChips`;
- empty state, skeleton loading, dan error state ada semua.


Komponen dasar seperti SectionCard, DataTableCard, FilterChips, SectionTabs, PageSkeleton, KpiCard, overlay dan pagination berasal dari paket DS. Composite spesifik Menara ada di `src/presentation/components/{ui,layout,charts,forms,import}`; adapter navigasi Next ada di `src/presentation/lib/ds-link.tsx`. Jangan mengira semua baris tabel komponen adalah implementasi lokal.
