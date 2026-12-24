import { test, expect, type Page } from "@playwright/test";
import deploy from "../deployments/bscTestnet.json" with { type: "json" };

const list = async (page: Page) => (await page.locator(".words span").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim());

// Neither set of five words may reach storage, the URL, the network or the console.
test("the words never leave the screen", async ({ page }) => {
  const seen: string[] = [];
  page.on("request", (r) => seen.push(r.url() + " " + (r.postData() ?? "")));
  page.on("console", (m) => seen.push(m.text()));
  await page.goto("/app");
  await page.getByRole("button", { name: "Create wallet" }).click();
  await page.getByLabel("6-digit PIN").fill("482916");
  await page.getByRole("button", { name: "Next" }).click();
  const everyday = await list(page);
  await page.getByRole("button", { name: "I have them" }).click();
  const secret = await list(page);
  expect(new Set([...everyday, ...secret]).size).toBe(10);
  await page.getByRole("button", { name: "I wrote them down" }).click();
  await page.getByLabel(/^Everyday password/).fill(everyday.join(" "));
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByLabel(/^5 secret words/).fill(secret.join(" "));
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  const sheet = (await page.locator(".sheet li").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim());
  expect(sheet).toHaveLength(12);
  await page.getByRole("button", { name: "I saved it" }).click();
  await page.getByRole("button", { name: "Skip this" }).click();
  const store = await page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, u: location.href, c: document.cookie }));
  for (const w of [...everyday, ...secret, ...sheet, "482916"]) {
    const re = new RegExp(`\\b${w}\\b`);
    expect(re.test(store), `storage contains "${w}"`).toBe(false);
    expect(seen.some((x) => re.test(x)), `network or console contains "${w}"`).toBe(false);
  }
});

test("wrong code always says the same thing, and the lock screen gives no hint", async ({ page }) => {
  await page.goto("/app");
  await page.evaluate((contract) => { const box = (n: string) => ({ v: 1, iv: "0x" + n.repeat(12), ct: "0x" + n.repeat(129) }); localStorage.setItem("hesokuri.wallet.v1", JSON.stringify({ v: 3, chainId: 97, contract, accountId: "1", salt: "0x" + "11".repeat(32), wraps: [box("00"), box("01"), box("02")] })); }, deploy.HesokuriDemo.address as string);
  await page.reload();
  const hint = /saving|secret|everyday|hour/i;
  await page.getByLabel("6-digit PIN").fill("123456");
  expect(await page.locator(".wl").innerText()).not.toMatch(hint);
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.locator(".err[role=alert]")).toHaveText("Wrong code");
  await page.getByRole("button", { name: "Use password" }).click();
  expect(await page.locator(".wl").innerText()).not.toMatch(hint);
  for (const code of ["a long wrong password", "abacus abdomen abdominal abide abiding", "test test test test test test test test test test test junk"]) {
    await page.getByLabel("Password", { exact: true }).fill(code);
    await page.getByRole("button", { name: "Open" }).click();
    await expect(page.locator(".err[role=alert]")).toHaveText("Wrong code");
  }
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("abacus");
});
