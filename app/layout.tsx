import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/app-providers";
import { MotionRoot } from "@/components/motion";
import { WebVitals } from "@/components/web-vitals";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted so first paint never waits on two third-party hosts
// (api.fontshare.com + cdn.fontshare.com), each a full DNS/TLS round trip.
const generalSans = localFont({
  src: [
    { path: "./fonts/GeneralSans-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/GeneralSans-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/GeneralSans-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-general-sans",
  display: "swap",
  // Fonts are small but the first paint should win the bandwidth race.
  preload: false,
  fallback: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
});

const siteUrl = "https://lendloop-shelf.vercel.app";
const title = "LendLoop — Borrow what you need, lend what you don't";
const description =
  "A neighborhood shelf of good tools. Borrow what you need from people nearby, and lend what you don't — no store, no markup.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "LendLoop",
    title,
    description,
    images: [
      {
        url: "/images/hero-workshop.webp",
        width: 2000,
        height: 1125,
        alt: "A sunlit workshop with hand tools laid out on a wooden bench.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/images/hero-workshop.webp"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0a",
  width: "device-width",
  initialScale: 1,
};

// Warm the backend connection while the JS bundle downloads.
const convexOrigin = process.env.NEXT_PUBLIC_CONVEX_URL?.startsWith("https://")
  ? new URL(process.env.NEXT_PUBLIC_CONVEX_URL).origin
  : null;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={generalSans.variable}>
      <head>
        {convexOrigin && (
          <>
            <link rel="preconnect" href={convexOrigin} />
            <link rel="dns-prefetch" href={convexOrigin} />
          </>
        )}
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
        <WebVitals />
      </body>
    </html>
  );
}
