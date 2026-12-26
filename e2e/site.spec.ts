import { test, expect } from "@playwright/test";

test("hero: headline, three codes, no sideways scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Robbers see only your everyday money.");
  // the proof of the headline (the blockchain shows nothing) comes right after the demo
  expect(await page.evaluate(() => [...document.querySelectorAll("main > section")].map((s) => s.id).slice(0, 2))).toEqual(["duel", "chain"]);
  for (const name of ["PIN", "5 everyday words", "5 secret words"]) await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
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
  await slider.fill("40"); // cancelling is only possible before the wait ends
  await page.getByRole("button", { name: "Cancel with sheet and words" }).click();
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
  const slow = { timeout: 20_000 }; // the 3D scenes above can make scrolling slow on a busy machine
  await page.goto("/", { waitUntil: "load" });
  await expect(page.getByRole("link", { name: "Try the wallet" }).first()).toBeVisible();
  await expect(async () => { await page.mouse.wheel(0, 600); await expect(page.locator(".bar")).toHaveClass(/float/, { timeout: 1500 }); }).toPass(slow);
  if (!(await page.locator(".bar .links").isVisible())) return; // phones have the menu button
  for (const id of ["duel", "why", "chain", "faq"]) {
    const link = page.locator(`.bar a[href='/#${id}']`);
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "location", slow);
    await expect(page.locator(".pil")).toHaveClass(/on/, slow);
  }
  const box = async (q: string) => (await page.locator(q).boundingBox())!;
  const logo = await box(".bar .logo"), links = await box(".bar .links"), end = await box(".bar .end");
  expect(links.x).toBeGreaterThan(logo.x + logo.width);
  expect(links.x + links.width).toBeLessThan(end.x);
});

test("why not two PINs: the PIN falls, the words do not", async ({ page }) => {
  await page.goto("/#why");
  const s = page.locator("#why"), slow = { timeout: 30_000 };
  await s.getByRole("button", { name: "Guess again" }).click();
  await expect(s.locator(".cc.is-run")).toHaveCount(2);
  await expect(s.getByText("Found it!")).toBeVisible(slow);
  await expect(s.getByText("About 9 hours")).toBeVisible();
  await expect(s.getByText("Billions of years")).toBeVisible();
  await expect(s.locator(".dev").first()).toHaveClass(/found/);
  await expect(s.locator(".dev").nth(1)).not.toHaveClass(/found/);
});

test("vault: opens when the 72 hours are over, closes when dragged back, stays locked after a cancel", async ({ page }) => {
  await page.goto("/#wait");
  const s = page.locator("#wait"), slider = s.getByRole("slider"), cancel = s.getByRole("button", { name: "Cancel with sheet and words" }), again = s.getByRole("button", { name: "Start over" });
  await expect(s).toHaveAttribute("data-vault", "shut");
  await slider.fill("72");
  await expect(s).toHaveAttribute("data-vault", "open");
  await expect(s.locator(".vault")).toHaveClass(/open/);
  await expect(s.getByText("0h", { exact: true })).toBeVisible();
  await expect(cancel).toHaveCount(0); // too late: the contract settles the move first
  await slider.fill("40");
  await expect(s).toHaveAttribute("data-vault", "shut");
  await cancel.click();
  await expect(s).toHaveAttribute("data-vault", "locked");
  await expect(s.locator(".vault")).not.toHaveClass(/open/);
  await expect(slider).toBeDisabled();
  await again.click();
  await expect(s).toHaveAttribute("data-vault", "shut");
  await expect(s.getByText("72h", { exact: true })).toBeVisible();
});

test("vault without motion: the open picture shows at 0h", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#wait");
  const [shut, open] = [page.locator("#wait .vault img").nth(0), page.locator("#wait .vault img").nth(1)];
  await expect(shut).toHaveCSS("opacity", "1"); await expect(open).toHaveCSS("opacity", "0");
  await page.locator("#wait").getByRole("slider").fill("72");
  await expect(shut).toHaveCSS("opacity", "0"); await expect(open).toHaveCSS("opacity", "1");
});

test("on a desktop every section fits one screen, below the navbar", async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width !== 1440);
  // 1520 x 729 is a 1920 x 1080 laptop at 125% with the browser bars open
  for (const [width, height] of [[1520, 729], [1366, 650], [1440, 900], [1920, 945]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const bad = await page.locator("main > header, main > section, main > footer").evaluateAll((all, vh) => all.flatMap((s) => {
      const r = s.getBoundingClientRect(), out: string[] = [], name = s.id || s.tagName;
      if (Math.abs(r.height - vh) > 1) out.push(`${name} is ${Math.round(r.height)} high`);
      for (const e of s.querySelectorAll("h1, h2, h3, p, button, input, summary, .cc, .pn, .lm, .turn, .show, .pane, .base, .cs li, .vault")) {
        const c = e.getBoundingClientRect(); if (!c.height || e.closest(".sr, .lens")) continue;
        const rim = e.matches(".vault") ? c.height * .045 : 0; // around the door the picture is only a glow
        if (c.top + rim < r.top + 76 || c.bottom - rim > r.top + vh) out.push(`${name}: ${e.className || e.tagName} at ${Math.round(c.top - r.top)} to ${Math.round(c.bottom - r.top)}`);
      }
      return out;
    }), height);
    expect(bad, `${width} x ${height}`).toEqual([]);
  }
});

test("blockchain section: the story ends readable, and no guess is confirmed", async ({ page }) => {
  await page.goto("/#chain");
  const s = page.locator("#chain");
  await expect(s.getByText("I can't read any of this.")).toBeVisible({ timeout: 15000 });
  await expect(s.locator(".lockd .pg > .body code")).toHaveCount(2);
  for (const g of ["$0", "$250,000"]) { await s.getByRole("button", { name: g, exact: true }).click(); await expect(s.getByText(`${g}? I can't tell.`)).toBeVisible(); await expect(s.locator("[aria-live]")).toContainText("Maybe"); }
});

test("stolen phone or paper: both secrets work at once, the paper alone waits, and the bad ending is shown", async ({ page }) => {
  await page.goto("/#lost");
  const s = page.locator("#lost"), slow = { timeout: 30_000 };
  await expect(s.getByText("Old phone cut off")).toBeVisible(slow);
  await expect(s.getByText("Stopped by Leo")).toBeVisible(slow);
  await expect(s.locator(".days .on, .days .last")).toHaveCount(3);
  await s.getByRole("button", { name: "Nobody looks" }).click();
  await expect(s.getByText("He takes over")).toBeVisible(slow);
  await expect(s.locator(".cc").nth(1)).toHaveClass(/open/, slow);
  await s.getByRole("button", { name: "Words forgotten" }).click();
  await expect(s.getByText("Finished by Leo")).toBeVisible(slow);
  await expect(s.locator(".cc").nth(1)).not.toHaveClass(/open/);
});

test("side by side, the stolen phone and the stolen paper play at the same time", async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width < 1024); // stacked cards start one by one, when they are on screen
  await page.goto("/", { waitUntil: "load" });
  const cards = page.locator("#lost .cc");
  await page.locator("#lost").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector("#lost .two")!.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(page.locator("#lost .cc.is-run")).toHaveCount(2, { timeout: 30_000 }); // both at once
  await expect(cards.nth(0).getByText("Old phone cut off")).toBeVisible({ timeout: 30_000 });
  await expect(cards.nth(1).getByText("Stopped by Leo")).toBeVisible({ timeout: 1500 }); // and they end together
});

test("a press before a story has started is not overruled by that story", async ({ page }) => {
  await page.goto("/");
  await page.locator("#lost").getByRole("button", { name: "Nobody looks" }).dispatchEvent("click"); // no scrolling first
  await expect(page.locator("#lost .cc").nth(1)).toHaveClass(/open/, { timeout: 30_000 });
  await page.locator("#chain").getByRole("button", { name: "$0", exact: true }).dispatchEvent("click");
  await page.waitForTimeout(6000);
  await expect(page.locator("#chain").getByText("$0? I can't tell.")).toBeVisible();
});

test("every part has a reason: all six are readable at once, and a press stops the slideshow", async ({ page }) => {
  await page.goto("/#reasons");
  const s = page.locator("#reasons"), rows = s.locator("ol button");
  await expect(rows).toHaveCount(6);
  for (let i = 0; i < 6; i++) await expect(rows.nth(i)).toBeVisible();
  await rows.nth(4).click();
  await expect(s.getByText("Nothing to find on the phone.")).toBeVisible();
  await page.waitForTimeout(6000);
  await expect(rows.nth(4)).toHaveAttribute("aria-pressed", "true");
});

test("phones and tablets, upright and on their side: nothing is cut off and every button is easy to tap", async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width !== 1440); // sets its own sizes, so one run is enough
  await page.emulateMedia({ reducedMotion: "reduce" }); // every card shows its end at once
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [667, 375], [844, 390], [768, 1024], [820, 1180], [1024, 1366]]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/limits", "/privacy"]) {
      await page.goto(path);
      const bad = await page.evaluate(() => {
        const w = document.documentElement.clientWidth, out: string[] = [];
        if (document.documentElement.scrollWidth > w) out.push(`page is ${document.documentElement.scrollWidth} wide`);
        for (const e of document.querySelectorAll<HTMLElement>("main h1, main h2, main h3, main p, main b, main button, main summary, main input, .go, .bar a, footer a, .cc, .show, .pn, .lm")) {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest(".sr, .lens, .word")) continue;
          const name = `${e.tagName} "${e.textContent?.trim().slice(0, 24)}"`;
          if (r.right > w + 1 || r.left < -1) out.push(`${name} runs off the screen`);
          if (w <= 900 && e.matches("button:not(.redo), summary, .go, .bar a, footer nav a") && r.height < 40) out.push(`${name} is ${Math.round(r.height)} high`);
        }
        for (const x of document.querySelectorAll<HTMLElement>(".dev, .pane")) if (x.scrollHeight > x.clientHeight + 1) out.push(`${x.className} is too full`);
        return out;
      });
      expect(bad, `${path} at ${width} x ${height}`).toEqual([]);
    }
  }
});

test("stolen phone: he goes through every step, and the scene can be played again", async ({ page }) => {
  await page.goto("/#lost");
  const card = page.locator("#lost .cc").first(), slow = { timeout: 30_000 };
  await expect(card.getByText("It locked me out.")).toBeVisible(slow);
  await card.getByRole("button", { name: "Play the stolen phone again" }).click();
  for (const say of ["I got his phone!", "Now, open up…", "Come on, come on!", "Hey!", "It locked me out."]) await expect(card.getByText(say)).toBeVisible(slow);
  await expect(card.locator(".sum .on")).toHaveCount(3);
});
