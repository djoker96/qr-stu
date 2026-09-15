import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // Các suite tự cô lập bằng TRUNCATE nên phải dùng một worker với test DB chung.
  workers: 1,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
    channel: "chrome",
    trace: "retain-on-failure",
  },
});
