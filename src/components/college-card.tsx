import Link from "next/link";

import { MapPin, Star, TrendingUp } from "lucide-react";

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

/**
 * Directory card. Optional campus photo (graceful monogram tile when the
 * college has none) and an optional trending rank chip for the home page.
 * The `h3` college-name heading is an e2e contract — keep it.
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
  const showRank = rank !== undefined && rank <= 3;

  return (
    <Link
      href={`/c/${college.slug}`}
      className="group block overflow-hidden rounded-xl border bg-card shadow-sm transition-all outline-none hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      {image ? (
        <div className="relative h-36 w-full overflow-hidden sm:h-32">
          {/* eslint-disable-next-line @next/next/no-img-element -- local static assets, no optimizer config needed */}
          <img
            src={image}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {showRank ? (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
              <TrendingUp className="size-3 text-primary" aria-hidden />#{rank}{" "}
              trending
            </span>
          ) : null}
        </div>
      ) : (
        <div className="relative flex h-24 w-full items-center justify-center rounded-t-xl bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
          <span
            aria-hidden
            className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-base font-bold text-primary"
          >
            {monogram(college.name)}
          </span>
          {showRank ? (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur">
              <TrendingUp className="size-3 text-primary" aria-hidden />#{rank}{" "}
              trending
            </span>
          ) : null}
        </div>
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="leading-snug font-semibold group-hover:text-primary">
              {college.name}
            </h3>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {[college.city, college.state].filter(Boolean).join(", ") ||
                "India"}
            </p>
          </div>
          {rating.visible ? (
            <div className="flex shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-primary-foreground">
              <Star className="size-4 fill-current" aria-hidden />
              <span className="text-sm leading-none font-bold">
                {rating.label}
              </span>
            </div>
          ) : (
            <div
              className="shrink-0 rounded-lg border border-dashed px-2 py-1.5 text-center text-[10px] leading-tight text-muted-foreground"
              title="Ratings appear after 5 verified reviews"
            >
              rating
              <br />
              hidden
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {college.type ? (
            <span className="rounded-full bg-muted px-2 py-0.5 capitalize">
              {college.type}
            </span>
          ) : null}
          {college.nirf_rank ? (
            <span className="rounded-full bg-muted px-2 py-0.5">
              NIRF #{college.nirf_rank}
            </span>
          ) : null}
          <span className="rounded-full bg-muted px-2 py-0.5">
            {feeRangeLabel(college.fee_min, college.fee_max)}
          </span>
          <span className="rounded-full bg-muted px-2 py-0.5">
            {college.review_count}{" "}
            {college.review_count === 1 ? "review" : "reviews"}
          </span>
        </div>
      </div>
    </Link>
  );
}
