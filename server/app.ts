/* The web server: API routes plus the built web app. */
import Fastify, {type FastifyReply, type FastifyRequest} from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {config} from './config.js';
import type {Db} from './db/index.js';
import {dialectName} from './db/index.js';
import type {UsersTable} from './db/schema.js';
import {currentUser, endSession, publicUser, startSession} from './auth.js';
import {decrypt, encrypt, hashPassword, id, sha256, token, verifyPassword} from './crypto.js';
import {authUrl, bodyText, exchangeCode, gmailLink, header, revoke, Gmail} from './google/client.js';
import {GoogleError} from './google/errors.js';
import {checkMailbox, forgetToken, getMailbox, googleCredentials, publicMailbox, withGmail} from './mailboxes.js';
import {buildRaw, isEmail} from './mime.js';
import {engineStatus, runTick} from './engine/tick.js';
import {getSetting, logEvent, now, setSetting} from './store.js';
import {fakeGoogle} from './google/fake.js';

class UserError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const str = (v: unknown, max = 5000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const LABEL = 'EditorialHQ';

export async function buildApp(db: Db) {
  const app = Fastify({logger: false, bodyLimit: 1_000_000});
  await app.register(cookie);
  if (config.fakeGoogle) await app.register(fakeGoogle, {prefix: '/__fake-google'});

  /* Errors always reach the browser as {error: "plain English"}. */
  app.setErrorHandler((err: Error & {statusCode?: number}, _req, reply) => {
    if (err instanceof UserError) return reply.status(err.status).send({error: err.message});
    if (err instanceof GoogleError) return reply.status(err.kind === 'not_found' ? 404 : 502).send({error: err.message, kind: err.kind});
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({error: 'The request was not valid.'});
    console.error(err);
    return reply.status(500).send({error: 'Something went wrong on the server. Details are in the server log.'});
  });

  const user = async (req: FastifyRequest): Promise<UsersTable> => {
    const u = await currentUser(db, req);
    if (!u) throw new UserError('Please sign in again.', 401);
    return u;
  };
  const owner = async (req: FastifyRequest) => {
    const u = await user(req);
    if (u.role !== 'owner') throw new UserError('Only the owner can change this.', 403);
    return u;
  };

  /* ---------- App state, setup and login ---------- */

  app.get('/api/state', async req => {
    const u = await currentUser(db, req);
    const users = await db.selectFrom('users').select(eb => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow();
    const creds = await getSetting<{clientId?: string}>(db, 'google', {});
    return {
      user: u ? publicUser(u) : null,
      setup: {hasOwner: Number(users.n) > 0, hasGoogle: !!creds.clientId},
      demo: config.fakeGoogle,
      local: config.isLocal,
      database: dialectName(),
      version: process.env.npm_package_version || '0.1.0'
    };
  });

  app.post('/api/setup/owner', async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const count = await db.selectFrom('users').select(eb => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow();
    if (Number(count.n) > 0) throw new UserError('The owner account already exists. Please sign in.', 409);
    const name = str(b.name, 120), email = str(b.email, 254).toLowerCase(), password = str(b.password, 200);
    if (!name) throw new UserError('Enter your name.');
    if (!isEmail(email)) throw new UserError('Enter a valid email address.');
    if (password.length < 10) throw new UserError('Use a password of at least 10 characters.');
    const userId = id();
    await db.insertInto('users').values({id: userId, email, name, password_hash: await hashPassword(password), role: 'owner', created_at: now()}).execute();
    await startSession(db, reply, userId);
    await logEvent(db, 'setup.owner', 'success', `Owner account created for ${email}.`);
    return {ok: true};
  });

  app.post('/api/auth/login', async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const email = str(b.email, 254).toLowerCase(), password = str(b.password, 200);
    const u = await db.selectFrom('users').selectAll().where('email', '=', email).executeTakeFirst();
    if (!u || !(await verifyPassword(password, u.password_hash))) throw new UserError('That email and password don\'t match.', 401);
    await startSession(db, reply, u.id);
    return {ok: true};
  });

  app.post('/api/auth/logout', async (req, reply) => {
    await endSession(db, req, reply);
    return {ok: true};
  });

  /* ---------- Google connection settings ---------- */

  app.get('/api/settings/google', async req => {
    await user(req);
    const s = await getSetting<{clientId?: string; secretHint?: string}>(db, 'google', {});
    return {clientId: s.clientId ?? '', secretHint: s.secretHint ?? '', redirectUri: config.redirectUri, appUrl: config.appUrl};
  });

  app.post('/api/settings/google', async req => {
    await owner(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const clientId = str(b.clientId, 300), clientSecret = str(b.clientSecret, 300);
    const existing = await getSetting<{clientSecretEnc?: string; secretHint?: string}>(db, 'google', {});
    if (!/\.apps\.googleusercontent\.com$/.test(clientId) && !config.fakeGoogle)
      throw new UserError('The Client ID should end with .apps.googleusercontent.com. Copy it again from Google Cloud.');
    if (!clientSecret && !existing.clientSecretEnc) throw new UserError('Paste the Client Secret too.');
    await setSetting(db, 'google', {
      clientId,
      clientSecretEnc: clientSecret ? encrypt(clientSecret) : existing.clientSecretEnc,
      secretHint: clientSecret ? '••••' + clientSecret.slice(-4) : existing.secretHint
    });
    await logEvent(db, 'setup.google', 'success', 'Google connection details saved.');
    return {ok: true};
  });

  /* ---------- Engine ---------- */

  app.get('/api/engine', async req => {
    await user(req);
    const status = await engineStatus(db);
    return {
      ...status,
      localTicker: config.localTicker,
      cronUrl: `${config.appUrl}/api/cron/tick?key=${config.cronKey}`,
      cronCommand: `curl -fsS "${config.appUrl}/api/cron/tick?key=${config.cronKey}" > /dev/null`
    };
  });

  const cron = async (req: FastifyRequest) => {
    const key = str((req.query as Record<string, unknown>).key, 100);
    if (!key || sha256(key) !== sha256(config.cronKey)) throw new UserError('Wrong cron key.', 403);
    return runTick(db, 'cron');
  };
  app.get('/api/cron/tick', cron);
  app.post('/api/cron/tick', cron);

  app.post('/api/engine/run', async req => {
    await user(req);
    return runTick(db, 'manual');
  });

  /* ---------- Accounts ---------- */

  app.get('/api/accounts', async req => {
    await user(req);
    const rows = await db.selectFrom('mailboxes').selectAll().orderBy('created_at', 'asc').execute();
    return {accounts: rows.map(publicMailbox), max: 10};
  });

  app.get('/api/accounts/connect', async (req, reply: FastifyReply) => {
    await owner(req);
    const creds = await googleCredentials(db);
    if (!creds) return reply.redirect('/settings?error=' + encodeURIComponent('Add your Google Client ID and Secret first.'));
    const state = token(16);
    reply.setCookie('ehq_oauth', state, {path: '/', httpOnly: true, sameSite: 'lax', secure: config.secureCookies, maxAge: 600});
    const hint = str((req.query as Record<string, unknown>).hint, 254);
    return reply.redirect(authUrl(creds, state, hint || undefined));
  });

  app.get('/api/oauth/google/callback', async (req, reply) => {
    const q = req.query as Record<string, unknown>;
    const fail = (msg: string) => reply.redirect('/accounts?error=' + encodeURIComponent(msg));
    const u = await currentUser(db, req);
    if (!u) return reply.redirect('/login');
    if (str(q.error)) return fail(str(q.error) === 'access_denied' ? 'Google sign-in was cancelled. Nothing was connected.' : `Google said: ${str(q.error, 200)}`);
    if (!str(q.state) || str(q.state) !== req.cookies.ehq_oauth) return fail('The sign-in took too long or was opened in another tab. Please click Connect again.');
    reply.clearCookie('ehq_oauth', {path: '/'});
    const creds = await googleCredentials(db);
    if (!creds) return fail('Add your Google Client ID and Secret first.');
    try {
      const t = await exchangeCode(creds, str(q.code, 2000));
      if (!t.scope.includes('gmail.modify')) return fail('Google didn\'t give Gmail access. Click Connect again and tick every box on Google\'s screen.');
      if (!t.refreshToken) return fail('Google didn\'t return a lasting sign-in. Remove the app at myaccount.google.com/permissions, then connect again.');
      const gmail = new Gmail(async () => t.accessToken);
      const profile = await gmail.profile();
      const email = profile.emailAddress.toLowerCase();
      const existing = await db.selectFrom('mailboxes').selectAll().where('email', '=', email).executeTakeFirst();
      const count = await db.selectFrom('mailboxes').select(eb => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow();
      const fields = {
        status: 'connected' as const, refresh_token_enc: encrypt(t.refreshToken), scopes: t.scope,
        connected_at: now(), token_refreshed_at: now(), last_ok_at: now(), last_check_at: now(),
        last_error: null, failures: 0, limit_until: null, updated_at: now()
      };
      let boxId: string;
      if (existing) {
        boxId = existing.id;
        forgetToken(boxId);
        await db.updateTable('mailboxes').set(fields).where('id', '=', boxId).execute();
        await logEvent(db, 'account.reconnected', 'success', `${email} reconnected.`, boxId);
      } else {
        if (Number(count.n) >= 25) return fail('You have reached the account limit for this app.');
        boxId = id();
        const name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        await db.insertInto('mailboxes').values({
          id: boxId, email, display_name: name, paused: 0, daily_cap: 20, timezone: 'Asia/Karachi', created_at: now(), ...fields
        }).execute();
        await logEvent(db, 'account.connected', 'success', `${email} connected.`, boxId);
      }
      return reply.redirect(`/accounts/${boxId}?connected=1`);
    } catch (e) {
      return fail(e instanceof GoogleError ? e.message : 'Connecting failed for an unexpected reason. Details are in the server log.');
    }
  });

  const boxFor = async (req: FastifyRequest) => getMailbox(db, str((req.params as Record<string, unknown>).id, 64));

  app.get('/api/accounts/:id', async req => {
    await user(req);
    return {account: publicMailbox(await boxFor(req))};
  });

  app.patch('/api/accounts/:id', async req => {
    await owner(req);
    const box = await boxFor(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const displayName = str(b.displayName, 120) || box.display_name;
    const dailyCap = Math.round(Number(b.dailyCap ?? box.daily_cap));
    if (!Number.isFinite(dailyCap) || dailyCap < 1 || dailyCap > 500) throw new UserError('Daily cap must be between 1 and 500. Gmail\'s own limit for free accounts is about 500.');
    const timezone = str(b.timezone, 64) || box.timezone;
    try { new Intl.DateTimeFormat('en', {timeZone: timezone}); } catch { throw new UserError('That time zone isn\'t recognised.'); }
    await db.updateTable('mailboxes').set({display_name: displayName, daily_cap: dailyCap, timezone, updated_at: now()}).where('id', '=', box.id).execute();
    return {account: publicMailbox(await getMailbox(db, box.id))};
  });

  app.post('/api/accounts/:id/check', async req => {
    await user(req);
    const box = await boxFor(req);
    await checkMailbox(db, box);
    return {account: publicMailbox(await getMailbox(db, box.id))};
  });

  app.post('/api/accounts/:id/pause', async req => {
    await owner(req);
    const box = await boxFor(req);
    const paused = !!((req.body ?? {}) as Record<string, unknown>).paused;
    await db.updateTable('mailboxes').set({paused: paused ? 1 : 0, updated_at: now()}).where('id', '=', box.id).execute();
    await logEvent(db, paused ? 'account.paused' : 'account.resumed', 'info', `${box.email} ${paused ? 'paused' : 'resumed'}.`, box.id);
    return {account: publicMailbox(await getMailbox(db, box.id))};
  });

  app.delete('/api/accounts/:id', async req => {
    await owner(req);
    const box = await boxFor(req);
    try { await revoke(decryptSafe(box.refresh_token_enc)); } catch { /* ignore */ }
    forgetToken(box.id);
    await db.deleteFrom('mailboxes').where('id', '=', box.id).execute();
    await logEvent(db, 'account.removed', 'info', `${box.email} disconnected and removed.`);
    return {ok: true};
  });

  /* ---------- Phase 0 test tools ---------- */

  app.post('/api/accounts/:id/test-send', async req => {
    const u = await user(req);
    const box = await boxFor(req);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const to = str(b.to, 254), subject = str(b.subject, 300), body = str(b.body, 20000);
    if (!isEmail(to)) throw new UserError('Enter a valid recipient email address.');
    if (!subject) throw new UserError('Add a subject.');
    if (!body) throw new UserError('Write a message.');
    const raw = await buildRaw({from: box.email, fromName: box.display_name, to, subject, text: body});
    const sent = await withGmail(db, box, async g => {
      const msg = await g.send(raw);
      try { await g.addLabels(msg.id, [await g.labelId(LABEL)]); } catch { /* the label is a nice-to-have */ }
      return msg;
    });
    await logEvent(db, 'test.sent', 'success', `${u.name} sent a test email from ${box.email} to ${to}.`, box.id);
    return {messageId: sent.id, threadId: sent.threadId, gmailUrl: gmailLink(box.email, sent.threadId)};
  });

  app.get('/api/accounts/:id/threads', async req => {
    await user(req);
    const box = await boxFor(req);
    const folder = str((req.query as Record<string, unknown>).folder, 20) === 'sent' ? 'in:sent' : 'in:inbox';
    const threads = await withGmail(db, box, async g => {
      const {threads = []} = await g.listThreads(folder, 15);
      return Promise.all(threads.map(async t => {
        const full = await g.getThread(t.id, 'metadata');
        const msgs = full.messages ?? [];
        const first = msgs[0], last = msgs[msgs.length - 1];
        return {
          id: t.id,
          subject: header(first, 'Subject') || '(no subject)',
          from: header(last, 'From'),
          to: header(last, 'To'),
          snippet: last?.snippet ?? t.snippet ?? '',
          date: Number(last?.internalDate) || 0,
          count: msgs.length,
          unread: msgs.some(m => m.labelIds?.includes('UNREAD'))
        };
      }));
    });
    return {threads};
  });

  app.get('/api/accounts/:id/threads/:threadId', async req => {
    await user(req);
    const box = await boxFor(req);
    const threadId = str((req.params as Record<string, unknown>).threadId, 64);
    const t = await withGmail(db, box, g => g.getThread(threadId, 'full'));
    const messages = (t.messages ?? []).map(m => ({
      id: m.id,
      from: header(m, 'From'),
      to: header(m, 'To'),
      subject: header(m, 'Subject'),
      date: Number(m.internalDate) || 0,
      body: bodyText(m).slice(0, 20000),
      mine: (m.labelIds ?? []).includes('SENT')
    }));
    return {id: t.id, subject: messages[0]?.subject || '(no subject)', messages, gmailUrl: gmailLink(box.email, t.id)};
  });

  app.post('/api/accounts/:id/threads/:threadId/reply', async req => {
    const u = await user(req);
    const box = await boxFor(req);
    const threadId = str((req.params as Record<string, unknown>).threadId, 64);
    const text = str(((req.body ?? {}) as Record<string, unknown>).body, 20000);
    if (!text) throw new UserError('Write a reply first.');
    const sent = await withGmail(db, box, async g => {
      const thread = await g.getThread(threadId, 'metadata');
      const msgs = thread.messages ?? [];
      const last = msgs[msgs.length - 1];
      if (!last) throw new UserError('That conversation is empty.');
      const theirs = [...msgs].reverse().find(m => !(m.labelIds ?? []).includes('SENT')) ?? last;
      const to = header(theirs, 'Reply-To') || header(theirs, 'From');
      const subject0 = header(msgs[0], 'Subject') || '';
      const subject = /^re:/i.test(subject0) ? subject0 : `Re: ${subject0}`;
      const lastId = header(last, 'Message-ID') || header(last, 'Message-Id');
      const refs = [header(last, 'References'), lastId].filter(Boolean).join(' ').trim();
      const raw = await buildRaw({from: box.email, fromName: box.display_name, to, subject, text, inReplyTo: lastId, references: refs});
      return g.send(raw, threadId);
    });
    await logEvent(db, 'test.reply', 'success', `${u.name} replied in a thread from ${box.email}.`, box.id);
    return {messageId: sent.id, threadId: sent.threadId};
  });

  /* ---------- Activity ---------- */

  app.get('/api/events', async req => {
    await user(req);
    const rows = await db.selectFrom('events').selectAll().orderBy('id', 'desc').limit(50).execute();
    return {events: rows.map(e => ({id: e.id, at: e.at, kind: e.kind, level: e.level, message: e.message, mailboxId: e.mailbox_id}))};
  });

  /* ---------- Web app ---------- */

  if (existsSync(path.join(config.webDir, 'index.html'))) {
    /* Files are looked up on each request (not listed once at start), so a rebuild while the app
       runs is picked up. Hashed assets cache for a year; index.html is always re-checked. */
    await app.register(fastifyStatic, {
      root: config.webDir,
      setHeaders: (reply, file) => reply.header('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
    });
    app.setNotFoundHandler((req, reply) => {
      // Page addresses (no file extension) get the app; a missing file gets a real 404.
      const pathname = req.url.split('?')[0];
      if (req.method === 'GET' && !pathname.startsWith('/api/') && !/\.[a-z0-9]+$/i.test(pathname)) {
        return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
      }
      return reply.status(404).send({error: 'Not found.'});
    });
  }

  return app;
}

function decryptSafe(sealed: string): string {
  try { return decrypt(sealed); } catch { return ''; }
}
