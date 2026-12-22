/* Every Google failure becomes a GoogleError with a plain-English message and a kind that
   decides what happens next. This is the one retry policy for every Google call. */

export type ErrorKind =
  | 'reconnect'   // access revoked/expired: the account must be reconnected
  | 'limit'       // Gmail daily sending limit reached: pause the account until reset
  | 'setup'       // wrong Client ID/Secret, Gmail API not enabled: fix in Google Cloud
  | 'transient'   // network, 429, 5xx: retry with backoff
  | 'bad_request' // our request was wrong (bad address, missing thread)
  | 'not_found';

export class GoogleError extends Error {
  constructor(message: string, readonly kind: ErrorKind, readonly status = 0, readonly detail = '') {
    super(message);
    this.name = 'GoogleError';
  }
}

const has = (text: string, ...needles: string[]) => needles.some(n => text.includes(n));

/* Turns an HTTP error response from Google into a GoogleError. `body` is the raw text. */
export function fromResponse(status: number, body: string, where: 'token' | 'api'): GoogleError {
  const lower = body.toLowerCase();
  if (where === 'token') {
    if (has(lower, 'invalid_grant'))
      return new GoogleError('Google no longer accepts this account\'s saved sign-in (it was revoked, the password changed, or it expired). Click Reconnect and sign in again.', 'reconnect', status, body);
    if (has(lower, 'invalid_client', 'unauthorized_client'))
      return new GoogleError('Google rejected the Client ID or Client Secret. Check them in Settings → Google connection.', 'setup', status, body);
    if (has(lower, 'redirect_uri_mismatch'))
      return new GoogleError('The redirect address in Google Cloud doesn\'t match this app. Copy it again from Settings → Google connection.', 'setup', status, body);
  }
  if (status === 401)
    return new GoogleError('Google says this account is no longer signed in. Click Reconnect and sign in again.', 'reconnect', status, body);
  if (status === 403) {
    if (has(lower, 'has not been used in project', 'is disabled', 'accessnotconfigured', 'service_disabled'))
      return new GoogleError('The Gmail API is not turned on in your Google Cloud project. Follow step 3 of the Google setup guide, wait 2 minutes and try again.', 'setup', status, body);
    if (has(lower, 'insufficientpermissions', 'insufficient authentication scopes', 'access_token_scope_insufficient'))
      return new GoogleError('This account was connected without the Gmail permission. Click Reconnect and tick every box on Google\'s screen.', 'reconnect', status, body);
    if (has(lower, 'daily user sending limit', 'dailylimitexceeded', 'sending limit exceeded'))
      return new GoogleError('This account reached Gmail\'s daily sending limit. It is paused until Google resets it (up to 24 hours).', 'limit', status, body);
    if (has(lower, 'ratelimitexceeded', 'userratelimitexceeded', 'quota'))
      return new GoogleError('Google asked us to slow down. Trying again shortly.', 'transient', status, body);
  }
  if (status === 429) {
    if (has(lower, 'daily user sending limit', 'sending limit'))
      return new GoogleError('This account reached Gmail\'s daily sending limit. It is paused until Google resets it (up to 24 hours).', 'limit', status, body);
    return new GoogleError('Google asked us to slow down. Trying again shortly.', 'transient', status, body);
  }
  if (status >= 500) return new GoogleError('Google had a temporary problem. Trying again shortly.', 'transient', status, body);
  if (status === 404) return new GoogleError('Gmail couldn\'t find that message or conversation. It may have been deleted.', 'not_found', status, body);
  if (status === 400 && has(lower, 'invalid to header', 'invalid recipient', 'recipient address required'))
    return new GoogleError('Gmail rejected the recipient address. Check it for typos.', 'bad_request', status, body);
  return new GoogleError(`Google rejected the request (code ${status}). Details are in the activity log.`, 'bad_request', status, body);
}

export function fromNetwork(error: unknown): GoogleError {
  const msg = error instanceof Error ? error.message : String(error);
  if (/abort/i.test(msg)) return new GoogleError('Google didn\'t answer in time. Trying again shortly.', 'transient', 0, msg);
  return new GoogleError('Couldn\'t reach Google. Check the internet connection. Trying again shortly.', 'transient', 0, msg);
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/* Retries only transient failures, with exponential backoff. Anything else fails at once,
   because retrying a revoked sign-in or a daily limit only makes things worse. */
export async function attempt<T>(run: () => Promise<T>, {tries = 4, base = 1000, cap = 10000, wait = sleep} = {}): Promise<T> {
  let last: unknown;
  for (let n = 0; n < tries; n++) {
    if (n) await wait(Math.min(cap, base * 2 ** (n - 1)));
    try {
      return await run();
    } catch (e) {
      last = e;
      if (!(e instanceof GoogleError) || e.kind !== 'transient') break;
    }
  }
  throw last;
}
