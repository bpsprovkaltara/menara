---
name: Menara
description: Operational HR interface for BPS Kalimantan Utara, using navy and amber on a warm canvas.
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
# Menara Design System

<a id="menara--design-system"></a>

## Visual identity

<a id="identitas-dan-karakter"></a>

Menara uses navy for structure, amber for emphasis and warm off-white for its working canvas. [PRODUCT.md](PRODUCT.md) defines the product and brand. The implementation lives in `src/app/globals.css`, `src/app/layout.tsx` and `src/presentation/components/`.

## Visual stack

<a id="stack-visual"></a>

| Aspect | Implementation |
| --- | --- |
| Framework | Next.js `16.5.0` App Router, React `19.3.1`, strict TypeScript |
| CSS | Tailwind CSS **v4**, including Preflight via `@import "tailwindcss"` |
| Shared components | Local copies of BPS design-system registry items in `src/presentation/components/ui/` and `.../patterns/` |
| Design tokens | `src/styles/bps-tokens.css`, imported in `globals.css` before the local palette overrides |
| Icons | `lucide-react` |
| Motion | `motion` (Framer Motion), with `MotionConfig reducedMotion="user"` |
| Charts | ECharts 6 through `src/presentation/components/charts/echart.tsx` |
| Fonts | IBM Plex Sans, IBM Plex Mono and Fraunces from files in `src/app/fonts/` via `next/font/local`. Do not use `next/font/google`: it can leave a build without its font (see `src/app/layout.tsx`) |
| Signed-out landing page (`/`) and `/login` | `src/presentation/components/landing/`; their colors live in `src/styles/landing.css` and stay out of app screens. Login borrows the landing logo position, river scene and headline |

Tailwind discovers components under `src/` without an explicit `@source`. The registry token file contains no separate reset. Keep the Kinara Token Overrides after the import so the local navy and amber scales continue to take precedence.

Fix the registry copies in the design-system repository, then synchronize them with `bunx shadcn@4.22.1 add @bps/<item> --overwrite` and review the diff. This applies to `ui/`, `patterns/`, `use-toast.ts`, `use-persisted-collapsed.ts`, `utils.ts` and `bps-tokens.css`. Import each component from its own module, for example `import { Button } from "@/presentation/components/ui/button";`.

## Color tokens

<a id="token-warna"></a>

Color channels such as `211 58% 24%` are stored as raw HSL. Use `hsl(var(--token))` so Tailwind opacity modifiers such as `bg-primary/90` work. The `--warm-50/100/200` aliases already expand to `hsl(var(--warm-*-hsl))`.

### Brand scales

<a id="skala-merek"></a>

| Scale | Range | Role |
| --- | --- | --- |
| `--navy-50` … `--navy-950` | `210 47% 97%` → `213 64% 11%` | Structure, navigation, main text |
| `--amber-50` … `--amber-900` | `48 100% 96%` → `22 78% 26%` | Accents, active states, focus |
| `--warm-50/100/200` | `30 33% 97%`, `30 29% 94%`, `30 20% 88%` | Canvas, sunken surface, dividers |

### Logo

The logo takes its color from the landing page scene, in two versions with the same shape: terracotta `#9A3412` on light backgrounds (`public/logos/menara_lg.svg`) and apricot `#F2A35B` on dark ones, meaning the landing hero and the navy sidebar (`menara_lg_latar_gelap.svg`, `menara_sm_latar_gelap.svg`). `src/app/icon.svg` switches between the two with the browser's color scheme; `favicon.ico`, the fallback, uses one tone in between, `#D36933`.

### Warm scale

<a id="skala-hero-hangat"></a>

The `struktural` theme in `detail-hero-theme.tsx` uses espresso, russet and terracotta as a gradient. Terracotta also carries text on tinted badges. The dashboard does not use this scale: its `PerluTindakan` panel is `--navy-900` with white text, `--navy-200` secondary text and `--amber-400` counts, and is the only dark surface in the content area.

| Token | Value | Reference hex |
| --- | --- | --- |
| `--warm-950` | `21 92% 14%` | `#451A03` espresso |
| `--warm-900` | `22 78% 26%` | `#78350F` russet |
| `--warm-800` | `15 79% 34%` | `#9A3412` terracotta |
| `--warm-accent` | `43 96% 56%` | `#FBBF24` |
| `--warm-fg` | `48 100% 96%` | `#FFFBEB` cream |
| `--warm-fg-muted` | `48 97% 77%` | `#FDE68A` |

### Semantic tokens

<a id="token-semantik"></a>

| Token | Value | Use |
| --- | --- | --- |
| `--background` / `--surface-canvas` | `30 33% 97%` | Warm off-white app canvas |
| `--surface-raised` / `--card` | `0 0% 100%` | Card surface |
| `--surface-sunken` | `30 29% 94%` | Subtle fills and hover |
| `--surface-inverse` | `210 54% 10%` | Dark surface |
| `--content-primary` | `210 50% 10%` | Main text |
| `--content-secondary` | `210 15% 45%` | Secondary text |
| `--content-tertiary` | `210 15% 55%` | Labels and captions |
| `--brand-primary` | `211 58% 24%` | Primary action and selection |
| `--brand-accent` | `38 92% 50%` | Accent and active indicator |
| `--border-subtle` / `--border-default` | `30 20% 88%` | Card and input borders |
| `--border-strong` | `210 15% 75%` | Strong dividers |
| `--ring` / `--border-focus` | `211 58% 24%` | Focus ring |
| `--chart-1..5` | navy, amber, teal, coral, slate | ECharts series |
| `--data-blue-100/300/500/800/950` | `212 80% 94%` to `220 70% 18%` | Dashboard chart fills. More saturated than navy, which reads as grey in large fills |

The sidebar uses `--sidebar-bg` (`210 54% 10%`), `--sidebar-active` (`38 92% 50%`) and `--sidebar-muted` (`210 18% 62%`). Keep `--sidebar-muted` dimmer than `--sidebar-foreground` to distinguish group headings and role labels. The base radius is `--radius: 0.5rem`.

The frontmatter is the tooling summary. Update this guide against `globals.css` if the documented runtime values drift.

## Typography

<a id="tipografi"></a>

| Family | Variable | Role |
| --- | --- | --- |
| IBM Plex Sans | `--font-sans` | Interface text, controls, tables, prose and page titles |
| IBM Plex Mono | `--font-mono` | Numbers, IDs and technical values |
| Fraunces | `--font-display` | Opt-in editorial headlines. The landing page and login use the local Fraunces file (`--font-fraunces-opsz`). Summary figures (dashboard, `InsightBand`, KP stages, podium) use IBM Plex Sans |

`.font-display` sets `font-feature-settings: "ss01" 1, "onum" 1`. `PageHeader` uses the design system’s IBM Plex Sans default. Use a fixed rem scale and `tabular-nums` for counts, percentages and aligned numeric columns. Reserve oversized figures for the dashboard’s main card (`text-5xl`, `sm:text-6xl`) and `InsightBand` (`text-5xl`/`text-6xl`, IBM Plex Sans semibold, proportional figures).

## Layout

### Shape and elevation

<a id="bentuk-dan-elevasi"></a>

| Element | Style |
| --- | --- |
| Content card | `rounded-2xl border-border-subtle shadow-elevation-1` |
| Button or input | `rounded-md` |
| Icon chip | `rounded-xl` |
| Badge or avatar | `rounded-full` |

The design-system `buttonVariants` heights are `xs` (`h-6`), `sm` (`h-8`), default (`h-9`) and `lg` (`h-11`). Interactive controls start at `sm`, including `FilterChips`. The `xs` size has a 24 px target and 11 px text.

Use subtle borders and background contrast to distinguish surfaces. Cards use `shadow-elevation-1` and overlays can use higher elevation. Avoid colored shadows and decorative glass effects.

### Application shell

<a id="shell-aplikasi"></a>

```
AppShell (design system)
  Dark navy sidebar with amber active indicators
  Sticky header
  Main content on the warm canvas (.menara-main-scroll)
```

`DashboardShell` in `src/presentation/components/layout/dashboard-shell.tsx` assembles the sidebar, global search, notification bell and breadcrumb. The dashboard motion provider honors the user’s reduced-motion preference. Login follows `landing.css`, which turns animations off under reduced motion; its logo, title, SSO button and "Akses admin darurat" link (or the local form behind that link) and side panel enter with the same CSS `.enter` classes as the landing hero, and the still river image fades in once loaded (`.still`). Native scrollbar colors blend into the canvas.

### Navigation

<a id="navigasi"></a>

1. **Nested sidebar (`AppSidebar`)** is the single primary navigation source (`src/presentation/components/layout/nav-config.tsx`, filtered by role on the server).
   - **Kepegawaian** stays flat (`Pegawai`, `Unit Kerja`, `Status Data`, `Layanan Kepegawaian`); `Layanan Kepegawaian` expands one level (`Tiket Saya`, `Antrean`, `Petugas Layanan`) only when the user has access to more than one sub-page.
   - **Process modules** (`Perencanaan`, `Kenaikan Pangkat`, `Mutasi & Tugas Belajar`) use one-level nested `children` with `Ringkasan` as the first child and per-child role filtering.
   - `findActiveNavId` matches `pathname` (plus `matchPrefixes` such as `/perencanaan/formasi/*`, `/perencanaan/penempatan` and `/perencanaan/antrean` → `Formasi & Penempatan`, `/perencanaan/proyeksi` → `Rencana & Proyeksi`, top-level `/perencanaan/pemetaan-nama` → `Referensi ABK`, and `?dari=antrean` on `/layanan/[id]`) using longest-prefix wins, so navigating via main-page links or sub-navigation always updates the active sidebar item and auto-expands its parent.
   - In the collapsed desktop rail, nested parents open a `DropdownMenu` flyout beside the icon.
2. **AppBreadcrumb** (`src/presentation/components/layout/app-breadcrumb.tsx`) renders once inside `DashboardShell` with the active module icon, orienting users on every route and providing the back link on detail pages.
3. **SectionTabs** is reserved strictly for view or period switchers on the same dataset (e.g., `PeriodeTabs` in `/perencanaan/rencana/[periodeId]`), never for module-level navigation.

Enforce authorization independently on every route with `requirePageRole()` / `requireScopedPage()`.

### Page layouts

<a id="tiga-arketipe-halaman"></a>

#### List

```
AppBreadcrumb                     (h1 sr-only bila item sidebar + breadcrumb sudah menamai halaman)
ListToolbar  (kartu filter sendiri)
  baris 1: chip cakupan (geser)
  baris 2: cari (melebar) · Filter (n) ▾ · aksi halaman
  baris 3: ringkasan jumlah · badge filter aktif (×) · Reset
DataTableCard
  Table
```

`ListToolbar` (`src/presentation/components/patterns/list-toolbar.tsx`) menggantikan tumpukan lama `PageHeader → FilterChips → filter bar → DataTableCard`, yang mendorong tabel di bawah lipatan. Ia kartu tersendiri di atas `DataTableCard` (jarak `space-y-4`): percobaan menaruhnya di kepala kartu tabel ditolak pemilik karena kontrol dan data tampak menyatu dan kurang rapi. Aturannya:

- **Judul visual dihapus bila item aktif sidebar dan breadcrumb sudah menamai halaman**; `<h1 className="sr-only">` wajib tetap ada untuk pembaca layar dan semantik dokumen. Halaman detail atau halaman tunggal tetap memakai `PageHeader` atau `DetailHero`.
- **Chip cakupan satu baris** (`SatkerFilterChips nowrap`) di baris sendiri, di dalam wadah geser horizontal dengan pudar di tepi kanan.
- **Cari selalu terlihat**; filter sekunder (jenis, status, dst.) masuk popover `Filter (n)` dan langsung berlaku (URL), tanpa tombol Terapkan.
- **Filter aktif selalu terbaca** sebagai badge yang bisa dihapus satu per satu, plus `Reset` saat ada filter (termasuk chip) yang aktif. Ini menutup kelemahan popover: filter tidak tersembunyi.
- **Cari langsung (opsional, `search.live`)**: kotak cari mengirim sendiri setelah jeda ±350 ms begitu isi ≥ 2 karakter atau dikosongkan; Enter tetap seketika. Ketikan memakai `replace` (bukan `push`) supaya riwayat Back tidak penuh. Pemanggil yang memakai `live` tidak me-remount toolbar dengan `key={search}`, karena fokus kotak cari akan hilang; kotak cari mengikuti URL sendiri selama tidak difokus. Aktif di semua daftar yang memakai kotak cari ListToolbar.
- **Tanpa celah kosong di baris 2**: kolom cari `flex-1` mengisi sisa lebar, tombol Filter selebar `w-44` dengan chevron seperti kontrol pilih, lalu aksi halaman (Tambah, Sinkron) di kanan.

**Varian `rapat`** untuk halaman ringkasan yang hanya punya chip, ringkasan dan aksi (tanpa cari/filter): satu baris `px-4 py-2.5`, chip di kiri, ringkasan di tengah, aksi di kanan (`ml-auto`), tanpa garis pemisah. Dipakai di `/perencanaan`, `/kenaikan-pangkat`, `/mutasi` dan `/kepala/abk`; pemilik menilai versi tiga baris terlalu banyak ruang kosong di halaman ini.

Dipakai di Pegawai, Status Data, PAK per Pegawai, Profil Mutasi per Pegawai, Peta Jabatan, Penempatan, Proyeksi, dan Rencana. Halaman tanpa cari/filter (Penempatan, Proyeksi) hanya memakai baris chip dan ringkasan; baris kedua tidak dirender. Switcher periode atau tampilan data (mis. `PeriodeTabs` di Rencana) berada di atas kartu filter. Pola ini kandidat registry design system; sampai masuk ke sana, salinan app ini yang berlaku.

Tidak ada blok KPI terpisah. Angka ringkasan masuk ke prop `summary` `DataTableCard`, bukan grid `StatCard` setinggi ~130px yang mendorong tabel keluar viewport.

#### Summary

<a id="ringkasan"></a>

```
ListToolbar rapat           (satu baris: chip · ringkasan · aksi)
┌ InsightBand (5/12) ┬ PanelGrafik (7/12, tab) ┐   satu baris di lg
DataTableCard  [optional header]
[conditional DataTableCard for actionable items]
```

The opener and the charts share one row on `lg` so the table starts within the first view; the owner rejected stacked chart cards and rows of four KPI boxes because they pushed the table down and read as generic. Below `lg` both stack.

`InsightBand` and `StatCard` are reserved for this layout. The band is a plain white card (no edge accent): a small sentence-case label with an amber dot, the primary figure in IBM Plex Sans `text-6xl`, the takeaway, optional work links, and an `aside` for the infographic. `chips` render as one inline line under the takeaway (bold figure followed by its label, e.g. "**2** Memenuhi AK"), never as KPI boxes, a stat strip or colored pills. The band is a container query (`@container`): narrower than `@2xl` (as in the 5/12 column) the `aside` drops below the text and widens to the card; wider, it sits on the right at `w-80`. The figure is `text-5xl`, `text-6xl` when wide. Show the unit or meaning with the figure, such as fulfillment percentage or projected count. Aggregate from the table as needed and use the remaining space for information a single row cannot convey, such as direction, the largest gap or the work queue.

`/perencanaan` shows `Pemenuhan formasi · N`, an animated fulfillment percentage and the takeaway from `ringkasHeadlineAbk`, including the satker with the largest gap. The chip row holds only the clickable leak links (no divider); each opens the filtered `peta-jabatan?status=…&tahun=…` work page, with an outline and chevron as well as color. The `aside` holds `KomposisiKursi`, a tall segmented bar of the requirement (terisi formasi, belum terpetakan, konflik, and hatched kursi kosong) with its share printed in blocks wide enough and a legend with counts. Beside the band, `PanelGrafik` "Analisis formasi" holds two tabs: a waterfall from pegawai aktif to mengisi formasi with leaks floating down and a dashed requirement line, and a diverging bar of the gap per satker (shortage coral to the right, surplus teal to the left, as `SelisihBadge`).

`/kenaikan-pangkat` puts a 12-month `KalenderKenaikan` in the band's `aside` (one navy hue, darker means more staff reaching the upper limit, amber ring on the busiest month, counts printed in tiles). `PanelGrafik` "Analisis proyeksi" has three tabs: Tahapan (`KpPipeline`, the four stages as standing columns with their share of all JF and blocker pills; Siap Diusulkan and Sudah Diusulkan link to the filtered usulan list, replacing the former four KPI cards), Per bulan (columns per month with an amber cumulative line on the same axis), and Per jenjang (a meter list). `/mutasi` puts a standing podium (2 – 1 – 3, initials, gold, navy and terracotta blocks) in the `aside`, and `PanelGrafik` "Sebaran skor" with two tabs: a top-10 lollipop chart with a labelled average line, and a histogram of all scores in 5-point bins.

Use `chipsExtra` for additional chips and reserve `aside` for a full column such as the `Podium` on `/mutasi`, `KalenderKenaikan` on `/kenaikan-pangkat` or `KomposisiKursi` on `/perencanaan`. Show Belum Terpetakan and Konflik once in the chip row. Additional table counts can use `summary` or `action`.

`tabel-konsolidasi-satker.tsx` combines satker gaps and staffing validation in a flat table. Its row actions link to the filtered Peta Jabatan, where the position breakdown lives. The card omits `title`, `description` and `action` because the rows explain its contents. Other modules can use hierarchical rows, a descriptive header or a conditional table when needed.

Include a chart only when it adds information beyond the summary and table. The ABK summary uses its satker table and leaves year-over-year trends to `/perencanaan/proyeksi`. The `InsightBand.chips` prop is optional when the counts already appear lower on the page.

#### Dashboard

<a id="dashboard"></a>

`/dashboard` reads top to bottom: who the staff are, what waits, how they are distributed, what comes next.

| Row | Left | Right |
| --- | --- | --- |
| 1 | `JabatanGolonganCard`: functional positions by jenjang, plus golongan ruang | `PerluTindakan`: counts that link to their work page |
| 2 | `UsiaCard`: age pyramid, one figure per employee | `KebutuhanCard`: ABK need, one box per required employee |
| 3 | `AgendaSection`: retirements and promotion periods by month | `ActivityTimeline` (hidden for `KEPALA`) |

- Provinsi and kabupaten/kota are different levels. Never rank them in one list.
- Call an ABK gap “kebutuhan” or “masih kurang”, not “formasi belum terisi”: every employee already holds a formasi, and the gap is required minus available staff.
- Jenjang uses two hues, `--data-blue-*` for keahlian and teal for keterampilan, darker for higher levels. Gender uses `--data-blue-800` and `--chart-3`. Keep amber and coral for items that need attention.
- The satker filter drives rows 1 and 2. The board keeps every satker and highlights the selected one. `PerluTindakan`, agenda and activity always cover the user’s whole scope and say so.
- Counts cover employees with status `AKTIF` or `CUTI`.
- The design system gives raw `ul`, `ol`, `li`, `p` and headings prose spacing. The page root carries `tanpa-prosa` (`globals.css`), which removes it where lists are layout. Utility classes still win.

#### Canvas

<a id="kanvas"></a>

```
PageHeader
[FilterChips]
[filter bar / rail]
SectionCard containing the visual
```

Use this layout for projection matrices, position maps and other visual work surfaces. Put summary figures in `SectionCard.headerExtra`.

#### Spacing

<a id="ritme-spasi"></a>

Group the controls with a tighter gap and leave more space above the content.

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

### Responsive behavior

<a id="responsif"></a>

- Use a persistent sidebar from the `md` breakpoint and a drawer below it.
- Keep horizontal table overflow inside `DataTableCard` with `overflow-x-auto`.
- Let the summary strip and `FilterChips` wrap at 390 px.
- Maintain the type scale across viewport sizes.

## Components

<a id="komponen"></a>

Shared primitives come from the registry. Menara composites live under `src/presentation/components/`, including `app/`, `layout/`, `charts/`, `forms/` and `import/`.

| Component | Purpose | Integration |
| --- | --- | --- |
| `SectionCard` | Content container | `title`, `description`, `icon`, `action`, `headerExtra`, `noPadding`. Keep the single-line `description` short. |
| `DataTableCard` | Table container | `title`, `description`, `summary`, `action`, `footer`. Wraps `SectionCard noPadding` and renders `summary` through `headerExtra`. |
| `FilterChips` | Link-based filters | `label`, `items`, `showLabel`. Uses `LinkButton size="sm"`, `aria-current` on the active item and a named `role="group"`. |
| `SatkerFilterChips` / `SatkerFilterChipsNav` | Satuan Kerja filters | `items`, `selectedId`, `onSelect`, `variant`. Use the `segmen` variant (light segmented control, `pemisah` draws a divider after Provinsi) in the dashboard header and the `page` variant with `size="sm"` on lists. `SatkerFilterChipsNav` takes `basePath` and uses `useFilterNavigation` for URL-driven Server Component pages such as Peta Jabatan and projections. Labels use `labelSingkatSatker`. |
| `SectionTabs` | Sibling route navigation | Rectangular controls styled like design-system `Tabs`. |
| `PeriodeTabs` | Planning period switcher | Server Component using database periods in `/perencanaan/rencana/{periodeId}`. `/perencanaan/rencana` redirects to active detail like `/perencanaan/formasi`. `periodeAktifId` sets the first item and `periodeTerpilihId` sets the highlight. Pass it via `RencanaFilterBar.headerRight`. `flex-wrap` and `ml-auto` keep it right-aligned when it wraps. The suffix `· Final` identifies a locked period. |
| `InsightBand` | Summary opener | White card, sans figure, inline supporting figures, container-query `aside`. |
| `PanelGrafik` | Summary charts | One card, charts as tabs; only the active tab renders. Sits beside `InsightBand` on `lg`. |
| `KpiCard` | Compact metric | Registry component with accents such as `brand` and `success`. |
| `FilterBar variant="surface"` | Filter row | Uses `useFilterNavigation`. |
| `PageSkeleton` | Loading | Registry variants `table`, `cards` and `detail`. |
| `DetailHero` | Detail page header | The breadcrumb provides the back link. |
| `RowDetail` (`ds-link`) | Table row action | Uses `asChild` with Next.js `Link`. |
| `SelisihBadge` | ABK gap (required minus available) | Include the `+` or `−` sign. Shortage uses `--chart-4`, surplus uses `--chart-3`, with high-contrast dark text. Share the encoding across `/perencanaan` and `/kepala/abk`. |
| `FormDrawer`, `FormDialog`, `FormStepper` | Form surfaces | |
| `BadgeTooltip`, `TermAbbr` | Vocabulary annotations | |

`SectionCard` and `DataTableCard` use a `CardTitle` rendered as a `<div>`. Maintain heading semantics with `PageHeader` as the page’s `h1` and explicit contextual headings as necessary.

### Table summary

<a id="pola-summary"></a>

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

The summary wraps as a `<dl>` with `text-xs text-content-tertiary` for `<dt>` and `text-sm font-semibold tabular-nums` for `<dd>`. It takes about 40 px of height. Use labels that explain the figure, such as “Master siap 78%”.

### Charts

<a id="chart"></a>

Use `src/presentation/components/charts/echart.tsx` for all charts. Route pages and feature components use the wrapper instead of direct ECharts imports. Series colors use `--chart-1` through `--chart-5`.

Summary-page charts share `chart-theme.ts`: read tokens once with `useChartTokens()` (canvas cannot resolve `hsl(var(--token))`), then build options in a pure, tested module (`*-option.ts`). The theme gives a white tooltip card with a subtle border and the app font (`tooltipMenara`, `isiTooltip`, which escapes names), solid hairline split lines in `--border-subtle` (`garisBantu`), bars at most 24 px with a 4 px rounded data end and a square baseline (`RADIUS_UJUNG`), reference lines (average, requirement) dashed in the secondary text color with their name and number (`garisReferensi`), and labels only where they carry the point (peak, end of a line, a bar's tip). Legends for two or more series are HTML above the chart. Use amber only for the one thing to notice (busiest month, rank 1). Wrap each chart in `data-grafik` so the screenshot spec can wait for its canvas. Give every chart an `ariaLabel` sentence with its main figure. `e2e/ringkasan-screenshot.spec.ts` captures the three summary pages at 1440 px and 390 px with extra synthetic data from `e2e/tanam-ringkasan.ts`; the `UI screenshots` workflow uploads them as the `ringkasan-screenshots` artifact, draft PRs included.

## Motion

`DashboardShell` uses `MotionConfig reducedMotion="user"`. The root providers supply tooltips and toasts. The river scene on the landing page and login holds still under `prefers-reduced-motion: reduce`. Its boats (`river-boats.ts`) are modeled in meters against the 1.65 m people on the promenade: a 10 m speedboat comes up the river toward the viewer, from the bank side to the middle, and two 6.5 m ketinting lie moored by the bank. The still images in `public/landing/` show the scene at time zero, so record them again when the scene changes. On computers without a graphics card, login shows the still river with light CSS motion instead of the 3D scene (`login-dusk.tsx`, `src/styles/login-motion.css`): the speedboat comes up the river, clouds and mist drift, water glints, at 20 frames per second so logging in stays fast. Shared motion patterns live in `src/shared/lib/motion.ts`; their durations follow the DS tokens (fast 120 ms, base 200 ms, slow 320 ms) and the DS ease-out. Table hover transitions take 120 ms (`--motion-duration-fast`) and need a separate signal when they indicate a status change.

Follow the BPS motion standard: animate only opacity and transform on enter and exit, keep exits shorter than enters, use no bounce on functional UI, and stagger at most 40 ms per item for at most 6 items.

| Pattern | Where |
| --- | --- |
| Page entrance (fade + 8 px rise, 200 ms, no exit) | `src/app/(dashboard)/template.tsx` → `PageTransition`. The template remounts only when the first segment changes, so `PageTransition` replays the DS `animate-page-in` keyframes with Web Animations on every pathname change without remounting the page. Query changes do not animate. |
| Pending filter navigation | `useFilterNavigation` runs `router.push` inside the shared `RoutePendingProvider` transition; tables inside `.menara-page[data-route-pending]` dim to 60 % until the RSC payload arrives |
| Overlays (dialog, sheet, popover, select, tooltip, toast) | `tw-animate-css` classes in the registry copies, imported by `bps-tokens.css` |
| Step bodies, validation messages, dynamic breadcrumb label, skeleton → content | `animate-in fade-in-0 …` classes, keyed so they replay |
| `<details>` disclosure | add `menara-disclosure`; height animates through `::details-content` where supported |
| List stagger | `menara-stagger` with an inline `--jeda` (see `activity-timeline.tsx`) |

`e2e/motion-recording.spec.ts` records a review video of these transitions; CI uploads it as the `motion-recording` artifact.

The signed-out landing page (`/`) is the one exception to the app timings, as on the Kinara landing page. It uses Motion through `src/presentation/components/landing/motion.tsx`: `m` components under `LazyMotion`, with `domAnimation` loaded after hydration. Each section enters once when it scrolls into view (0.45–0.9 s, curve `0.2, 0.8, 0.2, 1`, no bounce). The hero title, text and button rise in turn with plain CSS (`.enter` and `.enter-fade` in `src/styles/landing.css`, ordered with `enterStep()` from `landing/enter.ts`), so the first screen is in the first HTML and does not wait for Motion, while the river scene settles from a slight zoom; the career stair is drawn left to right and each step appears as the line reaches it; the seat projection (`plan.tsx`) grows from its baselines: one column per year for the whole province, which is also the year picker, then one bar per office for the chosen year, while a lamp-colored pill slides to that year and the sentence above cross-fades; the line from Menara to Kinara and Suaraku is drawn one app at a time. Sections meet through shapes that are either calm or mean something: the hero water continues below the first screen and ends in one long, shallow curve (`tepian`; keep it to a single low swell), the ground under the career stair darkens into the russet planning section because its top step is a projection (`tanah-*`), the russet ends as a coastline with the same depth lines as the map under it (`pantai`, path in `tepi.json`), and the page darkens from day to night before the closing scene (`senja`). `tepian.svg` is a mask, so its colors come from the tokens in `landing.css`. In the projection every bar is the requirement, split into filled (`brick`), empty with a plan (`lamp`) and empty without one (outline only); scales start at zero and stay fixed across years. Use `brick` rather than `dune` next to `lamp`, because those two are too close to tell apart. Depth lines and the fading of the section being left follow the scroll position (`animation-timeline: view()`); browsers without it, and visitors who ask for reduced motion, see the finished shapes. The hero canvas is 125% of its section (`spill` in `river.tsx`), so record `sungai-tepi-*.webp` from the whole canvas; login keeps `sungai-senja-*.webp`. Lines are revealed with `clip-path`, which `MotionConfig reducedMotion="user"` does not hold back, so those sections open them at once with `opened()` under reduced motion (keep the hidden state: it is in the server HTML, and dropping the variant leaves the drawing clipped); every other move becomes a fade. Do not use these timings in app screens. `e2e/motion-recording-landing.spec.ts` records the review video and screenshots in the `ui-screenshots` workflow.

## Accessibility

<a id="aksesibilitas"></a>

Target WCAG 2.2 Level AA.

- Target at least 4.5:1 contrast for normal text and 3:1 for large text. Check `--content-secondary` and `--content-tertiary` against the warm canvas.
- Aim for 44 px touch targets. Most design-system controls are `h-8` or `h-9`; reserve `xs` for noninteractive elements.
- Preserve the `focus-visible:ring-2 ring-ring ring-offset-2` indicator from `buttonVariants`.
- Include text in every `StatusBadge`.
- Honor reduced motion in the dashboard, landing and login animations.
- Use a semantic heading hierarchy and accessible names for icon-only buttons.

## Patterns to avoid

<a id="anti-referensi"></a>

- Repeated grids of identical cards, or a card around existing cards such as the tiles on `/sistem/kesehatan`.
- Uppercase section eyebrows throughout the page, oversized heroes on operational screens, and decorative gradients, blobs or abstract illustrations.
- Copy that repeats the information a control already supplies.
- Duplicated layout classes. Extract a component under `src/presentation/components/app/` when a pattern appears in more than two places.

## Visual verification

<a id="catatan-pemakaian"></a>
<a id="verifikasi-visual"></a>

- Use a warm off-white canvas, white cards, subtle borders and light elevation.
- Use IBM Plex Sans for page titles and Fraunces only for editorial headlines.
- Highlight active items in amber in the dark navy navigation.
- Check that nested process modules auto-expand and highlight the active sub-item (including when navigated from main-page links) without a duplicate module tab strip above the page.
- Confirm the top of the table is visible at 1440×900 and the page body has no horizontal overflow at 390 px.
- Use `DataTableCard` for tables and `FilterChips` or `SatkerFilterChips` for filter chip rows.
- Check empty, loading and error states.
