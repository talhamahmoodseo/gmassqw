/* The background engine. One "tick" does whatever work is due, then stops.
   - Locally, the app runs a tick every minute by itself.
   - On Hostinger, a cron job runs a tick every minute (Hostinger doesn't allow always-running
     background workers).
   A lock makes sure two ticks never run at the same time. Each tick stays well under
   Hostinger's 120-second request limit.

   Phase 0 work: account health checks. Phase 1 adds sending; Phase 2 adds reply/bounce sync. */
import type {Db} from '../db/index.js';
import {checkMailbox} from '../mailboxes.js';
import {acquireLock, getSetting, now, releaseLock, setSetting} from '../store.js';

const CHECK_EVERY = 10 * 60_000; // each account is checked every 10 minutes
const TIME_BUDGET = 50_000;     // stop starting new work after 50 seconds

export interface TickResult { ran: boolean; reason?: string; checked: number; durationMs: number; at: number }
export interface EngineStatus { lastTick: TickResult | null; source: string }

export async function runTick(db: Db, source: 'local' | 'cron' | 'manual'): Promise<TickResult> {
  const started = now();
  const holder = await acquireLock(db, 'engine', 110_000);
  if (!holder) return {ran: false, reason: 'Another engine run is still working.', checked: 0, durationMs: 0, at: started};
  let checked = 0;
  try {
    const due = await db.selectFrom('mailboxes').selectAll()
      .where('paused', '=', 0)
      .where(eb => eb.or([eb('last_check_at', 'is', null), eb('last_check_at', '<', started - CHECK_EVERY)]))
      .orderBy('last_check_at', 'asc')
      .execute();
    for (const box of due) {
      if (now() - started > TIME_BUDGET) break;
      if (box.status === 'reconnect') continue; // needs a human; checking again won't help
      await checkMailbox(db, box);
      checked++;
    }
    const result: TickResult = {ran: true, checked, durationMs: now() - started, at: started};
    await setSetting(db, 'engine.lastTick', {...result, source});
    return result;
  } finally {
    await releaseLock(db, 'engine', holder);
  }
}

export async function engineStatus(db: Db): Promise<EngineStatus> {
  const last = await getSetting<(TickResult & {source: string}) | null>(db, 'engine.lastTick', null);
  return {lastTick: last, source: last?.source ?? ''};
}
