import Link from "next/link";
import { Suspense } from "react";

import { ArrowRight, Search } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  collegeImage,
  listTrendingColleges,
  type TrendingCollege,
} from "@/lib/colleges";
import { listLatestActivity, type ActivityItem } from "@/lib/activity";
import { timeAgo } from "@/lib/community-helpers";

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
    <section className="mx-auto w-full max-w-3xl px-4 py-8">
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
        <p className="py-6 text-sm text-muted-foreground">
          No activity yet — be the first to review or ask a question.
        </p>
      ) : (
        <ol>
          {trending.map((c: TrendingCollege, i) => {
            const visible = c.rating_cache !== null && c.review_count >= 5;
            return (
              <li key={c.id} className="border-b last:border-b-0">
                <Link
                  href={`/c/${c.slug}`}
                  className="group -mx-3 flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-accent/50 sm:gap-3.5"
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

const KIND_LABEL: Record<ActivityItem["kind"], string> = {
  review: "Review",
  post: "Thread",
};

function ActivityRow({ item }: { item: ActivityItem }) {
  const href =
    item.kind === "post"
      ? `/post/${item.id}`
      : `/c/${item.collegeSlug}/reviews`;
  return (
    <div className="border-b last:border-b-0">
      <div className="-mx-3 flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-accent/50">
        <span
          className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${
            item.kind === "review"
              ? "border-primary/30 text-primary"
              : "border-border text-muted-foreground"
          }`}
        >
          {KIND_LABEL[item.kind]}
        </span>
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
            {item.collegeName}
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
        href="/colleges"
        linkLabel="All colleges"
      />
      {failed ? (
        <p className="py-6 text-sm text-muted-foreground">
          The live feed is unavailable right now.
        </p>
      ) : items.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          Nothing here yet — reviews and questions land here as they are posted.
        </p>
      ) : (
        <div className="pt-1">
          {items.map((item) => (
            <ActivityRow key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function HomePage() {
  return (
    <div>
      {/* Compact intro — one sentence and straight into the feed */}
      <section className="border-b bg-card">
        <div className="mx-auto w-full max-w-3xl px-4 pt-10 pb-8">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight sm:text-[30px]">
            Real college reviews from verified students.
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Structured scorecards and honest discussion for Indian colleges —
            independent and impossible to game.
          </p>
          {/* No-JS search straight into the directory */}
          <form
            method="get"
            action="/colleges"
            className="mt-5 flex max-w-md items-center gap-2"
            role="search"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                name="q"
                placeholder="Find a college, e.g. IIT Delhi"
                aria-label="Search colleges"
                className="h-10 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>
            <button
              type="submit"
              className={buttonVariants({ variant: "secondary" })}
            >
              Search
            </button>
          </form>
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link
              href="/colleges"
              className="group flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
            >
              Browse colleges
              <ArrowRight
                className="size-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
            <Link
              href="/verify"
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              I&apos;m a student — get verified
            </Link>
          </p>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-3xl px-4 py-8">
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
