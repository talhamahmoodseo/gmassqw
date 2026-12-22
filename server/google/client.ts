/* Talks to Google's OAuth and Gmail REST endpoints with plain fetch (no heavy SDK).
   Every call goes through `request`, which turns failures into GoogleError. */
import {config} from '../config.js';
import {GoogleError, fromNetwork, fromResponse} from './errors.js';

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';

async function request(url: string, init: RequestInit, where: 'token' | 'api'): Promise<any> {
  let res: Response;
  try {
    res = await fetch(url, {...init, signal: AbortSignal.timeout(30000)});
  } catch (e) {
    throw fromNetwork(e);
  }
  const text = await res.text();
  if (!res.ok) throw fromResponse(res.status, text, where);
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new GoogleError('Google sent an answer we could not read. Trying again shortly.', 'transient', res.status, text.slice(0, 300)); }
}

export interface GoogleCredentials { clientId: string; clientSecret: string }

export function authUrl(creds: GoogleCredentials, state: string, loginHint?: string): string {
  const q = new URLSearchParams({
    client_id: creds.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: GMAIL_SCOPE,
    access_type: 'offline',
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
    state
  });
  if (loginHint) q.set('login_hint', loginHint);
  return `${config.google.authUrl}?${q}`;
}

const form = (data: Record<string, string>) => ({
  method: 'POST',
  headers: {'Content-Type': 'application/x-www-form-urlencoded'},
  body: new URLSearchParams(data).toString()
});

export async function exchangeCode(creds: GoogleCredentials, code: string) {
  const r = await request(config.google.tokenUrl, form({
    code, client_id: creds.clientId, client_secret: creds.clientSecret,
    redirect_uri: config.redirectUri, grant_type: 'authorization_code'
  }), 'token');
  return {accessToken: String(r.access_token), refreshToken: r.refresh_token ? String(r.refresh_token) : '', expiresIn: Number(r.expires_in) || 3600, scope: String(r.scope || '')};
}

export async function refreshAccess(creds: GoogleCredentials, refreshToken: string) {
  const r = await request(config.google.tokenUrl, form({
    refresh_token: refreshToken, client_id: creds.clientId, client_secret: creds.clientSecret, grant_type: 'refresh_token'
  }), 'token');
  return {accessToken: String(r.access_token), expiresIn: Number(r.expires_in) || 3600};
}

export async function revoke(refreshToken: string): Promise<void> {
  try { await request(config.google.revokeUrl, form({token: refreshToken}), 'token'); } catch { /* best effort */ }
}

/* ---------- Gmail ---------- */

export interface Header { name: string; value: string }
export interface Part { mimeType?: string; headers?: Header[]; body?: {data?: string; size?: number}; parts?: Part[]; filename?: string }
export interface GmailMessage { id: string; threadId: string; labelIds?: string[]; snippet?: string; internalDate?: string; payload?: Part }
export interface GmailThread { id: string; snippet?: string; messages?: GmailMessage[] }

export class Gmail {
  constructor(private accessToken: () => Promise<string>) {}

  private async call(path: string, init: RequestInit = {}): Promise<any> {
    const token = await this.accessToken();
    return request(`${config.google.gmailBase}${path}`, {
      ...init,
      headers: {Authorization: `Bearer ${token}`, ...(init.body ? {'Content-Type': 'application/json'} : {}), ...(init.headers || {})}
    }, 'api');
  }

  profile(): Promise<{emailAddress: string; messagesTotal?: number; threadsTotal?: number; historyId?: string}> {
    return this.call('/profile');
  }

  send(raw: string, threadId?: string): Promise<GmailMessage> {
    return this.call('/messages/send', {method: 'POST', body: JSON.stringify(threadId ? {raw, threadId} : {raw})});
  }

  listThreads(q: string, max = 15): Promise<{threads?: {id: string; snippet?: string}[]}> {
    return this.call(`/threads?${new URLSearchParams({q, maxResults: String(max)})}`);
  }

  getThread(id: string, format: 'full' | 'metadata' = 'full'): Promise<GmailThread> {
    const q = new URLSearchParams({format});
    if (format === 'metadata') for (const h of ['From', 'To', 'Subject', 'Date']) q.append('metadataHeaders', h);
    return this.call(`/threads/${encodeURIComponent(id)}?${q}`);
  }

  getMessage(id: string, format: 'full' | 'metadata' = 'metadata'): Promise<GmailMessage> {
    return this.call(`/messages/${encodeURIComponent(id)}?format=${format}`);
  }

  listLabels(): Promise<{labels?: {id: string; name: string}[]}> {
    return this.call('/labels');
  }

  createLabel(name: string): Promise<{id: string; name: string}> {
    return this.call('/labels', {method: 'POST', body: JSON.stringify({name, labelListVisibility: 'labelShow', messageListVisibility: 'show'})});
  }

  addLabels(messageId: string, labelIds: string[]): Promise<GmailMessage> {
    return this.call(`/messages/${encodeURIComponent(messageId)}/modify`, {method: 'POST', body: JSON.stringify({addLabelIds: labelIds})});
  }

  /* Finds or creates a label such as "EditorialHQ" and returns its id. */
  async labelId(name: string): Promise<string> {
    const {labels = []} = await this.listLabels();
    const found = labels.find(l => l.name.toLowerCase() === name.toLowerCase());
    return found ? found.id : (await this.createLabel(name)).id;
  }
}

/* ---------- Reading messages ---------- */

export const header = (m: GmailMessage | undefined, name: string) =>
  m?.payload?.headers?.find(h => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

const decode = (data?: string) => (data ? Buffer.from(data, 'base64url').toString('utf8') : '');

function findPart(part: Part | undefined, type: string): Part | undefined {
  if (!part) return undefined;
  if (part.mimeType === type && part.body?.data && !part.filename) return part;
  for (const p of part.parts ?? []) {
    const hit = findPart(p, type);
    if (hit) return hit;
  }
  return undefined;
}

const htmlToText = (html: string) => html
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h\d)>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\n{3,}/g, '\n\n').trim();

/* Plain text of a message: the text/plain part, or the HTML part with tags removed. */
export function bodyText(m: GmailMessage): string {
  const plain = findPart(m.payload, 'text/plain');
  if (plain) return decode(plain.body?.data).trim();
  const html = findPart(m.payload, 'text/html');
  if (html) return htmlToText(decode(html.body?.data));
  return decode(m.payload?.body?.data).trim();
}

export function gmailLink(email: string, threadId: string): string {
  return `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(email)}#all/${encodeURIComponent(threadId)}`;
}
