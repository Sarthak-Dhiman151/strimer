import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy · Strimer",
  description:
    "What Strimer collects, what it never collects, and how moderation works.",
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

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Last updated {UPDATED}. This document is written for the MVP launch and
        will be reviewed by a lawyer before it is treated as a binding policy.
      </p>

      <div className="flex flex-col gap-8">
        <Section title="What we collect">
          <p>
            <strong className="text-foreground">A login email.</strong> Used
            only to sign you in with one-time codes. It is stored by our
            authentication provider and is never shown on your profile or shared
            publicly.
          </p>
          <p>
            <strong className="text-foreground">
              A hash of your college email.
            </strong>{" "}
            To verify you study or studied at a college, we email a one-time
            code to your official college address. We store only a cryptographic
            hash of that address — not the address itself — together with your
            college, kind (student/alumni) and batch.
          </p>
          <p>
            <strong className="text-foreground">Content you publish.</strong>{" "}
            Reviews, community posts, comments, votes and self-reported
            placement figures you choose to submit.
          </p>
        </Section>

        <Section title="What we never collect">
          <p>
            No real names, phone numbers, birthdates, government IDs or precise
            location. Your public identity is a pseudonymous handle of your
            choice. We do not run advertising trackers.
          </p>
        </Section>

        <Section title="Minors and parental consent (India, DPDP Act 2023)">
          <p>
            Strimer is open to students, including those under 18. Indian law
            (the Digital Personal Data Protection Act, 2023) requires verifiable
            parental consent before processing children&apos;s personal data,
            along with extra duties for such users. We collect as little data as
            possible (a login email, hashed college emails, your content) and
            are implementing under-18 consent mechanics. Until that flow is
            fully in place, under-18 users should use the platform with a parent
            or guardian&apos;s involvement and consent.
          </p>
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-foreground/80">
            <strong className="text-foreground">Reviewer note:</strong> this
            section is a placeholder that will be finalised with counsel as part
            of launch sign-off.
          </p>
        </Section>

        <Section title="How your content is moderated">
          <p>
            Anyone can report a review, post or comment. Moderators review
            reports and can hide or remove content that breaks the rules. Hidden
            and removed content stays in an internal audit trail — nothing is
            ever hard-deleted — but it stops being visible to the public. You
            can email the grievance officer (published at launch per IT Rules
            2021) to appeal a decision.
          </p>
        </Section>

        <Section title="Where your data lives">
          <p>
            Data is stored with our hosting and database providers (Supabase /
            PostgreSQL) and the site is served via Vercel. Email delivery uses
            providers such as Resend. We do not sell your data.
          </p>
        </Section>

        <Section title="Deleting your account">
          <p>
            You can request account deletion via the grievance contact. Your
            login email and profile are removed; published posts and reviews are
            anonymised (attributed to a deleted handle) rather than silently
            erased, so the community record stays honest.
          </p>
        </Section>

        <p className="text-sm text-muted-foreground">
          Questions about privacy? Reach the team via the contact published on
          the{" "}
          <Link href="/terms" className="underline underline-offset-4">
            Terms
          </Link>{" "}
          page at launch.
        </p>
      </div>
    </div>
  );
}
