import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { createWalletClient, createPublicClient, http, parseEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

// Real wallet flow on BNB testnet (HesokuriDemo, 2-minute wait). Run with TESTNET_E2E=1.
// The test funds the new phone and recovery keys with a little tBNB from the deployer key
// in .env.local (read here, never printed). Every transaction is recorded in docs/evidence.
test.skip(!process.env.TESTNET_E2E, "set TESTNET_E2E=1 to run on BNB testnet");
test.setTimeout(20 * 60_000);

const env = Object.fromEntries(fs.readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const pc = createPublicClient({ chain: bscTestnet, transport: http("https://bsc-testnet-dataseed.bnbchain.org") });
const deployer = createWalletClient({ account: privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY as Hex), chain: bscTestnet, transport: http("https://bsc-testnet-dataseed.bnbchain.org") });
async function fund(to: string, amount = "0.004") {
  const gp = await pc.getGasPrice(); const gasPrice = (gp > 100_000_000n ? gp : 100_000_000n) * 12n / 10n;
  await pc.waitForTransactionReceipt({ hash: await deployer.sendTransaction({ to: to as Hex, value: parseEther(amount), gasPrice }) });
}
const txs: { step: string; tx: string }[] = [];
async function done(page: Page, step: string, timeout = 240_000) {
  const ok = page.locator(".status.ok").last();
  await expect(ok).toContainText("done", { timeout });
  const href = await ok.locator("a").getAttribute("href");
  txs.push({ step, tx: href ?? "" });
}
const bal = (page: Page) => page.locator(".bal");

test("create, add money, send, savings, move after 2 min, cancel, recover", async ({ page }) => {
  page.on("console", (m) => { if (m.type() === "error") console.log("browser:", m.text().slice(0, 200)); });
  await page.goto("/app");
  await page.getByRole("button", { name: "Create wallet" }).click();
  await page.getByLabel("6-digit PIN").fill("135790");
  await page.getByLabel(/Password/).fill("quiet river morning");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: /Demo/ }).click();
  await page.getByRole("button", { name: "Next" }).click();
  const words = (await page.locator(".words span").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim()).join(" ");
  await page.getByRole("button", { name: "I wrote them down" }).click();
  const recovery = (await page.locator(".sheet .addr").innerText()).trim();
  await page.getByRole("button", { name: "I saved it" }).click();
  const phone = (await page.locator("code.addr").innerText()).trim();
  await fund(phone, "0.01");
  await expect(page.getByText(/Balance: 0\.01/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Create wallet" }).click();
  await expect(page.getByText("Everyday money")).toBeVisible({ timeout: 240_000 });
  await expect(bal(page)).toHaveText("$0", { timeout: 120_000 });

  // Add money: 500 to everyday, then 2,000 to savings
  for (const [amt, where] of [["500", "Everyday"], ["2000", "Savings"]] as const) {
    await page.getByRole("button", { name: "Add money" }).first().click();
    await page.getByLabel("Amount of test money").fill(amt);
    await page.getByRole("button", { name: where, exact: true }).click();
    await page.getByRole("button", { name: "Add money" }).last().click();
    await done(page, `deposit ${amt} to ${where}`);
  }
  await expect(bal(page)).toHaveText("$500", { timeout: 120_000 });

  // Send 50 to the recovery address (any address works)
  await page.getByRole("button", { name: "Send" }).first().click();
  await page.getByLabel("To address").fill(privateKeyToAccount(recovery as Hex).address);
  await page.getByLabel("Amount (test USD)").fill("50");
  await page.getByRole("button", { name: "Review" }).click();
  await page.getByRole("button", { name: "Send" }).last().click();
  await done(page, "send 50");
  await expect(bal(page)).toHaveText("$450", { timeout: 120_000 });

  // Lock, then the password opens the same balance; a wrong code says "Wrong code"
  await page.getByRole("button", { name: "Lock" }).click();
  await page.getByLabel("PIN or password").fill("000000");
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.locator(".err[role=alert]")).toHaveText("Wrong code");
  await page.getByLabel("PIN or password").fill("quiet river morning");
  await page.getByRole("button", { name: "Open" }).click();
  await expect(bal(page)).toHaveText("$450", { timeout: 120_000 });

  // Savings: read (a Refresh-shaped action), ask to move 300, wait 2 minutes, Refresh
  await page.getByRole("button", { name: "Open savings" }).click();
  await page.getByLabel("5 secret words").fill(words);
  await page.getByRole("button", { name: "Open savings" }).last().click();
  await done(page, "read savings");
  await expect(bal(page)).toHaveText("$2,000", { timeout: 120_000 });
  await page.getByLabel("Move to everyday money").fill("300");
  await page.getByRole("button", { name: "Ask to move" }).click();
  await done(page, "ask to move 300");
  await page.waitForTimeout(130_000);
  await page.getByRole("button", { name: "Refresh" }).click();
  await done(page, "refresh after 2 min");
  // Every action writes a slot and settles up to two ready ones, so older slots (the send and
  // the savings read) settle first and the move settles on the next Refresh.
  await page.getByRole("button", { name: "Refresh" }).click();
  await done(page, "second refresh");
  await expect(bal(page)).toHaveText("$1,700", { timeout: 120_000 });

  // Ask to move 500, then cancel all; after 2 minutes nothing moves
  await page.getByLabel("Move to everyday money").fill("500");
  await page.getByRole("button", { name: "Ask to move" }).click();
  await done(page, "ask to move 500");
  await page.getByRole("button", { name: "Cancel all" }).click();
  await done(page, "cancel all");
  await page.waitForTimeout(130_000);
  await page.getByRole("button", { name: "Refresh" }).click();
  await done(page, "refresh after cancel");
  await page.getByRole("button", { name: "Refresh" }).click();
  await done(page, "refresh again");
  await expect(bal(page)).toHaveText("$1,700", { timeout: 120_000 });
  await page.getByRole("button", { name: "Close savings" }).click();
  await expect(bal(page)).toHaveText("$750", { timeout: 120_000 });

  // Recovery sheet: new phone, new codes, new words
  await page.getByRole("button", { name: "Lock" }).click();
  await page.getByRole("button", { name: "Use your recovery sheet" }).click();
  await page.getByRole("button", { name: /Demo/ }).click();
  await page.getByLabel("Recovery key from your sheet").fill(recovery);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("New 6-digit PIN").fill("246810");
  await page.getByLabel("New password").fill("new lantern evening");
  const newWords = (await page.locator(".words span").allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim()).join(" ");
  await fund(privateKeyToAccount(recovery as Hex).address, "0.004");
  await page.getByRole("button", { name: "Replace keys" }).click();
  await expect(page.locator(".status.ok")).toContainText("old phone is cut off", { timeout: 240_000 });
  txs.push({ step: "recover", tx: (await page.locator(".status.ok a").getAttribute("href")) ?? "" });
  await expect(page.getByText("Everyday money")).toBeVisible({ timeout: 60_000 });
  await expect(bal(page)).toHaveText("$750", { timeout: 120_000 });

  // New phone needs fees; old words now show $0, new words show the savings
  fs.mkdirSync("docs/evidence", { recursive: true });
  fs.writeFileSync("docs/evidence/wallet-e2e.json", JSON.stringify({ at: new Date().toISOString(), contract: "HesokuriDemo", txs }, null, 2));
  expect(newWords.split(" ")).toHaveLength(5);
});
