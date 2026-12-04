"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

const REASONS = ["spam", "harassment", "misinformation", "other"] as const;
const TARGETS = [
  "post",
  "comment",
  "review",
  "placement_report",
  "user",
] as const;

/**
 * File a report on a post/comment/review. Any signed-in member; RLS scopes
 * reporter_id and forces status='open'. No-JS friendly: always ends in a
 * redirect back to the page the form was rendered on.
 */
export async function createReport(formData: FormData): Promise<void> {
  const back = String(formData.get("back") ?? "/");
  // Same-origin relative paths only: reject absolute URLs AND protocol-relative
  // "//host" forms (both would bounce the member off-site after the report).
  if (!back.startsWith("/") || back.startsWith("//")) redirect("/");

  const targetType = String(formData.get("targetType") ?? "");
  const targetId = String(formData.get("targetId") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const details = String(formData.get("details") ?? "")
    .trim()
    .slice(0, 500);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const valid =
    (TARGETS as readonly string[]).includes(targetType) &&
    (REASONS as readonly string[]).includes(reason) &&
    /^[0-9a-f-]{36}$/i.test(targetId);
  if (!valid) redirect(`${back}`);

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: targetType as (typeof TARGETS)[number],
    target_id: targetId,
    reason,
    details: details || null,
  });
  if (error) {
    const marker = error.message === "rate_limit:report" ? "rate-limit" : "1";
    redirect(`${back}${back.includes("?") ? "&" : "?"}report_error=${marker}`);
  }

  redirect(`${back}${back.includes("?") ? "&" : "?"}reported=1`);
}
