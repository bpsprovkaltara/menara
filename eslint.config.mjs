import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import vitest from "@vitest/eslint-plugin";
import playwright from "eslint-plugin-playwright";
import comments from "@eslint-community/eslint-plugin-eslint-comments";

import {
  escapeGlob,
  CORE_LAYER_ALLOWLIST,
  CORE_LAYER_MAX,
  APP_LAYER_ALLOWLIST,
  APP_LAYER_MAX,
  API_ORCHESTRATION_ALLOWLIST,
  API_ORCHESTRATION_MAX,
  SIZE_ALLOWLIST,
  SIZE_MAX,
} from "./eslint.legacy-allowlist.mjs";

// Pagar hanya berguna kalau daftar pengecualiannya tak diam-diam membesar.
// Gagal saat memuat konfigurasi = gagal di CI, sebelum satu file pun dilint.
function assertAllowlist(name, list, max) {
  if (list.length > max) {
    throw new Error(
      `${name}: ${list.length} entri melebihi batas ${max}. ` +
        `Daftar pengecualian hanya boleh menyusut — lihat eslint.legacy-allowlist.mjs.`,
    );
  }
}

assertAllowlist("CORE_LAYER_ALLOWLIST", CORE_LAYER_ALLOWLIST, CORE_LAYER_MAX);
assertAllowlist("APP_LAYER_ALLOWLIST", APP_LAYER_ALLOWLIST, APP_LAYER_MAX);
assertAllowlist(
  "API_ORCHESTRATION_ALLOWLIST",
  API_ORCHESTRATION_ALLOWLIST,
  API_ORCHESTRATION_MAX,
);
assertAllowlist("SIZE_ALLOWLIST", SIZE_ALLOWLIST, SIZE_MAX);

const FRAMEWORK_MODULES = [
  "next",
  "next/*",
  "next-auth",
  "next-auth/*",
  "@prisma/client",
  "react",
  "react-dom",
];

// Enum Prisma (`@/generated/prisma/enums`) sengaja TIDAK dilarang di lapisan
// mana pun: enum DB dan enum domain memang nilai yang sama, menduplikasinya
// hanya menciptakan dua sumber kebenaran (docs/MIGRASI-ARSITEKTUR-NEXTJS.md
// Bagian 3.4). Yang dilarang adalah tipe baris/model dan klien Prisma.
const PRISMA_ROW_MODULES = [
  "@/generated/prisma/client",
  "@/generated/prisma/models/**",
  "@/generated/prisma/internal/**",
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "coverage/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated Prisma client (mirrors .gitignore /src/generated/prisma).
    "src/generated/**",
    // Git worktree lain bukan sumber aplikasi — jangan di-lint.
    ".claude/worktrees/**",
    // Bundel skrip seed (pnpm db:bundle-scripts), bukan sumber.
    "prisma/*.mjs",
    // Salinan registry DS (ADR 0003 repo DS): di-lint & dites di repo DS, jangan diedit di sini.
    "src/presentation/components/ui/**",
    "src/presentation/components/patterns/**",
    "src/presentation/hooks/use-toast.ts",
    "src/presentation/hooks/use-persisted-collapsed.ts",
    "src/presentation/lib/utils.ts",
  ]),

  // ---- Pagar arsitektur -------------------------------------------------
  // Arah dependensi: app/ & presentation/ -> application/composition -> core/
  //                  infrastructure/ -> core/   (tak pernah sebaliknya)

  {
    name: "arsitektur/core-bebas-lapisan-luar",
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                ...PRISMA_ROW_MODULES,
                "**/infrastructure/**",
                "**/application/**",
                "**/presentation/**",
                "**/interface-adapters/**",
              ],
              message:
                "core/ adalah lapisan terdalam: ia tak boleh tahu soal database, framework, atau UI. Definisikan tipe domain di core/entities/ dan pemetaannya di infrastructure/database/mappers/.",
            },
            {
              group: FRAMEWORK_MODULES,
              message:
                "core/ harus bisa diuji tanpa Next, Prisma, maupun React. Pindahkan yang butuh framework ke application/ atau infrastructure/.",
            },
          ],
        },
      ],
    },
  },

  {
    name: "arsitektur/app-lewat-composition",
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/database/**"],
              message:
                "app/ tidak merakit infrastruktur sendiri. Panggil use case lewat application/composition/.",
            },
            {
              group: PRISMA_ROW_MODULES,
              // Tipe hasil query boleh mengintip sementara; klien Prisma runtime
              // tidak. Migrasi ke tipe domain berjalan di Track A.
              allowTypeImports: true,
              message:
                "Tipe baris Prisma bukan kontrak app/. Konversi bertahap ke tipe domain lewat composition (Track A).",
            },
            {
              group: ["@/core/use-cases/**"],
              // Tipe hasil (DTO, view) boleh menyeberang; yang dilarang adalah
              // meng-instansiasi use case di luar composition root.
              allowTypeImports: true,
              message:
                "Use case dirakit di application/composition/, bukan di-instansiasi langsung dari app/.",
            },
          ],
        },
      ],
    },
  },

  {
    name: "arsitektur/presentation-tanpa-infrastruktur",
    files: ["src/presentation/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/**"],
              message:
                "presentation/ hanya merender. Data masuk sebagai prop dari Server Component, atau lewat hook yang memanggil endpoint.",
            },
            {
              group: PRISMA_ROW_MODULES,
              allowTypeImports: true,
              message:
                "presentation/ tidak mengenal tipe baris database. Terima data sebagai prop bertipe domain.",
            },
            {
              group: ["@/core/use-cases/**"],
              // Hook boleh mengimpor tipe hasil endpoint; yang dilarang adalah
              // menjalankan use case di sisi klien.
              allowTypeImports: true,
              message:
                "Use case dijalankan di server lewat application/composition/, bukan dari komponen atau hook.",
            },
          ],
        },
      ],
    },
  },

  {
    name: "arsitektur/server-action-tak-menyentuh-db",
    files: [
      "src/app/actions/**/*.{ts,tsx}",
      "src/**/*-actions.{ts,tsx}",
      "src/**/*.actions.{ts,tsx}",
    ],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/infrastructure/database/**", ...PRISMA_ROW_MODULES],
              message:
                "Server Action adalah pembungkus tipis: panggil use case lewat application/composition/, jangan sentuh Prisma langsung.",
            },
          ],
        },
      ],
    },
  },

  {
    name: "arsitektur/data-awal-halaman-dari-server",
    files: ["src/app/**/page.tsx", "src/app/**/layout.tsx"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@tanstack/react-query",
              message:
                "Data awal halaman diambil Server Component langsung lewat composition. React Query hanya untuk kebutuhan klien sejati (polling, optimistic update, infinite scroll).",
            },
            {
              name: "swr",
              message:
                "Data awal halaman diambil Server Component langsung lewat composition.",
            },
          ],
        },
      ],
    },
  },

  {
    name: "ds/navigasi-lewat-adapter",
    files: ["src/app/**/*.{ts,tsx}", "src/presentation/**/*.{ts,tsx}"],
    ignores: ["src/presentation/lib/ds-link.tsx", "src/presentation/lib/row-detail.tsx"],
    // Selector cocok berdasarkan nama elemen JSX polos. Impor ber-alias
    // (`import { SectionTabs as X }`) tidak tertangkap — keterbatasan yang
    // diterima; mengejar alias butuh pelacakan impor yang jauh lebih berat.
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXOpeningElement[name.name='RowDetailLink']",
          message:
            "Pakai RowDetail dari @/presentation/lib/ds-link (asChild + Next Link), bukan RowDetailLink href mentah.",
        },
        {
          selector: "JSXOpeningElement[name.name='LinkButton']",
          message:
            "Pakai AppLinkButton dari @/presentation/lib/ds-link, bukan LinkButton href mentah.",
        },
        {
          selector: "JSXOpeningElement[name.name='TablePagination']",
          message:
            "Pakai AppTablePagination dari @/presentation/lib/ds-link agar renderLink terpasang.",
        },
        {
          selector:
            "JSXOpeningElement[name.name='FilterChips']:not(:has(JSXAttribute[name.name='renderLink']))",
          message:
            "FilterChips wajib renderLink={renderNavLink} supaya chip tidak menjadi <a> mentah.",
        },
        {
          selector:
            "JSXOpeningElement[name.name='SectionTabs']:not(:has(JSXAttribute[name.name='renderLink']))",
          message:
            "SectionTabs wajib renderLink={renderNavLink} dari @/presentation/lib/ds-link supaya tab tidak menjadi <a> mentah yang me-reload dokumen.",
        },
      ],
    },
  },

  {
    name: "arsitektur/batas-ukuran-file",
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/generated/**"],
    rules: {
      "max-lines": [
        "error",
        { max: 600, skipBlankLines: true, skipComments: true },
      ],
    },
  },

  // ---- Pengecualian ------------------------------------------------------
  // Blok ini mematikan pagar untuk file lama. CORE_LAYER / APP_LAYER / SIZE
  // harus mengecil tiap PR; API_ORCHESTRATION permanen (lihat allowlist).

  ...(CORE_LAYER_ALLOWLIST.length
    ? [
        {
          name: "arsitektur/pengecualian-core",
          files: CORE_LAYER_ALLOWLIST.map(escapeGlob),
          rules: { "@typescript-eslint/no-restricted-imports": "off" },
        },
      ]
    : []),

  ...(APP_LAYER_ALLOWLIST.length
    ? [
        {
          name: "arsitektur/pengecualian-app",
          files: APP_LAYER_ALLOWLIST.map(escapeGlob),
          rules: { "@typescript-eslint/no-restricted-imports": "off" },
        },
      ]
    : []),

  ...(API_ORCHESTRATION_ALLOWLIST.length
    ? [
        {
          name: "arsitektur/pengecualian-orkestrasi-api",
          files: API_ORCHESTRATION_ALLOWLIST.map(escapeGlob),
          rules: { "@typescript-eslint/no-restricted-imports": "off" },
        },
      ]
    : []),

  ...(SIZE_ALLOWLIST.length
    ? [
        {
          name: "arsitektur/pengecualian-ukuran",
          files: SIZE_ALLOWLIST.map(escapeGlob),
          rules: { "max-lines": "off" },
        },
      ]
    : []),

  // ---- Aturan test (TESTING.md §5b) --------------------------------------
  // Test yang tak menegaskan apa pun, test fokus/skip, dan tunggu tetap
  // adalah test palsu; aturan ini error, bukan warning.
  {
    name: "test/bun-test",
    files: ["tests/**/*.ts"],
    plugins: { vitest },
    // Plugin ini hanya linter: ia mengenali tes dari import "vitest" kecuali diberi tahu
    // (ADR 0003). Tanpa baris ini `it.only` dari "bun:test" lolos lint tanpa suara.
    settings: { vitest: { vitestImports: ["bun:test"] } },
    rules: {
      // node:assert dan helper expectCode juga menegaskan hasil.
      "vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expect*", "assert", "assert.*", "expectCode"] }],
      "vitest/no-focused-tests": "error",
      "vitest/no-disabled-tests": "error",
      "vitest/no-conditional-expect": "error",
      // bun:test menerima pesan kegagalan sebagai argumen kedua expect().
      "vitest/valid-expect": ["error", { maxArgs: 2 }],
      "vitest/no-identical-title": "error",
    },
  },
  {
    name: "test/playwright",
    files: ["e2e/**/*.ts"],
    ...playwright.configs["flat/recommended"],
    rules: {
      ...playwright.configs["flat/recommended"].rules,
      "playwright/expect-expect": "error",
      "playwright/no-wait-for-timeout": "error",
      "playwright/no-force-option": "error",
      "playwright/no-focused-test": "error",
      "playwright/no-skipped-test": "error",
      "playwright/no-networkidle": "error",
      "playwright/prefer-web-first-assertions": "error",
      "playwright/no-conditional-in-test": "error",
    },
  },
  {
    name: "test/reference-import-fixture",
    files: ["e2e/import-ui-cutover.spec.ts", "e2e/pemetaan-abk.spec.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@playwright/test",
              allowTypeImports: true,
              message: "Impor test dan expect dari ./import-journey agar teardown memulihkan DB setelah gagal atau retry.",
            },
          ],
        },
      ],
    },
  },
  {
    // Setiap eslint-disable di test wajib menyebut alasannya (dan issue bila skip).
    name: "test/eslint-comments",
    files: ["tests/**/*.ts", "e2e/**/*.ts"],
    plugins: { "@eslint-community/eslint-comments": comments },
    rules: { "@eslint-community/eslint-comments/require-description": "error" },
  },
]);

export default eslintConfig;
