import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  BadgeCheck,
  EyeOff,
  Flag,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  decideVerificationAction,
  resolveReportAction,
} from "@/app/admin/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { timeAgo } from "@/lib/community-helpers";
import {
  getModeratorQueue,
  getViewerRole,
  isModerator,
  type ModeratorQueue,
} from "@/lib/moderation";

export const metadata: Metadata = {
  title: "Moderation · Strimer",
  description: "Reports queue and verification decisions.",
};

const ERRORS: Record<string, string> = {
  "moderation-unavailable":
    "Moderation writes need SUPABASE_SERVICE_ROLE_KEY on the server.",
  "report-gone": "That report was already handled.",
  "verification-gone": "That verification request was already handled.",
  "update-failed": "The content update failed — try again.",
  "close-failed": "The content changed but closing the report failed.",
  "dismiss-only":
    "Reports on members or placement data are dismiss-only in the MVP.",
  "bad-request": "That action was not recognised.",
};

function ReportCard({ report }: { report: ModeratorQueue["reports"][number] }) {
  const dismissOnly =
    report.target_type === "user" || report.target_type === "placement_report";
  return (
    <article className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-700">
          <Flag className="size-3" aria-hidden /> {report.reason}
        </span>
        <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
          {report.target_type}
        </span>
        <span>reported by @{report.reporter_handle ?? "member"}</span>
        <span>· {timeAgo(report.created_at)}</span>
        {report.author_handle ? (
          <span>· author @{report.author_handle}</span>
        ) : null}
        {report.content_status && report.content_status !== "visible" ? (
          <span className="rounded-full bg-muted px-2 py-0.5">
            content: {report.content_status}
          </span>
        ) : null}
      </div>

      <div className="mt-2 text-sm">
        {report.content_title ? (
          <p className="font-semibold">{report.content_title}</p>
        ) : null}
        {report.content_excerpt ? (
          <p className="mt-0.5 text-muted-foreground">
            {report.content_excerpt}
          </p>
        ) : (
          <p className="text-muted-foreground">
            No readable content snapshot for this target.
          </p>
        )}
        {report.details ? (
          <p className="mt-1 rounded-md bg-muted/50 p-2 text-xs">
            Reporter&apos;s note: “{report.details}”
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!dismissOnly ? (
          <>
            <form action={resolveReportAction}>
              <input type="hidden" name="reportId" value={report.id} />
              <input type="hidden" name="action" value="hide" />
              <button
                type="submit"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <EyeOff className="size-4" aria-hidden /> Hide content
              </button>
            </form>
            <form action={resolveReportAction}>
              <input type="hidden" name="reportId" value={report.id} />
              <input type="hidden" name="action" value="remove" />
              <button
                type="submit"
                className={buttonVariants({
                  variant: "destructive",
                  size: "sm",
                })}
              >
                <Trash2 className="size-4" aria-hidden /> Remove content
              </button>
            </form>
          </>
        ) : null}
        <form action={resolveReportAction}>
          <input type="hidden" name="reportId" value={report.id} />
          <input type="hidden" name="action" value="dismiss" />
          <button
            type="submit"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <XCircle className="size-4" aria-hidden /> Dismiss report
          </button>
        </form>
        {report.content_path ? (
          <Link
            href={report.content_path}
            className="text-xs text-muted-foreground underline-offset-4 hover:underline"
          >
            view context →
          </Link>
        ) : null}
      </div>
    </article>
  );
}

async function AdminContent({ searchParams }: Props) {
  const sp = await searchParams;
  const error = sp.error ? (ERRORS[sp.error] ?? "Something went wrong.") : null;
  const role = await getViewerRole();
  if (!isModerator(role)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-muted-foreground" aria-hidden />
            Moderators only
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            This queue is for the moderation team. If you believe you should
            have access, contact the Strimer admins.
          </p>
        </CardContent>
      </Card>
    );
  }

  let queue: ModeratorQueue | null = null;
  let configured = true;
  try {
    queue = await getModeratorQueue();
    configured = queue !== null;
  } catch {
    configured = false;
  }

  if (!configured || !queue) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Moderation unavailable</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {ERRORS["moderation-unavailable"]}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Open reports ({queue.reports.length})
          </h2>
          {queue.reports.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No open reports — the queue is clear.
            </div>
          ) : (
            queue.reports.map((r) => <ReportCard key={r.id} report={r} />)
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Pending verifications ({queue.verifications.length})
          </h2>
          {queue.verifications.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No ID-verification requests waiting.
            </div>
          ) : (
            queue.verifications.map((v) => (
              <article
                key={v.id}
                className="rounded-xl border bg-card p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                    <BadgeCheck className="size-3" aria-hidden /> {v.kind}
                  </span>
                  <span>by @{v.user_handle ?? "member"}</span>
                  <span>
                    · {v.college_name ?? "unknown college"} ·{" "}
                    {timeAgo(v.created_at)}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5">
                    method: {v.method}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <form action={decideVerificationAction}>
                    <input type="hidden" name="verificationId" value={v.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <button
                      type="submit"
                      className={buttonVariants({ size: "sm" })}
                    >
                      <BadgeCheck className="size-4" aria-hidden /> Approve
                      badge
                    </button>
                  </form>
                  <form action={decideVerificationAction}>
                    <input type="hidden" name="verificationId" value={v.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <button
                      type="submit"
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      <XCircle className="size-4" aria-hidden /> Reject
                    </button>
                  </form>
                  {v.college_slug ? (
                    <Link
                      href={`/c/${v.college_slug}`}
                      className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                    >
                      view college →
                    </Link>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

type Props = { searchParams: Promise<{ error?: string }> };

export default function AdminPage({ searchParams }: Props) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold tracking-tight">Moderation queue</h1>
        <p className="text-sm text-muted-foreground">
          Reports and verification decisions. Every action lands in the
          mod_actions audit log; content is hidden or removed, never deleted.
        </p>
      </div>
      <div className="mt-5">
        <Suspense
          fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}
        >
          <AdminContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
