import { Suspense } from "react";

import { FeedList } from "@/components/feed-list";
import { listLatestActivity, type ActivityItem } from "@/lib/activity";

export const metadata = { title: "Questions" };

const KICKER =
  "text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

async function QuestionsFeed() {
  let items: ActivityItem[] = [];
  let failed = false;
  try {
    items = await listLatestActivity(25, { kind: "post", flair: "question" });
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
      emptyMessage="No questions yet — aspirants ask from any college’s community page."
      emptyAction={{
        href: "/colleges",
        label: "Find your college’s community",
      }}
    />
  );
}

export default function QuestionsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="border-b pb-3">
        <p className={KICKER}>Asked by aspirants, answered by seniors</p>
        <h1 className="mt-1 text-xl font-bold tracking-tight">Questions</h1>
      </div>
      <Suspense
        fallback={
          <div className="mt-4 h-52 animate-pulse rounded-md bg-muted" />
        }
      >
        <QuestionsFeed />
      </Suspense>
    </div>
  );
}
