import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Moderation writes bypass RLS on purpose (server-only service key, recorded
// in mod_actions). Authorization happens in the actions via the viewer's own
// users row (role moderator/admin); the service client must never be reached
// without that check.

export type ViewerRole = "member" | "moderator" | "admin" | null;

/** The signed-in viewer's role via their own users row (RLS-readable). */
export async function getViewerRole(): Promise<ViewerRole> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return (data?.role as ViewerRole | undefined) ?? null;
}

const RESTRICTED_COPY =
  "Your account is restricted — you can't create or edit content. " +
  "Contact the moderation team if you think this is a mistake.";

/**
 * True when the signed-in viewer's own users row is banned
 * (status = 'removed'). Used by server actions to turn the RLS denial from
 * migration 20261203090000 into a clear message.
 */
export async function viewerIsBanned(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from("users")
    .select("status")
    .eq("id", user.id)
    .maybeSingle();
  return data?.status === "removed";
}

/** Restricted-account copy shared by every write path. */
export function restrictedAccountCopy(): string {
  return RESTRICTED_COPY;
}

export function isModerator(role: ViewerRole): boolean {
  return role === "moderator" || role === "admin";
}

export type QueueReport = {
  id: string;
  target_type: "post" | "comment" | "review" | "placement_report" | "user";
  target_id: string;
  reason: string;
  details: string | null;
  created_at: string;
  reporter_handle: string | null;
  // content snippet + current status (null when unreadable/gone)
  content_title: string | null;
  content_excerpt: string | null;
  content_status: string | null;
  content_path: string | null;
  author_handle: string | null;
};

export type QueueVerification = {
  id: string;
  created_at: string;
  kind: string;
  method: string;
  user_handle: string | null;
  college_name: string | null;
  college_slug: string | null;
};

export type ModeratorQueue = {
  reports: QueueReport[];
  verifications: QueueVerification[];
};

const excerpt = (s: string | null | undefined, n = 160) =>
  s ? s.replace(/\s+/g, " ").trim().slice(0, n) : null;

/** Open reports + pending verifications, via the service key. */
export async function getModeratorQueue(): Promise<ModeratorQueue | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  const { data: reports, error: rErr } = await admin
    .from("reports")
    .select(
      "id, target_type, target_id, reason, details, created_at, reporter:users!reports_reporter_id_fkey(handle)",
    )
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(50);
  if (rErr) throw rErr;

  const out: QueueReport[] = [];
  for (const r of (reports ?? []) as unknown as Array<{
    id: string;
    target_type: QueueReport["target_type"];
    target_id: string;
    reason: string;
    details: string | null;
    created_at: string;
    reporter: { handle: string } | null;
  }>) {
    const item: QueueReport = {
      id: r.id,
      target_type: r.target_type,
      target_id: r.target_id,
      reason: r.reason,
      details: r.details,
      created_at: r.created_at,
      reporter_handle: r.reporter?.handle ?? null,
      content_title: null,
      content_excerpt: null,
      content_status: null,
      content_path: null,
      author_handle: null,
    };

    if (r.target_type === "post") {
      const { data } = await admin
        .from("posts")
        .select("title, body, status, author:users(handle)")
        .eq("id", r.target_id)
        .maybeSingle();
      if (data) {
        const row = data as unknown as {
          title: string;
          body: string;
          status: string;
          author: { handle: string } | null;
        };
        item.content_title = row.title;
        item.content_excerpt = excerpt(row.body);
        item.content_status = row.status;
        item.content_path = `/post/${r.target_id}`;
        item.author_handle = row.author?.handle ?? null;
      }
    } else if (r.target_type === "comment") {
      const { data } = await admin
        .from("comments")
        .select("body, status, post_id, author:users(handle)")
        .eq("id", r.target_id)
        .maybeSingle();
      if (data) {
        const row = data as unknown as {
          body: string;
          status: string;
          post_id: string;
          author: { handle: string } | null;
        };
        item.content_excerpt = excerpt(row.body);
        item.content_status = row.status;
        item.content_path = `/post/${row.post_id}`;
        item.author_handle = row.author?.handle ?? null;
      }
    } else if (r.target_type === "review") {
      const { data } = await admin
        .from("reviews")
        .select("title, pros, cons, status, college_id, author:users(handle)")
        .eq("id", r.target_id)
        .maybeSingle();
      if (data) {
        const row = data as unknown as {
          title: string;
          pros: string;
          cons: string;
          status: string;
          college_id: string;
          author: { handle: string } | null;
        };
        const { data: college } = await admin
          .from("colleges")
          .select("slug")
          .eq("id", row.college_id)
          .maybeSingle();
        item.content_title = row.title;
        item.content_excerpt = excerpt(
          row.pros && row.cons ? `${row.pros} — ${row.cons}` : row.pros,
        );
        item.content_status = row.status;
        item.content_path = college?.slug ? `/c/${college.slug}/reviews` : null;
        item.author_handle = row.author?.handle ?? null;
      }
    }
    // placement_report targets have no table yet (deferred step); user targets
    // are dismiss-only in the MVP queue — both render without a snippet.

    out.push(item);
  }

  const { data: verifications, error: vErr } = await admin
    .from("verifications")
    .select(
      "id, created_at, kind, method, user:users(handle), college:colleges(name, slug)",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(50);
  if (vErr) throw vErr;

  const pending: QueueVerification[] = (
    (verifications ?? []) as unknown as Array<{
      id: string;
      created_at: string;
      kind: string;
      method: string;
      user: { handle: string } | null;
      college: { name: string; slug: string } | null;
    }>
  ).map((v) => ({
    id: v.id,
    created_at: v.created_at,
    kind: v.kind,
    method: v.method,
    user_handle: v.user?.handle ?? null,
    college_name: v.college?.name ?? null,
    college_slug: v.college?.slug ?? null,
  }));

  return { reports: out, verifications: pending };
}

export type ResolveAction = "hide" | "remove" | "dismiss";
export type ResolveResult = {
  ok: boolean;
  error?: string;
  revalidate?: string[];
};

const REPORT_OUTCOME: Record<ResolveAction, "resolved" | "dismissed"> = {
  hide: "resolved",
  remove: "resolved",
  dismiss: "dismissed",
};
const MOD_ACTION: Record<ResolveAction, "hide" | "remove" | "dismiss_report"> =
  {
    hide: "hide",
    remove: "remove",
    dismiss: "dismiss_report",
  };

/**
 * Act on a report: hide/remove the reported content (never deleted) and close
 * the report, or dismiss it. Everything runs on the service key and lands one
 * mod_actions audit row. Hiding/removing also notifies the author via the
 * moderation trigger from migration 20261128120000.
 */
export async function resolveReport(
  moderatorId: string,
  reportId: string,
  action: ResolveAction,
  note: string | null,
): Promise<ResolveResult> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "moderation-unavailable" };

  const { data: report } = await admin
    .from("reports")
    .select("id, target_type, target_id")
    .eq("id", reportId)
    .maybeSingle();
  if (!report) return { ok: false, error: "report-gone" };

  const revalidate: string[] = [];
  const targetType = report.target_type as QueueReport["target_type"];
  const contentId = report.target_id as string;

  if (action !== "dismiss") {
    if (targetType === "post") {
      const { error } = await admin
        .from("posts")
        .update({ status: action === "hide" ? "hidden" : "removed" })
        .eq("id", contentId);
      if (error) return { ok: false, error: "update-failed" };
      revalidate.push(`/post/${contentId}`);
    } else if (targetType === "comment") {
      const { data } = await admin
        .from("comments")
        .update({ status: action === "hide" ? "hidden" : "removed" })
        .eq("id", contentId)
        .select("post_id")
        .maybeSingle();
      if (!data) return { ok: false, error: "update-failed" };
      const postId = (data as unknown as { post_id: string } | null)?.post_id;
      if (postId) revalidate.push(`/post/${postId}`);
    } else if (targetType === "review") {
      const { data } = await admin
        .from("reviews")
        .update({ status: action === "hide" ? "hidden" : "removed" })
        .eq("id", contentId)
        .select("college_id")
        .maybeSingle();
      if (!data) return { ok: false, error: "update-failed" };
      const collegeId = (data as unknown as { college_id: string } | null)
        ?.college_id;
      if (collegeId) {
        const { data: college } = await admin
          .from("colleges")
          .select("slug")
          .eq("id", collegeId)
          .maybeSingle();
        if (college?.slug) {
          revalidate.push(`/c/${college.slug}/reviews`, `/c/${college.slug}`);
        }
      }
    } else {
      // user / placement_report targets have no hideable content in the MVP
      return { ok: false, error: "dismiss-only" };
    }
  }

  const { error: closeErr } = await admin
    .from("reports")
    .update({
      status: REPORT_OUTCOME[action],
      resolved_by: moderatorId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reportId);
  if (closeErr) return { ok: false, error: "close-failed" };

  // audit: mod_actions has no policies — service key writes are the only path
  await admin.from("mod_actions").insert({
    moderator_id: moderatorId,
    action: MOD_ACTION[action],
    target_type: targetType,
    target_id: contentId,
    note: note
      ? `report ${reportId}${note ? ` — ${note}` : ""}`
      : `report ${reportId}`,
  });

  return { ok: true, revalidate };
}

/** Approve or reject a pending verification (service key + audit row). */
export async function decideVerification(
  moderatorId: string,
  verificationId: string,
  approve: boolean,
  note: string | null,
): Promise<ResolveResult> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "moderation-unavailable" };

  const { data: v } = await admin
    .from("verifications")
    .select("id, user_id, college_id, status")
    .eq("id", verificationId)
    .maybeSingle();
  if (!v || v.status !== "pending") {
    return { ok: false, error: "verification-gone" };
  }

  const { error } = await admin
    .from("verifications")
    .update({ status: approve ? "approved" : "rejected" })
    .eq("id", verificationId);
  if (error) return { ok: false, error: "update-failed" };

  await admin.from("mod_actions").insert({
    moderator_id: moderatorId,
    action: approve ? "approve_verification" : "reject_verification",
    // report_target_type has no 'verification' label; the affected user id is
    // the target and the verification id goes in the note
    target_type: "user",
    target_id: v.user_id,
    note: `verification ${verificationId}${note ? ` — ${note}` : ""}`,
  });

  const revalidate: string[] = ["/admin", "/verify"];
  const { data: college } = await admin
    .from("colleges")
    .select("slug")
    .eq("id", v.college_id)
    .maybeSingle();
  if (college?.slug) revalidate.push(`/c/${college.slug}`);
  return { ok: true, revalidate };
}

export type MemberRow = {
  id: string;
  handle: string;
  role: "member" | "moderator" | "admin";
  status: "visible" | "hidden" | "removed";
  created_at: string;
};

/** Handle search for the /admin members section, via the service key. */
export async function searchMembers(q: string): Promise<MemberRow[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("users")
    .select("id, handle, role, status, created_at")
    .ilike("handle", `%${q}%`)
    .order("handle", { ascending: true })
    .limit(20);
  if (error) throw error;
  return (data ?? []) as unknown as MemberRow[];
}

export type BanResult = { ok: boolean; error?: string };

/**
 * Ban (status → 'removed') or unban (status → 'visible') a member via the
 * service key, with a mod_actions audit row. Staff and the acting moderator
 * are protected; the resulting RLS guard (migration 20261203090000) blocks
 * the banned member's writes at the database layer.
 */
export async function setMemberBan(
  moderatorId: string,
  userId: string,
  ban: boolean,
  note: string | null,
): Promise<BanResult> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "moderation-unavailable" };

  const { data: target } = await admin
    .from("users")
    .select("id, handle, role, status")
    .eq("id", userId)
    .maybeSingle();
  if (!target) return { ok: false, error: "member-gone" };
  if ((target as { role?: string } | null)?.role !== "member") {
    return { ok: false, error: "staff-target" };
  }
  if (userId === moderatorId) return { ok: false, error: "self-target" };

  const next = ban ? "removed" : "visible";
  const current = (target as { status?: string } | null)?.status;
  if (current === next) return { ok: false, error: "no-op" };

  const { error } = await admin
    .from("users")
    .update({ status: next })
    .eq("id", userId);
  if (error) return { ok: false, error: "ban-failed" };

  const handle = (target as { handle?: string } | null)?.handle ?? "member";
  await admin.from("mod_actions").insert({
    moderator_id: moderatorId,
    action: ban ? "ban" : "unban",
    target_type: "user",
    target_id: userId,
    note: `${ban ? "ban" : "unban"} @${handle}${note ? ` — ${note}` : ""}`,
  });
  return { ok: true };
}
