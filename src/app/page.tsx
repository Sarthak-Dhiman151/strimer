import Link from "next/link";
import { Suspense } from "react";

import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Search,
  ShieldCheck,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { collegeImage, listTrendingColleges } from "@/lib/colleges";

const PROOF = [
  {
    icon: BadgeCheck,
    stat: "100%",
    label: "of reviewers are verified students or alumni",
  },
  {
    icon: Star,
    stat: "6",
    label: "aspect ratings in every review, from academics to value",
  },
  {
    icon: ShieldCheck,
    stat: "₹0",
    label: "paid placement — colleges cannot buy a better rating",
  },
];

const STEPS = [
  {
    title: "Seniors verify with their college email",
    body: "A one-time code to an official college domain earns the verified badge. No verification, no review — that is the whole trick.",
  },
  {
    title: "Reviews read like product reviews",
    body: "Six aspect ratings, pros and cons, and a straight verdict: would you choose this college again? Not an essay — a scorecard.",
  },
  {
    title: "Aspirants ask, seniors answer",
    body: "Every college gets a community. Questions get answers from verified seniors, and the best answer is pinned for the next aspirant.",
  },
];

function Star({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6L12 2z" />
    </svg>
  );
}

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
        className="size-14 shrink-0 rounded-md border object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-14 shrink-0 items-center justify-center rounded-md border bg-secondary text-sm font-bold text-primary"
    >
      {name
        .split(/\s+/)
        .slice(0, 3)
        .map((w) => w[0])
        .join("")}
    </span>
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
    <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div>
          <p className={KICKER}>Most active right now</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-[28px]">
            Trending colleges
          </h2>
        </div>
        <Link
          href="/colleges"
          className="group flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          The full directory
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>

      {failed ? (
        <p className="py-8 text-sm text-muted-foreground">
          Trending is unavailable in this environment —{" "}
          <Link href="/colleges" className="underline underline-offset-4">
            browse the directory
          </Link>{" "}
          instead.
        </p>
      ) : trending.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">
          No activity yet — be the first to review or ask a question.
        </p>
      ) : (
        <ol>
          {trending.map((c, i) => {
            const visible = c.rating_cache !== null && c.review_count >= 5;
            return (
              <li key={c.id} className="border-b last:border-b-0">
                <Link
                  href={`/c/${c.slug}`}
                  className="group -mx-3 flex items-center gap-4 rounded-md px-3 py-3.5 transition-colors hover:bg-accent/50 sm:gap-5"
                >
                  <span
                    aria-hidden
                    className="w-6 shrink-0 text-center text-xl leading-none font-bold text-muted-foreground/60 tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <RowThumb slug={c.slug} name={c.name} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[17px] leading-snug font-semibold decoration-primary/50 underline-offset-4 group-hover:underline">
                      {c.name}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums">
                      <span>
                        {[c.city, c.state].filter(Boolean).join(", ") ||
                          "India"}
                      </span>
                      {c.nirf_rank ? (
                        <>
                          <span aria-hidden className="text-border">
                            ·
                          </span>
                          <span>NIRF #{c.nirf_rank}</span>
                        </>
                      ) : null}
                      <span aria-hidden className="text-border">
                        ·
                      </span>
                      <span>
                        {c.review_count}{" "}
                        {c.review_count === 1 ? "review" : "reviews"}
                      </span>
                    </p>
                  </div>
                  <div className="hidden w-20 shrink-0 text-right sm:block">
                    {visible ? (
                      <>
                        <div className="text-lg leading-none font-bold tabular-nums">
                          {c.rating_cache?.toFixed(1)}
                          <span className="text-xs font-normal text-muted-foreground">
                            /5
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                          score
                        </div>
                      </>
                    ) : (
                      <span className="text-[10px] leading-tight tracking-wide text-muted-foreground uppercase">
                        rating
                        <br />
                        hidden
                      </span>
                    )}
                  </div>
                  <div className="w-14 shrink-0 text-right">
                    <div className="text-lg leading-none font-bold text-primary tabular-nums">
                      {c.trend_score}
                    </div>
                    <div className="mt-1 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      pts
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export default function HomePage() {
  return (
    <div>
      {/* Masthead hero — plain ink on paper, no theatrics */}
      <section className="border-b">
        <div className="mx-auto w-full max-w-3xl px-4 pt-14 pb-12 sm:pt-16">
          <p className={KICKER}>
            Independent · verified-student reviews · Indian colleges
          </p>
          <h1 className="mt-4 max-w-2xl text-[34px] leading-[1.15] font-bold tracking-tight sm:text-[42px]">
            Real college reviews from verified students. Real answers from real
            seniors.
          </h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
            Structured ratings and honest discussion — in one place, searchable,
            and impossible for colleges to game.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/colleges" className={buttonVariants({ size: "lg" })}>
              Browse colleges
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/verify"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              I&apos;m a student — get verified
            </Link>
          </div>
          {/* No-JS search straight into the directory */}
          <form
            method="get"
            action="/colleges"
            className="mt-8 flex max-w-md items-center gap-2"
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
                className="h-11 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              />
            </div>
            <button
              type="submit"
              className={buttonVariants({ variant: "secondary" })}
            >
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Trending — the front page is the directory, not a pitch */}
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-5xl px-4 py-10">
            <div className="h-64 animate-pulse rounded-md bg-muted" />
          </div>
        }
      >
        <TrendingColleges />
      </Suspense>

      {/* Proof band — ruled, tabular */}
      <section className="border-y bg-card">
        <div className="mx-auto grid w-full max-w-5xl sm:grid-cols-3">
          {PROOF.map(({ icon: Icon, stat, label }, i) => (
            <div
              key={stat}
              className={`flex items-start gap-3.5 px-4 py-7 sm:px-8 ${i > 0 ? "border-t sm:border-t-0 sm:border-l" : ""} border-border`}
            >
              <Icon
                className="mt-1 size-5 shrink-0 text-primary"
                strokeWidth={1.75}
                aria-hidden
              />
              <div>
                <div className="text-[26px] leading-none font-bold tracking-tight tabular-nums">
                  {stat}
                </div>
                <p className="mt-1.5 max-w-[26ch] text-[13px] leading-snug text-muted-foreground">
                  {label}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-5xl px-4 py-12">
        <p className={KICKER}>The method</p>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-[28px]">
          How it works
        </h2>
        <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-3">
          {STEPS.map(({ title, body }, i) => (
            <div key={title} className="border-t pt-4">
              <div className="text-2xl leading-none font-bold text-primary/70 tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </div>
              <h3 className="mt-3 text-[17px] leading-snug font-semibold">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Trust */}
      <section className="border-t bg-card">
        <div className="mx-auto w-full max-w-5xl px-4 py-12">
          <div className="flex items-start gap-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground sm:flex">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div>
              <p className={KICKER}>Why you can trust a score here</p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-[28px]">
                Trust is the product
              </h2>
              <ul className="mt-5 flex flex-col gap-3 text-sm leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <BadgeCheck
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  Every review is tied to an approved college-email verification
                  — one review per person per college.
                </li>
                <li className="flex items-start gap-2.5">
                  <Building2
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  Ratings appear only after 5 verified reviews, so one angry
                  senior cannot set the narrative.
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  Content is never silently deleted — moderation is logged and
                  visible states are honest.
                </li>
              </ul>
              <div className="mt-7">
                <Link
                  href="/colleges"
                  className={buttonVariants({ variant: "outline" })}
                >
                  See the colleges
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
