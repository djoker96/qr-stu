import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // Các suite tự cô lập bằng TRUNCATE nên phải dùng một worker với test DB chung.
  workers: 1,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4000",
    channel: "chrome",
    // Trên macOS, Chrome mở quá 19 giây có thể sinh GoogleUpdater giữ stdout/stderr, làm worker không thoát dù test đã đạt.
    launchOptions: { args: ["--disable-updater-scheduler"] },
    trace: "retain-on-failure",
  },
});
