/* Connected Gmail accounts: one health model and one way to call Gmail for an account.
   Every Gmail call for a mailbox goes through withGmail(), so its status is always true. */
import type {Db} from './db/index.js';
import type {MailboxesTable, MailboxStatus} from './db/schema.js';
import {decrypt} from './crypto.js';
import {Gmail, refreshAccess, type GoogleCredentials} from './google/client.js';
import {GoogleError, attempt} from './google/errors.js';
import {getSetting, logEvent, now} from './store.js';

export type Mailbox = MailboxesTable;

const tokens = new Map<string, {token: string; expires: number}>();
export const forgetToken = (mailboxId: string) => tokens.delete(mailboxId);

export async function googleCredentials(db: Db): Promise<GoogleCredentials | null> {
  const s = await getSetting<{clientId?: string; clientSecretEnc?: string}>(db, 'google', {});
  if (!s.clientId || !s.clientSecretEnc) return null;
  return {clientId: s.clientId, clientSecret: decrypt(s.clientSecretEnc)};
}

async function requireCredentials(db: Db): Promise<GoogleCredentials> {
  const creds = await googleCredentials(db);
  if (!creds) throw new GoogleError('Google connection is not set up yet. Add your Client ID and Secret in Settings → Google connection.', 'setup');
  return creds;
}

async function accessToken(db: Db, box: Mailbox): Promise<string> {
  const cached = tokens.get(box.id);
  if (cached && cached.expires > now() + 60_000) return cached.token;
  const creds = await requireCredentials(db);
  const fresh = await attempt(() => refreshAccess(creds, decrypt(box.refresh_token_enc)));
  tokens.set(box.id, {token: fresh.accessToken, expires: now() + fresh.expiresIn * 1000});
  await db.updateTable('mailboxes').set({token_refreshed_at: now()}).where('id', '=', box.id).execute();
  return fresh.accessToken;
}

/* ---------- Health model: the only code that writes status ---------- */

export async function healthOk(db: Db, box: Mailbox): Promise<void> {
  const wasBad = box.status !== 'connected';
  await db.updateTable('mailboxes')
    .set({status: 'connected', last_ok_at: now(), last_error: null, failures: 0, limit_until: null, updated_at: now()})
    .where('id', '=', box.id).execute();
  if (wasBad) await logEvent(db, 'account.recovered', 'success', `${box.email} is working again.`, box.id);
}

export async function healthFail(db: Db, box: Mailbox, error: unknown): Promise<void> {
  const e = error instanceof GoogleError ? error : null;
  const message = e ? e.message : 'Something unexpected went wrong. Details are in the server log.';
  if (!e) console.error(error);
  if (e?.detail) console.warn(`[google] ${box.email}: ${e.status} ${e.detail.slice(0, 500)}`);
  let status: MailboxStatus = 'error';
  let limitUntil: number | null = null;
  if (e?.kind === 'reconnect') status = 'reconnect';
  if (e?.kind === 'limit') { status = 'limit'; limitUntil = now() + 24 * 3600_000; }
  if (e?.kind === 'reconnect') forgetToken(box.id);
  await db.updateTable('mailboxes')
    .set({status, last_error: message, failures: box.failures + 1, limit_until: limitUntil, updated_at: now()})
    .where('id', '=', box.id).execute();
  if (box.status !== status || box.last_error !== message)
    await logEvent(db, 'account.problem', status === 'error' ? 'warning' : 'error', `${box.email}: ${message}`, box.id);
}

export async function getMailbox(db: Db, id: string): Promise<Mailbox> {
  const box = await db.selectFrom('mailboxes').selectAll().where('id', '=', id).executeTakeFirst();
  if (!box) throw new GoogleError('That account is not connected any more.', 'not_found', 404);
  return box;
}

/* Runs `fn` with a Gmail client for the account and records the outcome in its health.
   Problems with *our request* (a bad address) don't mark the account unhealthy. */
export async function withGmail<T>(db: Db, box: Mailbox, fn: (gmail: Gmail) => Promise<T>): Promise<T> {
  const gmail = new Gmail(() => accessToken(db, box));
  try {
    const result = await attempt(() => fn(gmail));
    await healthOk(db, box);
    return result;
  } catch (e) {
    // Only Google's answers about the account change its health. Our own validation errors,
    // a bad recipient address or a deleted message say nothing about the account.
    if (!(e instanceof GoogleError) || e.kind === 'bad_request' || e.kind === 'not_found') throw e;
    await healthFail(db, box, e);
    throw e;
  }
}

/* A cheap "is this account still working?" check (1 Gmail quota unit). */
export async function checkMailbox(db: Db, box: Mailbox): Promise<void> {
  await db.updateTable('mailboxes').set({last_check_at: now()}).where('id', '=', box.id).execute();
  try {
    await withGmail(db, box, g => g.profile());
  } catch {
    /* recorded by withGmail */
  }
}

export function publicMailbox(box: Mailbox) {
  return {
    id: box.id,
    email: box.email,
    displayName: box.display_name,
    status: box.status,
    paused: !!box.paused,
    connectedAt: box.connected_at,
    tokenRefreshedAt: box.token_refreshed_at,
    lastOkAt: box.last_ok_at,
    lastCheckAt: box.last_check_at,
    lastError: box.last_error,
    dailyCap: box.daily_cap,
    timezone: box.timezone,
    limitUntil: box.limit_until
  };
}
