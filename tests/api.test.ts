/* End-to-end test of the whole server against the fake Google, on a real port.
   Runs on the local SQLite file by default, or on MySQL when TEST_DATABASE_URL is set. */
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const port = 3900 + Math.floor(Math.random() * 90);
const dir = mkdtempSync(path.join(tmpdir(), 'ehq-test-'));
Object.assign(process.env, {
  PORT: String(port), APP_URL: `http://localhost:${port}`, FAKE_GOOGLE: '1', DATA_DIR: dir,
  LOCAL_TICKER: '0', DATABASE_URL: process.env.TEST_DATABASE_URL ?? '', APP_SECRET: 'test-secret-value'
});

const {createDb, migrate} = await import('../server/db/index.js');
const {buildApp} = await import('../server/app.js');
const {fakeState} = await import('../server/google/fake.js');
const {config} = await import('../server/config.js');

const base = `http://localhost:${port}`;
const db = createDb();
let app: Awaited<ReturnType<typeof buildApp>>;
const jar = new Map<string, string>();

async function call(method: string, url: string, body?: unknown, follow = false) {
  const res = await fetch(base + url, {
    method, redirect: follow ? 'follow' : 'manual',
    headers: {...(body ? {'Content-Type': 'application/json'} : {}), Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ')},
    body: body ? JSON.stringify(body) : undefined
  });
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';');
    const [k, v] = pair.split('=');
    if (v) jar.set(k, v); else jar.delete(k);
  }
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* html or empty */ }
  return {status: res.status, json, location: res.headers.get('location') ?? '', text};
}

before(async () => {
  if (process.env.TEST_DATABASE_URL) {
    for (const t of ['kysely_migration', 'kysely_migration_lock', 'locks', 'events', 'mailboxes', 'settings', 'sessions', 'users'])
      await db.schema.dropTable(t).ifExists().execute();
  }
  await migrate(db);
  app = await buildApp(db);
  await app.listen({port, host: '127.0.0.1'});
});

after(async () => {
  await app.close();
  await db.destroy();
  rmSync(dir, {recursive: true, force: true});
});

let accountId = '';

test('first run: create the owner account', async () => {
  let r = await call('GET', '/api/state');
  assert.equal(r.json.setup.hasOwner, false);
  r = await call('POST', '/api/setup/owner', {name: 'Talha', email: 'owner@example.com', password: 'short'});
  assert.equal(r.status, 400);
  assert.match(r.json.error, /10 characters/);
  r = await call('POST', '/api/setup/owner', {name: 'Talha', email: 'owner@example.com', password: 'a-long-password'});
  assert.equal(r.status, 200);
  r = await call('GET', '/api/state');
  assert.equal(r.json.user.email, 'owner@example.com');
  r = await call('POST', '/api/setup/owner', {name: 'X', email: 'x@example.com', password: 'another-password'});
  assert.equal(r.status, 409);
});

test('pages need a login', async () => {
  const saved = new Map(jar);
  jar.clear();
  const r = await call('GET', '/api/accounts');
  assert.equal(r.status, 401);
  const bad = await call('POST', '/api/auth/login', {email: 'owner@example.com', password: 'wrong-password'});
  assert.equal(bad.status, 401);
  const good = await call('POST', '/api/auth/login', {email: 'owner@example.com', password: 'a-long-password'});
  assert.equal(good.status, 200);
  for (const [k, v] of saved) if (!jar.has(k)) jar.set(k, v);
});

test('save Google connection details (secret is never sent back)', async () => {
  let r = await call('POST', '/api/settings/google', {clientId: 'demo-client', clientSecret: 'demo-secret-1234'});
  assert.equal(r.status, 200);
  r = await call('GET', '/api/settings/google');
  assert.equal(r.json.clientId, 'demo-client');
  assert.equal(r.json.secretHint, '••••1234');
  assert.ok(!JSON.stringify(r.json).includes('demo-secret-1234'));
  assert.equal(r.json.redirectUri, `${base}/api/oauth/google/callback`);
});

test('connect a Gmail account through Google sign-in', async () => {
  let r = await call('GET', '/api/accounts/connect');
  assert.equal(r.status, 302);
  const google = new URL(r.location);
  assert.equal(google.searchParams.get('access_type'), 'offline');
  assert.match(google.searchParams.get('scope') ?? '', /gmail\.modify/);
  const state = google.searchParams.get('state')!;
  // a wrong state is refused
  r = await call('GET', `/api/oauth/google/callback?code=code.outreach.sara@gmail.com&state=wrong&scope=gmail.modify`);
  assert.match(decodeURIComponent(r.location), /took too long/);
  // cancel is explained in plain English
  r = await call('GET', '/api/accounts/connect');
  const state2 = new URL(r.location).searchParams.get('state')!;
  r = await call('GET', `/api/oauth/google/callback?error=access_denied&state=${state2}`);
  assert.match(decodeURIComponent(r.location), /cancelled/);
  // the real flow
  r = await call('GET', '/api/accounts/connect');
  const state3 = new URL(r.location).searchParams.get('state')!;
  r = await call('GET', `/api/oauth/google/callback?code=code.outreach.sara@gmail.com&state=${state3}`);
  assert.match(r.location, /^\/accounts\/[\w-]+\?connected=1$/);
  accountId = r.location.split('/')[2].split('?')[0];
  void state;
  r = await call('GET', '/api/accounts');
  assert.equal(r.json.accounts.length, 1);
  assert.equal(r.json.accounts[0].email, 'outreach.sara@gmail.com');
  assert.equal(r.json.accounts[0].status, 'connected');
  // the refresh token is stored encrypted, never in plain text
  const row = await db.selectFrom('mailboxes').selectAll().executeTakeFirstOrThrow();
  assert.ok(row.refresh_token_enc.startsWith('v1:'));
  assert.ok(!row.refresh_token_enc.includes('rt.'));
});

test('send a test email, then reply inside a thread', async () => {
  let r = await call('POST', `/api/accounts/${accountId}/test-send`, {to: 'not-an-email', subject: 'x', body: 'y'});
  assert.equal(r.status, 400);
  r = await call('POST', `/api/accounts/${accountId}/test-send`, {to: 'me@example.com', subject: 'Héllo test ✓', body: 'Line one\nLine two'});
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.match(r.json.gmailUrl, /mail\.google\.com/);
  const sentThread = r.json.threadId;

  r = await call('GET', `/api/accounts/${accountId}/threads?folder=sent`);
  assert.ok(r.json.threads.some((t: any) => t.id === sentThread && t.subject === 'Héllo test ✓'));

  r = await call('GET', `/api/accounts/${accountId}/threads`);
  assert.equal(r.status, 200);
  const megan = r.json.threads.find((t: any) => /stylenest/.test(t.subject));
  assert.ok(megan, 'inbox shows the sample conversation');

  r = await call('GET', `/api/accounts/${accountId}/threads/${megan.id}`);
  assert.equal(r.json.messages.length, 2);
  assert.match(r.json.messages[1].body, /\$80/);

  r = await call('POST', `/api/accounts/${accountId}/threads/${megan.id}/reply`, {body: 'Thanks Megan, $80 works.'});
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.threadId, megan.id);

  r = await call('GET', `/api/accounts/${accountId}/threads/${megan.id}`);
  assert.equal(r.json.messages.length, 3);
  const reply = r.json.messages[2];
  assert.equal(reply.subject, 'Re: Guest post idea for stylenest.co');
  assert.match(reply.to, /megan@stylenest\.co/);
  assert.match(reply.body, /\$80 works/);
});

test('engine: runs on demand and by cron key, never twice at once', async () => {
  let r = await call('POST', '/api/engine/run');
  assert.equal(r.json.ran, true);
  r = await call('GET', '/api/cron/tick?key=wrong');
  assert.equal(r.status, 403);
  r = await call('GET', `/api/cron/tick?key=${config.cronKey}`);
  assert.equal(r.json.ran, true);
  // a held lock makes the next run skip instead of overlapping
  await db.insertInto('locks').values({name: 'engine', holder: 'other', expires_at: Date.now() + 60_000}).execute();
  r = await call('GET', `/api/cron/tick?key=${config.cronKey}`);
  assert.equal(r.json.ran, false);
  await db.deleteFrom('locks').execute();
  r = await call('GET', '/api/engine');
  assert.ok(r.json.lastTick.at > 0);
  assert.match(r.json.cronCommand, /curl/);
});

test('health: a revoked sign-in shows "Reconnect" in plain English', async () => {
  fakeState.revoke('outreach.sara@gmail.com');
  const {forgetToken} = await import('../server/mailboxes.js');
  forgetToken(accountId);
  let r = await call('POST', `/api/accounts/${accountId}/check`);
  assert.equal(r.json.account.status, 'reconnect');
  assert.match(r.json.account.lastError, /Reconnect/);
  assert.doesNotMatch(r.json.account.lastError, /invalid_grant/);
  // reconnecting fixes it
  r = await call('GET', '/api/accounts/connect');
  const state = new URL(r.location).searchParams.get('state')!;
  r = await call('GET', `/api/oauth/google/callback?code=code.outreach.sara@gmail.com&state=${state}`);
  r = await call('GET', `/api/accounts/${accountId}`);
  assert.equal(r.json.account.status, 'connected');
  r = await call('GET', '/api/accounts');
  assert.equal(r.json.accounts.length, 1, 'reconnecting does not create a duplicate');
});

test('health: hitting the Gmail daily limit pauses the account until reset', async () => {
  fakeState.limit.add('outreach.sara@gmail.com');
  let r = await call('POST', `/api/accounts/${accountId}/test-send`, {to: 'me@example.com', subject: 'x', body: 'y'});
  assert.equal(r.status, 502);
  assert.match(r.json.error, /daily sending limit/);
  r = await call('GET', `/api/accounts/${accountId}`);
  assert.equal(r.json.account.status, 'limit');
  assert.ok(r.json.account.limitUntil > Date.now());
  fakeState.limit.clear();
  r = await call('POST', `/api/accounts/${accountId}/check`);
  assert.equal(r.json.account.status, 'connected');
});

test('account settings, pause and remove', async () => {
  let r = await call('PATCH', `/api/accounts/${accountId}`, {dailyCap: 900});
  assert.equal(r.status, 400);
  r = await call('PATCH', `/api/accounts/${accountId}`, {dailyCap: 25, displayName: 'Sara Khan', timezone: 'Asia/Karachi'});
  assert.equal(r.json.account.dailyCap, 25);
  assert.equal(r.json.account.displayName, 'Sara Khan');
  r = await call('POST', `/api/accounts/${accountId}/pause`, {paused: true});
  assert.equal(r.json.account.paused, true);
  r = await call('GET', '/api/events');
  assert.ok(r.json.events.length >= 5);
  r = await call('DELETE', `/api/accounts/${accountId}`);
  assert.equal(r.status, 200);
  r = await call('GET', '/api/accounts');
  assert.equal(r.json.accounts.length, 0);
});
