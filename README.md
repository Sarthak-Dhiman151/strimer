# Strimer

Verified student reviews and question-and-answer communities for Indian colleges. Reviews read like product scorecards, every college gets its own discussion community, and trust is enforced in the database: no fake reviews, no paid placement.

Working agreement for agents and contributors: [CLAUDE.md](./CLAUDE.md).

## What it does

- **Verified reviews only.** A reviewer must confirm a college email with a one-time code (or an admin-operated ID fallback). One review per person per college; edits are snapshotted to an audit log; nothing is silently deleted.
- **Structured scorecards.** Six aspect ratings (academics, faculty, placements, campus and hostel, campus life, value for money), pros and cons with a minimum length, and a would-choose-again verdict.
- **Honest ratings.** College averages and aspect breakdowns appear only after five verified reviews; below that the UI says so instead of showing a thin number.
- **Communities.** Every college has a feed with question, discussion, advice and event posts; the asker pins the best answer.
- **Real up and down votes.** Posts, comments and reviews carry net scores that can go negative; switching a vote is a single update; karma is the sum of a member's own post, comment and review scores.
- **Notifications.** In-app alerts for replies, accepted answers, upvotes, verification approval and moderation outcomes.
- **Moderation and abuse controls.** Report queue with logged moderator actions, per-user rolling rate limits on submissions, database-enforced bans, and a member-management screen for staff.

## Stack

- Next.js 16 (App Router, partial prerendering) with TypeScript strict mode
- Tailwind CSS v4 and shadcn-style UI primitives (no Radix dependency)
- Supabase: Postgres with row-level security on every table, email OTP auth, database triggers for aggregates, notifications, audit logs and rate limits
- Resend for transactional email, Cloudflare Turnstile for abuse protection (both configured at deploy time)
- Vitest unit tests, Playwright end-to-end tests, GitHub Actions CI

## Getting started

Requires Node.js 22+ and Docker (for the local Supabase stack).

```bash
npm install
cp .env.example .env.local   # Supabase URL and anon key, Resend, Turnstile
npx supabase@3.4.0 start     # local Postgres, Auth and API (Docker)
npx supabase@3.4.0 db reset  # apply migrations and seed data
npm run dev                  # http://localhost:3000
```

## Commands

| Command                       | What it does                                        |
| ----------------------------- | --------------------------------------------------- |
| `npm run dev`                 | Dev server at http://localhost:3000                 |
| `npm run build`               | Production build                                    |
| `npm run lint`                | ESLint (flat config)                                |
| `npm run typecheck`           | TypeScript, strict mode, no emit                    |
| `npm run format`              | Prettier write (Tailwind sorting)                   |
| `npm run format:check`        | Prettier check                                      |
| `npm run test`                | Vitest unit tests                                   |
| `npm run test:e2e`            | Playwright e2e (needs local Supabase stack + build) |
| `npm run gen:types`           | Regenerate database types from the local schema     |
| `npx supabase@3.4.0 db reset` | Local DB: migrations + seed (needs Docker)          |
| `npx supabase@3.4.0 test db`  | pgTAP access-rule tests (needs Docker)              |

## Database and tests

- `supabase/migrations/` holds the full schema history (ten migrations: core tables, email verification, notification triggers, rate limits, launch content, review edit log, rate-limit gaps, ban enforcement, vote directions, vote notification direction).
- `supabase/tests/` holds pgTAP suites (111 assertions) covering access rules, verification, notifications, rate limits, edit logging and voting; they run in CI on every pull request.
- Vitest covers rating display rules, validation, helpers and vote actions (72 tests).
- Playwright exercises the seeded directory, college pages, feeds, search and the navigation sidebar on desktop and mobile viewports.

## Project layout

```
src/app/            Routes: home, colleges, college tabs (overview, reviews,
                    community, placements), post threads, review editor,
                    verification, profile, notifications, admin, legal pages
src/components/     Site chrome, vote controls, sidebar, feed and card primitives
src/lib/            Supabase clients, data loaders, rating and validation logic
supabase/           Migrations, seed and pgTAP test suites
e2e/                Playwright specs
docs/               Deployment guide and image attribution
```

## Deployment

Staging and production setup (Supabase project, migrations, seed, auth configuration, Vercel, Resend DNS, Turnstile) is documented in [docs/deploy.md](./docs/deploy.md). Schema changes always land as migrations applied with `supabase db push` — never hand-edited SQL.
