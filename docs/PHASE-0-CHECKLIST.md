# Phase 0 test: does Gmail work on your real accounts?

Before we build campaigns, we prove the base works on **your** free Gmail accounts. The biggest
question: **does Google keep the accounts signed in past day 8?** If yes, we go to Phase 1. If no,
we switch to the fallback plan before building anything on top.

Total hands-on time: about 45 minutes, plus one 5-minute check 8 days later.

## Before you start (optional, 5 minutes)

- [ ] Double-click `start-demo.bat` and click around. Nothing is really sent. Close it when done.

## Day 1

- [ ] **Start the app:** double-click `start.bat` (guide: `RUN-ON-WINDOWS.md`).
- [ ] **Create your login** on the first screen.
- [ ] **Connect to Google:** create your Google Cloud project (guide: `SETUP-GOOGLE.md`) and paste
      the Client ID and secret into the app. Make sure the app is **In production**, not Testing.
- [ ] **Connect 2 of your real Gmail accounts.** Note what Google showed you:
      the "unverified app" warning (expected), or "This app is blocked" (stop and tell me).
- [ ] **Send a test email** from account 1 (account page → Test email) to an address you can check.
  - [ ] It arrives.
  - [ ] It's in account 1's Gmail **Sent** folder with the label **EditorialHQ**.
- [ ] **Reply test:** from the receiving inbox, reply to the test email. Then in the app, open
      account 1 → **Inbox** tab → open that conversation → write a reply → **Send reply**.
  - [ ] Your reply shows up **in the same conversation** in Gmail, on both sides.
- [ ] Repeat the test email for account 2.
- [ ] **Today page** shows 5 of 6 done. The last one is the 8-day test.

## Day 8 or later

You **don't** need to keep your PC on for 8 days. The test is whether Google still accepts the
sign-in after a week.

- [ ] Start the app (`start.bat`).
- [ ] Open each account and click **Check now**.
- [ ] Both accounts show **Healthy** and the 8-day card says **Passed**.

## Send me the results

- A screenshot of the **Today** page on day 8.
- What Google showed when connecting (warning screen or blocked).
- Anything that felt confusing or broken.

| Result | What happens next |
| --- | --- |
| Both accounts healthy on day 8 | ✅ Path B works. We start Phase 1 (campaigns and sending engine). |
| "Reconnect needed" around day 7–8 | Google expires sign-ins for this setup. Check the app is In production. If it was, we switch to the fallback (App Passwords) before Phase 1. |
| "This app is blocked" when connecting | Same: we switch to the fallback plan. |

## Optional: Hostinger

Once the PC test passes, put the app live with `DEPLOY-HOSTINGER.md`. Then the engine runs even when
your PC is off.
