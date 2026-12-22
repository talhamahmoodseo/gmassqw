/* Small shared helpers: app settings, the activity log and the engine lock. */
import type {Db} from './db/index.js';
import {token} from './crypto.js';

export const now = () => Date.now();

export async function getSetting<T>(db: Db, key: string, fallback: T): Promise<T> {
  const row = await db.selectFrom('settings').select('value').where('key', '=', key).executeTakeFirst();
  if (!row) return fallback;
  try { return JSON.parse(row.value) as T; } catch { return fallback; }
}

export async function setSetting(db: Db, key: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value);
  const updated = await db.updateTable('settings').set({value: json, updated_at: now()}).where('key', '=', key).executeTakeFirst();
  if (Number(updated.numUpdatedRows) === 0) {
    await db.insertInto('settings').values({key, value: json, updated_at: now()}).execute();
  }
}

export type Level = 'info' | 'success' | 'warning' | 'error';

export async function logEvent(db: Db, kind: string, level: Level, message: string, mailboxId: string | null = null): Promise<void> {
  await db.insertInto('events').values({at: now(), kind, level, message: message.slice(0, 2000), mailbox_id: mailboxId}).execute();
}

/* A lock row so two engine runs never overlap (Hostinger's cron can start a new run while an
   old one is still going). Expired locks are taken over. */
export async function acquireLock(db: Db, name: string, ttlMs: number): Promise<string | null> {
  const holder = token(12);
  const t = now();
  await db.deleteFrom('locks').where('name', '=', name).where('expires_at', '<', t).execute();
  try {
    await db.insertInto('locks').values({name, holder, expires_at: t + ttlMs}).execute();
    return holder;
  } catch {
    return null; // someone else holds it
  }
}

export async function releaseLock(db: Db, name: string, holder: string): Promise<void> {
  await db.deleteFrom('locks').where('name', '=', name).where('holder', '=', holder).execute();
}
