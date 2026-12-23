import { defineConfig } from "@playwright/test";
import fs from "node:fs";
// In this build environment Chromium comes from @sparticuz/chromium (see README); elsewhere Playwright's own.
const exe = process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : undefined;
const args = process.env.CHROME_ARGS ? JSON.parse(fs.readFileSync(process.env.CHROME_ARGS, "utf8")) : [];
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3100", launchOptions: { executablePath: exe, args } },
  projects: [1440, 1024, 768, 390].map((w) => ({ name: `w${w}`, use: { viewport: { width: w, height: w <= 390 ? 844 : 900 } } })),
});
