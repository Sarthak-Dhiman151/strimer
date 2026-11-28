import { Suspense } from "react";

import { Award, BarChart3 } from "lucide-react";

import { CollegeTabs } from "@/components/college-tabs";
import { PlacementForm } from "@/app/c/[slug]/placements/placement-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCollegeBySlug } from "@/lib/colleges";
import { medianOfMedians } from "@/lib/placement-validation";
import {
  listPlacementReports,
  type PlacementReportRow,
} from "@/lib/placements";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string }> };

function lpa(value: number): string {
  return `₹${value.toFixed(2).replace(/\.00$/, "")} LPA`;
}

async function PlacementContent({ params }: Props) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw).toLowerCase();

  let college: Awaited<ReturnType<typeof getCollegeBySlug>> = null;
  let reports: PlacementReportRow[] = [];
  let verified = false;
  let signedIn = false;
  try {
    college = await getCollegeBySlug(slug);
    if (college) {
      reports = await listPlacementReports(college.id);
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      signedIn = Boolean(user);
      if (user) {
        const { data: v } = await supabase
          .from("verifications")
          .select("id")
          .eq("user_id", user.id)
          .eq("college_id", college.id)
          .eq("status", "approved")
          .limit(1);
        verified = (v ?? []).length > 0;
      }
    }
  } catch {
    college = college ?? null;
  }

  if (!college) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>College not found</CardTitle>
          <CardDescription>
            Check the link — the college may not be in the directory yet.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const median = medianOfMedians(reports.map((r) => r.median_lpa));
  const latestYear = reports.length > 0 ? reports[0].year : null;

  return (
    <div className="flex flex-col gap-5">
      <CollegeTabs slug={college.slug} active="placements" />

      <p className="text-sm text-muted-foreground">
        Placement figures are{" "}
        <strong>self-reported by verified students and alumni</strong>, not
        official data. Treat them as one data point among many.
      </p>

      {reports.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Reports</p>
            <p className="mt-0.5 text-lg font-semibold">{reports.length}</p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Median of medians</p>
            <p className="mt-0.5 text-lg font-semibold">
              {median === null ? "—" : lpa(median)}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground">Latest year</p>
            <p className="mt-0.5 text-lg font-semibold">{latestYear ?? "—"}</p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Self-reported figures</CardTitle>
          <CardDescription>
            One row per report. Offers counts are only what the reporter shared.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center">
              <BarChart3
                className="size-8 text-muted-foreground/50"
                aria-hidden
              />
              <p className="text-sm text-muted-foreground">
                No placement reports yet — be the first verified member to add
                one.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Branch</th>
                    <th className="py-2 pr-3 font-medium">Year</th>
                    <th className="py-2 pr-3 font-medium">Median package</th>
                    <th className="py-2 pr-3 font-medium">Offers</th>
                    <th className="py-2 font-medium">Reported</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r) => (
                    <tr key={r.id} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{r.branch}</td>
                      <td className="py-2 pr-3">{r.year}</td>
                      <td className="py-2 pr-3">{lpa(r.median_lpa)}</td>
                      <td className="py-2 pr-3">{r.offers_count ?? "—"}</td>
                      <td className="py-2 text-muted-foreground">
                        {r.created_at.slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {verified ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Add a placement report</CardTitle>
            <CardDescription>
              Share what your batch actually saw. Reports carry your handle, so
              report honestly — figures can&apos;t be edited after submitting.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PlacementForm collegeId={college.id} slug={college.slug} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Award className="size-5 text-muted-foreground" aria-hidden />
              Verified members only
            </CardTitle>
            <CardDescription>
              {signedIn
                ? "Verify your college email to add a placement report for this college."
                : "Sign in and verify your college email to add a placement report."}
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}

function PlacementSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-10 w-64 animate-pulse rounded bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-48 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function PlacementsPage({ params }: Props) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      {/* params is runtime data under cacheComponents: await inside the boundary */}
      <Suspense fallback={<PlacementSkeleton />}>
        <PlacementContent params={params} />
      </Suspense>
    </div>
  );
}
