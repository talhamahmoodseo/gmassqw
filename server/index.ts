/* Starts EditorialHQ Outreach: database, web server and (locally) the every-minute engine. */
import {spawn} from 'node:child_process';
import path from 'node:path';
import {config, dataDir} from './config.js';
import {createDb, dialectName, migrate} from './db/index.js';
import {buildApp} from './app.js';
import {runTick} from './engine/tick.js';

async function main() {
  const db = createDb();
  await migrate(db);
  const app = await buildApp(db);
  try {
    await app.listen({port: config.port, host: config.host});
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      throw new Error(`Port ${config.port} is already in use. EditorialHQ is probably already running in another window: open ${config.appUrl}, or close that window and try again.`);
    }
    throw e;
  }

  console.log('');
  console.log('  EditorialHQ Outreach is running.');
  console.log(`  Open ${config.appUrl} in your browser.`);
  console.log(`  Database: ${dialectName() === 'mysql' ? 'MySQL' : `local file in ${path.relative(process.cwd(), dataDir).startsWith('..') ? dataDir : path.relative(process.cwd(), dataDir) || '.'}${path.sep}`}${config.fakeGoogle ? '  ·  DEMO MODE (fake Gmail)' : ''}`);
  console.log('  Keep this window open. Close it (or press Ctrl+C) to stop.');
  console.log('');

  // start.bat sets OPEN_BROWSER=1 so the app opens itself once it is ready.
  if (process.env.OPEN_BROWSER === '1') {
    const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', config.appUrl]]
      : process.platform === 'darwin' ? ['open', [config.appUrl]] : ['xdg-open', [config.appUrl]];
    spawn(cmd, args, {detached: true, stdio: 'ignore'}).on('error', () => {}).unref();
  }

  /* The engine runs every minute inside the app as well. On Hostinger a cron job also calls
     it; the engine lock means the two never overlap. */
  if (config.localTicker) {
    const tick = () => runTick(db, 'local').catch(e => console.error('Engine run failed:', e instanceof Error ? e.message : e));
    setTimeout(tick, 5_000);
    setInterval(tick, 60_000).unref();
  }

  const stop = async () => { await app.close(); await db.destroy(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch(e => {
  console.error('\n  EditorialHQ Outreach could not start:\n  ' + (e instanceof Error ? e.message : String(e)) + '\n');
  process.exit(1);
});
