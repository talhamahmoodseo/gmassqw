/* Runs one engine tick from the command line (`npm run tick`), for cron setups that run
   commands rather than call a URL. */
import {createDb, migrate} from './db/index.js';
import {runTick} from './engine/tick.js';

const db = createDb();
try {
  await migrate(db);
  const r = await runTick(db, 'cron');
  console.log(r.ran ? `Engine ran: ${r.checked} account check(s) in ${r.durationMs} ms.` : `Skipped: ${r.reason}`);
} catch (e) {
  console.error('Engine run failed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
