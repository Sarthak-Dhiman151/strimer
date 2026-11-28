import type { MetadataRoute } from "next";

import { SITE_URL } from "@/app/sitemap";

export default function robots(): MetadataRoute.Robots {
  const base = SITE_URL.replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/login",
        "/verify",
        "/review",
        "/notifications",
        "/reports",
        "/u/",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
