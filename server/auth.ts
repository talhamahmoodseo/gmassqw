/* Team login: email + password, kept in a secure cookie-based session. */
import type {FastifyReply, FastifyRequest} from 'fastify';
import type {Db} from './db/index.js';
import type {UsersTable} from './db/schema.js';
import {config} from './config.js';
import {sha256, token} from './crypto.js';
import {now} from './store.js';

export const COOKIE = 'ehq_session';
const DAYS_30 = 30 * 24 * 3600_000;

export async function startSession(db: Db, reply: FastifyReply, userId: string): Promise<void> {
  const raw = token();
  await db.insertInto('sessions').values({id: sha256(raw), user_id: userId, created_at: now(), expires_at: now() + DAYS_30}).execute();
  reply.setCookie(COOKIE, raw, {path: '/', httpOnly: true, sameSite: 'lax', secure: config.secureCookies, maxAge: DAYS_30 / 1000});
}

export async function endSession(db: Db, request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const raw = request.cookies[COOKIE];
  if (raw) await db.deleteFrom('sessions').where('id', '=', sha256(raw)).execute();
  reply.clearCookie(COOKIE, {path: '/'});
}

export async function currentUser(db: Db, request: FastifyRequest): Promise<UsersTable | null> {
  const raw = request.cookies[COOKIE];
  if (!raw) return null;
  const row = await db.selectFrom('sessions').innerJoin('users', 'users.id', 'sessions.user_id')
    .selectAll('users').select('sessions.expires_at')
    .where('sessions.id', '=', sha256(raw)).executeTakeFirst();
  if (!row || row.expires_at < now()) return null;
  const {expires_at: _expires, ...user} = row;
  return user;
}

export const publicUser = (u: UsersTable) => ({id: u.id, email: u.email, name: u.name, role: u.role});
