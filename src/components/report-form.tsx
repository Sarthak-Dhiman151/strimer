import Link from "next/link";

import { Flag } from "lucide-react";

import { createReport } from "@/app/reports/actions";

const REASONS = [
  { value: "spam", label: "Spam or advertising" },
  { value: "harassment", label: "Harassment or targeting" },
  { value: "misinformation", label: "False information" },
  { value: "other", label: "Something else" },
];

/**
 * No-JS report disclosure: a plain GET-free form posting to the createReport
 * server action, then redirecting back to `back`.
 */
export function ReportForm({
  targetType,
  targetId,
  back,
  signedIn,
}: {
  targetType: "post" | "comment" | "review";
  targetId: string;
  back: string;
  signedIn: boolean;
}) {
  if (!signedIn) {
    return (
      <Link
        href="/login"
        className="text-xs text-muted-foreground/60 underline-offset-4 hover:text-foreground hover:underline"
      >
        Log in to report
      </Link>
    );
  }

  return (
    <details className="group text-xs">
      <summary className="cursor-pointer list-none text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        <span className="inline-flex items-center gap-1">
          <Flag className="size-3" aria-hidden /> Report
        </span>
      </summary>
      <form
        action={createReport}
        className="mt-2 flex flex-col gap-2 rounded-lg border bg-muted/30 p-3"
      >
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <input type="hidden" name="back" value={back} />
        <select
          name="reason"
          required
          aria-label="Reason"
          className="h-8 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <textarea
          name="details"
          rows={2}
          maxLength={500}
          placeholder="Optional details for the moderators"
          className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <button
          type="submit"
          className="self-start rounded-md bg-secondary px-3 py-1.5 font-medium text-secondary-foreground hover:bg-secondary/80"
        >
          Send report
        </button>
        <p className="text-[11px] text-muted-foreground">
          Moderators review every report; content is never silently deleted.
        </p>
      </form>
    </details>
  );
}
