# Decisions log

Newest first. Each entry: what was decided, why, and what it changes. Add to this file every time a
real decision is made, so someone picking up the project later knows why things are the way they are.

---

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
- A **server-side worker** with a database-backed job queue (PostgreSQL + pg-boss) runs sending and
  sync. Not the Chrome extension, because Chrome can stop an MV3 background worker at any time
  (a lesson from Outreach Desk).
- **No automated warm-up network.** A managed ramp (rising daily caps with safety brakes) instead.
  Reason in `PLAN.md` section 6.10.
- **Open tracking off by default.**
- **No A/B testing, newsletters, list building or third-party SMTP**, as the owner asked.
