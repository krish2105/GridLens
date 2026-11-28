import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { include: ["scene/**/*.test.ts", "scene/**/*.test.tsx"], environment: "node" },
});
