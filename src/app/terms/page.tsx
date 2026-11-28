import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service · Strimer",
  description:
    "The rules for using Strimer: pseudonymous identity, verified badges, honest reviews and community conduct.",
};

const UPDATED = "November 2026";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Last updated {UPDATED}. Written for the MVP launch and to be reviewed by
        a lawyer before it is treated as a binding contract.
      </p>

      <div className="flex flex-col gap-8">
        <Section title="What Strimer is">
          <p>
            Strimer is a community platform for verified college reviews and
            discussions. Directory facts (ranks, fee ranges, admission routes)
            are curated from public sources, carry a source and a retrieval
            date, and are indicative only — always confirm with the institution.
            Placement figures are self-reported by individual verified members
            and are not official statistics.
          </p>
        </Section>

        <Section title="Your account and pseudonymous identity">
          <p>
            You sign in with an email and choose a public handle. Your handle is
            your only public identity — we do not display your email or any
            other personal detail. You must not pick a handle that impersonates
            another person, and you must not claim a college verification you
            did not earn.
          </p>
        </Section>

        <Section title="Verified badges">
          <p>
            The verified student or alumni badge means the holder completed a
            college email (or ID) verification for that college — it is an
            affiliation check, not an endorsement. Reviews from verified members
            carry the badge; unverified reviews are marked as such and a
            college&apos;s average rating appears only after 5 verified reviews.
          </p>
        </Section>

        <Section title="Community rules">
          <ul className="list-disc pl-5">
            <li>
              Be honest. Don&apos;t post reviews for colleges you have no real
              connection to.
            </li>
            <li>No harassment, hate speech, doxxing or personal attacks.</li>
            <li>
              No spam, referral farming or paid promotions disguised as posts.
            </li>
            <li>
              Don&apos;t share another person&apos;s private information —
              including screenshots of chats.
            </li>
            <li>
              One active review per college per person; keep it about the
              college, not about individuals.
            </li>
          </ul>
          <p>
            Breaking these rules can get content hidden or removed and accounts
            suspended. Moderation decisions are logged; you can appeal via the
            grievance contact published at launch.
          </p>
        </Section>

        <Section title="Content you post">
          <p>
            You keep ownership of what you write. You grant Strimer a
            non-exclusive licence to display, moderate and (within the platform)
            distribute your posts and reviews. If you want your content removed,
            contact us — we hide or remove reported content rather than silently
            deleting it, and we&apos;ll explain what happened.
          </p>
        </Section>

        <Section title="Age and parental consent">
          <p>
            Under-18 users may use Strimer with the verifiable consent of a
            parent or guardian, as required by the DPDP Act, 2023. We collect
            minimal data and publish our approach in the{" "}
            <a href="/privacy" className="underline underline-offset-4">
              Privacy Policy
            </a>
            .
          </p>
        </Section>

        <Section title="Disclaimers">
          <p>
            Strimer is provided &quot;as is&quot;. We don&apos;t guarantee that
            user-generated content is accurate, and we are not liable for
            decisions (admissions, applications, fees) made based on reviews or
            directory facts. Directory facts come from public sources and may be
            outdated — each fact shows its source and when we last checked it.
          </p>
        </Section>

        <Section title="Changes">
          <p>
            These terms may change as the product grows. Material changes will
            be announced on the site before they take effect.
          </p>
        </Section>
      </div>
    </div>
  );
}
