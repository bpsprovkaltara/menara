import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["tests/pegawai-sync-*.test.ts"],
    environment: "node",
    // Di runtime Bun, `import { z } from "zod"` yang di-externalize terbaca
    // undefined; inline zod agar ditransform vite.
    server: { deps: { inline: ["zod"] } },
    coverage: {
      provider: "istanbul", // v8 butuh node:inspector, tidak ada di Bun
      include: [
        "src/core/services/pegawai-change-log.ts",
        "src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts",
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        statements: 80,
        branches: 80,
      },
    },
  },
});
