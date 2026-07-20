import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["tests/pegawai-sync-*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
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
