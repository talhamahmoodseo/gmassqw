/* Table types. Times are stored as milliseconds since 1970 (numbers) so SQLite and MySQL
   behave the same. Booleans are stored as 0/1. */
import type {Generated} from 'kysely';

export interface UsersTable {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: 'owner' | 'member';
  created_at: number;
}

export interface SessionsTable {
  id: string; // sha256 of the cookie token
  user_id: string;
  created_at: number;
  expires_at: number;
}

export interface SettingsTable {
  key: string;
  value: string; // JSON
  updated_at: number;
}

export type MailboxStatus = 'connected' | 'error' | 'reconnect' | 'limit';

export interface MailboxesTable {
  id: string;
  email: string;
  display_name: string;
  status: MailboxStatus;
  paused: number;
  refresh_token_enc: string;
  scopes: string;
  connected_at: number;
  token_refreshed_at: number | null;
  last_ok_at: number | null;
  last_check_at: number | null;
  last_error: string | null;
  failures: number;
  daily_cap: number;
  timezone: string;
  limit_until: number | null;
  created_at: number;
  updated_at: number;
}

export interface EventsTable {
  id: Generated<number>;
  at: number;
  kind: string;
  level: 'info' | 'success' | 'warning' | 'error';
  mailbox_id: string | null;
  message: string;
}

export interface LocksTable {
  name: string;
  holder: string;
  expires_at: number;
}

export interface DB {
  users: UsersTable;
  sessions: SessionsTable;
  settings: SettingsTable;
  mailboxes: MailboxesTable;
  events: EventsTable;
  locks: LocksTable;
}
