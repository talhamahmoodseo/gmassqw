/* Database changes, applied in order on every start. Never edit a migration that has
   shipped: add a new one. Column types are chosen to work on both SQLite and MySQL. */
import type {Kysely, Migration} from 'kysely';

const ms = 'bigint';

export const migrations: Record<string, Migration> = {
  '0001_foundation': {
    async up(db: Kysely<any>) {
      await db.schema.createTable('users')
        .addColumn('id', 'varchar(36)', c => c.primaryKey())
        .addColumn('email', 'varchar(254)', c => c.notNull().unique())
        .addColumn('name', 'varchar(120)', c => c.notNull())
        .addColumn('password_hash', 'varchar(255)', c => c.notNull())
        .addColumn('role', 'varchar(20)', c => c.notNull())
        .addColumn('created_at', ms, c => c.notNull())
        .execute();

      await db.schema.createTable('sessions')
        .addColumn('id', 'varchar(64)', c => c.primaryKey())
        .addColumn('user_id', 'varchar(36)', c => c.notNull().references('users.id').onDelete('cascade'))
        .addColumn('created_at', ms, c => c.notNull())
        .addColumn('expires_at', ms, c => c.notNull())
        .execute();

      await db.schema.createTable('settings')
        .addColumn('key', 'varchar(100)', c => c.primaryKey())
        .addColumn('value', 'text', c => c.notNull())
        .addColumn('updated_at', ms, c => c.notNull())
        .execute();

      await db.schema.createTable('mailboxes')
        .addColumn('id', 'varchar(36)', c => c.primaryKey())
        .addColumn('email', 'varchar(254)', c => c.notNull().unique())
        .addColumn('display_name', 'varchar(120)', c => c.notNull())
        .addColumn('status', 'varchar(20)', c => c.notNull())
        .addColumn('paused', 'integer', c => c.notNull().defaultTo(0))
        .addColumn('refresh_token_enc', 'text', c => c.notNull())
        .addColumn('scopes', 'text', c => c.notNull())
        .addColumn('connected_at', ms, c => c.notNull())
        .addColumn('token_refreshed_at', ms)
        .addColumn('last_ok_at', ms)
        .addColumn('last_check_at', ms)
        .addColumn('last_error', 'text')
        .addColumn('failures', 'integer', c => c.notNull().defaultTo(0))
        .addColumn('daily_cap', 'integer', c => c.notNull().defaultTo(20))
        .addColumn('timezone', 'varchar(64)', c => c.notNull())
        .addColumn('limit_until', ms)
        .addColumn('created_at', ms, c => c.notNull())
        .addColumn('updated_at', ms, c => c.notNull())
        .execute();

      await db.schema.createTable('events')
        .addColumn('id', 'integer', c => c.primaryKey().autoIncrement())
        .addColumn('at', ms, c => c.notNull())
        .addColumn('kind', 'varchar(50)', c => c.notNull())
        .addColumn('level', 'varchar(10)', c => c.notNull())
        .addColumn('mailbox_id', 'varchar(36)')
        .addColumn('message', 'text', c => c.notNull())
        .execute();
      await db.schema.createIndex('events_at').on('events').column('at').execute();

      await db.schema.createTable('locks')
        .addColumn('name', 'varchar(50)', c => c.primaryKey())
        .addColumn('holder', 'varchar(64)', c => c.notNull())
        .addColumn('expires_at', ms, c => c.notNull())
        .execute();
    },
    async down(db: Kysely<any>) {
      for (const t of ['locks', 'events', 'mailboxes', 'settings', 'sessions', 'users']) await db.schema.dropTable(t).execute();
    }
  }
};

