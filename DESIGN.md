# Kinara Design System

This file is intended as a portable design-system brief for coding agents. Use it to recreate the Kinara UI language in another React/Next.js project without needing the full original repository.

## Agent Brief

Build a calm, dense, professional government productivity interface for performance planning and task management. The UI should feel operational rather than promotional: compact headers, clear tables, restrained cards, obvious navigation, and minimal decoration.

Use Tailwind CSS, shadcn/ui New York style, Radix UI primitives, Lucide icons, Geist Sans, and CSS variables for semantic color tokens. Prefer reusable components over page-specific styling. Preserve the visual identity: deep navy structure, warm off-white workspace, amber accents, white cards, compact typography, and low-shadow surfaces.

Do not create a marketing landing page when implementing an app screen. The first screen should be the actual dashboard or work surface.

## Source Files In The Original Project

- Token CSS: `src/app/globals.css`
- Tailwind mapping: `tailwind.config.ts`
- Primitive components: `src/presentation/components/ui/`
- Shared components: `src/presentation/components/shared/`
- Utility class merger: `src/shared/utils/cn.ts`
- Layout shell: `src/presentation/components/layout/`
- Icons: `lucide-react`
- Font: `geist/font/sans`

## Design Personality

Kinara is designed for an information-dense ASN performance management system. Users repeatedly scan plans, teams, indicators, assignments, and task statuses. The interface should optimize for daily operational use.

The personality:

- Professional and institutional.
- Quiet, structured, and utilitarian.
- Information-dense without looking cramped.
- Warm enough for long sessions.
- Clear hierarchy through spacing, borders, and color, not decoration.
- Minimal animation and minimal shadow.

Avoid:

- Oversized hero sections.
- Decorative gradients, blobs, or abstract illustrations.
- Marketing-style cards for every section.
- Large rounded pills for ordinary controls.
- Purple-blue dominant palettes.
- Excessive dark/slate screens outside the sidebar.
- Text that explains the UI instead of letting controls speak for themselves.

## Technology Stack

Recommended package set:

```bash
pnpm add class-variance-authority clsx tailwind-merge lucide-react tailwindcss-animate geist
pnpm add @radix-ui/react-avatar @radix-ui/react-checkbox @radix-ui/react-collapsible
pnpm add @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-label
pnpm add @radix-ui/react-popover @radix-ui/react-progress @radix-ui/react-scroll-area
pnpm add @radix-ui/react-select @radix-ui/react-separator @radix-ui/react-slot
pnpm add @radix-ui/react-tabs @radix-ui/react-tooltip
```

Optional, only if bringing the corresponding components:

```bash
pnpm add @tanstack/react-table @tanstack/react-query date-fns cmdk recharts
```

## Tailwind Setup

Use Tailwind CSS 3 with class-based dark mode.

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        navy: {
          50: "#f0f4f8",
          100: "#d9e2ec",
          200: "#bcccdc",
          300: "#9fb3c8",
          400: "#829ab1",
          500: "#627d98",
          600: "#486581",
          700: "#334e68",
          800: "#1e3a5f",
          900: "#0f2b46",
          950: "#091e33",
        },
        amber: {
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
          800: "#92400e",
          900: "#78350f",
        },
        warm: {
          50: "#faf8f5",
          100: "#f5f0ea",
          200: "#ebe4da",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
      },
      keyframes: {
        "pulse-once": {
          "0%, 100%": {
            transform: "scale(1)",
            boxShadow: "0 0 0 0 rgba(217, 119, 6, 0.5)",
          },
          "40%": {
            transform: "scale(1.15)",
            boxShadow: "0 0 0 6px rgba(217, 119, 6, 0)",
          },
          "60%": {
            transform: "scale(1.1)",
            boxShadow: "0 0 0 0 rgba(217, 119, 6, 0)",
          },
        },
      },
      animation: {
        "pulse-once": "pulse-once 1.2s ease-out 0.8s 1",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
```

## CSS Token Layer

Use raw HSL channel values in custom properties. Tailwind wraps them with `hsl(var(--token))`, which preserves opacity modifiers like `bg-primary/90`.

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 30 33% 97%;
    --foreground: 210 50% 10%;
    --card: 0 0% 100%;
    --card-foreground: 210 50% 10%;
    --popover: 0 0% 100%;
    --popover-foreground: 210 50% 10%;
    --primary: 211 58% 24%;
    --primary-foreground: 210 40% 98%;
    --secondary: 30 20% 93%;
    --secondary-foreground: 211 58% 24%;
    --muted: 30 20% 93%;
    --muted-foreground: 210 15% 45%;
    --accent: 38 92% 50%;
    --accent-foreground: 211 58% 10%;
    --destructive: 0 84% 60%;
    --destructive-foreground: 210 40% 98%;
    --border: 30 20% 88%;
    --input: 30 20% 88%;
    --ring: 211 58% 24%;
    --radius: 0.5rem;
    --chart-1: 211 58% 24%;
    --chart-2: 38 92% 50%;
    --chart-3: 173 58% 39%;
    --chart-4: 12 76% 61%;
    --chart-5: 197 37% 24%;
    --sidebar-background: 210 54% 10%;
    --sidebar-foreground: 210 20% 85%;
    --sidebar-accent: 210 40% 18%;
    --sidebar-accent-foreground: 210 20% 95%;
    --sidebar-border: 210 40% 18%;
    --sidebar-ring: 38 92% 50%;
  }

  .dark {
    --background: 210 54% 6%;
    --foreground: 210 20% 95%;
    --card: 210 54% 8%;
    --card-foreground: 210 20% 95%;
    --popover: 210 54% 8%;
    --popover-foreground: 210 20% 95%;
    --primary: 211 70% 55%;
    --primary-foreground: 210 54% 6%;
    --secondary: 210 30% 15%;
    --secondary-foreground: 210 20% 95%;
    --muted: 210 30% 15%;
    --muted-foreground: 210 15% 55%;
    --accent: 38 92% 50%;
    --accent-foreground: 210 54% 6%;
    --destructive: 0 62% 30%;
    --destructive-foreground: 210 40% 98%;
    --border: 210 30% 18%;
    --input: 210 30% 18%;
    --ring: 211 70% 55%;
    --chart-1: 211 70% 55%;
    --chart-2: 38 92% 55%;
    --chart-3: 173 58% 45%;
    --chart-4: 12 76% 55%;
    --chart-5: 280 65% 60%;
    --sidebar-background: 210 54% 5%;
    --sidebar-foreground: 210 20% 85%;
    --sidebar-accent: 210 40% 12%;
    --sidebar-accent-foreground: 210 20% 95%;
    --sidebar-border: 210 40% 12%;
    --sidebar-ring: 38 92% 50%;
  }
}

@layer base {
  * {
    @apply border-border;
  }

  body {
    @apply bg-background text-foreground;
  }
}
```

## Brand Palette

| Token | Hex | Usage |
| --- | --- | --- |
| `navy-950` | `#091e33` | Darkest navigation background |
| `navy-900` | `#0f2b46` | Sidebar hover and active fills |
| `navy-800` | `#1e3a5f` | Primary semantic color |
| `navy-700` | `#334e68` | Strong labels on light surfaces |
| `navy-600` | `#486581` | Sidebar group labels |
| `navy-500` | `#627d98` | Muted body text, icons |
| `navy-400` | `#829ab1` | Captions, secondary icons |
| `navy-300` | `#9fb3c8` | Inactive nav text |
| `navy-200` | `#bcccdc` | Draft borders |
| `navy-100` | `#d9e2ec` | Draft backgrounds |
| `navy-50` | `#f0f4f8` | Icon container backgrounds |
| `amber-600` | `#d97706` | Logo fill and active indicators |
| `amber-500` | `#f59e0b` | Main accent, focus signal |
| `amber-400` | `#fbbf24` | Warm highlight |
| `warm-200` | `#ebe4da` | Dividers, progress tracks |
| `warm-100` | `#f5f0ea` | Empty-state icon background |
| `warm-50` | `#faf8f5` | Page background |

## Semantic Tokens

| Token | Light usage | Dark usage |
| --- | --- | --- |
| `background` | App workspace | App workspace |
| `foreground` | Main text | Main text |
| `card` | White surface | Dark raised surface |
| `primary` | Main action/nav color | Bright primary action |
| `secondary` | Secondary button fill | Muted secondary fill |
| `muted` | Subtle fills, tab list | Subtle dark fills |
| `accent` | Hover/focus accents | Hover/focus accents |
| `destructive` | Delete/danger action | Delete/danger action |
| `border` | Card/input borders | Card/input borders |
| `ring` | Focus-visible ring | Focus-visible ring |
| `sidebar-*` | Dark navigation tokens | Dark navigation tokens |
| `chart-1..5` | Recharts or data-viz series | Recharts or data-viz series |

## Typography

Use Geist Sans globally. In Next.js:

```tsx
import { GeistSans } from "geist/font/sans";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={GeistSans.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
```

Typography scale:

| Role | Tailwind | Weight | Usage |
| --- | --- | --- | --- |
| Page title | `text-xl` | `font-semibold` | Main page heading |
| Section title | `text-lg` | `font-semibold` | Card/section heading |
| Card value | `text-2xl` | `font-bold` | Dashboard metrics |
| Body | `text-sm` | `font-normal` | Tables, forms, descriptions |
| Label | `text-sm` | `font-medium` | Inputs, stat labels |
| Caption | `text-xs` | `font-normal` | Subtitles, dates, metadata |
| Overline | `text-[11px] uppercase tracking-wider` | `font-semibold` | Sidebar section labels |
| Badge | `text-[11px]` | `font-medium` | Compact status indicators |

Rules:

- Use `text-sm` as the default UI text size.
- Use `text-xl` for page titles, not oversized hero typography.
- Use `tabular-nums` for percentages, counts, and time-like values.
- Avoid negative letter spacing except Tailwind's built-in `tracking-tight` on very short brand text.

## Spacing And Layout

The design uses the standard Tailwind 4px scale.

| Token | px | Usage |
| --- | ---: | --- |
| `gap-2` | 8 | Icon/text gaps |
| `gap-3` | 12 | Compact control groups |
| `gap-4` | 16 | Default horizontal/vertical group gap |
| `p-5` | 20 | Dense card content |
| `p-6` | 24 | Default card/dialog content |
| `px-6 py-6` | 24 | Mobile main padding |
| `px-8 py-8` | 32 | Desktop main padding |
| `h-9` | 36 | Default buttons and inputs |
| `h-10 w-10` | 40 | Stat icon containers |
| `h-16` | 64 | App header |

Layout dimensions:

| Item | Value |
| --- | --- |
| Sidebar width | `260px` |
| Header height | `64px` / `h-16` |
| Main mobile padding | `px-6 py-6` |
| Main desktop padding | `px-8 py-8` |
| Card radius | `rounded-xl` |
| Control radius | `rounded-md` |

## Radius And Elevation

Base radius is `--radius: 0.5rem`.

| Tailwind | Value | Usage |
| --- | --- | --- |
| `rounded-sm` | `0.25rem` | Checkbox/select item details |
| `rounded-md` | `0.375rem` | Buttons, inputs, triggers, popovers |
| `rounded-lg` | `0.5rem` | Icon containers, tabs list, sidebar items |
| `rounded-xl` | `0.75rem` | Cards |
| `rounded-full` | full | Badges, avatars, progress bars |

Elevation:

- Use `shadow-sm` for resting cards and inputs.
- Use `shadow-md` only for hover/elevated overlays.
- Do not use colored shadows or heavy glass effects.
- Prefer borders plus background contrast over shadows.

## Component Architecture

Use shadcn/ui New York style as the primitive layer. Components should be copied into the project and owned locally.

Required utility:

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

Recommended folder structure:

```text
src/
  app/
    globals.css
  components/
    ui/
      button.tsx
      card.tsx
      input.tsx
      select.tsx
      dialog.tsx
      dropdown-menu.tsx
      popover.tsx
      tabs.tsx
      table.tsx
      tooltip.tsx
    shared/
      page-header.tsx
      stat-card.tsx
      status-badge.tsx
      empty-state.tsx
      progress-bar.tsx
      avatar-initials.tsx
      avatar-group.tsx
      list-pagination.tsx
      data-table.tsx
  lib/
    cn.ts
```

## Primitive Components

Use these shadcn/Radix primitives as the baseline.

| Component | Notes |
| --- | --- |
| `Button` | Variants: `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`; sizes: `default`, `sm`, `lg`, `icon` |
| `Badge` | Use outline badges for status labels |
| `Card` | `rounded-xl border bg-card shadow-sm`; avoid nested cards |
| `Input` | `h-9 rounded-md border-input bg-transparent` |
| `Select` | `h-9 rounded-md`; line clamp trigger text |
| `Dialog` | Use for destructive confirmations and focused forms |
| `Sheet` | Use for mobile sidebar and side panels |
| `Tabs` | Use for view modes and dense page sections |
| `Table` | Use for data-heavy lists |
| `Tooltip` | Required for icon-only buttons |
| `Skeleton` | Use for loading list/card states |
| `Progress` | Rounded full progress bars |

Button baseline:

```tsx
const buttonBase =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";
```

## Shared Components

These components are portable and should be extracted first:

| Component | Purpose | Visual rules |
| --- | --- | --- |
| `PageHeader` | Page title + description + actions | Compact, responsive row on desktop |
| `StatCard` | Dashboard metric card | `p-5`, `border-warm-200`, icon in `h-10 w-10 rounded-lg` |
| `StatusBadge` | Status label | `rounded-full text-[11px] px-2.5 py-0.5` |
| `ProgressBar` | Completion/progress | Track `warm-200`, fill by status/threshold |
| `EmptyState` | Empty list placeholder | Icon circle `bg-warm-100`, concise copy |
| `AvatarInitials` | User avatar fallback | Deterministic color from name |
| `AvatarGroup` | Compact people stack | Overlap avatars with borders |
| `DataTable` | TanStack table wrapper | Dense rows, sticky-ish header if needed |
| `ListPagination` | Pagination controls | Compact buttons, visible page metadata |

Domain-specific components can be ported later:

- Member management dialogs.
- Project/task panels.
- Task kanban/gantt/calendar views.
- Any component that names ASN, pegawai, tim, proyek, RK, IKU, or aktivitas.

## Status Colors

Use these mappings for badge-like statuses. Keep status badges compact and readable.

| Status | Label | Classes |
| --- | --- | --- |
| `DRAFT` | Draft | `bg-navy-100 text-navy-700 border-navy-200` |
| `AKTIF` | Aktif | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| `PENILAIAN` | Penilaian | `bg-amber-50 text-amber-700 border-amber-200` |
| `SELESAI` | Selesai | `bg-blue-50 text-blue-700 border-blue-200` |
| `LOCKED` | Locked | `bg-gray-100 text-gray-700 border-gray-200` |
| `DIAJUKAN` | Diajukan | `bg-purple-50 text-purple-700 border-purple-200` |
| `DISETUJUI` | Disetujui | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| `REVISI` | Revisi | `bg-orange-50 text-orange-700 border-orange-200` |
| `FINAL` | Final | `bg-blue-50 text-blue-700 border-blue-200` |
| `BERJALAN` | Berjalan | `bg-sky-50 text-sky-700 border-sky-200` |
| `DIBATALKAN` | Dibatalkan | `bg-red-50 text-red-700 border-red-200` |
| `TODO` | To-do | `bg-gray-100 text-gray-600 border-transparent` |
| `IN_PROGRESS` | In Progress | `bg-blue-100 text-blue-700 border-transparent` |
| `REVIEW` | Review | `bg-violet-50 text-violet-700 border-violet-200` |
| `DONE` | Done | `bg-emerald-100 text-emerald-700 border-transparent` |
| `BLOCKED` | Blocked | `bg-red-50 text-red-700 border-red-200` |

Fallback:

```tsx
"bg-gray-100 text-gray-700 border-gray-200"
```

## Application Layout

Use a shell layout:

```text
AppShell
  Sidebar desktop, 260px wide, hidden below lg
  Header, sticky, height 64px
  Main content, warm background, responsive padding
```

Sidebar:

- Background: `bg-navy-950`.
- Foreground: `text-sidebar-foreground`.
- Active item: `bg-navy-900 text-white`.
- Inactive item: `text-navy-300 hover:bg-navy-900/70 hover:text-white`.
- Active indicator: narrow amber bar using `bg-amber-500` or `bg-amber-600`.
- Group labels: `text-[11px] uppercase tracking-wider text-navy-600 font-semibold`.

Header:

- Height: `h-16`.
- Background: `bg-warm-50/80 backdrop-blur-md`.
- Border bottom: `border-warm-200`.
- Keep title compact: `text-xl font-semibold text-navy-900`.
- Use icon buttons for menus and tools.

Main:

- Background: `bg-warm-50`.
- Mobile padding: `px-6 py-6`.
- Desktop padding: `lg:px-8 lg:py-8`.
- Use constrained content only when necessary; dashboards can use full available width.

## Data-Dense Screen Patterns

List pages:

- Header row with title, description, primary action.
- Filters directly under header or within toolbar, not hidden in decorative cards.
- Table or compact grid as primary content.
- Server-side pagination for large resources.
- Empty state only when list is truly empty.

Dashboard:

- Top row of `StatCard` metrics.
- Use charts sparingly; tables and task lists are more important.
- Prioritize scanability over visual flourish.

Forms:

- Use `Label`, `Input`, `Select`, `Textarea`, and visible validation errors.
- Keep submit actions right-aligned in dialogs.
- Use destructive confirmation dialogs for delete actions.
- Use `disabled` states while submitting.

Task views:

- Table for precision.
- Kanban for status flow.
- Calendar for due dates.
- Gantt/timeline for scheduling.
- View-switch controls should be tabs or segmented icon+text buttons.

## Interaction Rules

- Icon-only buttons must have tooltips or accessible labels.
- Use Lucide icons for common actions.
- Use `transition-colors`; avoid complex motion.
- Use `animate-in`/`animate-out` from `tailwindcss-animate` for overlays.
- Keep hover states subtle: background shift, border shift, or `shadow-md` on cards.
- Do not animate layout-critical table rows in ways that cause content shifts.
- Preserve stable dimensions for toolbars, icon buttons, cards, and table cells.

## Accessibility Rules

- All interactive controls need visible focus states through `focus-visible:ring-1 focus-visible:ring-ring`.
- Do not rely only on color for status; badges must include readable text.
- Keep text contrast high on warm backgrounds.
- Use semantic buttons and labels.
- Dialogs, dropdowns, select, tabs, tooltip, and popover should use Radix primitives.
- Long labels in controls should line-clamp or truncate safely.

## Responsive Rules

- Desktop navigation is a fixed sidebar at `lg` and above.
- Mobile navigation is a sheet/drawer.
- Page headers stack on small screens and align horizontally from `sm` upward.
- Tables may horizontally scroll on small screens; do not crush columns below readable widths.
- Avoid viewport-based font scaling.
- Do not let button text overflow; use icons or shorter labels.

## Implementation Checklist For A New Project

1. Install dependencies listed in this file.
2. Add the CSS token layer to `src/app/globals.css`.
3. Add the Tailwind config extensions.
4. Add `cn` utility.
5. Add shadcn/ui New York primitives.
6. Add portable shared components: `PageHeader`, `StatCard`, `StatusBadge`, `ProgressBar`, `EmptyState`, `AvatarInitials`, `AvatarGroup`, `DataTable`, `ListPagination`.
7. Add `AppShell`, `Sidebar`, `Header`, and `MobileSidebar`.
8. Set Geist Sans on the root layout.
9. Build one dashboard screen and one list screen to validate density, spacing, and status colors.
10. Run visual checks at mobile width, tablet width, and desktop width.

## Agent Implementation Prompt

When handing this file to another coding agent, include this prompt:

```text
Implement the Kinara design system from DESIGN.md in this project.

Use Tailwind CSS, shadcn/ui New York style, Radix primitives, Lucide icons, Geist Sans, and the CSS variables exactly as specified. Build an operational dashboard/list UI, not a marketing page. Keep layouts dense, professional, and scannable. Use deep navy navigation, warm off-white workspace, white cards, amber accents, compact typography, restrained shadows, accessible focus states, and compact status badges.

First create the token layer, Tailwind config, cn utility, primitive UI components, and shared components. Then refactor or build screens using those primitives. Avoid decorative gradients, oversized heroes, nested cards, arbitrary palettes, and one-off component styles unless the design system lacks an appropriate primitive.
```

## Portability Notes

If the target project is not Next.js:

- Keep the CSS variables and Tailwind preset unchanged.
- Replace `geist/font/sans` with local `@font-face` or a system fallback.
- Replace Next-specific `Link` and layout conventions with the framework equivalent.
- Radix, Tailwind, CVA, Lucide, and the shared components remain portable.

If the target project does not use Tailwind:

- Treat CSS variables as canonical tokens.
- Translate Tailwind classes to CSS modules or vanilla CSS.
- Preserve dimensions, radii, colors, and component structure.

## Quality Bar

A screen matches Kinara when:

- The main background is warm off-white.
- Cards are white, bordered, and lightly shadowed.
- Navigation is deep navy with amber active accents.
- Body text is compact and readable.
- Status is shown through compact text badges.
- Tables and repeated data are easy to scan.
- Controls are familiar and stable.
- There are no decorative blobs, heavy gradients, or marketing-style layouts.
- The UI remains coherent at mobile and desktop widths.
