/* Small pieces: encryption, error wording, retry policy, email building. */
import {test} from 'node:test';
import assert from 'node:assert/strict';

process.env.APP_SECRET = 'unit-test-secret';
const {encrypt, decrypt, hashPassword, verifyPassword} = await import('../server/crypto.js');
const {fromResponse, attempt, GoogleError} = await import('../server/google/errors.js');
const {buildRaw, isEmail} = await import('../server/mime.js');

test('secrets round-trip and tampering is caught', () => {
  const sealed = encrypt('refresh-token-123');
  assert.notEqual(sealed, 'refresh-token-123');
  assert.equal(decrypt(sealed), 'refresh-token-123');
  const parts = sealed.split(':');
  parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith('A') ? 'B' : 'A') + parts[3].slice(-1);
  assert.throws(() => decrypt(parts.join(':')), /reconnected/);
});

test('passwords hash and verify', async () => {
  const h = await hashPassword('correct horse battery');
  assert.equal(await verifyPassword('correct horse battery', h), true);
  assert.equal(await verifyPassword('wrong', h), false);
});

test('Google errors become plain English with the right kind', () => {
  const cases: [number, string, 'token' | 'api', string][] = [
    [400, '{"error":"invalid_grant"}', 'token', 'reconnect'],
    [401, '{"error":"invalid_client"}', 'token', 'setup'],
    [403, 'Gmail API has not been used in project 123 before or it is disabled', 'api', 'setup'],
    [403, 'Daily user sending limit exceeded.', 'api', 'limit'],
    [403, 'userRateLimitExceeded', 'api', 'transient'],
    [429, 'Too many', 'api', 'transient'],
    [503, 'backend error', 'api', 'transient'],
    [401, 'Invalid Credentials', 'api', 'reconnect'],
    [404, 'not found', 'api', 'not_found']
  ];
  for (const [status, body, where, kind] of cases) {
    const e = fromResponse(status, body, where);
    assert.equal(e.kind, kind, `${status} ${body}`);
    assert.doesNotMatch(e.message, /invalid_grant|userRateLimit/);
  }
});

test('retry: transient errors retry, others stop at once', async () => {
  let n = 0;
  const wait = async () => {};
  const ok = await attempt(async () => { if (++n < 3) throw new GoogleError('x', 'transient'); return 'done'; }, {wait});
  assert.equal(ok, 'done');
  assert.equal(n, 3);
  n = 0;
  await assert.rejects(attempt(async () => { n++; throw new GoogleError('x', 'reconnect'); }, {wait}));
  assert.equal(n, 1);
  n = 0;
  await assert.rejects(attempt(async () => { n++; throw new GoogleError('x', 'transient'); }, {wait, tries: 4}));
  assert.equal(n, 4);
});

test('email building: UTF-8 subject, threading headers', async () => {
  const raw = await buildRaw({from: 'a@gmail.com', fromName: 'Sara Khan', to: 'b@example.com', subject: 'Re: Héllo ✓', text: 'Hi <there>\nBye', inReplyTo: '<m1@x>', references: '<m0@x> <m1@x>'});
  const src = Buffer.from(raw, 'base64url').toString('utf8');
  assert.match(src, /In-Reply-To: <m1@x>/);
  assert.match(src, /References: <m0@x> <m1@x>/);
  assert.match(src, /Subject: =\?UTF-8\?/);
  assert.match(src, /From: Sara Khan <a@gmail\.com>/);
  assert.match(src, /text\/html/);
  assert.match(src, /&lt;there&gt;/);
});

test('email address check', () => {
  assert.equal(isEmail('editor@site.com'), true);
  assert.equal(isEmail('editor@site'), false);
  assert.equal(isEmail('a b@site.com'), false);
});
