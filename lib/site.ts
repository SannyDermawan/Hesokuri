import deploy from "../deployments/bscTestnet.json";
import { addrUrl } from "./zama/chain";
export const REPO = "https://github.com/SannyDermawan/Hesokuri";
export const LINKS = {
  repo: REPO,
  testReport: `${REPO}/blob/main/docs/TEST-REPORT.md`,
  traceReport: `${REPO}/blob/main/docs/TRACE-REPORT.md`,
  license: `${REPO}/blob/main/LICENSE`,
  hesokuri: addrUrl((deploy as any).Hesokuri.address),
  demo: addrUrl((deploy as any).HesokuriDemo.address),
};
