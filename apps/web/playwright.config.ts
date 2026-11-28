import { defineConfig, devices } from "@playwright/test";
import os from "node:os";
import path from "node:path";

// Starts the real API (with its own temporary var/ folder) and the web app, so journeys run end to end without network.
const varDir = path.join(os.tmpdir(), `gridlens-e2e-${process.pid}`);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: "uv run --no-sync uvicorn gridlens_api.app:app --port 8000",
      cwd: "../..",
      url: "http://localhost:8000/api/health",
      env: { GRIDLENS_VAR_DIR: varDir },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: process.env.CI ? "npm run build && npm run start" : "npm run dev",
      url: "http://localhost:3100/login",
      env: { NEXT_PUBLIC_ENABLE_STILLS: "1" },          // the still-export route, for tests and the stills script
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
