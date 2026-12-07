import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/app-providers";
import { MotionRoot } from "@/components/motion";
import "./globals.css";

export const metadata: Metadata = {
  title: "LendLoop — Borrow what you need, lend what you don't",
  description:
    "A neighborhood shelf of good tools. Borrow what you need from people nearby, and lend what you don't — no store, no markup.",
};

export const viewport: Viewport = {
  themeColor: "#0b0b0a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          rel="preconnect"
          href="https://cdn.fontshare.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap"
        />
        <script
          // Add the motion flag before first paint so reveal elements never
          // flash visible and then animate in.
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('js-motion')",
          }}
        />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
        <MotionRoot />
      </body>
    </html>
  );
}
