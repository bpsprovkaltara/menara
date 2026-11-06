import type { ReactNode } from "react";
import { pisahkanRumpunJenjang } from "@/shared/utils/jabatan";

/**
 * Tema full-background DetailHero per rumpun jabatan. Rumpun BUKAN enum —
 * hanya prefix teks bebas di `Pegawai.jabatan` — jadi pemetaan pakai regex
 * terhadap string jabatan mentah, dengan fallback per jenisJabatan.
 *
 * Intensitas pattern naik per jenjang (tier 1-4) lewat satu mekanisme
 * seragam: opacity layer SVG.
 */

export type HeroTier = 1 | 2 | 3 | 4;

export type HeroTheme = {
  key: string;
  /** Class gradient full-card (layer absolute inset-0). */
  bg: string;
  /** light = teks putih/cream di atas gradient gelap; dark = token content-*. */
  fg: "light" | "dark";
};

type HeroThemeDefinition = HeroTheme & {
  /** Overlay SVG dekoratif; undefined = polos. */
  pattern?: (tier: HeroTier) => ReactNode;
};

// pemula/terampil=1, mahir/pertama=2, penyelia/muda=3, madya/utama=4
const TIER_OPACITY: Record<HeroTier, number> = {
  1: 0.05,
  2: 0.08,
  3: 0.11,
  4: 0.14,
};

/** Props seragam semua pattern: layer penuh, ikut skala card. */
function svgProps(tier: HeroTier) {
  return {
    className: "absolute inset-0 h-full w-full",
    viewBox: "0 0 400 160",
    preserveAspectRatio: "xMidYMid slice",
    "aria-hidden": true,
    style: { opacity: TIER_OPACITY[tier] },
  } as const;
}

const statistisi: HeroThemeDefinition = {
  key: "statistisi",
  bg: "bg-gradient-to-br from-[#132a4a] via-[#1d3a5f] to-[#334155]",
  fg: "light",
  // Grid geometrik + garis chart
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      {[40, 80, 120, 160, 200, 240, 280, 320, 360].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="160" stroke="white" strokeWidth="1" />
      ))}
      {[40, 80, 120].map((y) => (
        <line key={y} x1="0" y1={y} x2="400" y2={y} stroke="white" strokeWidth="1" />
      ))}
      <polyline
        points="0,130 60,100 120,115 180,70 240,88 310,42 400,58"
        fill="none"
        stroke="white"
        strokeWidth="2.5"
      />
    </svg>
  ),
};

const pranataKomputer: HeroThemeDefinition = {
  key: "pranata-komputer",
  bg: "bg-gradient-to-br from-[#164e63] via-[#4c1d95] to-[#1e3a8a]",
  fg: "light",
  // Node + jaringan
  pattern: (tier) => {
    const nodes: [number, number][] = [
      [40, 40], [130, 110], [210, 35], [290, 95], [360, 30], [90, 140], [330, 140],
    ];
    return (
      <svg {...svgProps(tier)}>
        {nodes.map(([x, y], i) =>
          nodes.slice(i + 1, i + 3).map(([x2, y2]) => (
            <line key={`${i}-${x2}`} x1={x} y1={y} x2={x2} y2={y2} stroke="white" strokeWidth="1" />
          ))
        )}
        {nodes.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill="white" />
        ))}
      </svg>
    );
  },
};

const pengelolaKeuangan: HeroThemeDefinition = {
  key: "pengelola-keuangan",
  bg: "bg-gradient-to-br from-[#14532d] to-[#166534]",
  fg: "light",
  // Garis horizontal elegan, aksen gold
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      {[30, 60, 90, 120, 150].map((y) => (
        <line key={y} x1="0" y1={y} x2="400" y2={y} stroke="#fbbf24" strokeWidth={y === 90 ? 2.5 : 1} />
      ))}
    </svg>
  ),
};

const analisAnggaran: HeroThemeDefinition = {
  key: "analis-anggaran",
  bg: "bg-gradient-to-br from-[#0f766e] to-[#1f2937]",
  fg: "light",
  // Bar chart abstrak
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      {[
        [20, 70], [70, 100], [120, 55], [170, 85], [220, 40], [270, 95], [320, 65], [370, 110],
      ].map(([x, h]) => (
        <rect key={x} x={x} y={160 - h} width="28" height={h} fill="white" rx="3" />
      ))}
    </svg>
  ),
};

const analisSdm: HeroThemeDefinition = {
  key: "analis-sdm",
  bg: "bg-gradient-to-br from-[#fdba9f] via-[#fde5cf] to-[#fff7ed]",
  fg: "dark",
  // Soft blobs
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      <circle cx="60" cy="30" r="55" fill="#9a3412" />
      <circle cx="330" cy="130" r="70" fill="#9a3412" />
      <circle cx="220" cy="10" r="40" fill="#c2410c" />
    </svg>
  ),
};

const pranataSdm: HeroThemeDefinition = {
  key: "pranata-sdm",
  bg: "bg-gradient-to-br from-[#ffe4d6] to-[#fecdd3]",
  fg: "dark",
  // Kurva lembut
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      <path d="M0,120 C100,60 180,160 280,90 S380,40 400,60" fill="none" stroke="#9f1239" strokeWidth="2.5" />
      <path d="M0,150 C120,100 220,180 400,110" fill="none" stroke="#9f1239" strokeWidth="1.5" />
    </svg>
  ),
};

const fungsionalStatistik: HeroThemeDefinition = {
  key: "fungsional-statistik",
  bg: "bg-gradient-to-br from-brand-primary to-brand-accent",
  fg: "light",
  // Dot matrix
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      {Array.from({ length: 10 }, (_, col) =>
        Array.from({ length: 4 }, (_, row) => (
          <circle key={`${col}-${row}`} cx={20 + col * 40} cy={20 + row * 40} r="3" fill="white" />
        ))
      )}
    </svg>
  ),
};

// Struktural (JPT/Administrator/Pengawas) — selaras hero dashboard (warm scale).
const struktural: HeroThemeDefinition = {
  key: "struktural",
  bg: "bg-gradient-to-br from-[hsl(var(--warm-950))] via-[hsl(var(--warm-900))] to-[hsl(var(--warm-800))]",
  fg: "light",
  // Garis vertikal minimal
  pattern: (tier) => (
    <svg {...svgProps(tier)}>
      {[80, 160, 240, 320].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="160" stroke="white" strokeWidth="1.5" />
      ))}
    </svg>
  ),
};

// Default: gradient brand subtle tanpa pattern — juga dipakai halaman non-pegawai.
export const DEFAULT_HERO_THEME: HeroTheme = {
  key: "default",
  bg: "bg-gradient-to-br from-brand-primary to-brand-accent",
  fg: "light",
};

// Urutan penting: rule spesifik sebelum catch-all /statisti/.
const THEME_RULES: { match: RegExp; theme: HeroThemeDefinition }[] = [
  { match: /statistisi/i, theme: statistisi },
  { match: /pranata komputer/i, theme: pranataKomputer },
  { match: /pengelola(an)? keuangan/i, theme: pengelolaKeuangan },
  { match: /analis anggaran/i, theme: analisAnggaran },
  { match: /analis .*(sdm|sumber daya manusia)/i, theme: analisSdm },
  { match: /pranata .*(sdm|sumber daya manusia)/i, theme: pranataSdm },
  { match: /statisti/i, theme: fungsionalStatistik },
];

const THEME_DEFINITIONS = new Map(
  [...THEME_RULES.map(({ theme }) => theme), struktural].map((theme) => [
    theme.key,
    theme,
  ])
);

export function renderHeroPattern(key: string, tier: HeroTier): ReactNode {
  return THEME_DEFINITIONS.get(key)?.pattern?.(tier);
}

function serializeTheme(theme: HeroThemeDefinition): HeroTheme {
  return {
    key: theme.key,
    bg: theme.bg,
    fg: theme.fg,
  };
}

function tierFromJenjang(jenjang: string | null): HeroTier {
  if (!jenjang) return 2;
  if (/madya|utama/i.test(jenjang)) return 4;
  if (/penyelia|muda/i.test(jenjang)) return 3;
  if (/pemula|terampil/i.test(jenjang)) return 1;
  return 2; // mahir/pertama & jenjang tak dikenal
}

export function resolveHeroTheme(
  jabatan?: string | null,
  jenisJabatan?: string | null,
  jenjangNama?: string | null
): { theme: HeroTheme; tier: HeroTier } {
  // Jenjang relasional menang atas hasil parse teks (teks bisa basi).
  const parsed = jabatan ? pisahkanRumpunJenjang(jabatan, jenjangNama) : null;
  const tier = tierFromJenjang(jenjangNama ?? parsed?.jenjang ?? null);

  const matched = jabatan
    ? THEME_RULES.find((r) => r.match.test(jabatan))?.theme
    : undefined;
  if (matched) return { theme: serializeTheme(matched), tier };

  if (jenisJabatan && ["JPT", "ADMINISTRATOR", "PENGAWAS"].includes(jenisJabatan)) {
    return { theme: serializeTheme(struktural), tier };
  }
  return { theme: DEFAULT_HERO_THEME, tier };
}
