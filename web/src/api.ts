/* Talks to the server. Every error arrives as plain English in `error`. */

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? {'Content-Type': 'application/json'} : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin'
    });
  } catch {
    throw new ApiError('Can\'t reach the EditorialHQ app. Is it still running?', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth')) window.dispatchEvent(new Event('ehq:signed-out'));
    throw new ApiError(data.error || `Something went wrong (code ${res.status}).`, res.status);
  }
  return data as T;
}

export type Status = 'connected' | 'error' | 'reconnect' | 'limit';

export interface Account {
  id: string;
  email: string;
  displayName: string;
  status: Status;
  paused: boolean;
  connectedAt: number;
  tokenRefreshedAt: number | null;
  lastOkAt: number | null;
  lastCheckAt: number | null;
  lastError: string | null;
  dailyCap: number;
  timezone: string;
  limitUntil: number | null;
}

export interface AppState {
  user: {id: string; email: string; name: string; role: 'owner' | 'member'} | null;
  setup: {hasOwner: boolean; hasGoogle: boolean};
  demo: boolean;
  local: boolean;
  database: 'mysql' | 'sqlite';
  version: string;
}

export interface EventItem { id: number; at: number; kind: string; level: 'info' | 'success' | 'warning' | 'error'; message: string; mailboxId: string | null }

export interface Engine {
  lastTick: {ran: boolean; checked: number; durationMs: number; at: number; source: string} | null;
  localTicker: boolean;
  cronUrl: string;
  cronCommand: string;
}

export interface ThreadSummary { id: string; subject: string; from: string; to: string; snippet: string; date: number; count: number; unread: boolean }
export interface ThreadMessage { id: string; from: string; to: string; subject: string; date: number; body: string; mine: boolean }
