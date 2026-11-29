import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Building2, MapPin, PenLine, Star } from "lucide-react";

import { toggleFollow } from "@/app/c/[slug]/actions";
import { CollegeTabs } from "@/components/college-tabs";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  collegeImage,
  getCollegeBySlug,
  getCollegeFacts,
  getFollowState,
  type CollegeFact,
} from "@/lib/colleges";
import {
  feeRangeLabel,
  MIN_REVIEWS_FOR_RATING,
  ratingDisplay,
} from "@/lib/rating";

type Props = { params: Promise<{ slug: string }> };

const FACT_CATEGORY_LABEL: Record<CollegeFact["category"], string> = {
  about: "About",
  fees: "Fees",
  admission: "Admissions",
  placements: "Placements",
  hostel: "Hostels",
};

function FactSource({ fact }: { fact: CollegeFact }) {
  const text = `source: ${fact.source_label} · checked ${fact.retrieved_at}`;
  return fact.source_url ? (
    <a
      href={fact.source_url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
    >
      {text}
    </a>
  ) : (
    <span className="text-xs text-muted-foreground">{text}</span>
  );
}

function KeyFactsCard({ facts }: { facts: CollegeFact[] }) {
  // group by category, preserving display_order (facts arrive pre-sorted)
  const groups: [CollegeFact["category"], CollegeFact[]][] = [];
  for (const f of facts) {
    const last = groups[groups.length - 1];
    if (last && last[0] === f.category) last[1].push(f);
    else groups.push([f.category, [f]]);
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Key facts</CardTitle>
        <CardDescription>
          Curated from public sources — each fact shows where it came from and
          when it was last checked. Indicative figures only; always confirm with
          the institution.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {groups.map(([category, items]) => (
          <div key={category}>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {FACT_CATEGORY_LABEL[category]}
            </p>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {items.map((f) => (
                <li key={f.id} className="text-sm leading-relaxed">
                  <span className="font-medium">{f.label}:</span> {f.value}{" "}
                  <FactSource fact={f} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw).toLowerCase();
  try {
    const college = await getCollegeBySlug(slug);
    if (college) {
      const where = college.city ? ` in ${college.city}` : "";
      return {
        title: `${college.name} — verified reviews & community`,
        description: `Honest reviews and ratings from verified students and alumni of ${college.name}${where}, plus community answers and self-reported placement figures.`,
        openGraph: {
          title: `${college.name} — verified reviews & community · Strimer`,
          description: `Verified student reviews, ratings and community for ${college.name}${where}.`,
        },
      };
    }
  } catch {
    // Supabase not configured in this environment — fall back to the slug.
  }
  return {
    title: `${slug} — verified reviews & community · Strimer`,
    description: `Verified student reviews, ratings and community for ${slug}.`,
  };
}

function Stars({ value }: { value: number }) {
  const filled = Math.round(value);
  return (
    <div
      className="flex items-center gap-0.5 text-amber-400"
      aria-label={`${value} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={i < filled ? "size-5 fill-current" : "size-5 opacity-30"}
          aria-hidden
        />
      ))}
    </div>
  );
}

async function CollegeContent({ params }: Props) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw).toLowerCase();

  let college: Awaited<ReturnType<typeof getCollegeBySlug>> = null;
  let follow: Awaited<ReturnType<typeof getFollowState>> = {
    following: false,
    signedIn: false,
  };
  let facts: CollegeFact[] = [];
  let configured = true;
  try {
    college = await getCollegeBySlug(slug);
    if (college) {
      follow = await getFollowState(college.id);
      try {
        facts = await getCollegeFacts(college.id);
      } catch {
        facts = [];
      }
    }
  } catch {
    configured = false;
  }

  if (configured && !college) notFound();
  if (!college) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>College data unavailable</CardTitle>
          <CardDescription>
            This environment has no Supabase configured. Set the env vars, run
            the migrations and seed, then reload.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const rating = ratingDisplay(college.rating_cache, college.review_count);
  const image = collegeImage(college.slug);

  return (
    <div className="flex flex-col gap-5">
      {/* Hero — campus photo banner with the identity block below it */}
      <div>
        {image ? (
          <div className="relative mb-4 h-44 w-full overflow-hidden rounded-xl border bg-muted sm:h-56">
            {/* eslint-disable-next-line @next/next/no-img-element -- local static asset */}
            <img
              src={image}
              alt={`${college.name} campus`}
              className="size-full object-cover"
            />
          </div>
        ) : null}
        <div className="flex items-start gap-3">
          {!image ? (
            <span className="hidden size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground sm:flex">
              <Building2 className="size-6" aria-hidden />
            </span>
          ) : null}
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
              {college.name}
            </h1>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {[college.city, college.state].filter(Boolean).join(", ") ||
                "India"}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
          {college.type ? (
            <span className="rounded-sm border bg-background px-2 py-0.5 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {college.type}
            </span>
          ) : null}
          {college.nirf_rank ? (
            <span className="rounded-sm border bg-background px-2 py-0.5 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              NIRF #{college.nirf_rank}
            </span>
          ) : null}
          <span className="rounded-sm border bg-background px-2 py-0.5 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
            {feeRangeLabel(college.fee_min, college.fee_max)}
          </span>
        </div>
      </div>

      <CollegeTabs slug={college.slug} active="overview" />

      {/* Rating card — rule 5 is shown honestly in both states */}
      <Card>
        <CardHeader>
          {rating.visible ? (
            <>
              <div className="flex items-center gap-3">
                <span className="text-3xl leading-none font-bold">
                  {rating.label}
                </span>
                <Stars value={rating.average} />
              </div>
              <CardDescription>
                Average of six aspects from {rating.reviewCount} verified
                reviews
              </CardDescription>
            </>
          ) : (
            <>
              <CardTitle className="text-lg">Rating hidden</CardTitle>
              <CardDescription>
                A college&apos;s average appears only after{" "}
                {MIN_REVIEWS_FOR_RATING} verified reviews — this college has{" "}
                {college.review_count} so far.
              </CardDescription>
              <div
                className="mt-1 h-2 w-40 overflow-hidden rounded-full bg-muted"
                role="presentation"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min(100, (college.review_count / MIN_REVIEWS_FOR_RATING) * 100)}%`,
                  }}
                />
              </div>
            </>
          )}
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <form action={toggleFollow}>
            <input type="hidden" name="slug" value={college.slug} />
            <input type="hidden" name="collegeId" value={college.id} />
            <input
              type="hidden"
              name="following"
              value={follow.following ? "1" : "0"}
            />
            <Button
              type="submit"
              variant={follow.following ? "outline" : "default"}
              size="sm"
            >
              {follow.following ? "Following ✓" : "Follow"}
            </Button>
          </form>
          <Link
            href={`/review/new?college=${college.slug}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <PenLine className="size-4" aria-hidden />
            Write a review
          </Link>
          <Link
            href={`/c/${college.slug}/community`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Ask a question
          </Link>
          {college.website ? (
            <a
              href={college.website}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "link", size: "sm" })}
            >
              Website ↗
            </a>
          ) : null}
        </CardContent>
      </Card>

      {/* Facts */}
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {[
          { label: "Verified reviews", value: String(college.review_count) },
          {
            label: "Annual fee",
            value: feeRangeLabel(college.fee_min, college.fee_max),
          },
          { label: "Type", value: college.type ?? "—" },
          {
            label: "NIRF rank",
            value: college.nirf_rank ? `#${college.nirf_rank}` : "—",
          },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-lg border bg-card p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      {facts.length > 0 ? <KeyFactsCard facts={facts} /> : null}

      <p className="text-xs text-muted-foreground">
        Directory facts are pre-filled from public sources with their retrieval
        dates. Reviews, community threads and placement reports come from
        verified members only.
      </p>
    </div>
  );
}

function CollegeSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-9 w-2/3 animate-pulse rounded bg-muted" />
      <div className="h-36 animate-pulse rounded-xl bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function CollegePage({ params }: Props) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      {/* params is runtime data under cacheComponents: await inside the boundary */}
      <Suspense fallback={<CollegeSkeleton />}>
        <CollegeContent params={params} />
      </Suspense>
    </div>
  );
}
