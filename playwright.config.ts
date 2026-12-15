import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.PW_CHANNEL || "msedge",
    headless: true,
    viewport: { width: 1440, height: 900 },
  },
});
