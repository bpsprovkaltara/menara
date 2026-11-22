---
name: Menara
description: The staff operations interface of BPS Kalimantan Utara, navy and amber on a warm canvas.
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

## Identity and character

This document describes the Menara visual language **as it really runs in this repository**. Every claim below can be verified against `src/app/globals.css`, `src/app/layout.tsx`, and `src/presentation/components/`. The product character and brand identity are defined in `PRODUCT.md`; this document explains how that identity is realized in code.

Last updated: 2026-10-04; it keeps the incumbent visuals from the current source.

## Visual stack

| Aspect | Actual choice |
| --- | --- |
| Framework | Next.js `16.3.3` App Router, React `19.2.8`, TypeScript strict |
| CSS | Tailwind CSS **v4** (`@import "tailwindcss"` at `globals.css:1`, including Preflight) |
| Base components | A copy of the BPS design system shadcn registry in `src/presentation/components/ui/` and `.../patterns/` — not the official shadcn/ui, do not edit it in Menara |
| DS tokens | `src/styles/bps-tokens.css` (a copy of the `bps-tokens` registry item), imported by `globals.css` and then overridden in `:root`. The `--navy-*` / `--amber-*` scales are deliberately overridden by the Kinara identity — a DS palette update is not automatically visible until a product decision flattens it. |
| Icons | `lucide-react` |
| Motion | `motion` (Framer Motion v11+), wrapped in `MotionConfig reducedMotion="user"` |
| Charts | ECharts 6 through the wrapper `src/presentation/components/charts/echart.tsx` |
| Fonts | `next/font/google`: IBM Plex Sans, IBM Plex Mono, Fraunces |

`globals.css:2` imports `../styles/bps-tokens.css` without `@source`: the component copy is in `src/`, which Tailwind scans automatically. `bps-tokens.css` does not bring its own preflight, so there is no double reset. The Kinara Token Overrides must stay **after** the token import.

The registry copy (`src/presentation/components/ui/`, `.../patterns/`, `src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`, `src/presentation/lib/utils.ts`, `src/styles/bps-tokens.css`) is fixed in the design-system repo, then pulled with `bunx shadcn@4.22.1 add @bps/<item> --overwrite` and its diff reviewed. Import per module, for example `import { Button } from "@/presentation/components/ui/button";`.

## Color tokens

All tokens are stored as **raw HSL channels** (`211 58% 24%`), wrapped in `hsl(var(--token))` when used, so that the Tailwind opacity modifier (`bg-primary/90`) keeps working.

### Brand scales

| Scale | Range | Role |
| --- | --- | --- |
| `--navy-50` … `--navy-950` | `210 47% 97%` → `213 64% 11%` | Structure, navigation, main text |
| `--amber-50` … `--amber-900` | `48 100% 96%` → `22 78% 26%` | Accent, active state, focus |
| `--warm-50/100/200` | `30 33% 97%`, `30 29% 94%`, `30 20% 88%` | Work canvas, sunken surface, dividers |

### Warm hero scale

Used specifically for the dashboard hero: espresso → russet → terracotta, with text tokens whose contrast has already been computed (cream on `--warm-900` ≈ 11:1).

| Token | Value | Reference hex |
| --- | --- | --- |
| `--warm-950` | `21 92% 14%` | `#451A03` espresso |
| `--warm-900` | `22 78% 26%` | `#78350F` russet |
| `--warm-800` | `15 79% 34%` | `#9A3412` terracotta |
| `--warm-accent` | `43 96% 56%` | `#FBBF24` |
| `--warm-fg` | `48 100% 96%` | `#FFFBEB` cream |
| `--warm-fg-muted` | `48 97% 77%` | `#FDE68A` |

### Semantic tokens

| Token | Value | Use |
| --- | --- | --- |
| `--background` / `--surface-canvas` | `30 33% 97%` | The application canvas (a warm off-white) |
| `--surface-raised` / `--card` | `0 0% 100%` | The card surface |
| `--surface-sunken` | `30 29% 94%` | Subtle fill, hover |
| `--surface-inverse` | `210 54% 10%` | Dark surface |
| `--content-primary` | `210 50% 10%` | Main text |
| `--content-secondary` | `210 15% 45%` | Secondary text |
| `--content-tertiary` | `210 15% 55%` | Labels, captions |
| `--brand-primary` | `211 58% 24%` | Main action, selection |
| `--brand-accent` | `38 92% 50%` | Accent, active indicator |
| `--border-subtle` / `--border-default` | `30 20% 88%` | Card and input borders |
| `--border-strong` | `210 15% 75%` | A firm divider |
| `--ring` / `--border-focus` | `211 58% 24%` | The focus ring |
| `--chart-1..5` | navy, amber, teal, coral, slate | ECharts data series |

The sidebar has its own tokens (`--sidebar-bg` `210 54% 10%`, `--sidebar-active` `38 92% 50%`, `--sidebar-muted` `210 18% 62%`). `--sidebar-muted` **must** be dimmer than `--sidebar-foreground`; otherwise group titles and role labels lose their hierarchy.

`--radius: 0.5rem`.

The frontmatter uses the source HSL values for tooling and is normative for the token summary; the following tables map the full runtime tokens. If there is drift, sync the documentation against `globals.css` without changing the visuals. `--warm-50/100/200` are aliases `hsl(var(--warm-*-hsl))`, not raw channels; do not wrap these aliases with `hsl()` again.

## Typography

Three families, each with a single job (`src/app/layout.tsx:2`):

| Family | Variable | Job |
| --- | --- | --- |
| IBM Plex Sans | `--font-sans` | All UI text, controls, tables, prose, **and page titles** |
| IBM Plex Mono | `--font-mono` | Numbers, IDs, technical values |
| Fraunces | `--font-display` | An opt-in editorial headline (the login hero, the `DashboardHero` total staff, the big `InsightBand` numbers, the kp-pipeline stat) through the `.font-display` class — **not** for operational page headers |

`.font-display` enables `font-feature-settings: "ss01" 1, "onum" 1` (`globals.css`). It is not used on `PageHeader` — the page title uses IBM Plex Sans (the DS default `h2 text-foreground`). Use `.font-display` only for editorial headlines, not for every heading.

The rules that apply:

- A fixed rem scale, not a fluid `clamp()`. This is a product interface, not a brand page: users see it at a consistent DPI.
- `tabular-nums` for percentages, counts, and values stacked in a column.
- Big numbers only in `InsightBand` (`text-5xl`) and the dashboard hero. A list page has no heroic number.

## Layout

### Shape and elevation

| Element | Value |
| --- | --- |
| Content card | `rounded-2xl border-border-subtle shadow-elevation-1` |
| Controls (buttons, inputs) | `rounded-md` |
| Icon chip | `rounded-xl` |
| Badge, avatar | `rounded-full` |

Control heights from the DS `buttonVariants`: `xs` `h-6`, `sm` `h-8`, `default` `h-9`, `lg` `h-11`. **`xs` is not used for interactive controls** — a 24px tap target and 11px text are below the accessibility limit. `FilterChips` uses `sm`.

Elevation stays thin: `shadow-elevation-1` for a resting card, higher levels only for overlays. No colored shadows, no decorative glass effects. A border plus background contrast is preferred over a shadow.

### Application shell

```
AppShell (design system)
  Dark navy sidebar, amber accent on the active item
  A sticky header
  Main — warm canvas, the class .menara-main-scroll
```

`DashboardShell` (`src/presentation/components/layout/dashboard-shell.tsx`) assembles the sidebar, global search, the notification bell, and the breadcrumb. All motion is wrapped in `MotionConfig reducedMotion="user"`, so `prefers-reduced-motion` is respected for motion in the dashboard subtree; the login CSS animation has its own media query.

The native scrollbar color is aligned to the canvas (`globals.css:140`) so a classic Chrome scrollbar does not look like a white gap in the layout.

### Navigation

Three layers, with firm rules so they do not duplicate each other:

1. **Sidebar** — the main navigation between modules.
2. **SectionTabs** (the BPS design system, the link adapter from `src/presentation/lib/ds-link.tsx`) — a sub-nav for sibling routes within a group. Based on `<Link>`, not Radix Tabs, because every click is a real route navigation. The active tab is decided by the **longest href match**; a prefix alone makes two tabs light up at once, an exact match alone makes a child page light up no tab.
3. **AppBreadcrumb** — orientation for nested pages; the parent crumb doubles as a back button.

The source of truth for the tabs is in `src/presentation/components/layout/section-tab-config.ts`: one `SECTION_TAB_GROUPS` for the four groups (Kepegawaian, Kenaikan Pangkat, Mutasi, Perencanaan), complete with labels and role filters.

**The breadcrumb steps back when SectionTabs show.** `isSectionTabPath(pathname, role)` returns `true` only if the pathname equals exactly the href of a tab that passes the role filter **and** its group keeps more than one tab — mirroring the `tabs.length > 1` condition in each layout. On a page that is already a tab, the tab strip already conveys the same position; the breadcrumb would just be a second row that repeats it.

The role filter on tabs is purely presentational. The real authorization stays `requirePageRole()` on each page.

### Three page archetypes

Every dashboard page follows one of three anatomies. The goal is harmony, not rigid uniformity: modules may differ in content, but the order of strata can be predicted and the table is not pushed far down.

#### List

```
PageHeader
[FilterChips]
[filter bar]
DataTableCard
```

There is no separate KPI block. Summary numbers go into the `summary` prop of `DataTableCard`, not a ~130px-high `StatCard` grid that pushes the table out of the viewport.

#### Summary

```
PageHeader
[FilterChips]
InsightBand
DataTableCard  [optional header — drop it if its rows already explain the content]
[a conditional DataTableCard — shown only when there is something to act on]
```

`InsightBand` is the opening act of a module and **exclusive to this archetype**. Its height is ~200px with a `text-5xl` number; using it on a list page would worsen the very problem it is meant to solve. `StatCard` is also only allowed here.

The big hero number must be **contextual in one word** — percent fulfilled, a projected count — not a raw number that needs a headline to tell its direction.

**The hero must not repeat the table below it.** Its big number may be an aggregate of the table rows — that is its role — but the rest of its content must carry something the rows do not have: direction, the heaviest location, or a work queue. If the right column of the hero feels empty, the answer is not to fill it with a paraphrase of the table.

`/perencanaan` (`page.tsx`) is the exemplar, and its hero is **one column**: the kicker `PEMENUHAN FORMASI — TAHUN N` (a UI string), the `text-5xl` fulfillment percent that counts up, a takeaway sentence from `ringkasHeadlineAbk` (direction + the satker with the biggest gap — information that cannot be read from any single table row), then **one row of chips**: composition number chips (Terpetakan, Kurang) followed by a thin vertical divider, then the non-zero leakage chips, each chip linking to a filtered work page (`peta-jabatan?status=…&tahun=…`). Link chips are distinguished by shape — outlined, with a chevron — not just by color. This page still has **zero charts**.

The leakage was once placed in the `aside` slot, and two chips at the right edge left a hole half a card wide between the takeaway sentence and the chips. **`aside` is only for content that really weighs one column** (e.g. `Podium` on `/mutasi`); several chips go into the chip row through `chipsExtra`. The segments `belum terpetakan` and `konflik` are also not repeated as number chips: their numbers are exactly the leakage chips in the same row.

This page was once tried without a hero — its summary lowered into a ribbon at the head of the table card. That experiment was cancelled: `InsightBand` is the same opening act across all modules, and consistency between modules beats saving one card. Extra summary numbers still go into the `summary`/`action` of `DataTableCard`, not a `StatCard` grid.

The table in this archetype can be flat or hierarchical: `/perencanaan` merged the old pair "Selisih per Satuan Kerja" + "Validasi Existing" into one flat `DataTableCard` (`tabel-konsolidasi-satker.tsx`) — satker rows with the aggregate gap, a quick action per row to the filtered Peta Jabatan; the per-position breakdown has moved entirely to Peta Jabatan, so this table no longer has expand rows. That card is deliberately **without `title`/`description`/`action`**: the per-work-unit breakdown is in its own rows, so the card header would only be an empty label. A `DataTableCard` header is used if it explains something the rows do not — not as a formality. A `DataTableCard` may still be conditional if another module needs it.

A chart is **not required** in this archetype. The `chips` prop of `InsightBand` is also optional — drop it if its numbers are already repeated in the lower strata. Add a chart only if it conveys something that the hero and the table do not: in the ABK summary there is none (7 satkers are enough to read in the table; cross-year is in `/perencanaan/proyeksi`), so that page has zero charts. The same rule applies to the hero: a chart or a card that only repeats the table below it is clutter, not a summary.

#### Canvas

```
PageHeader
[FilterChips]
[filter bar / rail]
SectionCard holding a visual
```

For the projection matrix, the position map, and other visual surfaces. Summary numbers go into the `headerExtra` of `SectionCard`.

#### Spacing rhythm

Controls are grouped tightly, then a wider gap to the content:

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

A flat `space-y-6` for all strata produces a page with no visual grouping — every element looks equally important. Spacing is design material here, not leftover.

### Responsive

- The sidebar is fixed from `md` up; below that it becomes a drawer.
- Tables scroll horizontally **inside their container** (the `overflow-x-auto` of `DataTableCard`), not by shifting the page body.
- The `summary` strip and `FilterChips` wrap naturally; nothing is cut off at 390px.
- No viewport-based font scaling.

## Components

Shared primitives/patterns come from the DS registry copy; local composites in `src/presentation/components/app/`:

| Component | Job | Important notes |
| --- | --- | --- |
| `SectionCard` | The standard content container | `title`, `description`, `icon`, `action`, `headerExtra`, `noPadding`. `description` is **truncated to one line** — do not pour long sentences or numbers into it |
| `DataTableCard` | A table container | `title`, `description`, `summary`, `action`, `footer`. Wraps `SectionCard noPadding`; `summary` is rendered through `headerExtra`; `description` still follows the SectionCard truncation |
| `FilterChips` | A link-based row of filter chips | `label`, `items`, `showLabel`. `LinkButton size="sm"`, `aria-current` on the active item; `showLabel` shows a visible label; the `role="group"` container uses `aria-label` |
| `SatkerFilterChips` / `SatkerFilterChipsNav` | A row of Satuan Kerja filter chips | `items`, `selectedId`, `onSelect`, `variant`. The variants `hero` (a big pill, warm tokens, used in `DashboardHero`) and `page` (Button `size="sm"`, used on list pages). `SatkerFilterChipsNav` = the URL-driven variant (`basePath`, uses `useFilterNavigation`) for Server Component pages (position map, projection). It replaces the satker `SelectInput` dropdown in the filter bar and the old `PetaJabatanSatkerRail`; 7 options are compact enough for chips. Labels via `labelSingkatSatker` |
| `SectionTabs` | Route sub-nav | Boxy, not a pill — one language with the DS `Tabs` component |
| `PeriodeTabs` | A planning period switcher | Route tabs styled like `SectionTabs` but a server component + dynamic data from the DB. Used in the detail `/perencanaan/rencana/{periodeId}` — `/perencanaan/rencana` now redirects to the active detail (the same pattern as `/perencanaan/formasi`). Two anchors: `periodeAktifId` (order — the active one always leads) vs `periodeTerpilihId` (highlight — the period being viewed). Placed in line with the satker chips on the right through the `headerRight` of `RencanaFilterBar`; `flex-wrap` + `ml-auto` keep it right-aligned when it falls to its own row in a narrow viewport. The suffix `· Final` marks a locked period (status is not by color alone) |
| `InsightBand` | A module opener | A light card with an amber accent, deliberately different from the dark gradient of `DashboardHero` |
| `KpiCard` | A compact metric | From the DS, accent `brand`/`success`/… |
| `FilterBar variant="surface"` | A filter row | Used together with the `useFilterNavigation` hook |
| `PageSkeleton` | A loading skeleton | Variants `table`, `cards`, `detail` — a DS import |
| `DetailHero` | A detail page header | Without its own back affordance — that is the breadcrumb's job |
| `RowDetail` (`ds-link`) | A table row action | `asChild` + Next `Link`, not a raw `<a href>` |
| `SelisihBadge` | The ABK gap badge (need − available) | The `+`/`−` sign is always in the text; the color is in tune with the gap chart (shortage `--chart-4`, surplus `--chart-3`), the text uses a dark high-contrast token. One color language for the gap concept across `/perencanaan` and `/kepala/abk` |
| `FormDrawer`, `FormDialog`, `FormStepper` | Form surfaces | |
| `BadgeTooltip`, `TermAbbr` | Term annotations | |

The DS 4.8.1 package renders the SectionCard/DataTableCard title through a `<div>`-shaped CardTitle. Screen heading semantics must be kept by PageHeader (`h1`) and an explicit context heading if needed; do not claim a card title has become an `<h2>`.

### The `summary` pattern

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

Rendered as a naturally wrapping `<dl>`: `<dt>` `text-xs text-content-tertiary`, `<dd>` `text-sm font-semibold tabular-nums`. About 40px, compared with ~130px for one row of a `StatCard` grid.

The label must explain the number. "Master siap 78%" is readable; "Master 78%" does not say 78% of what.

### Charts

All charts go through `src/presentation/components/charts/echart.tsx`. Do not import `echarts` directly in a page or feature component. The series colors use `--chart-1` through `--chart-5`.

## Motion

DashboardShell uses a MotionConfig `reducedMotion="user"`; the root provider is only TooltipProvider/Toaster. The login animation is stopped through `prefers-reduced-motion: reduce`; the motion patterns are in `src/shared/lib/motion.ts`. The table hover transition runs 150ms; it must not be the only marker of a status change.

## Accessibility

A WCAG 2.2 Level AA baseline.

- Body text contrast at least 4.5:1; large text 3:1. The tokens `--content-secondary` and `--content-tertiary` have already been computed against the warm canvas.
- A touch target of 44px as the goal; DS controls range `h-8`–`h-9`, and `xs` (24px) is not used for interactive controls.
- Focus is visible through `focus-visible:ring-2 ring-ring ring-offset-2` from `buttonVariants`.
- Status must not be conveyed by color alone — `StatusBadge` always carries text.
- `prefers-reduced-motion` is handled centrally by `MotionConfig reducedMotion="user"`.
- A tiered heading order: `PageHeader` `h1` → card title `h2`.
- An icon-only button must have an accessible name.

## Anti-references

- Identical card grids repeated as the default skeleton.
- A card inside a card. If the content is already a card (e.g. the tile grid in `/sistem/kesehatan`), do not wrap it in a `SectionCard` again.
- An uppercase tracked eyebrow above every section.
- A large hero on an operational page.
- Decorative gradients, blobs, abstract illustrations.
- Text that explains the UI while its controls can already speak for themselves.
- Copying layout classes between pages. If a pattern appears in more than two places, make it a component in `src/presentation/components/app/`.

## Usage notes

### Visual verification

A screen matches the Menara visual language if:

- its canvas is a warm off-white, its cards are white with a subtle border and thin elevation;
- the page title uses IBM Plex Sans (the DS default `h2 text-foreground`); Fraunces via `.font-display` only for editorial headlines (login, the total staff of the dashboard hero, InsightBand, kp-pipeline);
- the navigation is dark navy with an amber active indicator;
- the breadcrumb and SectionTabs never appear together on the same page;
- the table starts to be visible without vertical scroll at 1440×900;
- there is no horizontal scroll on the body at 390px;
- every table container is a `DataTableCard`, every row of chips is `FilterChips` or `SatkerFilterChips`;
- the empty state, loading skeleton, and error state all exist.


Base components such as SectionCard, DataTableCard, FilterChips, SectionTabs, PageSkeleton, KpiCard, overlays, and pagination come from the DS package. Menara-specific composites are in `src/presentation/components/{ui,layout,charts,forms,import}`; the Next navigation adapter is in `src/presentation/lib/ds-link.tsx`. Do not assume that every row in the component table is a local implementation.
