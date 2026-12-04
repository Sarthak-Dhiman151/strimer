import Link from "next/link";

import { FlairChip, isFlair } from "@/components/flair-chip";
import { timeAgo } from "@/lib/community-helpers";
import type { ActivityItem } from "@/lib/activity";

function Chip({ item }: { item: ActivityItem }) {
  if (item.kind === "review") return <FlairChip flair="review" />;
  return (
    <FlairChip
      flair={item.flair && isFlair(item.flair) ? item.flair : "discussion"}
    />
  );
}

function Row({ item }: { item: ActivityItem }) {
  const href =
    item.kind === "post"
      ? `/post/${item.id}`
      : `/c/${item.collegeSlug}/reviews`;
  return (
    <div className="border-b last:border-b-0">
      <div className="-mx-3 flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors duration-200 hover:bg-accent/50">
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
  emptyAction,
}: {
  items: ActivityItem[];
  emptyMessage: string;
  /** Optional call-to-action shown under the empty message. */
  emptyAction?: { href: string; label: string };
}) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 py-6">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        {emptyAction ? (
          <Link
            href={emptyAction.href}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {emptyAction.label}
          </Link>
        ) : null}
      </div>
    );
  }
  return (
    <div className="pt-1">
      {items.map((item) => (
        <Row key={`${item.kind}-${item.id}`} item={item} />
      ))}
    </div>
  );
}
