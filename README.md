# EditorialHQ Outreach

A private outreach platform for **EditorialHQ**, a link-building agency. It sends personalised
guest-post pitches and automatic follow-ups from many Gmail accounts at once, keeps every reply in
one inbox, and remembers every site the agency has ever contacted.

Three parts, one database:

- **Web app**: campaigns, unified inbox, templates, accounts, sites and deals, reports.
- **Worker**: a 24/7 background process that sends through the Gmail API, follows up, and syncs
  replies and bounces.
- **Chrome extension**: the platform inside Gmail (templates, follow-ups, campaign button, site card).

Built to run on free, open-source software. The only possible running cost is a small server
(about $5/month), or $0 on a free tier with some risk.

## Status

| | |
| --- | --- |
| Stage | **Planning done. No application code yet.** |
| Next step | Owner answers the remaining questions in the plan, then **Phase 0** (prove Gmail connection on real accounts). |
| Sending accounts | 10 free @gmail.com accounts (decided). |

## Start here

1. [`docs/PLAN.md`](docs/PLAN.md): the full research and product plan. Features, architecture,
   Google's limits, free tech choices, costs, interface, phased build plan.
2. [`docs/DECISIONS.md`](docs/DECISIONS.md): every decision made so far, with the reason.
3. [`CLAUDE.md`](CLAUDE.md): working rules for any developer or AI assistant who continues the project.

## Related project

**Outreach Desk** (repo `talhamahmoodseo/guestoutreaching-`) is the owner's guest-post *research*
extension. It finds and qualifies sites. This platform does the *outreach*. The plan describes how
the two connect.
