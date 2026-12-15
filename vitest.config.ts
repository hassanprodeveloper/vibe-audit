import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const src = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@vibe-audit/core": src("./packages/core/src/index.ts"),
      "@vibe-audit/report": src("./packages/report/src/index.ts"),
      "@vibe-audit/live": src("./packages/live/src/index.ts"),
      "@vibe-audit/exploit": src("./packages/exploit/src/index.ts"),
    },
  },
  test: { testTimeout: 90000, include: ["packages/*/src/**/*.test.ts", "action/**/*.test.ts", "docs/**/*.test.ts", "examples/**/*.test.ts", "scripts/**/*.test.ts"] },
});
