# Working on EditorialHQ Outreach

Read this before changing anything. It applies to any developer or AI assistant.

## Read first

1. `README.md`: what this is and its current status.
2. `docs/PLAN.md`: the agreed product plan. Build what it says, in its phase order, unless the owner changes it.
3. `docs/DECISIONS.md`: why things are the way they are. Don't undo a decision without the owner agreeing.

## The owner

Talha Mahmood runs EditorialHQ, a link-building agency, with one team member. He isn't a traditional
coder; he builds tools with AI and judges them by whether they **work when he clicks them**.

- Explain in plain, simple English. No jargon walls, no corporate tone.
- Keep summaries short and practical.
- When something can't be done (a Google limit, a Chrome rule), say so plainly. Don't build a
  fragile workaround.
- He values accuracy over automation. If a check can't be done reliably, pause and report rather
  than guess.

## Keep the repo handoff-ready (owner's explicit requirement)

The owner may hand this project to another developer or AI at any time. So:

- **Commit and push all work to this repository.** Nothing important lives only in a chat or a
  local machine.
- **Update `README.md`'s Status table** at the end of every work session: what works, what's next.
- **Add to `docs/DECISIONS.md`** whenever a real decision is made.
- **Keep `docs/PLAN.md` true.** If the plan changes, change the file and bump its version line.
- Never commit secrets: OAuth client secrets, refresh tokens, API keys, `.env` files. Use `.env.example`
  with blank values instead.

## Product rules (from the plan)

- Gmail API for sending. A server-side engine does all scheduled work: state in the database, run
  every minute by cron on Hostinger (by the app itself locally), never two runs at once (database
  lock), each run under 50 seconds. Hostinger has no always-on workers and no PostgreSQL.
- Follow-ups always go from the account that sent step 1, in the same thread.
- A recipient must never get the same email twice, even after a crash (idempotent sends).
- Suppression is global across all accounts: bounced, do-not-contact, recently contacted domain.
- One connection-health model and one retry policy for every Gmail/Sheets connection; errors shown
  in plain English, never raw API codes.
- Every screen follows the shared design system in the plan (section 9). No one-off styles.

## Code map

- `server/`: Fastify API + engine. `app.ts` (routes), `engine/tick.ts` (the every-minute engine),
  `google/` (Gmail calls, plain-English errors, retry policy, demo Gmail), `mailboxes.ts` (the one
  connection-health model), `db/` (Kysely: SQLite locally, MySQL live; migrations in code).
- `web/`: React app. Shared components and design tokens: `web/src/ui.tsx`, `web/src/styles.css`.
  Build new screens from these.
- `tests/`: `npm test` runs everything against a demo Gmail. `TEST_DATABASE_URL=mysql://…` runs the
  same tests on MySQL/MariaDB. Both must pass before you push.
- `start.bat` / `start-demo.bat`: the owner's one-click start on Windows.
- Demo mode extras: `POST /__fake-google/_demo/sign-out?email=…` and `/_demo/limit?email=…` simulate
  Google signing an account out or hitting the daily limit, so error screens can be checked by hand.
