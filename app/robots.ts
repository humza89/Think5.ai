import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/candidate",
          "/dashboard",
          "/interview",
        ],
      },
    ],
    sitemap: "https://www.think5.ai/sitemap.xml",
  };
}
