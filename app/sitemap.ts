import type { MetadataRoute } from "next";

const siteUrl = "https://lendloop-shelf.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/marketplace`, changeFrequency: "hourly", priority: 0.9 },
  ];
}
