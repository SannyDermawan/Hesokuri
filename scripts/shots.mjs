// Screenshots of the site at the PRD sizes. Usage: node scripts/shots.mjs <baseUrl> <outDir> [path]
import { chromium } from "playwright";
import fs from "node:fs";
const [base = "http://localhost:3100", out = "internal/perbandingan", path = "/"] = process.argv.slice(2);
const args = fs.existsSync("/home/user/chromium/args.json") ? JSON.parse(fs.readFileSync("/home/user/chromium/args.json", "utf8")) : [];
const exe = fs.existsSync("/tmp/chromium") ? "/tmp/chromium" : undefined;
const sizes = [[1920, 950], [1536, 730], [1440, 900], [1366, 650], [1280, 900], [768, 1024], [390, 844]];
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: exe, args, headless: true });
for (const [w, h] of sizes) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.goto(base + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/hero-${w}x${h}.png` });
  if (process.env.FULL) await p.screenshot({ path: `${out}/full-${w}.png`, fullPage: true });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(w, h, "horizontal overflow px:", overflow);
  await p.close();
}
await b.close();
