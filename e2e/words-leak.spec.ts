import { test, expect } from "@playwright/test";

// The five words must never reach storage, the URL, the network or the console.
test("five words never leave the screen", async ({ page }) => {
  const seen: string[] = [];
  page.on("request", (r) => seen.push(r.url() + " " + (r.postData() ?? "")));
  page.on("console", (m) => seen.push(m.text()));
  await page.goto("/app");
  await page.getByRole("button", { name: "Create wallet" }).click();
  await page.getByLabel("6-digit PIN").fill("482916");
  await page.getByLabel(/Password/).fill("harbor-lights-at-dusk");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  const words = (await page.locator(".words span").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim());
  expect(words).toHaveLength(5);
  await page.getByRole("button", { name: "I wrote them down" }).click();
  await page.getByRole("button", { name: "I saved it" }).click();
  const store = await page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, u: location.href, c: document.cookie }));
  for (const w of words) {
    expect(store.includes(w), `storage contains "${w}"`).toBe(false);
    expect(seen.some((x) => x.includes(w)), `network or console contains "${w}"`).toBe(false);
  }
  for (const secret of ["482916", "harbor-lights-at-dusk"]) {
    expect(store.includes(secret)).toBe(false);
    expect(seen.some((x) => x.includes(secret))).toBe(false);
  }
});

test("wrong code always says the same thing", async ({ page }) => {
  await page.goto("/app");
  await page.evaluate(() => localStorage.setItem("hesokuri.wallet.v1", JSON.stringify({ v: 1, chainId: 97, contract: "0x0000000000000000000000000000000000000001", accountId: "1", salt: "0x" + "11".repeat(32), wraps: [{ v: 1, iv: "0x" + "00".repeat(12), ct: "0x" + "00".repeat(40) }, { v: 1, iv: "0x" + "01".repeat(12), ct: "0x" + "01".repeat(40) }] })));
  await page.reload();
  for (const code of ["123456", "a long wrong password", "abacus abdomen abdominal abide abiding"]) {
    await page.getByLabel("PIN or password").fill(code);
    await page.getByRole("button", { name: "Open" }).click();
    await expect(page.locator(".err[role=alert]")).toHaveText("Wrong code");
  }
  const store = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(store.includes("abacus")).toBe(false);
});
