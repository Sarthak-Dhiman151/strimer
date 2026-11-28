import { createClient } from "@/lib/supabase/server";

export type PlacementReportRow = {
  id: string;
  branch: string;
  year: number;
  median_lpa: number;
  offers_count: number | null;
  created_at: string;
};

export type PlacementSummary = {
  count: number;
  medianLpa: number | null;
  latestYear: number | null;
};

/**
 * Self-reported placement figures for a college. Public read (RLS: visible
 * rows or your own); writes are verification-gated at the database.
 */
export async function listPlacementReports(
  collegeId: string,
): Promise<PlacementReportRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("placement_reports")
    .select("id, branch, year, median_lpa, offers_count, created_at")
    .eq("college_id", collegeId)
    .order("year", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as PlacementReportRow[];
}
