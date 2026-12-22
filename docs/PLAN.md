# EditorialHQ Outreach: research and product plan

Version 3, 22 December 2026. Status: **Phase 0 built. Waiting for the real-account test (section 14).**

**Decided since version 1** (full log in [DECISIONS.md](DECISIONS.md)):
- Sending accounts: **10 free @gmail.com accounts**, no Google Workspace. That means OAuth **path B** (section 4).
- This repository (`talhamahmoodseo/gmassqw`) is the home of the platform. All code and docs live here, so the project can be handed to anyone.
- **Hosting (version 3):** the owner's existing **Hostinger Unlimited** plan. Node.js app + MySQL + a cron job that runs the engine every minute. No VPS, no Docker, no PostgreSQL. Locally the same app runs on Windows with a built-in database file. Details in sections 5, 10 and 12.

---

## The short version

**What we're building.** One outreach platform for EditorialHQ: a web app, a background sending engine and a Gmail Chrome extension, all sharing one database. It runs campaigns across all ~10 Gmail accounts as one system. It handles follow-ups in the same thread, keeps every reply in one inbox, and remembers every site you've ever contacted, from any account.

**The three big decisions:**

1. **Sending goes through the Gmail API, not SMTP and not Apps Script.** Emails go out from Google's own servers, exactly like typing them in Gmail. That's the same approach GMass uses. Apps Script caps free Gmail accounts at 100 recipients a day and kills scripts after 6 minutes, so it can't run a platform.
2. **The server does the work, not the Chrome extension.** Your own Outreach Desk notes already found the problem: Chrome can shut down an extension's background worker at any time. A scheduler that sends emails at 2:47pm can't live there. The extension becomes a window into the platform from inside Gmail.
3. **Everything is free and open-source, and it runs on the Hostinger plan you already pay for.** Hostinger doesn't allow always-running background programs, so a cron job wakes the engine every minute instead. If we ever outgrow Hostinger's limits, the same code moves to a small VPS (about $5–7 a month). Details in section 12.

**What it costs to run:** $0 extra on your existing Hostinger plan, plus the Google accounts you already have. No per-seat SaaS fees, no paid APIs, no third-party sending services.

**Decided:** 10 free @gmail.com accounts. We connect them through our own private Google Cloud app, which Google leaves unverified (path B in section 4). Phase 0 proves this works on your real accounts before anything else is built.

**Still open:** see the [questions at the end](#questions-before-we-start).

---

## 1. What I studied

**GMass:** the 18-step product tour at gmass.co/tour and the feature pages it links to. That covered personalization, auto follow-ups, the Google Sheets integration, MultiSend (multi-account sending), Gmail limit handling, scheduling, verification, bounce management, send-as-reply, reporting, reply management, deliverability tools and the settings box. I also read the dashboard guide, the privacy page (how GMass stores data), the conditional content syntax and their manual warm-up guide.

**Google's rules:** Gmail sending limits (consumer and Workspace), the Gmail API quota table, OAuth scope classifications, refresh-token expiry rules, the unverified-app user cap, Gmail push notifications, Sheets API limits, Apps Script quotas, the bulk sender guidelines, and the Postmaster Tools API.

**Infrastructure:** free tiers of Supabase, Neon, Cloudflare Workers, Render, Fly.io, Vercel and Railway. Open-source verifiers (Reacher, AfterShip). The pg-boss job queue. InboxSDK and gmail.js for Gmail extensions. Manifest V3 rules.

**Your code:** I looked at all your GitHub repos. `gmassqw` is empty. `guestoutreaching-` and `chromeoutreaching` both contain **Outreach Desk**, your guest-post prospecting extension (v0.13 and an older copy). The other two repos hold a website zip and nothing. **I didn't find the email-sending tool itself.** Its own docs say "The owner has a separate bulk sender", but that code isn't in any repo I can see. Section 3 reviews Outreach Desk. If you share the sender (repo or zip), I'll review it too before Phase 1. The plan below doesn't depend on it.

---

## 2. GMass: how it works and what we take

### How GMass is built

- A Chrome extension that lives inside Gmail. A **GMass button** sits next to Gmail's Send button, with an arrow that opens a **settings box**: schedule, follow-ups, speed, MultiSend, verification, send-as-reply, tracking.
- A **web dashboard** (gmass.co/dashboard) for reports and account-level settings.
- It connects accounts with Google OAuth and sends **through Gmail, from Google's IPs**. A campaign is literally a Gmail draft until it sends. Reports and bounces appear as **Gmail labels** (GMass Reports, Bounces, Replies, Over Limit).
- Its servers store recipient addresses and reporting records. Gmail itself holds the drafts and sent messages.

### Feature by feature: keep, adapt or skip

| GMass feature | For EditorialHQ | Why |
| --- | --- | --- |
| Mail merge with `{FirstName\|there}` fallbacks | **Keep** | Core. Same syntax idea. |
| Conditional content `{{If ...}}` | **Keep** | Different pitch per niche or site type. |
| Spintax `{{spin}}` | **Keep, simplified** | Helps 10 accounts not send identical text. It's variation, not A/B testing. |
| Auto follow-ups, unlimited stages, own delays | **Keep** | Core. |
| Follow-up triggers on "no open" / "no click" | **Skip** | Needs tracking pixels. Reply-based is what matters for link building. |
| Domain-level stop (one reply stops the domain) | **Keep, default on** | An editor replying from editor@ should stop the follow-up to info@. |
| Live edit of running campaigns | **Keep** | |
| Google Sheets connect, filter, auto-send to new rows | **Keep** | Core. Plugs straight into Outreach Desk's output Sheet. |
| Sheet write-back (Replied, Bounced columns) | **Keep** | Your team already lives in Sheets. |
| MultiSend: one campaign split across accounts | **Keep and go further** | GMass splits evenly. We rotate by each account's remaining capacity, warm-up stage and health. |
| Per-account daily caps | **Keep** | |
| Follow-ups from the same account as the first email | **Keep** | Has to, for threading. |
| Skip accounts that recently hit Google's limit | **Keep** | Automatic pause until the limit resets. |
| Schedule, repeat, skip weekends, holidays, daily window | **Keep** | Per account, in its own time zone. |
| Throttling (random delay between sends) | **Keep** | Random gaps, never bursts. |
| Verify before sending | **Keep, better** | GMass admits its own verifier is "probably not as accurate" as specialist tools. We add your own bounce history and DNC list on top. |
| Bounce list, hard vs soft, "treat blocks as bounces" | **Keep** | Global suppression across all accounts. |
| Send as reply ("last conversation" or a past campaign) | **Keep, better** | GMass can't use "last conversation" with MultiSend. We can, because we store every account's history. |
| Campaign reports: sent, replies, bounces, blocks | **Keep** | |
| Open and click tracking | **Off by default, optional later** | See section 6.13. Pixels hurt cold-email deliverability and opens are unreliable. |
| The Reply Project (all replies in one place, templates) | **Keep, as the unified inbox** | It's the heart of our product, not a side page. |
| Sentiment scoring | **Adapt** | Link-building-specific labels instead: interested, price quote, not interested, out of office. |
| Spam Solver (seed inbox test) | **Adapt** | Free version using our own test inboxes. |
| Suppression: skip anyone emailed in N days | **Keep, default on** | At domain level, across all accounts. |
| Segment from past campaign ("replied", "didn't reply") | **Keep** | e.g. re-pitch everyone who didn't reply 6 months ago. |
| Send test / send all stages to yourself | **Keep** | |
| SMTP rerouting, SendGrid, transactional relay | **Skip** | You asked for no third-party SMTP. |
| A/B testing | **Skip** | As requested. |
| Unsubscribe links, polls, countdown timers, newsletters | **Skip** | Marketing features. |
| List builder from Gmail | **Skip** | As requested. Outreach Desk does prospecting better. |
| Automated warm-up | **Not offered by GMass any more** | GMass shut theirs down in early 2023. Section 6.10 explains. |

---

## 3. Your existing tools: what we reuse, improve or replace

### Outreach Desk (prospecting extension, v0.13)

Outreach Desk finds publisher sites, qualifies them, finds emails, checks DA/DR from your SEO extension, checks whether you've already emailed them, and writes results to a Google Sheet. It never sends email, by design.

**Reuse (ideas and patterns, proven the hard way):**

- **The product rulebook idea** (`docs/PRODUCT-STRUCTURE.md`). Each section has one purpose, and there's one rule for where new features go. The platform gets the same thing from day one, so it never turns "unplanned".
- **One retry policy and one connection health model.** Every Gmail account and Sheet connection gets `ready / degraded / error` plus the real error message. The same record feeds every screen, so two screens can't disagree.
- **Plain-English errors.** Never a raw API error code in the UI.
- **The Sheet upsert rule** from `Code.gs`. Match rows on a key, update instead of duplicating, and **never overwrite the team's own Status and Notes columns**. Sheet write-back works the same way.
- **The "already contacted, so skip the whole domain" rule.** It becomes a platform-wide rule.

**Improve:**

- **"Email history" today** means one Apps Script deployment per Gmail account, searched over HTTP, with caching and transient 404s. Once the platform syncs all mailboxes, Outreach Desk can ask the platform one question ("has anyone at EditorialHQ emailed this domain?") and get an instant answer covering all accounts. The Apps Script per mailbox goes away.
- **Output to Sheet becomes optional.** Outreach Desk can push qualified sites straight into a platform campaign or contact list. The Sheet route still works.

**Replace:** nothing. It stays a separate extension for now, signed into the same platform. Merging the two extensions can come later if it makes sense.

**Lesson carried over:** its open problem B. An MV3 service worker can be killed by Chrome mid-job, so jobs need a durable queue. That's exactly why the sending engine lives on a server with a database-backed job queue.

### The bulk sender

Not found in your repos, as mentioned. Once I see it, I'll list what to keep. Things like your Sheet formats, template habits and any sending logic you've tuned are worth carrying over even if the code isn't.

---

## 4. The hard limits (read this before believing any outreach tool)

These come from Google's own pages, read on 22 Dec 2026.

### Gmail sending limits

| | Free @gmail.com | Google Workspace |
| --- | --- | --- |
| Emails per day | About 500 ("more than 500 emails sent in a day" triggers the block) | 2,000 per user (500 on trial accounts) |
| Unique external recipients per day | n/a | 2,000 |
| Recipients per message (API) | 500 | 500 |
| When exceeded | Blocked 1 to 24 hours | Blocked up to 24 hours. Receiving still works. |

**These are ceilings, not targets.** For cold outreach the safe zone is much lower: roughly 20 to 50 a day for a newer account, and 50 to 100 for a mature, healthy one. With 10 accounts that's about **300 to 800 cold emails a day** (about 6,000 to 16,000 a month), which is plenty for link building. The platform enforces your own caps well below Google's.

**For your setup (10 free @gmail.com accounts) plan on the lower end: about 20 to 50 a day per account once warmed, so roughly 200 to 500 a day in total.** Free accounts get less benefit of the doubt from Google than paid Workspace accounts. Cold outreach that draws complaints or many bounces can get a free account restricted or asked for phone verification. We'll start low and raise caps only when an account's bounce and reply numbers stay healthy.

**Google's bulk sender rules** kick in at about 5,000 messages a day to personal Gmail addresses from one domain. Then SPF, DKIM, DMARC, one-click unsubscribe for marketing mail, and a spam rate under 0.3% are required. You'll likely stay under that line, but **SPF and DKIM are required for everyone**, and we'll check them for each domain automatically. Google says to keep spam complaints under 0.1%.

### Gmail API quotas

- Free on the default Standard tier. Per user: 6,000 quota units a minute. One send costs 100 units, so the limit is 60 sends a minute per account. That's irrelevant at our volumes. Checking for new mail (`history.list`) costs 2 units.
- **Watch item:** Google's quota page now mentions a paid "Scaled Tier" with billing starting 1 April 2027, alongside the free Standard tier. Our volume is tiny and Standard is the default. We'll re-check before launch.

### Account authorization (OAuth): the part that matters most

To send **and** read replies, we need Gmail scopes Google classifies as:

| Scope | What it allows | Google's class |
| --- | --- | --- |
| `gmail.send` | Send only | Sensitive |
| `gmail.readonly` | Read mail | Restricted |
| `gmail.modify` | Read, send, label, archive | **Restricted** |
| `spreadsheets` | Read/write Sheets | Sensitive |
| `drive.file` | Only files the user picks | Non-sensitive |

A unified inbox needs `gmail.modify`, a **restricted** scope. Normally a public app with restricted scopes must pass Google verification **plus a paid third-party security assessment (CASA), renewed every 12 months**. We don't need that, because this is a private tool for your own team:

- **Path A (not your case): all accounts in one Google Workspace organisation.** Make the OAuth app **"Internal"**. No verification, no user cap, normal long-lived tokens. **Best option.** (Workspace can hold several domains in one organisation.)
- **Path B (your case, decided): free @gmail.com accounts, or accounts spread across several Workspace organisations.** Make the app **"External"** and publish it **"In production" without verification**, under Google's personal-use exception ("only a few users, all of whom are known personally to you"). Each account sees a one-time "Google hasn't verified this app" screen; you click through it. Unverified apps are capped at **100 users in total**, which is fine for you.
  - **Never leave it in "Testing" mode.** Google's docs say Testing-mode refresh tokens **expire after 7 days**. That would mean reconnecting all 10 accounts every week. Your Outreach Desk notes ran into exactly this.
  - Google's docs don't explicitly say how long tokens last for unverified apps "In production". Normal long-lived tokens are the widely reported behaviour, but **I'll prove it in Phase 0** with real accounts held past day 8 before we build on it.
- **Path C: fallback connector.** IMAP/SMTP with an App Password (needs 2-Step Verification). No Google Cloud project at all, but less precise threading, no Gmail labels API, and Google could restrict app passwords further. Kept as a backup connector only. I haven't verified current app-password policy this session.

**Tokens also die when:** the account password changes (with Gmail scopes), the token sits unused for 6 months, or more than 100 tokens are issued for one account. The platform watches for this and shows "Reconnect needed" on that account instead of failing silently.

### Apps Script (why it can't be the engine)

Apps Script allows **100 email recipients a day on free Gmail** (1,500 on Workspace), **6 minutes per run**, and 90 minutes a day of trigger time on free accounts. That's fine for a small helper, not a platform.

### Google Sheets API

300 reads a minute per project and 60 per user, free. Checking 20 connected Sheets every 5 minutes uses a tiny fraction.

---

## 5. Architecture

```
                    ┌──────────────── Hostinger (Node.js app + MySQL) ────────────────┐
  Browser ─────────►│  Web app (React)  ◄──►  API (Node/Fastify)  ◄──►  MySQL          │
  (you + team)      │                              ▲                     ▲  (all data,  │
                    │                              │                     │   job tables)│
  Gmail tab ───────►│  Chrome extension ───────────┘        Engine "tick" (Node)        │
  (extension)       │                                         • scheduler + sender      │
                    │                                         • sync: replies, bounces  │
  hPanel cron ─────►│  every minute: /api/cron/tick ─────────► • sheets: new rows       │
  (* * * * *)       │                                         • health checks           │
                    └────────────────────────────┬────────────────────────────────────┘
                                                 │ OAuth tokens (encrypted at rest)
                              ┌──────────────────┼───────────────────┐
                              ▼                  ▼                   ▼
                       Gmail API (10 accounts)   Sheets API     DNS (MX checks)
```

On your Windows PC the same app runs with a local database file, and it runs the engine itself every minute while its window is open.

### How the pieces work together

- **Web app.** Where you plan, run and review everything: campaigns, inbox, templates, accounts, reports.
- **API.** The only thing that touches the database. The web app and the extension both talk to it. Team login is email + password (owner and invited team members). Google Sign-In for the team can be added later.
- **Engine ("tick").** Hostinger doesn't allow always-running background programs, so the engine works in short runs. Every minute a cron job calls the app; each run works for at most 50 seconds (Hostinger cuts requests off at 120), then stops. A lock in the database makes sure two runs never overlap. In each run it checks which sends are due, picks the right account, sends through the Gmail API and records the result. It also asks each account "anything new since last time?" (`history.list`, 2 quota units) to pick up replies and bounces. All jobs and their state live in MySQL, so a restart or a missed minute never loses or doubles a send.
- **Gmail accounts.** Each one is connected once with OAuth. Sent emails show up in that account's Gmail Sent folder with an `EditorialHQ/<campaign>` label, so Gmail and the platform always agree. Replies arrive in Gmail as normal and the platform picks them up.
- **Google Sheets.** A campaign can be fed by a Sheet. The engine polls for new rows and writes status columns back.
- **Chrome extension.** Inside Gmail, it shows the platform's knowledge next to the email you're reading (site, deal stage, other conversations, sequence status). It also lets you start campaigns, insert templates or attach a follow-up sequence from the compose window. It never holds Gmail tokens. It calls our API.

### Sending safety rules (built into the engine)

1. **Idempotent sends.** Each send gets a unique ID that's stored before and after the API call. After a crash, the engine searches that account's Sent mail for the Message-ID before retrying, so a recipient never gets the same email twice.
2. **Account guard.** Daily cap, sending window, random gap (e.g. 2 to 6 minutes), warm-up stage. "Daily limit exceeded" from Google pauses that account until the reset. A bounce spike pauses it and alerts you.
3. **Recipient guard.** Skip anyone who is bounced, on the DNC list, already in an active sequence, or at a domain contacted by any account in the last N days (default 60, adjustable). No two emails to the same domain within a short window.
4. **Thread guard.** Follow-ups always go from the account that sent step 1, in the same Gmail thread, with correct `In-Reply-To` and `References` headers.

---

## 6. Feature plan: how, what it uses, limits, cost

Every feature below runs on free, open-source code. "Cost" means extra running cost beyond the server.

### 6.1 Campaign management

- **Do:** create, edit, duplicate, pause, resume, stop, archive, schedule. Edit a scheduled campaign right up to its first send, and edit a running one too (only future sends change). Campaigns belong to a **client/project**, since you're an agency.
- **Estimated finish date.** "1,200 recipients on 8 accounts at 40/day each: last first-touch on 14 Jan, last follow-up on 28 Jan." Calculated from real capacity, not guessed.
- **How:** campaigns, steps and recipients live in the database (MySQL). Each recipient has a clear status: queued → scheduled → sent (step n) → replied / bounced / finished / stopped / skipped (with the reason).
- **Free tech:** MySQL, the engine's own job tables. **Limits:** Gmail caps per account. **Cost:** none.

### 6.2 Multi-account distribution and schedules

- Pick accounts for a campaign (or "all healthy accounts"). New first-touch emails go to whichever account has the most remaining safe capacity today. Follow-ups stay with their original account.
- Per account: daily cap, sending days and hours in its own time zone, random gap range, warm-up ramp, holidays, pause switch.
- Rotation respects each account's warm-up stage, so a 2-week-old account automatically gets fewer sends.
- **Limits:** if every account is full, sends roll to the next day and the finish date updates. **Cost:** none.

### 6.3 Personalization and preview

- Variables from any column: `{first_name|there}`, `{site_name}`, `{domain}`, `{topic_idea}`.
- Conditions: `{{if niche = "tech"}} … {{else}} … {{end}}`.
- Variation: `{{spin}}Hope you're well{{or}}Hope your week's going well{{end}}`.
- Built-ins: `{sender_first_name}` (from the sending account), `{today}`, auto first name from the address where it's safe.
- **Preview:** step through real rows and see exactly what each person gets, from which account, and when. Before launch, the review screen warns about problems, e.g. "14 rows have no first name, so the fallback will be used" or "3 rows have broken variables".
- Send a test of all steps to yourself.
- **Free tech:** LiquidJS (MIT) underneath, with our simpler syntax on top. **Cost:** none.

### 6.4 Templates and library

- Folders and tags, per client or niche. Types: first pitch, follow-up, **sequence template** (all steps together) and **snippet** (short reply blocks for negotiation: pricing, guidelines, payment terms).
- Version history, so an edit doesn't silently change running campaigns.
- Usage stats per template: sent, reply rate, positive reply rate. That's visibility, not A/B testing.
- Rich text editor with a variable picker. Plain-text-looking emails by default (better for cold outreach).
- **Free tech:** TipTap editor (MIT core). **Cost:** none.

### 6.5 Automatic follow-ups

- Visual sequence builder: step 1, wait 3 business days, step 2, wait 5, step 3.
- Stops automatically on reply, **including replies from anyone at the same domain** (switchable), on bounce, or when added to DNC.
- **Out-of-office detection:** a holiday auto-reply doesn't count as a real reply. The sequence pauses and resumes after the return date (read from the message where possible, otherwise +7 days).
- In the same thread by default, or as a new thread per step.
- Pause or edit a sequence. Edits apply to everyone's future steps. Stop one recipient manually from the inbox, the campaign or the extension.
- **How reply detection works:** sync sees a new message in a thread we sent, from someone other than us, and that isn't a bounce or an auto-reply. Auto-replies are spotted by their standard headers (`Auto-Submitted`, `X-Autoreply`, `Precedence: auto_reply`) plus common phrases.
- **Cost:** none.

### 6.6 Send as reply

- "Send as reply to the last conversation with this person": the platform finds the latest thread with that address across **all** accounts and sends from the account that owns that thread. If none exists, it sends a new email (or skips, your choice).
- "Reply into threads from campaign X": perfect for re-pitching last year's contacts.
- **Limit:** only works for threads the platform has synced. Initial sync can go back as far as you choose (e.g. 12 months).

### 6.7 Google Sheets integration

- Connect a Sheet and a tab, map columns (email, first name, domain, any custom field), and add filters (e.g. `Status = Ready`, `DR > 20`).
- **Watch for new rows:** polled every 5 to 15 minutes. New qualifying rows join the campaign automatically, with the same dedupe and DNC checks.
- **Write-back:** adds or updates columns like EHQ Status, Sent at, Account, Replied, Bounced and Last activity. It never touches your own columns.
- Works straight away with Outreach Desk's output Sheet.
- **Free tech:** Sheets API with the same Google sign-in (`spreadsheets` scope, or non-sensitive `drive.file` with Google's file picker). **Limits:** 60 reads a minute per user. **Cost:** none.

### 6.8 Unified inbox

- **One inbox for all accounts.** Folders: Inbox, **Needs reply**, Campaign replies, Sent, Drafts (synced from Gmail), **Scheduled** (our queue), Follow-ups due, Bounces and auto-replies (kept out of the way), Archived.
- Filters: account, campaign, client, reply type, deal stage, assigned to, unread. Full-text search over everything.
- **Actions:** reply or forward from the right account (in thread), archive, mark read, star, snooze, assign to a teammate, private note, insert snippet, move deal stage, stop sequence, add to DNC. Changes sync back to Gmail (read, archive, labels).
- Activity history on every conversation: when each step was sent, from which account, bounces, notes, stage changes.
- Keyboard shortcuts (j/k move, r reply, e archive, s snooze, a assign).
- **Reply labels** (rule-based first, optional AI later): Interested, Price quote, Asks for guidelines, Not interested, Out of office, Bounce, Other. **Price extraction:** "$80" or "USD 120 per post" is pulled out and shown on the deal.
- **How:** the engine syncs message headers and text into MySQL. The first sync covers the last N days, then it updates every 1 to 2 minutes. Attachments are fetched from Gmail on demand, never stored.
- **Limits:** "near real-time", meaning within a couple of minutes. Instant push via Google Pub/Sub can be added later; Google says to keep polling as a backup anyway. **Storage:** Hostinger caps each MySQL database at 3 GB. Full copies of every email would pass that within a year, so the inbox stores headers and plain text only (no HTML copies, no attachments) and keeps full text for about 12 months; older emails open live from Gmail. The app will show how full the database is. **Cost:** none.

### 6.9 Email account management

- Connect, reconnect or remove accounts. Each account card shows status (Healthy / Ramping / Paused / Limit reached / Reconnect needed), today's sends against its cap, a 14-day sending chart, bounce rate, reply rate and the last error in plain English.
- Settings per account: cap, window, gap, time zone, signature, display name, warm-up plan, assigned teammate.
- **Domain health** for every sending domain: SPF, DKIM and DMARC records checked by DNS lookup, plus MX. Shown as pass/fail with the fix. *With free @gmail.com accounts, Google manages gmail.com's records, so there's nothing for you to set up. This check only matters if you add custom-domain accounts later.*
- Pause or resume any account instantly. Its pending sends move to other accounts (first touches only).

### 6.10 Warm-up: what's realistic

**The honest picture:**

- **GMass ran a free automated warm-up and shut it down in early 2023.** They say Google told them to stop or lose Gmail API access. That's GMass's own account; I couldn't confirm it with Google. Their privacy page now says "GMass does not provide email warming services for Google accounts."
- GMass also reports that in late 2026 a blocklist from Validity targeted warm-up network traffic, and that Spamhaus listed some warm-up providers. Again self-reported, not confirmed by me.
- Google's own guidance never mentions warm-up services. It says: "Start with a low sending volume … and slowly increase the volume over time" and "avoid introducing sudden volume spikes."
- I found **no legitimate free automated warm-up service** I could verify. Paid networks exist (Lemwarm, Instantly and others), but I didn't verify their pricing, and some are now on blocklists according to that GMass report.

**So the platform won't fake engagement.** Doing that through our own Google Cloud project would risk the project and all 10 accounts. What we build instead is a **"Ramp" section** that manages new accounts properly:

1. **Readiness checklist** before the first cold email. For your free Gmail accounts: the account has been used normally for a while (a couple of weeks of ordinary mail is a sensible minimum, though Google publishes no rule), recovery phone and 2-Step Verification set, a real name, profile photo and signature, and no burst of new accounts all starting the same day. If you add custom-domain accounts later: domain at least ~30 days old (Spamhaus treats very new domains with suspicion) and SPF/DKIM/DMARC passing.
2. **Automatic ramp schedule** applied to the account's cap. For cold email, GMass's guide suggests about 5, 7, 10, 12, 15, 18, 20 over the first week, then roughly +10 to 25% a day up to your target. We'll use that as the default, editable per account.
3. **Safety brakes:** the ramp pauses or steps back by itself if bounces or blocks rise.
4. **Warm, real activity first:** a new account's first sends go to your warmest lists (people who've replied before, partner sites) so early replies are real.
5. **Ramp dashboard:** every new account's day, stage, cap, sends, bounces, replies and "ready for full volume" date.

**Cost:** none. **Limit:** it takes 3 to 4 weeks to get an account to full speed. That's the real-world trade-off, and no free tool can honestly shortcut it.

### 6.11 Email verification

A layered, free pipeline, run when contacts are imported and again before sending if the last check is older than 30 days:

1. **Syntax** check and typo fixes (gmial.com → gmail.com, suggested only, never auto-changed).
2. **Domain check:** does the domain have MX records? (DNS lookup, free.)
3. **Disposable domains:** blocked using an open-source list.
4. **Role addresses** (info@, editor@, contact@) are **flagged, not blocked**. In link building, editor@ is often exactly the right address.
5. **Your own history:** previously bounced, DNC, or "unsubscribe me" replies. Shared across all accounts.
6. **Mailbox check (SMTP)** with **Reacher**, a self-hosted open-source verifier (MIT licence, runs in Docker). **Not available on Hostinger shared hosting:** it needs Docker and outbound port 25, which shared hosting doesn't give. On Hostinger we use layers 1 to 5 plus bounce learning, which still remove most bad addresses. Reacher becomes an option only if we move to a VPS. Catch-all domains always come back "unknown" anyway.

Probing from our server doesn't affect Gmail reputation, because sending happens through Google, not that server. **Cost:** none. **Limit:** no verifier is 100% accurate, and GMass says the same about its own.

### 6.12 Bounces and deliverability

- **Bounce detection:** Google returns bounces as "Mail Delivery Subsystem" messages in the sending account. The engine parses them (the standard delivery-status part), matches the original email, and classifies it: **hard** (5.x.x, e.g. user unknown) goes to global suppression and stops the sequence. **Soft** (4.x.x, mailbox full) gets one retry later. **Block** (5.7.x policy) is flagged as a deliverability warning on the account.
- Bounce notices are labelled and hidden from the unified inbox, but still viewable.
- **Account auto-pause** if 7-day bounce rate goes over a threshold (e.g. 5%), on repeated blocks, or on a Google limit error.
- **Deliverability centre:** per-account and per-domain bounce rate, block rate, errors, limit hits, reply-rate trend, SPF/DKIM/DMARC status.
- **Free inbox placement test:** a few test inboxes you own (Gmail, Outlook, Yahoo free accounts) get a test send, and the platform reports Inbox / Promotions / Spam. A small, free version of GMass's Spam Solver.
- **Google Postmaster Tools API** (free, needs DNS verification of your domain) for spam rate, if you send enough volume for Google to report it. Low-volume domains often show no data. *Not usable with free @gmail.com accounts, because you can't verify gmail.com. Only relevant if custom domains are added later.*
- **Cost:** none.

### 6.13 Reporting and activity

- **Campaign dashboard:** recipients, scheduled, sent, bounced, delivered, replied, positive replies, deals won, broken down by step, account and template.
- **"Delivered" honesty:** the Gmail API confirms Google *accepted* the email. It can't confirm inbox delivery. "Delivered" means sent minus bounced, and the UI labels it that way.
- **Follow-up performance:** which step gets replies (e.g. "38% of replies come from follow-up 1").
- **Account activity:** sends per day, caps, errors, reply rates.
- **Pipeline view:** what's sent, scheduled, pending and waiting, today and this week.
- **Client report:** a per-client summary you can export (CSV, or a print-friendly page).
- **Open tracking:** off by default. Pixels add a remote image to every cold email, which hurts deliverability, and Apple Mail and Gmail image proxies make opens unreliable. Google itself says it "doesn't track open rates". Can be added later as an optional setting with a custom tracking domain.

### 6.14 Chrome extension (Gmail)

Built with **InboxSDK** (free; register an App ID and use their MV3-compatible build with no remote code) on Manifest V3. gmail.js (MIT) is the backup option.

**Inside Gmail:**

1. **Compose window: an "EditorialHQ" button** next to Send (like GMass):
   - Insert a template or snippet, with variables filled from the contact if we know them.
   - **"Add follow-ups":** send this email normally, and the platform attaches a follow-up sequence to the thread (it sees the sent email through sync).
   - **"Send as campaign":** turn the To list, or a chosen Sheet, into a platform campaign, with account rotation, schedule and sequence, in a settings panel that slides out like GMass's settings box.
2. **Thread sidebar:** when you open any email, a panel shows the **site card** (domain, DR/DA if known from Outreach Desk, niche), **every past conversation with this domain across all 10 accounts**, deal stage, price, notes and sequence status with **Stop / Pause** buttons. Plus "Add to DNC" and "Assign to".
3. **Inbox list badges:** threads that are campaign replies show a small tag ("Replied, Step 2, Fashion Q1").
4. **Toolbar popup:** today's sends, accounts needing attention, replies waiting, and a link to the dashboard.

**How it connects:** you sign in to the extension with the same Google login as the web app. It only works for Gmail accounts connected to the platform, and it never holds Gmail tokens.

**Distribution:** load unpacked for your team (free, which you already do with Outreach Desk), or **unlisted on the Chrome Web Store** after a one-time developer registration fee. Unlisted means only people with the link can install it, and it updates automatically.

**Limit:** Gmail's page structure changes from time to time. InboxSDK absorbs most of that, which is the main reason to use it.

---

## 7. Extra features that solve real link-building problems

You asked me to think beyond the list. Each of these fixes a specific daily problem.

| Feature | The problem it solves |
| --- | --- |
| **Today page** (home) | Opening the tool should tell you what to do: 9 replies need answers, 3 deals waiting on content, 2 accounts need attention, 340 sends scheduled. |
| **Site CRM with deal pipeline:** Contacted → Replied → Negotiating → Price agreed → Content sent → Live → Paid | Right now the outcome of a conversation lives in someone's head or a Sheet. Price, payment method, link type, deadline and live URL go on the site record. |
| **Domain memory across all accounts** | Never pitch the same site from two accounts. Never pitch a site that said no last month. Shows "Talked to this site 3 times before: last deal $60, Mar 2026". |
| **Live link checker** | Once a post is live, check weekly that the page is up and your link is still there (and still dofollow). Alerts when a paid link disappears. Plain HTTP fetch, free. |
| **Price extraction and price history** | See the going rate per site and spot price changes over time. |
| **Team assignment and notes** | You and your team member never reply to the same editor twice. "Assigned to me" view. |
| **Do-not-contact list** (email and domain) | "Remove me" and "we don't accept guest posts" replies become a permanent skip, in one click. |
| **Client/project separation** | Campaigns, reports and deals per client. Answer "what did we do for Client X this month?" in seconds. |
| **Outreach Desk bridge** | Research → campaign without exporting. Cross-account "already contacted" checks become instant. |
| **Re-pitch segments** | "Everyone who didn't reply 6+ months ago" or "sites that quoted over $100 last year" become a new campaign as replies in the old thread. |
| **Reply time tracking** | See which replies have waited longest for an answer, because slow responses lose deals. |
| **Command palette (Ctrl/Cmd+K)** | Jump to any campaign, site, contact or account by typing. |
| **Audit log** | Who changed what (paused an account, edited a sequence). Useful once a team member works in it. |
| **Backups you own** | Nightly database backup to your Google Drive. |

Left out on purpose: AI-written pitches (may come later as an optional helper), a site-buying marketplace, client logins and invoicing. Say if you want any of these.

---

## 8. Interface structure and workflows

### Navigation (left sidebar)

```
EditorialHQ
  Today
  Inbox            (count of "needs reply")
  Campaigns
  Library          Templates · Sequences · Snippets
  Sites & deals    Pipeline · Sites · Contacts · DNC
  Accounts         Mailboxes · Ramp · Deliverability
  Reports
  ──────────
  Settings         Team · Sending defaults · Holidays · Sheets · Extension · Backups
```

Top bar on every screen: global search / command palette, **account filter chip** (all accounts or chosen ones), notifications, your avatar.

Every page follows one pattern: **title, filters, primary action** at the top; the list or board below; details open in a **side drawer** so you never lose your place. Same badges, colours and status words everywhere.

### Key workflows

**New campaign (5 steps, one screen with a stepper):**

1. **Audience:** Google Sheet, CSV, paste, saved segment, or from Outreach Desk. Map columns. Instant dedupe report: "1,240 rows → 1,102 new, 61 contacted in last 60 days, 23 DNC, 18 invalid, 36 duplicates".
2. **Message:** subject and body with a variable picker, conditions and variation. Start from a template.
3. **Follow-ups:** sequence timeline with delays, business days, same thread or new.
4. **Sending:** accounts, caps, days and hours, start date, holidays, "send as reply" option, Sheet write-back.
5. **Review:** preview each recipient (from which account, when), warnings, estimated finish date. Then **Launch**, **Schedule** or **Save draft**.

**Handling replies (daily):** Today → "9 need reply" → Inbox (Needs reply) → read with the site card beside it → reply with a snippet → set deal stage to "Negotiating", price $70 → done. The sequence already stopped by itself.

**Adding a new Gmail account:** Accounts → Connect → Google sign-in → domain checks run → readiness checklist → ramp starts automatically → account joins rotation at its ramp cap.

**From research to outreach:** Outreach Desk finishes a campaign → "Send to EditorialHQ" → choose a sequence template and accounts → launch.

---

## 9. Design direction

Goal: feel like a calm, fast, premium tool, in the family of Linear, Front and Superhuman, but our own.

- **Layout:** fixed slim sidebar, content up to a comfortable width, side drawers for details, no page reloads. Three-pane inbox (folders, conversation list, conversation with site card).
- **Type:** one clean sans serif (Inter or Geist) with tabular numbers for counts; 14px UI text, 13px meta, clear heading scale.
- **Colour:** neutral greys, one EditorialHQ brand accent, and a fixed status palette used everywhere: scheduled (blue), sent (grey), replied (green), waiting/ramping (amber), bounced/error (red), positive deal (brand). Light and dark mode.
- **Spacing and shape:** 4/8px grid, 8px radius, hairline borders, very little shadow.
- **Feel:** keyboard-first, instant search, optimistic updates with an Undo toast, skeleton loading instead of spinners, and empty states that tell you the next step.
- **Consistency rule:** a written design system (tokens + components) before screens, the same way Outreach Desk got its product rulebook. One `StatusBadge`, one `AccountChip`, one `MetricCard`, used everywhere.

The page this plan is published on shows a mock-up of the inbox in this style.

---

## 10. Technology choices (all free and open-source)

| Part | Choice | Licence / cost | Why |
| --- | --- | --- | --- |
| Language | TypeScript everywhere | free | One language for web, server, engine and extension. Shared types. |
| Web app | React + Vite, React Router, TanStack Query | MIT | Fast, huge ecosystem, works well with AI-assisted coding. |
| UI kit | Tailwind CSS + our own components (`web/src/ui.tsx`) + Lucide icons + Inter font | MIT / OFL | Premium-looking components we own. Radix pieces can be added for complex widgets later. |
| Tables / charts | TanStack Table, Recharts | MIT | |
| Editor | TipTap (core) | MIT | Template editor with variable chips. |
| API | Node 22 + Fastify | MIT | Simple, fast. Also serves the web app, so Hostinger runs one Node app. |
| Database | MySQL/MariaDB on Hostinger; SQLite built into Node on your PC; Kysely query builder for both | GPL (server) / MIT | Hostinger shared hosting offers MySQL only. Kysely lets one set of code run on both, and the tests run on both. |
| Job queue / scheduler | Our own "tick" engine: job state in MySQL, a database lock, run every minute by hPanel cron | free | Hostinger has no always-on workers, so pg-boss/Redis-style queues don't fit. |
| Gmail / Sheets | Direct HTTPS calls to Google's REST API (built-in `fetch`) | free | The official `googleapis` package is very large; we use only a few endpoints. Smaller install on shared hosting. |
| Email building / parsing | Nodemailer's MailComposer, mailparser | MIT | Correct MIME, threading headers, bounce parsing. |
| Templates | LiquidJS | MIT | Conditions and fallbacks, safely. |
| Verification | Own checks (syntax, MX, disposable list, history); Reacher only on a future VPS | MIT | Shared hosting can't run Docker or reach port 25. |
| Fallback connector | imapflow + Nodemailer SMTP | MIT | Path C only. |
| Extension | WXT (MV3 framework) + InboxSDK | MIT / free App ID | |
| Hosting | Hostinger Node.js app + hPanel cron (live); `start.bat` on Windows (local) | already paid | Uses the plan the owner already has. Free HTTPS from Hostinger. |
| Backups | Hostinger's backups + a MySQL export (Phase 7: automatic export to Google Drive) | free | |
| Monitoring | Engine status on Today and Settings ("Running / Late / Stopped"); free uptime monitor optional | free | Shows at a glance if the cron job stopped. |

Security basics: OAuth refresh tokens encrypted at rest (AES-256-GCM), team login limited to an allowlist, HTTPS only, no Gmail tokens in the browser or extension.

---

## 11. Data model (main tables)

`users` · `mailboxes` (connected accounts, caps, window, ramp, health) · `mailbox_daily_stats` · `domains_sending` (SPF/DKIM/DMARC results) · `clients` · `sites` (one per domain: metrics, notes, DNC flag) · `contacts` (email, name, site, verification status) · `deals` (site, stage, price, link URL, live status) · `templates` · `template_versions` · `snippets` · `sequences` · `sequence_steps` · `campaigns` · `campaign_recipients` (status machine, assigned mailbox, step) · `sends` (every scheduled/sent email with idempotency key, Gmail message and thread ID) · `threads` · `messages` (synced mail) · `events` (activity log) · `suppressions` (bounce / DNC / unsubscribe-request) · `verifications` · `sheet_connections` · `link_checks` · `audit_log`.

---

## 12. Hosting and running costs

| Option | Monthly cost | Good | Watch out |
| --- | --- | --- | --- |
| **Hostinger Unlimited (your plan, chosen)** | **$0 extra** | Already paid. Node.js apps, MySQL, free HTTPS, cron every minute (confirmed by Hostinger's support agent), 50 GB disk, 3 GB RAM. | No always-running background programs (so: cron tick every minute). Requests cut off at 120 s (so: each engine run ≤ 50 s). MySQL capped at 3 GB per database (so: lean inbox storage). No Docker, port 25 likely blocked (so: no SMTP mailbox check). |
| **Small VPS** (e.g. Hostinger KVM 1, Hetzner, Contabo) | **about $5–7** | Always on, simple, reliable, you control it. May allow port 25 for verification on request. | Not literally free. Prices vary by provider. |
| **Oracle Cloud Always Free** (ARM VM) | **$0** | Enough power for this whole platform. | I couldn't open Oracle's pricing page this session to re-confirm the exact specs. Signup can fail on capacity, needs a card for identity, and Oracle can reclaim idle free VMs. Port 25 is likely blocked. |
| Office PC / mini PC + Cloudflare Tunnel (free) | $0 + electricity | Free, data stays with you. | Power cuts and internet drops pause sending and sync. OK for development, risky for daily operations. |
| Render free | $0 | | Spins down after 15 minutes idle; free Postgres expires after 30 days. Can't run a 24/7 worker. |
| Vercel / Cloudflare Workers / Supabase / Neon free | $0 | Fine for parts | Serverless can't hold a 24/7 sender; Supabase free is 500 MB and pauses after a week idle; Neon free is 1 GB per project. Too small for a synced inbox. |
| Railway / Fly.io free | $0 | | Small limits, sleeping services, personal-use terms. |

**Decision (version 3):** run on **your Hostinger Unlimited plan**, with your Windows PC for testing. The app is built around Hostinger's limits (cron tick, short runs, MySQL). **Move to a VPS only if** a limit actually bites: the database nears 3 GB, cron runs get skipped, or we need SMTP verification. The code runs on a VPS unchanged.

**Other costs:**

- Gmail API, Sheets API, Postmaster Tools: **free** (Standard tier; we'll re-check Google's 2027 tier change).
- Domain: the free domain that comes with the Hostinger plan (first year), or a subdomain of a domain you already own (e.g. app.yourdomain.com). **Free** either way in year one.
- Chrome Web Store: one-time registration fee, **only if** you want automatic updates. Loading unpacked is free.
- Google Workspace seats: what you already pay for your sending accounts. Not a platform cost.
- Optional AI reply labelling with Gemini's free tier: free, but Google may use free-tier requests to improve its products (as your Outreach Desk README already warns). Rule-based labelling works without it.

**Nothing is unlimited.** Volume is bounded by how many healthy accounts you run and how fast you warm them, not by the software.

---

## 13. Risks and limitations (plain list)

1. **OAuth path B (free Gmail accounts, your chosen setup)** depends on Google continuing to allow small unverified apps with restricted scopes. Phase 0 proves it with real accounts. If Google ever blocks it, the fallback is path C (App Passwords over IMAP/SMTP) or moving accounts to Workspace (path A).
2. **Free Gmail accounts used for cold outreach can be restricted by Google** (sending blocks, phone verification, in the worst case suspension). Low caps, slow ramps, verified lists and auto-pause on bounces are the protection. Keep each account's recovery details up to date.
3. **Password changes or long inactivity disconnect an account.** The platform detects it and asks for a reconnect.
4. **Deliverability is never guaranteed.** The platform makes good sending habits automatic and shows problems early. It can't make a burned domain inbox again.
5. **No SMTP mailbox check on Hostinger shared hosting** (no Docker, port 25 likely blocked). We rely on the other verification layers plus bounce learning.
6. **Gmail UI changes** can break parts of the extension briefly. InboxSDK reduces this.
7. **Google could change limits or pricing** (e.g. the 2027 Gmail API tier). Our usage is small and on the free default tier.
8. **No automated warm-up**, by choice, for the safety reasons above.
9. **"Real-time" means within about 1 to 2 minutes**, unless we add Pub/Sub push later.
10. **Shared hosting limits.** If Hostinger skips cron runs or slows the app at busy times, sends are delayed (never doubled). If the database nears 3 GB, older inbox text is trimmed. If either becomes a real problem, the same code moves to a VPS. Backups mean we can rebuild on another server in an hour.
11. **Hostinger's Node.js setup is new to this project.** The deploy guide marks the steps we haven't yet tried on your account.

---

## 14. Phased development plan

Each phase ends with something you can use and test with real accounts. Week counts are rough and assume steady focused build sessions.

| Phase | What gets built | You can use it to… | Rough size |
| --- | --- | --- | --- |
| **0. Foundations and proof** | Google Cloud project owned by one of your Gmail accounts; OAuth app set to External + In production (path B); 2 of your real free Gmail accounts connected; send, read, thread and label test; **token still valid after day 8**; app runs on your Windows PC (`start.bat`) and on Hostinger (MySQL + cron); repo, tests on both databases; design system tokens + app shell. **Status: built. Your real-account test is next:** `docs/PHASE-0-CHECKLIST.md` | Confirm the platform's base works on *your* accounts before anything else is built | 1 week |
| **1. Accounts + sending engine** | Connect accounts, health, caps, windows, ramp; campaigns from CSV/paste; personalization + preview; scheduler with rotation; pause/resume/edit/duplicate; DNC + domain cooldown; campaign page | Send real first-touch campaigns across all accounts | 2–3 weeks |
| **2. Sync, follow-ups, bounces, verification** | Mailbox sync, reply detection, domain-level auto-stop, sequences in thread, out-of-office handling, bounce parsing + suppression, verification layers, send-as-reply | Run full campaigns with follow-ups hands-off | 2–3 weeks |
| **3. Unified inbox** | Three-pane inbox, reply/forward from any account, folders, filters, search, snippets, assignment, notes, shortcuts, reply labels | Stop switching between Gmail accounts | 2–3 weeks |
| **4. Sheets + Library** | Sheet connect, new-row watching, write-back; template folders, versions, sequence templates; template stats | Run Sheet-fed, always-on campaigns | 2 weeks |
| **5. Chrome extension** | Compose button (templates, add follow-ups, send as campaign), thread sidebar with site card and cross-account history, inbox badges, popup | Do everything from inside Gmail | 2–3 weeks |
| **6. Sites & deals, reports, deliverability** | Deal pipeline, price extraction, live link checker, Today page, reports (campaign / step / account / client), deliverability centre, seed inbox test, Outreach Desk bridge | Run the whole agency workflow in one place | 3 weeks |
| **7. Hardening and polish** | Backups, monitoring, audit log, performance on large data, accessibility, docs and a team guide | Hand it to your team with confidence | 1–2 weeks |

**Total: roughly 15 to 20 weeks** to the full platform. Phases 1 and 2 already replace your current sender. Order can change. For example, if the inbox hurts most today, Phase 3 can move up right after Phase 1.

---

## Questions before we start

1. ~~**Your sending accounts:** Workspace or free Gmail?~~ **Answered: 10 free @gmail.com accounts (path B).**
2. **The existing sender:** can you share its code (repo or zip)? I only found Outreach Desk.
3. ~~**Hosting:** VPS or Oracle Free?~~ **Answered: your Hostinger Unlimited plan.** Still open: which domain or subdomain the live app should use.
10. **Google Cloud project:** which of your Gmail accounts should own it? Pick one you'll keep forever; it doesn't have to be a sending account.
4. **Users:** just you and your team member? Need different permissions? Should clients ever see reports?
5. **Volume today:** roughly how many emails a day per account, and how many new accounts a month?
6. **Open tracking:** OK to leave it off (my recommendation)?
7. **Brand:** do you have EditorialHQ logo and colours to use in the app?
8. **Deal tracking:** do you track prices, deadlines and live links somewhere now (a Sheet)? If yes, I'd like to see its columns so the pipeline matches how you already work.
9. **Priorities:** which hurts most right now: sending reliability, follow-ups, or juggling 10 inboxes? That decides what ships first.

---

### Sources (read 22 Dec 2026)

GMass: gmass.co/tour; /features/personalization-mass-emails; /features/auto-follow-up-gmail; /features/google-sheets-integration; /features/gmail-limit-handling; /features/gmail-scheduling; /features/email-address-verification; /features/bounce-management; /features/send-as-replies; /features/reporting; /features/reply-management; /features/deliverability-optimization; /blog/multisend-distributed-campaigns; /blog/gmass-settings-box; /blog/dashboard-guide; /blog/conditional-content; /blog/manual-email-warmup; /blog/warmup-shutting-down; /warmup; /blog/gmass-privacy-information-what-data-does-our-server-store.

Google: support.google.com/mail/answer/22839 (Gmail limits); knowledge.workspace.google.com gmail-sending-limits (Workspace limits); developers.google.com/gmail/api/reference/quota; support.google.com/mail/answer/81126 (sender guidelines); developers.google.com/workspace/gmail/api/auth/scopes; developers.google.com/identity/protocols/oauth2 (refresh token expiry); support.google.com/cloud/answer/7454865 (unverified apps, 100-user cap); support.google.com/cloud/answer/9110914 and the restricted-scope verification page (CASA, exceptions); developers.google.com/gmail/api/guides/push; developers.google.com/sheets/api/limits; developers.google.com/workspace/sheets/api/scopes; developers.google.com/apps-script/guides/services/quotas; developers.google.com/gmail/postmaster.

Infrastructure: github.com/reacherhq/check-if-email-exists; github.com/AfterShip/email-verifier; render.com/docs/free; docs.cloud.google.com compute sending-mail (port 25); supabase.com/pricing; neon.com/pricing; developers.cloudflare.com/workers/platform/pricing; docs.fly.io/about/pricing; vercel.com/docs/plans/hobby; railway.com/pricing; github.com/timgit/pg-boss; inboxsdk.com and its docs; github.com/KartikTalwar/gmail.js; developer.chrome.com (MV3 remote code rules, Web Store registration).

Hosting (version 3): the owner's screenshots of the Hostinger Unlimited plan and of Hostinger's support agent confirming cron every minute; Hostinger's support pages on Node.js web apps, cron jobs and MySQL limits.

Not verified this session (flagged in the text where used): Oracle Free specs (their page refused the fetch), Workspace per-day figures beyond the 2,000 headline (read from a summary), token lifetime for unverified apps "In production", current App Password policy, paid warm-up tool pricing, the Chrome Web Store fee amount.
