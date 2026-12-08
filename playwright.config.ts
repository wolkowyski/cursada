import { defineConfig, devices } from "@playwright/test";

const CI = Boolean(process.env.CI);
// Set E2E_BASE_URL to run the same tests against a deploy (smoke check after release); no local server then.
const REMOTE = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: REMOTE ?? "http://localhost:3000",
    trace: "retain-on-failure",
    // Locally, reuse the installed Chrome instead of downloading Playwright's build; CI installs chromium.
    channel: CI ? undefined : "chrome",
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel: CI ? undefined : "chrome" } },
    { name: "pixel-7", use: { ...devices["Pixel 7"], channel: CI ? undefined : "chrome" } },
  ],
  webServer: REMOTE
    ? undefined
    : {
        command: "npm run build && npm run start",
        url: "http://localhost:3000",
        reuseExistingServer: !CI,
        timeout: 240_000,
        // No model key: the app answers from fixtures, and the flows mock /api/extract anyway.
        env: { ANTHROPIC_API_KEY: "" },
      },
});
