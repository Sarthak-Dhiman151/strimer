import fs from "node:fs";
import path from "node:path";

import { createClient } from "@/lib/supabase/server";

export type CollegeCardData = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  state: string | null;
  type: "government" | "private" | null;
  nirf_rank: number | null;
  fee_min: number | null;
  fee_max: number | null;
  rating_cache: number | null;
  review_count: number;
};

export type CollegeFilters = {
  state?: string;
  type?: "government" | "private";
  maxFee?: number;
  ratedOnly?: boolean;
  /** Free-text search: Postgres full-text on name/city/state, with an
   *  ilike-on-name fallback so partial words like "stephen" still match. */
  q?: string;
};

/** All colleges for the browse page. Public data — anonymous readable. */
export async function listColleges(
  filters: CollegeFilters = {},
): Promise<CollegeCardData[]> {
  const supabase = await createClient();
  let q = supabase
    .from("colleges")
    .select(
      "id, slug, name, city, state, type, nirf_rank, fee_min, fee_max, rating_cache, review_count",
    );
  if (filters.state) q = q.eq("state", filters.state);
  if (filters.type) q = q.eq("type", filters.type);
  if (filters.maxFee) q = q.lte("fee_max", filters.maxFee);
  if (filters.ratedOnly) q = q.not("rating_cache", "is", null);
  if (filters.q) {
    q = q.textSearch("search_vector", filters.q, { type: "websearch" });
  }

  const { data: ftsData, error } = await q.order("rating_cache", {
    ascending: false,
    nullsFirst: false,
  });
  if (error) throw error;
  let data = ftsData;

  // Full-text match misses partial words ("stephen" vs "Stephen's") — fall
  // back to a substring match on the name before declaring no results.
  if (filters.q && (data ?? []).length === 0) {
    let retry = supabase
      .from("colleges")
      .select(
        "id, slug, name, city, state, type, nirf_rank, fee_min, fee_max, rating_cache, review_count",
      )
      .ilike("name", `%${filters.q}%`);
    if (filters.state) retry = retry.eq("state", filters.state);
    if (filters.type) retry = retry.eq("type", filters.type);
    if (filters.maxFee) retry = retry.lte("fee_max", filters.maxFee);
    if (filters.ratedOnly) retry = retry.not("rating_cache", "is", null);
    const fallback = await retry.order("name");
    if (fallback.error) throw fallback.error;
    data = fallback.data;
  }

  return (data ?? []) as CollegeCardData[];
}

/** Distinct states present in the directory, for the filter dropdown. */
export async function listCollegeStates(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("colleges")
    .select("state")
    .order("state");
  if (error) throw error;
  const states = (data ?? [])
    .map((r) => r.state)
    .filter((s): s is string => Boolean(s));
  return [...new Set(states)];
}

/** Every college slug, for the sitemap. Public directory data. */
export async function listCollegeSlugs(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("colleges")
    .select("slug")
    .order("name");
  if (error) throw error;
  return (data ?? []).map((r) => r.slug);
}

export type CollegeDetail = CollegeCardData & {
  website: string | null;
  email_domains: string[];
  updated_at: string;
};

/** One college by slug, for the overview page. */
export async function getCollegeBySlug(
  slug: string,
): Promise<CollegeDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("colleges")
    .select(
      "id, slug, name, city, state, type, nirf_rank, fee_min, fee_max, rating_cache, review_count, website, email_domains, updated_at",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return (data as CollegeDetail | null) ?? null;
}

export type FollowState = { following: boolean; signedIn: boolean };
export type CollegeFact = {
  id: string;
  category: "about" | "fees" | "admission" | "placements" | "hostel";
  label: string;
  value: string;
  source_label: string;
  source_url: string | null;
  retrieved_at: string;
  display_order: number;
};

/** Curated directory facts for a college — public read, written service-side. */
export async function getCollegeFacts(
  collegeId: string,
): Promise<CollegeFact[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("college_facts")
    .select(
      "id, category, label, value, source_label, source_url, retrieved_at, display_order",
    )
    .eq("college_id", collegeId)
    .order("display_order");
  if (error) throw error;
  return (data ?? []) as CollegeFact[];
}

/** Whether the current viewer follows the college (for the Follow button). */
export async function getFollowState(collegeId: string): Promise<FollowState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { following: false, signedIn: false };
  const { count, error } = await supabase
    .from("follows")
    .select("college_id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("college_id", collegeId);
  if (error) throw error;
  return { following: (count ?? 0) > 0, signedIn: true };
}

export type TrendingCollege = CollegeCardData & { trend_score: number };

/**
 * Trending score from real activity signals: reviews count triple (they are
 * the product), community answers double, upvotes single. Computed over all
 * visible content — the demo/launch dataset is small, so the counts are read
 * directly and folded client-side instead of a maintenance-heavy SQL view.
 */
export function trendScore(
  reviews: number,
  comments: number,
  votes: number,
): number {
  return reviews * 3 + comments * 2 + votes;
}

/** Top colleges by activity (all public data, anon-readable). */
export async function listTrendingColleges(
  limit = 6,
): Promise<TrendingCollege[]> {
  const supabase = await createClient();

  const [collegesRes, reviewsRes, postsRes, commentsRes, votesRes] =
    await Promise.all([
      supabase
        .from("colleges")
        .select(
          "id, slug, name, city, state, type, nirf_rank, fee_min, fee_max, rating_cache, review_count",
        ),
      supabase.from("reviews").select("id, college_id").eq("status", "visible"),
      supabase.from("posts").select("id, college_id").eq("status", "visible"),
      supabase.from("comments").select("id, post_id").eq("status", "visible"),
      supabase.from("votes").select("target_type, target_id"),
    ]);
  if (collegesRes.error) throw collegesRes.error;
  if (reviewsRes.error) throw reviewsRes.error;
  if (postsRes.error) throw postsRes.error;
  if (commentsRes.error) throw commentsRes.error;
  if (votesRes.error) throw votesRes.error;

  const colleges = (collegesRes.data ?? []) as CollegeCardData[];

  const collegeByPost = new Map<string, string>();
  for (const p of (postsRes.data ?? []) as Array<{
    id: string;
    college_id: string;
  }>) {
    collegeByPost.set(p.id, p.college_id);
  }

  const commentCollege = new Map<string, string>();
  for (const c of (commentsRes.data ?? []) as Array<{
    id: string;
    post_id: string;
  }>) {
    commentCollege.set(c.id, collegeByPost.get(c.post_id) ?? "");
  }

  const reviewCollege = new Map<string, string>();
  for (const r of (reviewsRes.data ?? []) as Array<{
    id: string;
    college_id: string;
  }>) {
    reviewCollege.set(r.id, r.college_id);
  }

  const reviewsPer = new Map<string, number>();
  for (const r of (reviewsRes.data ?? []) as Array<{ college_id: string }>) {
    reviewsPer.set(r.college_id, (reviewsPer.get(r.college_id) ?? 0) + 1);
  }

  const commentsPer = new Map<string, number>();
  for (const c of (commentsRes.data ?? []) as Array<{
    id: string;
    post_id: string;
  }>) {
    const collegeId = collegeByPost.get(c.post_id);
    if (collegeId) {
      commentsPer.set(collegeId, (commentsPer.get(collegeId) ?? 0) + 1);
    }
  }

  const votesPer = new Map<string, number>();
  for (const v of (votesRes.data ?? []) as Array<{
    target_type: "post" | "comment" | "review";
    target_id: string;
    value: number;
  }>) {
    let collegeId: string | undefined;
    if (v.target_type === "post") {
      collegeId = collegeByPost.get(v.target_id);
    } else if (v.target_type === "comment") {
      // comment → its post → the college (post ids are also comment ids' owners)
      collegeId = commentCollege.get(v.target_id);
    } else {
      collegeId = reviewCollege.get(v.target_id);
    }
    if (collegeId)
      votesPer.set(collegeId, (votesPer.get(collegeId) ?? 0) + (v.value ?? 1));
  }

  return colleges
    .map((c) => ({
      ...c,
      trend_score: trendScore(
        reviewsPer.get(c.id) ?? 0,
        commentsPer.get(c.id) ?? 0,
        // Net votes (downvotes subtract), floored at zero so a
        // downvote-brigaded college cannot trend on negative votes.
        Math.max(0, votesPer.get(c.id) ?? 0),
      ),
    }))
    .sort(
      (a, b) => b.trend_score - a.trend_score || a.name.localeCompare(b.name),
    )
    .slice(0, limit)
    .filter((c) => c.trend_score > 0);
}

let collegeImageCache: Set<string> | null = null;

/** Slugs that have a campus photo in public/colleges (checked once per process). */
function collegeImageSet(): Set<string> {
  if (!collegeImageCache) {
    const dir = path.join(process.cwd(), "public", "colleges");
    collegeImageCache = new Set(
      fs.existsSync(dir)
        ? fs
            .readdirSync(dir)
            .filter((f) => f.endsWith(".jpg"))
            .map((f) => `/colleges/${f}`)
        : [],
    );
  }
  return collegeImageCache;
}

/**
 * Campus photo path for a college, or null when there is none (the card falls
 * back to a monogram tile). Images are part of the repo (public/colleges),
 * sources listed in docs/college-images.md.
 */
export function collegeImage(slug: string): string | null {
  return collegeImageSet().has(`/colleges/${slug}.jpg`)
    ? `/colleges/${slug}.jpg`
    : null;
}
