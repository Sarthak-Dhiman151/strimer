"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { verifyTurnstileToken } from "@/lib/turnstile";
import { validatePlacementReportInput } from "@/lib/placement-validation";
import { restrictedAccountCopy, viewerIsBanned } from "@/lib/moderation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string };

/**
 * Submit a self-reported placement figure. RLS enforces ownership + an
 * approved verification for the college; we give friendly errors first.
 */
export async function submitPlacementReport(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const collegeId = String(formData.get("collegeId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!collegeId || !slug) return { error: "Missing college context." };

  const validated = validatePlacementReportInput(formData);
  if (!validated.ok) return { error: validated.error };

  // Turnstile is enforced only when the server secret is configured.
  const turnstile = await verifyTurnstileToken(
    formData.get("turnstileToken") as string | null,
  );
  if (!turnstile.ok) {
    return { error: "Complete the bot check, then try again." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { error } = await supabase.from("placement_reports").insert({
      college_id: collegeId,
      user_id: user.id,
      branch: validated.value.branch,
      year: validated.value.year,
      median_lpa: validated.value.median_lpa,
      offers_count: validated.value.offers_count,
    });
    if (error) {
      if (error.message === "rate_limit:placement_report") {
        return {
          error:
            "You've submitted several placement reports today. Try again tomorrow.",
        };
      }
      if (error.code === "42501") {
        if (await viewerIsBanned()) {
          return { error: restrictedAccountCopy() };
        }
        return {
          error:
            "Only verified students and alumni can add placement reports. Verify your college email first.",
        };
      }
      return { error: "Could not save the report. Please try again." };
    }
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Could not save the report. Please try again." };
  }

  revalidatePath(`/c/${slug}/placements`);
  return {};
}
