"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import {
  decideVerification,
  getViewerRole,
  isModerator,
  resolveReport,
  setMemberBan,
  type ResolveAction,
} from "@/lib/moderation";
import { createClient } from "@/lib/supabase/server";

async function currentModeratorId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const role = await getViewerRole();
  return isModerator(role) ? user.id : null;
}

function adminRedirect(q: string, error?: string): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (error) params.set("error", error);
  const s = params.toString();
  return s ? `/admin?${s}` : "/admin";
}

/** Hide / remove / dismiss the content behind a report. */
export async function resolveReportAction(formData: FormData): Promise<void> {
  const moderatorId = await currentModeratorId();
  if (!moderatorId) redirect("/");

  const reportId = String(formData.get("reportId") ?? "");
  const action = String(formData.get("action") ?? "") as ResolveAction;
  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 300) || null;
  if (!reportId || !["hide", "remove", "dismiss"].includes(action)) {
    redirect("/admin?error=bad-request");
  }

  const result = await resolveReport(moderatorId, reportId, action, note);
  if (!result.ok) redirect(`/admin?error=${result.error}`);
  for (const path of result.revalidate ?? []) revalidatePath(path);
  revalidatePath("/admin");
  redirect("/admin");
}

/** Approve or reject a pending verification. */
export async function decideVerificationAction(
  formData: FormData,
): Promise<void> {
  const moderatorId = await currentModeratorId();
  if (!moderatorId) redirect("/");

  const verificationId = String(formData.get("verificationId") ?? "");
  const approve = String(formData.get("decision") ?? "") === "approve";
  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 300) || null;
  if (!verificationId) redirect("/admin?error=bad-request");

  const result = await decideVerification(
    moderatorId,
    verificationId,
    approve,
    note,
  );
  if (!result.ok) redirect(`/admin?error=${result.error}`);
  for (const path of result.revalidate ?? []) revalidatePath(path);
  revalidatePath("/admin");
  redirect("/admin");
}

async function memberModerationAction(
  formData: FormData,
  ban: boolean,
): Promise<void> {
  const moderatorId = await currentModeratorId();
  if (!moderatorId) redirect("/");

  const userId = String(formData.get("userId") ?? "");
  const q = String(formData.get("q") ?? "").trim();
  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 300) || null;
  if (!userId) redirect(adminRedirect(q, "bad-request"));

  const result = await setMemberBan(moderatorId, userId, ban, note);
  if (!result.ok) redirect(adminRedirect(q, result.error ?? "ban-failed"));
  revalidatePath("/admin");
  redirect(adminRedirect(q));
}

/** Ban a member (users.status → 'removed'; RLS guard blocks their writes). */
export async function banMemberAction(formData: FormData): Promise<void> {
  await memberModerationAction(formData, true);
}

/** Lift a ban (users.status → 'visible'). */
export async function unbanMemberAction(formData: FormData): Promise<void> {
  await memberModerationAction(formData, false);
}
