import { defineConfig, devices } from "@playwright/test";

// The broken form monitor (Build 0). Runs against the live site on a schedule
// from .github/workflows/form-monitor.yml, not against a local build, so there
// is no webServer. MONITOR_BASE_URL points it somewhere else, for a local run.
export default defineConfig({
  testDir: "tests/monitor",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // One retry before the run fails, so a single slow page load is not an alert.
  retries: 1,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  timeout: 60_000,
  use: {
    baseURL: process.env.MONITOR_BASE_URL || "https://roadwren-demo.vercel.app",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
