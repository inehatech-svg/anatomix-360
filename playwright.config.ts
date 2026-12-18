import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: /.*\.spec\.ts/,
  workers: 1,
  timeout: 45000,
  use: {
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    baseURL: "http://127.0.0.1:4184",
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1360, height: 850 },
  },
  globalSetup: "./tests/setup.ts",
});
