# Deploy: staging (and production) setup

This guide turns the app from local-only into a hosted staging environment. Budget ~30 minutes; steps marked **(you)** need the Supabase/Vercel/Resend dashboards, everything else is done in the repo.

## 1. Supabase staging project — ALREADY PROVISIONED (2026-11-25)

The staging project exists and is fully initialised via the Supabase API — **no CLI linking, migration push, seeding or dashboard clicking is needed for steps 1.1–1.4**:

- **Project**: `tilokgtaebgofurufxiy` (org `strimer`) — URL `https://tilokgtaebgofurufxiy.supabase.co`, DB host `db.tilokgtaebgofurufxiy.supabase.co`, region `ap-southeast-2` (Sydney), Postgres 17.
- **Migrations**: all 6 files from `supabase/migrations/` applied in order (`init` → `email_verification` → `notification_triggers` → `rate_limits` → `launch_content` → `review_edit_log`); schema verified (14 RLS tables, 27 policies, 25 triggers).
- **Staging seed**: loaded from `supabase/seed.sql` via the service role — 15 colleges, 62 sourced facts, 10 demo users, 8 verifications, 6 reviews, 4 placement reports, 22 posts, 10 comments, 21 votes, 4 follows, 1 open report; `u…109` (`meghna.iyer@gmail.example`) is the demo moderator; all accounts backdated so the new-account rate limit never fires in demo flows. (The compact staging set mirrors the repo seed's core content; the 300-post bulk filler is local-dev only.)
- **Auth config**: Site URL `https://strimer-staging.vercel.app` (the anticipated staging domain — **update it via the dashboard if the actual Vercel domain differs**), redirect allow-list `https://strimer-staging.vercel.app/**` + `http://localhost:3000/**`, JWT expiry 3600s, email-only auth, signups on, OTP not auto-confirmed, refresh-token rotation on (reuse interval 10s).
- **API keys**: legacy `anon` + `service_role` keys are active (plus new-style `sb_publishable_…` / `sb_secret_…` pairs). Copy their values from Project Settings → API (or the connector output) — the anon key is public by design, the service key never leaves the server.

Remaining in this section: **only step 5 (Resend SMTP)** — Supabase's built-in email sender works for smoke tests but is rate-limited and unbranded.

1. ~~Create a project~~ ✅ done (above).
2. ~~Push migrations~~ ✅ done (above).
3. ~~Seed staging~~ ✅ done (above).
4. ~~Auth URL configuration~~ ✅ done (above; revisit only if the Vercel domain changes).
5. **(you)** Email (Authentication → SMTP): enable custom SMTP with **Resend** credentials (step 3) so OTP emails come from your domain instead of Supabase's limited built-in sender.

## 2. Vercel

1. **(you)** Import the GitHub repo into Vercel; framework preset detects Next.js automatically.
2. Environment variables (Project → Settings → Environment Variables) — set for **Preview** and **Production**:

   | Name                                                      | Value                                                                                                                        |
   | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`                                | `https://tilokgtaebgofurufxiy.supabase.co`                                                                                   |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY`                           | staging anon key (Project Settings → API; public by design)                                                                  |
   | `SUPABASE_SERVICE_ROLE_KEY`                               | staging service key (server-only; used later by moderation/admin code)                                                       |
   | `RESEND_API_KEY`                                          | from step 3                                                                                                                  |
   | `EMAIL_FROM`                                              | e.g. `Strimer <no-reply@yourdomain.com>`                                                                                     |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Turnstile bot protection on login + new posts (live since the trust step; verification is skipped while the secret is unset) |
   | `NEXT_PUBLIC_SITE_URL`                                    | `https://strimer-staging.vercel.app` (must match the actual staging domain) — used by sitemap.xml / robots.txt               |

3. Every pull request gets a preview deployment; `main` deploys staging. Promotion to production is a separate Vercel project pointing at the production Supabase project — never share a database between environments.

## 3. Resend

1. **(you)** Create a Resend account, add your sending domain, and add the SPF/DKIM DNS records it shows (required for OTP deliverability — the spec calls this out for launch).
2. **(you)** Create an API key (for Vercel, step 2) and SMTP credentials (for Supabase SMTP, step 1.5).
3. App-side notification emails (replies, answers) will call Resend via the server; that code arrives with the notifications step and uses only `RESEND_API_KEY` on the server.

## 4. Verify the deployment

- Open the Vercel preview → `/colleges` shows the 15 seeded Delhi institutions; `/colleges?q=law` narrows to National Law University Delhi (Postgres full-text search); `/c/iit-delhi` shows its rating (5 verified reviews in seed data), `/c/nlu-delhi` shows "rating hidden" (no reviews) — rule 5 working in production code paths.
- `/c/iit-delhi/placements` shows the seeded self-reported figures and the "verified members only" card for anonymous visitors.
- `/sitemap.xml` lists the directory with the `NEXT_PUBLIC_SITE_URL` base; `/privacy` and `/terms` render.
- `/login` with any email: OTP arrives via Resend; sign in and the header shows your handle.
- `/verify`: pick a college, use an address on its `email_domains` list (the seeded Delhi institutions use their real public domains), confirm the code, land on the profile with the badge. A foreign domain must be rejected with the "not an accepted domain" error.

## 5. Decision: verification is email-OTP only at launch (no ID uploads)

**Decision (2026-11-29, Tier 2):** verification at launch uses ONLY the
college-email OTP flow. The ID-fallback path stays in the schema
(`verifications.method = 'id'` + `id_document_path`) and in the admin queue,
but there is deliberately **no storage bucket, no user-facing upload UI and no
moderator document viewer**. Until that is built (if ever), an ID-fallback
verification is an admin-operated manual flow: the student sends proof through
a support channel, a moderator decides, and the verification row is created
via the service key with the document never stored on our servers.

Why: the seeded Delhi institutions all use their real public email domains, so
email OTP covers every launch college; storing government IDs creates a DPDP
data-protection obligation the lawyer review hasn't cleared; and the storage
bucket + signed-URL viewer is real work that nothing at launch needs. Revisit
only if a college without usable email domains must be supported.

## 6. After first deploy (checklist)

- [ ] Turn on Supabase backups (staging) and confirm a restore works before production exists.
- [ ] Add branch protection on `main` (PR required + the CI checks — now including the `pull_request` trigger, which works once this workflow file is on `main`).
- [ ] Point Sentry and an uptime check at the home page and one college page (monitoring step).
- [ ] Never run SQL by hand against staging/production for schema changes — migrations only, staging first, backup before production migrations.

## Legal decisions to confirm with a lawyer before public beta

- **Minors are allowed on the platform** (team decision). DPDP Act 2023 applies stricter consent/notice rules for under-18 users: confirm the verifiable-parental-consent mechanics required, keep data minimisation (we collect only handles + hashed college emails — no names, birthdates or phone numbers), and reflect it in the Privacy Policy and Terms.
- `/privacy` and `/terms` are DRAFTED (launch content step) with the DPDP under-18 section marked as a reviewer note — lawyer review still required before they are treated as binding.
- Defamation/takedown/appeal process and the IT Rules 2021 grievance-officer publication (see spec's trust & legal section).
- Source-and-date labelling for pre-filled college facts: implemented in `college_facts` (every fact row carries `source_label`, `source_url` and `retrieved_at`, rendered on the college page).
