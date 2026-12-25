import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["domain-migration.spec.ts", "agent-oauth.spec.ts"],
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: "https://site.qr.test:4443",
    channel: "chrome",
    ignoreHTTPSErrors: true,
    launchOptions: { args: ["--host-resolver-rules=MAP *.qr.test 127.0.0.1", "--no-proxy-server", "--disable-updater-scheduler"] },
    trace: "retain-on-failure",
  },
  webServer: { command: "bun run e2e/domain-server.mjs", url: "http://127.0.0.1:4400/api/health", timeout: 60_000, reuseExistingServer: false },
});
