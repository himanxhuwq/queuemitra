import { defineConfig, devices } from "@playwright/test";

// QA e2e config. Run against a production build: `npm run build && npm start -- -p 3300`.
// Rate limits are per visitor only when the server trusts x-forwarded-for (VERCEL=1); every test
// then sends its own fake IP (see e2e/helpers.ts), so tests don't eat each other's limits.
// Without VERCEL=1 all tests share one bucket and the booking/agent limits trip mid-run.
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3300";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 12_000 },
  reporter: [["list"], ["json", { outputFile: "test-results/results.json" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chrome-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    {
      name: "chrome-phone",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
    },
    { name: "safari-iphone", use: { ...devices["iPhone 13"] } },
    { name: "safari-desktop", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
  ],
});
