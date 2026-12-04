# Expanding Strimer beyond Delhi

Launch region is **Delhi/NCR** (team decision, 2026-11-26): the 15 seeded
colleges, seed users and launch content are all Delhi-focused. Nothing in the
schema is region-locked — `colleges` carries `city`/`state`, the directory has
a state filter, and full-text search covers name, city and state. Adding a new
region is therefore a **content-and-operations task, not a code task**, with a
few known scale limits listed at the end.

## When to add a region (gates, not dates)

Do not open a new region on a calendar. Open one when the previous region
passes these gates:

**Gate 0 — national readiness (once, before any expansion)**

- Lawyer review completed: DPDP Act 2023 compliance (minors are allowed on the
  platform, so data-minimisation holds), IT Rules grievance officer appointed
  and the contact published on the site.
- Email deliverability live: Resend sending from the production domain with
  SPF/DKIM/DMARC green — verification OTPs are the whole funnel.
- Backups enabled on the hosted project and restore tested; branch protection
  on `main`.
- Moderation runbook exists: report queue handled end-to-end, ban/unban
  practiced, escalation path for self-harm/harassment content decided.

**Gate 1 — Delhi maturity (before the second region)**

- At least ~60% of live Delhi colleges have 5+ verified reviews, so ratings
  are visible rather than "hidden" (the product's core promise).
- Sustained Q&A activity without seeding: questions answered by real verified
  seniors within a couple of days, for several consecutive weeks.
- Moderation SLA held for a month (reports resolved < 48h) by the current
  team without burnout.

**Per-wave gate (before each new region)**

- Moderation capacity: roughly one moderator per 10 active colleges, covering
  the new region's languages (Hindi + English to start; add regional-language
  report handling before Tamil/Telugu/Bengali-heavy waves).
- College research done for the wave (see below) — especially **official
  email domains**, which gate verification.
- Support channel monitored in the region's time zone.

Suggested wave order: **Delhi/NCR →** Mumbai, Pune, Bengaluru, Hyderabad,
Chennai, Kolkata (metro clusters, strong .ac.in domains) **→** top-200 NIRF
institutions nationally **→** state capitals **→** long tail.

## How to add a region (mechanics)

No migration is required for any step. Work top-down:

1. **Research the colleges.** For each one collect: official name, slug
   (kebab-case, unique), city, state, type (`government` | `private` |
   `deemed` — the enum on `colleges`), NIRF rank if any, fee range, a 1–3
   sentence description, and **official email domains** (from the college's
   own site; `.ac.in` / `.edu.in` domains are the verification funnel — a
   wrong domain means nobody can ever verify).
2. **Insert the rows.** Colleges are written via the service role only.
   Either append to `supabase/seed.ts` for local/staging (seed is 100% fake
   content, `.example` domains — never real students) or run INSERT batches
   against the hosted project through the Supabase connector
   (`execute_query`/`create_migration`), keeping each batch under ~32 KB and
   prefixing with service-role claims. Repeat `college_facts` rows per
   college (category/label/value/source) if facts are wanted on the overview
   page.
3. **Add campus photos.** Fetch one photo per college, resize to 1200px-wide
   mozjpeg q78 with sharp, save as `public/colleges/<slug>.jpg`, and record
   the source URL + licence in `docs/college-images.md` (Wikimedia/official
   sites preferred). Cards fall back to a monogram tile when a photo is
   missing, so this can lag the wave slightly.
4. **Regenerate nothing.** No schema change → no `gen:types`, no pgTAP
   updates. Rate limits, bans, notifications, votes and review rules apply
   unchanged.
5. **Moderation staffing.** Grant the moderator role to the region's
   moderators via `/admin` (service path), brief them on the runbook, and add
   the region to the weekly queue-check rota.
6. **Smoke the wave.** For each new college: `/c/<slug>` renders, the state
   filter on `/colleges` finds it, search matches name and city, and one real
   verification OTP round-trips through a real `.ac.in` address.
7. **Announce quietly.** Seed real usage through college-specific channels
   (student groups). Do **not** fabricate reviews for production — the
   trust model (one review per verified person per college, logged edits,
   visible moderation) is the product.

### Adding a single college (quick path)

Same as steps 1–4 and 6 for one row — useful for user-requested colleges
between waves. There is no admin UI for college creation yet; if demand
grows, an admin form (service-key insert with the same validation) is a
small follow-up.

## Scale notes (fix before wave 3, not now)

- `listColleges()` is **unbounded** — the directory renders every row. Fine
  for tens of colleges; add pagination (`.range()` + a page param) before the
  directory passes a few hundred.
- `listTrendingColleges()` folds the whole votes/posts/comments dataset in
  JS. Fine to ~1–2k rows; move the fold into a SQL view or materialised
  aggregate when the national dataset gets heavy.
- The homepage feed and listing pages fetch `limit` rows but unbounded
  history pages (`/community` at 25) are fine; deeper pagination can come
  with the directory change.
- Region landing pages (`/colleges?state=X` exists today) can become real
  pages later if SEO wants them; no schema work.
