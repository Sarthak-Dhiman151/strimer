import Link from "next/link";

import { timeAgo } from "@/lib/community-helpers";
import type { ActivityItem } from "@/lib/activity";

const FLAIR_LABEL: Record<string, string> = {
  question: "Question",
  discussion: "Discussion",
  advice: "Advice",
  event: "Event",
};

function Chip({ item }: { item: ActivityItem }) {
  const label =
    item.kind === "review"
      ? "Review"
      : (FLAIR_LABEL[item.flair ?? ""] ?? "Thread");
  return (
    <span
      className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${
        item.kind === "review"
          ? "border-primary/30 text-primary"
          : "border-border text-muted-foreground"
      }`}
    >
      {label}
    </span>
  );
}

function Row({ item }: { item: ActivityItem }) {
  const href =
    item.kind === "post"
      ? `/post/${item.id}`
      : `/c/${item.collegeSlug}/reviews`;
  return (
    <div className="border-b last:border-b-0">
      <div className="-mx-3 flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-accent/50">
        <Chip item={item} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] leading-snug font-medium">
            <Link
              href={href}
              className="decoration-primary/50 underline-offset-4 hover:underline"
            >
              {item.title}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
            <Link
              href={`/c/${item.collegeSlug}`}
              className="underline-offset-4 hover:text-foreground hover:underline"
            >
              {item.collegeName}
            </Link>
            {" · "}
            {timeAgo(item.createdAt)}
            {item.kind === "review"
              ? ` · ★ ${item.score.toFixed(1)}`
              : ` · ${item.score} ${item.score === 1 ? "point" : "points"}`}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * The shared newest-activity list used by the home page and the sitewide
 * /reviews, /questions and /community pages.
 */
export function FeedList({
  items,
  emptyMessage,
}: {
  items: ActivityItem[];
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <div className="pt-1">
      {items.map((item) => (
        <Row key={`${item.kind}-${item.id}`} item={item} />
      ))}
    </div>
  );
}
