import { createClient } from "@/lib/supabase/server";

import type { PostFlair } from "@/lib/community";

/** One row of the home-page activity feed. */
export type ActivityItem = {
  kind: "review" | "post";
  id: string;
  title: string;
  /** College slug and display name for the meta line. */
  collegeSlug: string;
  collegeName: string;
  createdAt: string;
  /** Posts: vote score. Reviews: overall rating (1–5). */
  score: number;
  flair?: string;
};

type RecentReview = {
  id: string;
  title: string;
  created_at: string;
  academics: number;
  faculty: number;
  placements: number;
  campus_hostel: number;
  campus_life: number;
  value_for_money: number;
  college: { slug: string; name: string } | null;
};

type RecentPost = {
  id: string;
  title: string;
  created_at: string;
  score: number;
  flair: string;
  college: { slug: string; name: string } | null;
};

/**
 * The newest visible reviews and community posts across all colleges,
 * newest first — the home page feed and the sitewide listing pages
 * (/reviews, /questions, /community). Anon-readable by RLS; the explicit
 * status filters keep it correct even for service callers.
 */
export async function listLatestActivity(
  limit = 8,
  opts: { kind?: ActivityItem["kind"]; flair?: PostFlair } = {},
): Promise<ActivityItem[]> {
  const supabase = await createClient();
  const wantReviews = opts.kind === undefined || opts.kind === "review";
  const wantPosts = opts.kind === undefined || opts.kind === "post";

  const reviewsQuery = wantReviews
    ? supabase
        .from("reviews")
        .select(
          "id, title, created_at, academics, faculty, placements, campus_hostel, campus_life, value_for_money, status, college:colleges(slug, name)",
        )
        .eq("status", "visible")
        .order("created_at", { ascending: false })
        .limit(limit)
    : null;

  let postsQuery = wantPosts
    ? supabase
        .from("posts")
        .select(
          "id, title, created_at, score, flair, status, college:colleges(slug, name)",
        )
        .eq("status", "visible")
        .order("created_at", { ascending: false })
        .limit(limit)
    : null;
  if (postsQuery && opts.flair) postsQuery = postsQuery.eq("flair", opts.flair);

  const [reviewsRes, postsRes] = await Promise.all([reviewsQuery, postsQuery]);
  if (reviewsRes?.error) throw reviewsRes.error;
  if (postsRes?.error) throw postsRes.error;

  const items: ActivityItem[] = [];
  for (const r of (reviewsRes?.data ?? []) as unknown as RecentReview[]) {
    if (!r.college) continue;
    const overall =
      (r.academics +
        r.faculty +
        r.placements +
        r.campus_hostel +
        r.campus_life +
        r.value_for_money) /
      6;
    items.push({
      kind: "review",
      id: r.id,
      title: r.title,
      collegeSlug: r.college.slug,
      collegeName: r.college.name,
      createdAt: r.created_at,
      score: overall,
    });
  }
  for (const p of (postsRes?.data ?? []) as unknown as RecentPost[]) {
    if (!p.college) continue;
    items.push({
      kind: "post",
      id: p.id,
      title: p.title,
      collegeSlug: p.college.slug,
      collegeName: p.college.name,
      createdAt: p.created_at,
      score: p.score,
      flair: p.flair,
    });
  }
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return items.slice(0, limit);
}
