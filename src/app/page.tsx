import Link from "next/link";
import { Suspense } from "react";

import { ArrowRight } from "lucide-react";

import { FeedList } from "@/components/feed-list";
import {
  collegeImage,
  listTrendingColleges,
  type TrendingCollege,
} from "@/lib/colleges";
import { listLatestActivity, type ActivityItem } from "@/lib/activity";

const KICKER =
  "text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

function RowThumb({ slug, name }: { slug: string; name: string }) {
  const img = collegeImage(slug);
  if (img) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- local static asset
      <img
        src={img}
        alt=""
        loading="lazy"
        className="size-10 shrink-0 rounded-sm border object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-sm border bg-secondary text-xs font-bold text-primary"
    >
      {name
        .split(/\s+/)
        .slice(0, 3)
        .map((w) => w[0])
        .join("")}
    </span>
  );
}

function SectionHead({
  kicker,
  title,
  href,
  linkLabel,
}: {
  kicker: string;
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
      <div>
        <p className={KICKER}>{kicker}</p>
        <h2 className="mt-1 text-lg font-bold tracking-tight">{title}</h2>
      </div>
      <Link
        href={href}
        className="group flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {linkLabel}
        <ArrowRight
          className="size-3.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </Link>
    </div>
  );
}

async function TrendingColleges() {
  let trending: Awaited<ReturnType<typeof listTrendingColleges>> = [];
  let failed = false;
  try {
    trending = await listTrendingColleges(6);
  } catch {
    failed = true;
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 pb-6">
      <SectionHead
        kicker="Most active right now"
        title="Trending colleges"
        href="/colleges"
        linkLabel="The full directory"
      />
      {failed ? (
        <p className="py-6 text-sm text-muted-foreground">
          Trending is unavailable in this environment —{" "}
          <Link href="/colleges" className="underline underline-offset-4">
            browse the directory
          </Link>{" "}
          instead.
        </p>
      ) : trending.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-6">
          <p className="text-sm text-muted-foreground">
            No activity yet — be the first to review or ask a question.
          </p>
          <Link
            href="/colleges"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Browse colleges
          </Link>
        </div>
      ) : (
        <ol>
          {trending.map((c: TrendingCollege, i) => {
            const visible = c.rating_cache !== null && c.review_count >= 5;
            return (
              <li key={c.id} className="border-b last:border-b-0">
                <Link
                  href={`/c/${c.slug}`}
                  className="group -mx-3 flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors duration-200 hover:bg-accent/50 sm:gap-3.5"
                >
                  <span
                    aria-hidden
                    className="w-5 shrink-0 text-center text-base leading-none font-bold text-muted-foreground/60 tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <RowThumb slug={c.slug} name={c.name} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[15px] leading-snug font-semibold decoration-primary/50 underline-offset-4 group-hover:underline">
                      {c.name}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums">
                      <span>
                        {[c.city, c.state].filter(Boolean).join(", ") ||
                          "India"}
                      </span>
                      <span aria-hidden className="text-border">
                        ·
                      </span>
                      <span>
                        {c.review_count}{" "}
                        {c.review_count === 1 ? "review" : "reviews"}
                      </span>
                      {visible ? (
                        <>
                          <span aria-hidden className="text-border">
                            ·
                          </span>
                          <span className="font-medium text-foreground">
                            ★ {c.rating_cache?.toFixed(1)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span aria-hidden className="text-border">
                            ·
                          </span>
                          <span>rating hidden</span>
                        </>
                      )}
                    </p>
                  </div>
                  <span
                    aria-label={`${c.trend_score} trend points`}
                    className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary tabular-nums"
                  >
                    <span aria-hidden className="text-[11px]">
                      ▲
                    </span>
                    {c.trend_score}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

async function LatestActivity() {
  let items: ActivityItem[] = [];
  let failed = false;
  try {
    items = await listLatestActivity(8);
  } catch {
    failed = true;
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pb-10">
      <SectionHead
        kicker="Fresh from the community"
        title="Latest reviews &amp; questions"
        href="/community"
        linkLabel="All discussions"
      />
      {failed ? (
        <p className="py-6 text-sm text-muted-foreground">
          The live feed is unavailable right now.
        </p>
      ) : (
        <FeedList
          items={items}
          emptyMessage="Nothing here yet — reviews and questions land here as they are posted."
          emptyAction={{ href: "/colleges", label: "Browse colleges" }}
        />
      )}
    </section>
  );
}

export default function HomePage() {
  return (
    <div>
      <h1 className="sr-only">
        Strimer — verified student reviews and senior answers for Indian
        colleges
      </h1>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-3xl px-4 pt-8">
            <div className="h-52 animate-pulse rounded-md bg-muted" />
          </div>
        }
      >
        <TrendingColleges />
      </Suspense>

      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-3xl px-4 pb-10">
            <div className="h-52 animate-pulse rounded-md bg-muted" />
          </div>
        }
      >
        <LatestActivity />
      </Suspense>

      {/* One quiet trust line instead of a marketing tail */}
      <section className="border-t bg-card">
        <p className="mx-auto w-full max-w-3xl px-4 py-5 text-[13px] leading-relaxed text-muted-foreground">
          Every reviewer is verified by an official college email — ratings
          unlock after 5 reviews, and moderation is logged, never silent.
        </p>
      </section>
    </div>
  );
}
