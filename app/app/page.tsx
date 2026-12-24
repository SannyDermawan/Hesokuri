import type { Viewport } from "next";
import "./wallet.css";
import Wallet from "./Wallet";
export const metadata = { title: "Hesokuri wallet (testnet)" };
// The wallet draws under the notch and leaves room for it, and the page gets shorter when the keyboard opens, so the button
// stays above the keys.
export const viewport: Viewport = { themeColor: "#080406", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };
export default function Page() {
  return <Wallet />;
}
