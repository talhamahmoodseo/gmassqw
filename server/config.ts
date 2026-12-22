/* All runtime settings in one place. Values come from environment variables or a `.env`
   file in the project folder. Nothing here needs editing for a local run: sensible defaults
   are chosen and a random app secret is generated on first start. */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createHmac, randomBytes} from 'node:crypto';
import path from 'node:path';

const root = process.cwd();
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

const env = (name: string, fallback = '') => (process.env[name] ?? '').trim() || fallback;

export const dataDir = path.resolve(root, env('DATA_DIR', 'data'));
mkdirSync(dataDir, {recursive: true});

/* The app secret encrypts Google refresh tokens and signs the cron key. On a server, set
   APP_SECRET in the environment. Locally it is generated once and kept in data/. Losing it
   means every Gmail account has to be reconnected, so the backup guide includes it. */
function appSecret(): string {
  const fromEnv = env('APP_SECRET');
  if (fromEnv) return fromEnv;
  const file = path.join(dataDir, 'app-secret.key');
  if (existsSync(file)) return readFileSync(file, 'utf8').trim();
  const secret = randomBytes(32).toString('base64url');
  writeFileSync(file, secret + '\n', {mode: 0o600});
  return secret;
}

const port = Number(env('PORT', '3000'));
const appUrl = env('APP_URL', `http://localhost:${port}`).replace(/\/+$/, '');
const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(appUrl);
const secret = appSecret();
const fakeGoogle = env('FAKE_GOOGLE') === '1';

export const config = {
  port,
  host: env('HOST', isLocal ? '127.0.0.1' : '0.0.0.0'),
  appUrl,
  isLocal,
  secureCookies: appUrl.startsWith('https://'),
  secret,
  cronKey: createHmac('sha256', secret).update('cron-key').digest('base64url').slice(0, 32),
  databaseUrl: env('DATABASE_URL'), // mysql://user:pass@host:3306/db ; empty = local SQLite file
  sqliteFile: path.join(dataDir, 'editorialhq.db'),
  localTicker: env('LOCAL_TICKER', '1') !== '0',
  fakeGoogle,
  google: fakeGoogle
    ? {
        authUrl: `${appUrl}/__fake-google/o/oauth2/v2/auth`,
        tokenUrl: `${appUrl}/__fake-google/token`,
        revokeUrl: `${appUrl}/__fake-google/revoke`,
        gmailBase: `${appUrl}/__fake-google/gmail/v1/users/me`
      }
    : {
        authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        revokeUrl: 'https://oauth2.googleapis.com/revoke',
        gmailBase: 'https://gmail.googleapis.com/gmail/v1/users/me'
      },
  redirectUri: `${appUrl}/api/oauth/google/callback`,
  webDir: path.resolve(root, 'dist/web')
};

export type Config = typeof config;
