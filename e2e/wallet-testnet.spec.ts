import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { createWalletClient, createPublicClient, http, parseEther, type Hex } from "viem";
import { mnemonicToAccount, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

// Real wallet flow on BNB testnet (HesokuriDemo, 2-minute wait). Run with TESTNET_E2E=1.
// The test funds the new phone and recovery keys with a little tBNB from the deployer key
// in .env.local (read here, never printed). Every transaction is recorded in docs/evidence.
test.skip(!process.env.TESTNET_E2E, "set TESTNET_E2E=1 to run on BNB testnet");
test.setTimeout(20 * 60_000);

const env = Object.fromEntries((process.env.TESTNET_E2E ? fs.readFileSync(".env.local", "utf8") : "").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const pc = createPublicClient({ chain: bscTestnet, transport: http("https://bsc-testnet-dataseed.bnbchain.org") });
const deployer = createWalletClient({ account: env.DEPLOYER_PRIVATE_KEY ? privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY as Hex) : undefined!, chain: bscTestnet, transport: http("https://bsc-testnet-dataseed.bnbchain.org") });
async function fund(to: string, amount = "0.004") {
  const gp = await pc.getGasPrice(); const gasPrice = (gp > 100_000_000n ? gp : 100_000_000n) * 12n / 10n;
  await pc.waitForTransactionReceipt({ hash: await deployer.sendTransaction({ to: to as Hex, value: parseEther(amount), gasPrice }) });
}
const txs: { step: string; tx: string }[] = [];
async function done(page: Page, step: string, timeout = 240_000) {
  const ok = page.locator(".status.ok").first();
  await expect(ok).toContainText("done", { timeout });
  const href = await ok.locator("a").getAttribute("href");
  txs.push({ step, tx: href ?? "" });
}
const bal = (page: Page) => page.locator(".bal");

const list = async (page: Page) => (await page.locator(".words span").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim()).join(" ");
const pin = async (page: Page, code: string) => { await page.getByLabel("6-digit PIN").fill(code); await page.getByRole("button", { name: "Open" }).click(); };
const password = async (page: Page, words: string) => { await page.getByRole("button", { name: "Use 5 words" }).click(); await page.getByLabel("5 words", { exact: true }).fill(words); await page.getByRole("button", { name: "Open" }).click(); };
const refresh = async (page: Page, step: string) => { await page.getByRole("button", { name: "Refresh" }).click(); await done(page, step); };

test("create, add money, send, two sets of words, move after 2 min, cancel, recover", async ({ page }) => {
  page.on("console", (m) => { if (m.type() === "error") console.log("browser:", m.text().slice(0, 200)); });
  await page.goto("/app");
  await page.getByRole("button", { name: "Create wallet" }).click();
  await page.getByLabel("6-digit PIN").fill("135790");
  await page.getByRole("button", { name: "Next" }).click();
  const everyday = await list(page);
  await page.getByRole("button", { name: "I have them" }).click();
  const secret = await list(page);
  await page.getByRole("button", { name: "I wrote them down" }).click();
  await page.getByRole("button", { name: "Skip this" }).click();
  await page.getByRole("button", { name: /Demo/ }).click();
  await page.getByRole("button", { name: "Next" }).click();
  const sheet = (await page.locator(".sheet li").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim()).join(" ");
  const recoveryAddress = mnemonicToAccount(sheet).address;
  await page.getByRole("button", { name: "I saved it" }).click();
  await page.getByRole("button", { name: "Skip this" }).click();
  await page.getByRole("button", { name: "Skip this" }).click(); // the three questions
  await expect(bal(page)).toHaveText("$0", { timeout: 120_000 }); // inside without a fee and without a transaction

  await page.getByRole("button", { name: "Add money" }).click();
  await page.getByLabel("Amount of test money").fill("500");
  await page.getByRole("button", { name: "Add money" }).click();
  await expect(page.getByText("Waiting for more to arrive")).toBeVisible();
  await fund((await page.locator("code.addr").innerText()).trim(), "0.01");
  await page.getByRole("button", { name: "Continue" }).click({ timeout: 60_000 });
  await done(page, "deposit 500");
  // every new wallet first puts in $300 to spend and $5,000 in savings
  await expect(bal(page)).toHaveText("$800", { timeout: 120_000 });

  // Send 50 to the recovery address (any address works)
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByLabel("To address").fill(recoveryAddress);
  await page.getByLabel("Amount (test USD)").fill("50");
  await page.getByRole("button", { name: "Review" }).click();
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".toast")).toContainText("Sent $50.", { timeout: 240_000 });
  await expect(bal(page)).toHaveText("$750", { timeout: 120_000 });

  // The robber: a wrong PIN, the PIN, then "use 5 words". The everyday words show the same balance.
  await page.getByRole("button", { name: "Lock" }).click();
  await pin(page, "000000");
  await expect(page.locator(".err[role=alert]")).toHaveText("Wrong code");
  await pin(page, "135790");
  await expect(bal(page)).toHaveText("$750", { timeout: 120_000 });
  await page.getByRole("button", { name: "Lock" }).click();
  await password(page, everyday);
  await expect(bal(page)).toHaveText("$750", { timeout: 120_000 });
  expect(await page.locator(".wl").innerText()).not.toMatch(/saving|secret|everyday|hour/i);
  const same = async () => (await page.locator(".wl").innerHTML()).replace(/\$[\d,.]+/g, "$X");
  const home = await same();
  await page.getByRole("button", { name: "Lock" }).click();

  // Alone: the secret words, in the same box, open the same page with another amount
  const sendOwn = async (amount: string) => {
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByLabel("To address").fill(recoveryAddress);
    await page.getByLabel("Amount (test USD)").fill(amount);
    await page.getByRole("button", { name: "Review" }).click();
    await expect(page.locator(".err[role=alert]")).toContainText("can only go to your own address");
    await page.getByRole("button", { name: "Use my address" }).click();
    await page.getByRole("button", { name: "Review" }).click();
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.locator(".toast")).toContainText(`$${amount} is on its way.`, { timeout: 240_000 });
  };
  await password(page, secret);
  await expect(bal(page)).toHaveText("$5,000", { timeout: 120_000 });
  expect(await same()).toBe(home);
  await page.getByRole("button", { name: "Add money" }).click();
  await page.getByLabel("Amount of test money").fill("2000");
  await page.getByRole("button", { name: "Add money" }).click();
  await done(page, "add 2000");
  await expect(bal(page)).toHaveText("$7,000", { timeout: 120_000 });
  await sendOwn("300");
  await page.waitForTimeout(130_000);
  // Every action writes a slot and at most four ready ones settle per action, oldest first.
  for (let i = 1; i <= 3; i++) await refresh(page, `refresh ${i} after 2 min`);
  await expect(bal(page)).toHaveText("$6,700", { timeout: 120_000 });

  // Send 500, then cancel; after 2 minutes nothing moves
  await sendOwn("500");
  await page.locator(".toast").getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".toast")).toContainText("Canceled.", { timeout: 240_000 });
  await page.waitForTimeout(130_000);
  for (let i = 1; i <= 3; i++) await refresh(page, `refresh ${i} after cancel`);
  await expect(bal(page)).toHaveText("$6,700", { timeout: 120_000 });

  // Everyday money goes in at once, from the own address
  await page.getByRole("button", { name: "Add money" }).click();
  await page.getByRole("button", { name: "Your address" }).click();
  await page.getByLabel("Amount of test money").fill("100");
  await page.getByRole("button", { name: "Add money" }).click();
  await done(page, "put 100 in");
  await expect(bal(page)).toHaveText("$6,800", { timeout: 120_000 });
  await page.getByRole("button", { name: "Lock" }).click();
  await pin(page, "135790");
  await expect(bal(page)).toHaveText("$950", { timeout: 120_000 });
  await page.getByRole("button", { name: "Activity" }).click();
  expect(await page.locator(".pane").innerText()).not.toMatch(/On the way|2,000|6,800/);

  // Recovery sheet: new phone keys, new PIN, two new sets of words
  await page.getByRole("button", { name: "Lock" }).click();
  await page.getByRole("button", { name: "Use your recovery sheet" }).click();
  await page.getByLabel("12 backup words").fill(sheet);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("5 secret words").fill(secret); // with them it happens at once
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("New 6-digit PIN").fill("246810");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "I have them" }).click();
  await page.getByRole("button", { name: "I wrote them down" }).click();
  await page.getByRole("button", { name: "Skip this" }).click();
  await page.getByRole("button", { name: "I saved it" }).click(); // a new sheet: the old one is worthless now
  await page.getByRole("button", { name: "Skip this" }).click();
  await fund(recoveryAddress, "0.004");
  await page.getByRole("button", { name: "Lock out old phone" }).click();
  await expect(page.locator(".status.ok")).toContainText("old phone is cut off", { timeout: 240_000 });
  txs.push({ step: "recover", tx: (await page.locator(".status.ok a").getAttribute("href")) ?? "" });
  await expect(bal(page)).toHaveText("$950", { timeout: 120_000 });

  // The old codes stop working
  await page.getByRole("button", { name: "Lock" }).click();
  await password(page, secret);
  await expect(page.locator(".err[role=alert]")).toHaveText("Wrong code");
  fs.mkdirSync("docs/evidence", { recursive: true });
  fs.writeFileSync("docs/evidence/wallet-e2e.json", JSON.stringify({ at: new Date().toISOString(), contract: "HesokuriDemo", txs }, null, 2));
});
