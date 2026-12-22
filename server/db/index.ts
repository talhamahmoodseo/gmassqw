/* One database layer for two places:
   - Local (your Windows PC): a SQLite file in data/, using Node's built-in SQLite. Nothing to install.
   - Hostinger (live): MySQL/MariaDB, set with DATABASE_URL=mysql://user:pass@host:3306/dbname
   All queries go through Kysely, and the tests run against both. */
import {createRequire} from 'node:module';
import type {DatabaseSync as DatabaseSyncType} from 'node:sqlite';
import {Kysely, Migrator, MysqlDialect, SqliteDialect, type SqliteDatabase, type SqliteStatement} from 'kysely';
import {createPool} from 'mysql2';
import {config} from '../config.js';
import type {DB} from './schema.js';
import {migrations} from './migrations.js';

export type Db = Kysely<DB>;

/* Adapts node:sqlite to the interface Kysely expects. node:sqlite cannot bind booleans,
   so they become 1/0 here. */
function nodeSqlite(file: string): SqliteDatabase {
  // Loaded only when the local database is used, so a MySQL server never needs it.
  let DatabaseSync: typeof DatabaseSyncType;
  try {
    ({DatabaseSync} = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite'));
  } catch {
    throw new Error('This Node.js is too old for the local database. Install Node.js 22 LTS or newer from nodejs.org, or set DATABASE_URL to a MySQL database.');
  }
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  const bind = (params: ReadonlyArray<unknown>) =>
    params.map(p => (typeof p === 'boolean' ? (p ? 1 : 0) : p)) as Array<null | number | bigint | string | Uint8Array>;
  return {
    close: () => db.close(),
    prepare(sql: string): SqliteStatement {
      const stmt = db.prepare(sql);
      const reader = stmt.columns().length > 0;
      return {
        reader,
        all: params => stmt.all(...bind(params)),
        run: params => {
          const r = stmt.run(...bind(params));
          return {changes: r.changes, lastInsertRowid: r.lastInsertRowid};
        },
        iterate: params => stmt.all(...bind(params))[Symbol.iterator]()
      };
    }
  };
}

export function dialectName(): 'mysql' | 'sqlite' {
  return config.databaseUrl.startsWith('mysql://') ? 'mysql' : 'sqlite';
}

export function createDb(url = config.databaseUrl, sqliteFile = config.sqliteFile): Db {
  if (url.startsWith('mysql://')) {
    const pool = createPool({uri: url, connectionLimit: 5, supportBigNumbers: true, bigNumberStrings: false, charset: 'utf8mb4', timezone: 'Z'});
    return new Kysely<DB>({dialect: new MysqlDialect({pool})});
  }
  if (url) throw new Error('DATABASE_URL must start with mysql:// (or be left empty for the local SQLite file).');
  return new Kysely<DB>({dialect: new SqliteDialect({database: nodeSqlite(sqliteFile)})});
}

export async function migrate(db: Db): Promise<void> {
  const migrator = new Migrator({db, provider: {getMigrations: async () => migrations}});
  const {error, results} = await migrator.migrateToLatest();
  for (const r of results ?? []) if (r.status === 'Error') console.error(`Database update ${r.migrationName} failed.`);
  if (error) throw error instanceof Error ? error : new Error(String(error));
}
