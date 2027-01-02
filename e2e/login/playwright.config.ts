import { defineConfig, devices } from "playwright/test";
import { app, auth, assertLocal } from "./local";

assertLocal(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== auth || process.env.__NEXT_PROCESSED_ENV !== "true") {
  throw new Error("Run with pnpm test:login to isolate the app environment");
}

export default defineConfig({
  testMatch: "**/*.e2e.ts",
  outputDir: "../../.next/login-results",
  reporter: [["list"], ["./report.ts"]],
  fullyParallel: true,
  workers: 3,
  timeout: 90000,
  expect: { timeout: 30000 },
  use: {
    baseURL: app,
    serviceWorkers: "block",
    // Also covers redirect hops and speculative requests outside Playwright routing.
    launchOptions: {
      args: [
        "--host-resolver-rules=MAP localhost 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
        "--proxy-server=http://127.0.0.1:1",
        "--proxy-bypass-list=<-loopback>;localhost:38171;127.0.0.1:38171;127.0.0.1:38172",
      ],
    },
    contextOptions: { reducedMotion: "reduce" },
    actionTimeout: 30000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: "tsx server.ts", url: auth + "/health", timeout: 120000, reuseExistingServer: false },
    {
      command:
        "node --require ./e2e/login/offline.cjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p " +
        new URL(app).port,
      cwd: process.cwd(),
      url: app + "/login",
      timeout: 120000,
      reuseExistingServer: false,
    },
  ],
});
