import { cn } from "@/lib/utils";

export type Flair = "question" | "discussion" | "advice" | "event";

const FLAIRS: readonly Flair[] = ["question", "discussion", "advice", "event"];

const LABELS: Record<Flair, string> = {
  question: "Question",
  discussion: "Discussion",
  advice: "Advice",
  event: "Event",
};

/** Topic badge in brand colors — tint definitions live in globals.css. */
export function flairClass(flair: Flair | "review"): string {
  return `flair-${flair}`;
}

export function FlairChip({
  flair,
  className,
}: {
  flair: Flair | "review";
  className?: string;
}) {
  const label =
    flair === "review"
      ? "Review"
      : LABELS[
          (FLAIRS as readonly string[]).includes(flair)
            ? (flair as Flair)
            : "discussion"
        ];
  return (
    <span className={cn("flair-chip", flairClass(flair), className)}>
      {label}
    </span>
  );
}

export function isFlair(value: string): value is Flair {
  return (FLAIRS as readonly string[]).includes(value);
}
