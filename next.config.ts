import type { NextConfig } from "next";

// Report-only CSP: the policy we intend to enforce, reporting violations to
// /api/csp-report so it can be tuned against real Clerk/Convex traffic first.
// 'unsafe-inline' in script-src is currently required by the Next.js App
// Router streaming payload; removing it needs nonce-based script tags, which
// is why this ships report-only instead of breaking sign-in on day one.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.clerk.com",
  "font-src 'self'",
  "connect-src 'self' https://*.convex.cloud wss://*.convex.cloud https://*.clerk.accounts.dev",
  "frame-src https://*.clerk.accounts.dev https://accounts.google.com",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "report-uri /api/csp-report",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Put the (small) critical CSS in the HTML: one less round trip before
    // first paint, which is what dominates on a high-latency link.
    inlineCss: true,
  },
  images: {
    // Optimized images never change for a given URL; let browsers and the CDN
    // keep them for a year instead of revalidating on every visit.
    minimumCacheTTL: 31_536_000,
    // Cap the generated widths: the defaults go up to 3840px, which offers
    // multi-hundred-KB variants no LendLoop layout can ever use.
    deviceSizes: [640, 750, 828, 1080, 1200, 1600, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 180, 256, 384, 420],
    qualities: [60, 75],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Unhashed files in /public default to max-age=0 + revalidate, which
        // costs a full round trip per image on every repeat visit.
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
