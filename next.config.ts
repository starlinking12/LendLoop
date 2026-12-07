import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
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
