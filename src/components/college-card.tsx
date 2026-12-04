import Link from "next/link";

import { Star } from "lucide-react";

import type { CollegeCardData } from "@/lib/colleges";
import { feeRangeLabel, ratingDisplay } from "@/lib/rating";

/** "Indian Institute of Technology Delhi" → "IITD"-style monogram. */
function monogram(name: string): string {
  const initials = name
    .split(/\s+/)
    .filter((w) => /[a-z]/i.test(w))
    .slice(0, 3)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return initials || "SC";
}

const META_SEP = (
  <span aria-hidden className="text-border">
    ·
  </span>
);

/**
 * Directory card — editorial style: flat hairline border, campus photo,
 * serif name, one tabular meta line, score plate. The `h3` college-name
 * heading is an e2e contract — keep it.
 */
export function CollegeCard({
  college,
  image,
  rank,
}: {
  college: CollegeCardData;
  image?: string | null;
  rank?: number;
}) {
  const rating = ratingDisplay(college.rating_cache, college.review_count);
  const meta = [
    college.type
      ? college.type.charAt(0).toUpperCase() + college.type.slice(1)
      : null,
    college.nirf_rank ? `NIRF #${college.nirf_rank}` : null,
    feeRangeLabel(college.fee_min, college.fee_max),
    `${college.review_count} ${college.review_count === 1 ? "review" : "reviews"}`,
  ].filter(Boolean) as string[];

  return (
    <Link
      href={`/c/${college.slug}`}
      className="group block overflow-hidden rounded-lg border bg-card transition-colors duration-200 outline-none hover:border-foreground/35 focus-visible:ring-2 focus-visible:ring-ring"
    >
      {image ? (
        <div className="relative h-32 w-full overflow-hidden border-b">
          {/* eslint-disable-next-line @next/next/no-img-element -- local static assets, no optimizer config needed */}
          <img
            src={image}
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-28 w-full items-center justify-center border-b bg-secondary/60">
          <span
            aria-hidden
            className="flex size-12 items-center justify-center rounded-md border bg-background text-lg font-bold text-primary"
          >
            {monogram(college.name)}
          </span>
        </div>
      )}
      {rank !== undefined ? (
        <div className="border-b bg-secondary px-4 py-1.5">
          <span className="text-[10px] font-semibold tracking-[0.14em] text-secondary-foreground uppercase">
            №{rank} trending
          </span>
        </div>
      ) : null}

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[17px] leading-snug font-semibold decoration-primary/50 underline-offset-4 group-hover:underline">
              {college.name}
            </h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {[college.city, college.state].filter(Boolean).join(", ") ||
                "India"}
            </p>
          </div>
          {rating.visible ? (
            <div className="shrink-0 text-right">
              <div className="flex items-baseline justify-end gap-1 leading-none">
                <Star
                  className="size-3.5 self-center fill-[var(--star)] text-[var(--star)]"
                  aria-hidden
                />
                <span className="text-xl font-bold tabular-nums">
                  {rating.label}
                </span>
              </div>
              <div className="mt-1 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                {college.review_count} verified
              </div>
            </div>
          ) : (
            <div
              className="shrink-0 text-right text-[10px] leading-tight tracking-wide text-muted-foreground uppercase"
              title="Ratings appear after 5 verified reviews"
            >
              rating
              <br />
              hidden
            </div>
          )}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground tabular-nums">
          {meta.map((m, i) => (
            <span key={m} className="flex items-center gap-1.5">
              {i > 0 ? META_SEP : null}
              {m}
            </span>
          ))}
        </p>
      </div>
    </Link>
  );
}
