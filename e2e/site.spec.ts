import { test, expect } from "@playwright/test";

test("hero: headline, three codes, no sideways scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Robbers see $300.");
  for (const name of ["PIN", "Password", "5 secret words"]) await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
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
  await expect(page.getByText("Lost $300", { exact: true })).toBeVisible({ timeout: 8000 });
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
