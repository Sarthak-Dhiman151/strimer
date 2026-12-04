import Link from "next/link";

import { ArrowBigDown, ArrowBigUp } from "lucide-react";

/**
 * Reddit-style vote widget — server-rendered, no-JS friendly forms.
 * Three states: not voted (insert), same direction (remove), opposite
 * direction (switch). `hidden` carries the target fields the server action
 * expects (postId / commentId / reviewId / slug …).
 */
export function VoteControl({
  action,
  hidden,
  score,
  myVote,
  signedIn,
  size = "base",
  layout = "vertical",
}: {
  action: (formData: FormData) => Promise<void>;
  hidden: Record<string, string>;
  score: number;
  /** The viewer's current vote: 1, -1, or 0 for none. */
  myVote: number;
  signedIn: boolean;
  size?: "base" | "small";
  layout?: "vertical" | "horizontal";
}) {
  const big = size === "base";
  const arrow = big ? "size-6" : "size-4";
  const upActive = myVote === 1;
  const downActive = myVote === -1;
  const countColor =
    score > 0 ? "text-foreground" : score < 0 ? "text-destructive" : "";
  const count = (
    <span
      className={`${big ? "text-base font-bold" : "text-xs font-semibold"} leading-none tabular-nums ${countColor}`}
    >
      {score > 0 && layout === "horizontal" ? `+${score}` : score}
    </span>
  );

  const fields = Object.entries(hidden).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));

  if (!signedIn) {
    return (
      <div
        className={
          layout === "vertical"
            ? `flex flex-col items-center gap-0.5 ${big ? "w-14 rounded-md border bg-muted/60 py-2" : "pt-1"}`
            : "flex items-center gap-0.5"
        }
      >
        {fields}
        <Link
          href="/login"
          aria-label="Log in to vote"
          className={`inline-flex ${big ? "size-8" : "size-7"} items-center justify-center rounded-sm text-muted-foreground hover:text-foreground`}
        >
          <ArrowBigUp className={arrow} aria-hidden />
        </Link>
        {count}
        <Link
          href="/login"
          aria-label="Log in to downvote"
          className={`inline-flex ${big ? "size-8" : "size-7"} items-center justify-center rounded-sm text-muted-foreground hover:text-foreground`}
        >
          <ArrowBigDown className={arrow} aria-hidden />
        </Link>
      </div>
    );
  }

  const arrowBtn =
    "inline-flex items-center justify-center rounded-sm outline-none transition-colors duration-200 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <form
      action={action}
      className={
        layout === "vertical"
          ? `flex flex-col items-center gap-0.5 ${big ? "w-14 rounded-md border bg-muted/60 py-2" : "pt-1"}`
          : "flex items-center gap-0.5 rounded-full border bg-muted/60 px-1 py-0.5"
      }
    >
      {fields}
      <input type="hidden" name="current" value={myVote} />
      <button
        type="submit"
        name="direction"
        value="1"
        aria-label={upActive ? "Remove upvote" : "Upvote"}
        aria-pressed={upActive}
        className={`${arrowBtn} ${big ? "size-8" : "size-7"} ${
          upActive
            ? "text-primary"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <ArrowBigUp
          className={arrow}
          aria-hidden
          fill={upActive ? "currentColor" : "none"}
        />
      </button>
      {count}
      <button
        type="submit"
        name="direction"
        value="-1"
        aria-label={downActive ? "Remove downvote" : "Downvote"}
        aria-pressed={downActive}
        className={`${arrowBtn} ${big ? "size-8" : "size-7"} ${
          downActive
            ? "text-destructive"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <ArrowBigDown
          className={arrow}
          aria-hidden
          fill={downActive ? "currentColor" : "none"}
        />
      </button>
    </form>
  );
}
