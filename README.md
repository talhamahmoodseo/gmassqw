# EditorialHQ Outreach

A private outreach platform for **EditorialHQ**, a link-building agency. It sends personalised
guest-post pitches and automatic follow-ups from many Gmail accounts at once, keeps every reply in
one inbox, and remembers every site the agency has ever contacted.

Three parts, one database:

- **Web app**: campaigns, unified inbox, templates, accounts, sites and deals, reports.
- **Engine**: runs every minute (cron on Hostinger, or inside the app on a PC). Sends through the
  Gmail API, follows up, and syncs replies and bounces.
- **Chrome extension**: the platform inside Gmail (templates, follow-ups, campaign button, site card).

Built on free, open-source software. Runs on the owner's existing Hostinger plan, so no extra
running cost.

## Status

| | |
| --- | --- |
| Stage | **Phase 0 built.** Login, setup wizard, Google connection, connect/reconnect/pause/disconnect Gmail accounts, account health checks every 10 minutes, test send, live inbox view with reply-in-thread, background engine, Settings. Other sections show what arrives in which phase. |
| Tested | 15 automated tests pass on both databases (local SQLite and MariaDB, the kind Hostinger uses). Full click-through in a browser in demo mode, light and dark, desktop and phone. |
| Not yet tested | Real Gmail accounts (needs the owner's Google Cloud project). `start.bat` on a real Windows PC. The Hostinger deploy steps. |
| Next step | Owner runs the **Phase 0 test** on real accounts: [`docs/PHASE-0-CHECKLIST.md`](docs/PHASE-0-CHECKLIST.md). If accounts stay signed in past day 8, **Phase 1** (campaigns + sending engine) starts. |
| Sending accounts | 10 free @gmail.com accounts (decided). |
| Hosting | Hostinger Unlimited: Node.js app + MySQL + cron every minute (decided). |

## Run it

**On Windows:** install Node.js LTS, download this repo, double-click **`start.bat`**.
Full guide: [`docs/RUN-ON-WINDOWS.md`](docs/RUN-ON-WINDOWS.md).
Try it with a simulated Gmail first: **`start-demo.bat`**.

**For developers:**

```bash
npm install
npm run dev        # API on :3000 + web on :5173 with hot reload
npm run build && npm start   # production build on :3000
npm test           # all tests on local SQLite with the demo Gmail
TEST_DATABASE_URL=mysql://user:pass@127.0.0.1:3306/test npm test   # same tests on MySQL/MariaDB
npm run typecheck
FAKE_GOOGLE=1 npm start   # demo mode
```

Settings come from environment variables or a `.env` file: see [`.env.example`](.env.example).
A local run needs none of them.

## Guides

- [`docs/SETUP-GOOGLE.md`](docs/SETUP-GOOGLE.md): create the free Google Cloud project (one time).
- [`docs/RUN-ON-WINDOWS.md`](docs/RUN-ON-WINDOWS.md): run on your PC.
- [`docs/PHASE-0-CHECKLIST.md`](docs/PHASE-0-CHECKLIST.md): the real-account test.
- [`docs/DEPLOY-HOSTINGER.md`](docs/DEPLOY-HOSTINGER.md): put it live.

## Start here (for anyone continuing the project)

1. [`docs/PLAN.md`](docs/PLAN.md): the full research and product plan. Features, architecture,
   Google's limits, free tech choices, costs, interface, phased build plan.
2. [`docs/DECISIONS.md`](docs/DECISIONS.md): every decision made so far, with the reason.
3. [`CLAUDE.md`](CLAUDE.md): working rules and a code map for any developer or AI assistant.

## Related project

**Outreach Desk** (repo `talhamahmoodseo/guestoutreaching-`) is the owner's guest-post *research*
extension. It finds and qualifies sites. This platform does the *outreach*. The plan describes how
the two connect.
