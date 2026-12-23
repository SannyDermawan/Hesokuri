import { test, expect } from "@playwright/test";

test("hero: headline, three codes, no sideways scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Robbers see $300.");
  for (const name of ["PIN", "Everyday password", "5 secret words"]) await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("tapping the codes changes the scene and stops autoplay", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /5 secret words/ }).click();
  await expect(page.locator("header.hero")).toHaveClass(/s-w/);
  await page.waitForTimeout(3000);
  await expect(page.locator("header.hero")).toHaveClass(/s-w/);
  await page.getByRole("button", { name: /^PIN/ }).click();
  await expect(page.locator("header.hero")).toHaveClass(/s-pin/);
});

test("rob both wallets, the 72-hour slider and cancel", async ({ page }) => {
  await page.goto("/");
  const rob = page.getByRole("button", { name: /Rob both wallets|Reset/ });
  await rob.scrollIntoViewIfNeeded();
  // the pictures change at once; the live 3D scene needs about 5 s of story to put the $300 in the sack
  await rob.click();
  await expect(page.getByText("Lost $300", { exact: true })).toBeVisible({ timeout: 30_000 });
  const slider = page.getByRole("slider", { name: "Hours passed" });
  await slider.fill("72");
  await expect(page.locator(".hrs")).toHaveText("0h");
  await page.getByRole("button", { name: "Cancel with recovery sheet" }).click();
  await expect(page.locator(".hrs")).toHaveText("Cancelled");
});

test("privacy and limits pages", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What stays encrypted");
  await page.goto("/limits");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What it cannot do");
});

test("site is not indexed", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("navbar floats after scrolling and its buttons have names", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Try the wallet" }).first()).toBeVisible();
  await page.mouse.wheel(0, 600);
  await expect(page.locator(".bar")).toHaveClass(/float/);
  const link = page.locator(".bar a[href='/#wait']");
  if (await link.isVisible()) { await link.click(); await expect(link).toHaveAttribute("aria-current", "location"); await expect(page.locator(".pil")).toHaveClass(/on/); }
});

test("why not two PINs: the PIN falls, the words do not", async ({ page }) => {
  await page.goto("/#why");
  const s = page.locator("#why");
  await expect(s.getByText("About 9 hours")).toBeVisible({ timeout: 15000 });
  await expect(s.getByText("Billions of years")).toBeVisible();
  await expect(s.locator(".dev").first()).toHaveClass(/found/);
  await expect(s.locator(".dev").nth(1)).not.toHaveClass(/found/);
  await s.getByRole("button", { name: "Guess again" }).click();
  await expect(s.locator(".cc.is-run")).toHaveCount(2);
  await expect(s.getByText("Found it!")).toBeVisible({ timeout: 20000 });
});

test("on a desktop every section fills one screen", async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width < 901);
  await page.goto("/");
  const h = await page.locator("main > header, main > section, main > footer").evaluateAll((x) => x.map((e) => e.getBoundingClientRect().height));
  for (const v of h) expect(v).toBeGreaterThanOrEqual(viewport!.height - 1);
});

test("blockchain section: the story ends readable, and no guess is confirmed", async ({ page }) => {
  await page.goto("/#chain");
  const s = page.locator("#chain");
  await expect(s.getByText("I can't read any of this.")).toBeVisible({ timeout: 15000 });
  await expect(s.locator(".lockd .pg > .body code")).toHaveCount(2);
  for (const g of ["$0", "$250,000"]) { await s.getByRole("button", { name: g, exact: true }).click(); await expect(s.getByText(`${g}? I can't tell.`)).toBeVisible(); await expect(s.locator("[aria-live]")).toContainText("Maybe"); }
});
