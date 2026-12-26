# Decisions log

Newest first. Each entry: what was decided, why, and what it changes. Add to this file every time a
real decision is made, so someone picking up the project later knows why things are the way they are.

---

## 2026-12-26 · Google consent screen links live on a GitHub page

- **Decided by:** owner. Google requires a home page and privacy policy link to publish the app. The owner didn't want them on editorialhq.com (the agency site).
- **What it means:** they live at `https://talhamahmoodseo.github.io/` and `/outreach-privacy/`, from the public repo `talhamahmoodseo/talhamahmoodseo.github.io`.

## 2026-12-22 · Phase 0 build choices

- **Local runs use SQLite built into Node (`node:sqlite`); live runs use MySQL.** One query layer
  (Kysely) covers both, and the full test suite runs on both. Why: the owner tests on Windows, and a
  built-in database means nothing extra to install. Node 22.13+ is needed locally; on Hostinger
  SQLite is never loaded.
- **Team login is email + password** (scrypt-hashed, session cookie), not Google Sign-In as the plan
  first said. Why: Google Sign-In for the team would add the team's Google accounts to the same
  OAuth app (eating into its 100-user cap) and adds setup steps. It can be added later.
- **Gmail and Google sign-in are called directly over HTTPS (`fetch`), not through `googleapis`.**
  Why: that package is very large and we use about ten endpoints. A smaller install is safer on
  shared hosting. All Google errors pass through one place (`server/google/errors.ts`) that turns
  them into plain English and decides retries.
- **Demo mode (`FAKE_GOOGLE=1`)** runs the whole app against a simulated Gmail built into the app.
  It powers `start-demo.bat` and the automated tests. Demo data lives in its own folder.
- **Google's OAuth client ID and secret are entered in the app** (owner only) and stored encrypted
  in the database, not in a config file. Why: the owner can set it up from a screen with copy buttons
  for the exact redirect URI, and secrets never sit in files that could be committed.

## 2026-12-22 · Hosting: the owner's Hostinger Unlimited plan

- **Decided by:** owner (already pays for the plan; confirmed with Hostinger's support agent that a
  cron job can run every minute).
- **What it means:**
  - One Node.js app serves the web app and the API. Database is **MySQL** (Hostinger shared hosting
    has no PostgreSQL).
  - Hostinger doesn't allow always-running background programs, so there's **no 24/7 worker**. The
    engine runs in short **"ticks"**: hPanel cron calls `/api/cron/tick?key=…` every minute; each tick
    works for at most 50 seconds (Hostinger cuts requests at 120 s); a database lock stops two ticks
    overlapping. Locally the app runs the same tick itself every minute.
  - All engine state lives in the database, so a missed or killed tick only delays work. It never
    loses or doubles a send.
  - Limits we design around: MySQL 3 GB per database (lean inbox storage), no Docker and port 25
    likely blocked (no Reacher SMTP verification), one Node process.
  - **Move to a VPS only if a limit bites.** The code runs there unchanged.
- **Supersedes:** PostgreSQL + pg-boss + VPS from the core architecture entry below.

## 2026-12-22 · Sending accounts are 10 free @gmail.com accounts

- **Decided by:** owner.
- **What it means:**
  - Gmail is connected through our own Google Cloud OAuth app, set to **External** and published
    **"In production" without verification** (path B in `PLAN.md` section 4). Each account clicks
    through Google's "unverified app" screen once. Unverified apps can have up to 100 users in total.
  - The app must **never stay in "Testing" mode**: Google expires Testing-mode refresh tokens after
    7 days.
  - Google's docs don't state token lifetime for unverified apps "In production". **Phase 0 must
    prove tokens still work after day 8 on real accounts** before more is built.
  - Plan for about **20–50 cold emails a day per account** once warmed (roughly 200–500 a day in
    total). Google's 500/day consumer limit is a ceiling, not a target.
  - SPF/DKIM/DMARC and Postmaster Tools don't apply (Google manages gmail.com). Those features stay
    in the design only for custom-domain accounts added later.
- **Fallbacks if Google blocks path B:** App Passwords over IMAP/SMTP (path C), or move the accounts
  to Google Workspace (path A).

## 2026-12-22 · This repository is the platform's home

- **Decided by:** owner.
- **Why:** the project must be shareable. If the owner moves to another developer or AI assistant,
  everything (code, plan, decisions, status) must already be here.
- **What it means:** all work is committed and pushed here, and docs are kept current with the code.
  See `CLAUDE.md`.

## 2026-12-22 · Core architecture (proposed in the plan, accepted as direction)

- Send through the **Gmail API** (not SMTP, not Apps Script). Apps Script allows only 100 recipients
  a day on free Gmail and stops each run after 6 minutes.
- A **server-side engine** with a database-backed job queue runs sending and sync. (Originally
  PostgreSQL + pg-boss; replaced by MySQL + cron ticks, see the Hostinger entry above.) Not the Chrome extension, because Chrome can stop an MV3 background worker at any time
  (a lesson from Outreach Desk).
- **No automated warm-up network.** A managed ramp (rising daily caps with safety brakes) instead.
  Reason in `PLAN.md` section 6.10.
- **Open tracking off by default.**
- **No A/B testing, newsletters, list building or third-party SMTP**, as the owner asked.
