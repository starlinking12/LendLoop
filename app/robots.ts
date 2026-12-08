import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/dashboard", "/incoming", "/list-tool", "/my-tools", "/profile", "/requests"],
    },
    sitemap: "https://lendloop-shelf.vercel.app/sitemap.xml",
  };
}
