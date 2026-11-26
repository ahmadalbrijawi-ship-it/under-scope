import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests", fullyParallel: false, retries: 0, timeout: 90_000,
  reporter: "line",
  use: {
    ...devices["iPhone 13"],
    browserName: "chromium",
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    locale: "ar-SA", timezoneId: "Asia/Riyadh",
    trace: "retain-on-failure", screenshot: "only-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
  },
});
