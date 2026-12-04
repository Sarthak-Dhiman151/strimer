import { Suspense } from "react";

import { FeedList } from "@/components/feed-list";
import { listLatestActivity, type ActivityItem } from "@/lib/activity";

export const metadata = { title: "Reviews" };

const KICKER =
  "text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

async function ReviewsFeed() {
  let items: ActivityItem[] = [];
  let failed = false;
  try {
    items = await listLatestActivity(25, { kind: "review" });
  } catch {
    failed = true;
  }

  if (failed) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        The live feed is unavailable right now.
      </p>
    );
  }
  return (
    <FeedList
      items={items}
      emptyMessage="No reviews yet — verified students publish scorecards from their college pages."
      emptyAction={{ href: "/colleges", label: "Pick a college to review" }}
    />
  );
}

export default function ReviewsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="border-b pb-3">
        <p className={KICKER}>Newest scorecards across all colleges</p>
        <h1 className="mt-1 text-xl font-bold tracking-tight">Reviews</h1>
      </div>
      <Suspense
        fallback={
          <div className="mt-4 h-52 animate-pulse rounded-md bg-muted" />
        }
      >
        <ReviewsFeed />
      </Suspense>
    </div>
  );
}
