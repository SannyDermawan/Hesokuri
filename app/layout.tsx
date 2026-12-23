import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hesokuri: robbers see $300, your savings stay hidden",
  description: "A crypto wallet that hides your savings when someone forces you to open it. Testnet prototype.",
  // Hidden from search engines until the owner submits (PRD rule).
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#080406", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/mulish.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
