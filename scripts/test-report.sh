#!/bin/sh
# Runs the contract tests and the key tests and writes docs/TEST-REPORT.md with the real output.
set -u
OUT=docs/TEST-REPORT.md
T1=$(npx hardhat test test/Hesokuri.ts test/Recovery.contract.ts 2>&1); C1=$?
T2=$(npx hardhat test test/Trace.local.ts 2>&1); C2=$?
T3=$(node --test --experimental-strip-types test/keys.test.ts test/recovery.test.ts 2>&1); C3=$?
# Browser checks need a browser. NO_BROWSER=1 skips them and says so in the report. They also need the site running (npm run build && npm start, or BASE_URL)
if [ -n "${NO_BROWSER:-}" ]; then T4="Not run for this version. The specs are in e2e/. Run them with: npm run e2e"; C4="not run"
else T4=$(npx playwright test e2e/site.spec.ts e2e/words-leak.spec.ts 2>&1); C4=$?; fi
{
  echo "# Test report"
  echo
  echo "Generated $(date -u +%Y-%m-%dT%H:%MZ) with \`sh scripts/test-report.sh\`. Output is copied as it came, failures included."
  echo
  echo "| Suite | Exit code |"
  echo "|---|---|"
  echo "| Contract rules (Hardhat + Zama simulator) | $C1 |"
  echo "| Trace, local simulation | $C2 |"
  echo "| Keys: PIN, two passwords, recovery sheet (Node) | $C3 |"
  echo "| Browser: site and word leak checks at 1440, 1024, 768, 390 px (Playwright) | $C4 |"
  echo
  echo "## Contract rules"; echo; echo '```'; echo "$T1" | grep -v "^\s*at "; echo '```'
  echo; echo "## Trace, local simulation"; echo; echo '```'; echo "$T2" | grep -v "^\s*at "; echo '```'
  echo; echo "## Keys"; echo; echo '```'; echo "$T3" | grep -v "^\s*at "; echo '```'
  echo; echo "## Browser checks"; echo; echo '```'; echo "$T4" | grep -v "^\s*at \|EHPA\|trace-warnings"; echo '```'
  if [ -f docs/evidence/wallet-e2e.json ]; then
    echo; echo "## Wallet on BNB testnet (Playwright, real transactions, an earlier version of the wallet and contract)"; echo
    echo "Run with \`TESTNET_E2E=1 npx playwright test e2e/wallet-testnet.spec.ts --project=w1440\`. Last run:"; echo; echo '```json'; cat docs/evidence/wallet-e2e.json; echo '```'
  fi
} > $OUT
echo "contract=$C1 trace=$C2 keys=$C3 browser=$C4"
