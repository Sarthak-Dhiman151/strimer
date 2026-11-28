import type { MetadataRoute } from "next";

import { listCollegeSlugs } from "@/lib/colleges";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Indexable routes only: the home page, the directory and every college
 * page. Auth-gated routes (review, verify, login, admin, notifications) are
 * intentionally excluded.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL.replace(/\/$/, "");

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/colleges`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  try {
    const slugs = await listCollegeSlugs();
    return [
      ...staticRoutes,
      ...slugs.map((slug) => ({
        url: `${base}/c/${slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ];
  } catch {
    // Without a configured database the directory is unknown — ship the
    // static routes so the sitemap endpoint still works.
    return staticRoutes;
  }
}
