/* A pretend Google (sign-in + Gmail) used ONLY in demo mode (FAKE_GOOGLE=1) and by the
   automated tests. It lets the whole app be clicked through without real accounts.
   It is never active unless FAKE_GOOGLE=1 is set. */
import type {FastifyInstance} from 'fastify';

interface FMsg { id: string; threadId: string; labelIds: string[]; internalDate: string; headers: Record<string, string>; text: string }
interface Box { messages: FMsg[]; labels: {id: string; name: string}[] }

const boxes = new Map<string, Box>();
const revoked = new Set<string>();
let seq = 1000;
const nid = () => (seq++).toString(16) + Math.random().toString(16).slice(2, 8);
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

export const fakeState = {
  revoke: (email: string) => revoked.add(email),
  limit: new Set<string>(), // emails that answer "daily limit reached" when sending
  reset: () => { boxes.clear(); revoked.clear(); fakeState.limit.clear(); }
};

function seed(email: string): Box {
  const name = email.split('@')[0];
  const t0 = Date.now() - 3 * 86400_000;
  const msgs: FMsg[] = [];
  const add = (threadId: string, from: string, to: string, subject: string, text: string, hoursAgo: number, labels: string[]) =>
    msgs.push({id: nid(), threadId, labelIds: labels, internalDate: String(Date.now() - hoursAgo * 3600_000), text,
      headers: {From: from, To: to, Subject: subject, Date: new Date(Date.now() - hoursAgo * 3600_000).toUTCString(), 'Message-ID': `<${nid()}@mail.example>`}});
  const me = `${name} <${email}>`;
  const t1 = nid(), t2 = nid(), t3 = nid(), t4 = nid();
  add(t1, me, 'Megan <megan@stylenest.co>', 'Guest post idea for stylenest.co', 'Hi Megan,\n\nI loved your recent piece on capsule wardrobes. Would you be open to a guest post?\n\nThanks', 70, ['SENT']);
  add(t1, 'Megan <megan@stylenest.co>', me, 'Re: Guest post idea for stylenest.co', 'Thanks for reaching out. We do accept guest posts. Our fee is $80 per article, one dofollow link. Topic ideas welcome.', 2, ['INBOX', 'UNREAD']);
  add(t2, 'Daniel <daniel@urbanthreads.com>', me, 'Re: Contributor request', 'Sounds good, can you send 3 topic ideas first?', 5, ['INBOX', 'UNREAD']);
  add(t3, 'Priya <priya@wardrobewise.net>', me, 'Automatic reply: Collaboration', 'I am out of office until 6 January. I will reply when I am back.', 7, ['INBOX']);
  add(t4, 'Google <no-reply@accounts.google.com>', me, 'Security alert', 'EditorialHQ Outreach was granted access to your Google Account.', 30, ['INBOX']);
  void t0;
  return {messages: msgs, labels: [{id: 'INBOX', name: 'INBOX'}, {id: 'SENT', name: 'SENT'}, {id: 'UNREAD', name: 'UNREAD'}]};
}

const box = (email: string) => {
  if (!boxes.has(email)) boxes.set(email, seed(email));
  return boxes.get(email)!;
};

/* Decodes =?UTF-8?B?...?= / =?UTF-8?Q?...?= header words, as real Gmail does. */
const decodeWords = (v: string) => v.replace(/\?=\s+=\?/g, '?==?').replace(/=\?utf-8\?([bq])\?([^?]*)\?=/gi, (_, enc: string, data: string) =>
  enc.toLowerCase() === 'b'
    ? Buffer.from(data, 'base64').toString('utf8')
    : Buffer.from(data.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (_m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8'));

/* Pulls headers and the plain-text body out of the raw email our app sends. */
function parseRaw(raw: string): {headers: Record<string, string>; text: string} {
  const src = Buffer.from(raw, 'base64url').toString('utf8');
  const [head, ...rest] = src.split(/\r?\n\r?\n/);
  const headers: Record<string, string> = {};
  for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) headers[line.slice(0, i).trim()] = decodeWords(line.slice(i + 1).trim());
  }
  const body = rest.join('\n\n');
  const plain = body.split(/--[^\r\n]+/).find(p => /content-type:\s*text\/plain/i.test(p)) ?? body;
  const [ph, ...pb] = plain.split(/\r?\n\r?\n/);
  let text = pb.join('\n\n') || plain;
  if (/quoted-printable/i.test(ph)) text = text.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  if (/base64/i.test(ph)) text = Buffer.from(text.replace(/\s+/g, ''), 'base64').toString('utf8');
  return {headers, text: text.trim()};
}

const toApi = (m: FMsg, format = 'full') => ({
  id: m.id, threadId: m.threadId, labelIds: m.labelIds, snippet: m.text.slice(0, 120), internalDate: m.internalDate,
  payload: {
    mimeType: 'multipart/alternative',
    headers: Object.entries(m.headers).map(([name, value]) => ({name, value})),
    parts: format === 'full' ? [{mimeType: 'text/plain', body: {data: b64(m.text)}}] : []
  }
});

export async function fakeGoogle(app: FastifyInstance) {
  app.addContentTypeParser('application/x-www-form-urlencoded', {parseAs: 'string'}, (_req, body, done) =>
    done(null, Object.fromEntries(new URLSearchParams(String(body)))));

  app.get('/o/oauth2/v2/auth', async (req, reply) => {
    const q = req.query as Record<string, string>;
    const back = (email: string) => `${q.redirect_uri}?${new URLSearchParams({code: 'code.' + email, state: q.state, scope: q.scope})}`;
    const choices = ['outreach.sara@gmail.com', 'outreach.ali@gmail.com', 'outreach.omar@gmail.com', 'outreach.hina@gmail.com'];
    reply.type('text/html').send(`<!doctype html><meta name=viewport content="width=device-width"><title>Demo Google sign-in</title>
<body style="font:16px system-ui;max-width:420px;margin:60px auto;padding:0 16px">
<h2>Demo Google sign-in</h2><p>Demo mode: no real Google account is used. Pick a pretend account.</p>
${choices.map(e => `<p><a style="display:block;padding:12px;border:1px solid #ccc;border-radius:8px;text-decoration:none" href="${back(e)}">${e}</a></p>`).join('')}
<p><a href="${q.redirect_uri}?error=access_denied&state=${encodeURIComponent(q.state)}">Cancel</a></p></body>`);
  });

  app.post('/token', async (req, reply) => {
    const b = req.body as Record<string, string>;
    if (b.grant_type === 'authorization_code') {
      const email = String(b.code || '').replace(/^code\./, '');
      revoked.delete(email);
      return {access_token: `at.${email}.${nid()}`, refresh_token: `rt.${email}`, expires_in: 3599, scope: 'https://www.googleapis.com/auth/gmail.modify', token_type: 'Bearer'};
    }
    const email = String(b.refresh_token || '').replace(/^rt\./, '');
    if (revoked.has(email)) return reply.status(400).send({error: 'invalid_grant', error_description: 'Token has been expired or revoked.'});
    return {access_token: `at.${email}.${nid()}`, expires_in: 3599, token_type: 'Bearer'};
  });

  app.post('/revoke', async req => {
    const t = String((req.body as Record<string, string>).token || '');
    revoked.add(t.replace(/^rt\./, ''));
    return {};
  });

  /* Demo-only switches for trying failure cases by hand (exist only when FAKE_GOOGLE=1):
     POST /__fake-google/_demo/sign-out?email=…  makes Google "sign out" that account.
     POST /__fake-google/_demo/limit?email=…     makes its next send hit the daily limit. */
  app.post('/_demo/sign-out', async req => { fakeState.revoke(String((req.query as Record<string, string>).email || '')); return {ok: true}; });
  app.post('/_demo/limit', async req => { fakeState.limit.add(String((req.query as Record<string, string>).email || '')); return {ok: true}; });

  const who = (auth = '') => auth.replace(/^Bearer at\./, '').replace(/\.[^.]+$/, '');

  app.register(async gmail => {
    gmail.addHook('preHandler', async (req, reply) => {
      const email = who(req.headers.authorization);
      if (!email.includes('@') || revoked.has(email)) return reply.status(401).send({error: {code: 401, message: 'Invalid Credentials'}});
    });
    gmail.get('/profile', async req => {
      const email = who(req.headers.authorization);
      return {emailAddress: email, messagesTotal: box(email).messages.length, historyId: String(seq)};
    });
    gmail.post('/messages/send', async (req, reply) => {
      const email = who(req.headers.authorization);
      if (fakeState.limit.has(email)) return reply.status(403).send({error: {code: 403, message: 'Daily user sending limit exceeded.'}});
      const {raw, threadId} = req.body as {raw: string; threadId?: string};
      const {headers, text} = parseRaw(raw);
      if (!headers.To) return reply.status(400).send({error: {code: 400, message: 'Invalid To header'}});
      const m: FMsg = {id: nid(), threadId: threadId || nid(), labelIds: ['SENT'], internalDate: String(Date.now()), headers, text};
      box(email).messages.push(m);
      return {id: m.id, threadId: m.threadId, labelIds: m.labelIds};
    });
    gmail.get('/threads', async req => {
      const email = who(req.headers.authorization);
      const q = String((req.query as Record<string, string>).q || '');
      const label = q.includes('in:sent') ? 'SENT' : 'INBOX';
      const ids: string[] = [];
      for (const m of [...box(email).messages].sort((a, b) => Number(b.internalDate) - Number(a.internalDate)))
        if (m.labelIds.includes(label) && !ids.includes(m.threadId)) ids.push(m.threadId);
      return {threads: ids.slice(0, 15).map(id => ({id}))};
    });
    gmail.get('/threads/:id', async (req, reply) => {
      const email = who(req.headers.authorization);
      const {id} = req.params as {id: string};
      const format = String((req.query as Record<string, string>).format || 'full');
      const msgs = box(email).messages.filter(m => m.threadId === id).sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
      if (!msgs.length) return reply.status(404).send({error: {code: 404, message: 'Requested entity was not found.'}});
      return {id, messages: msgs.map(m => toApi(m, format))};
    });
    gmail.get('/labels', async req => ({labels: box(who(req.headers.authorization)).labels}));
    gmail.post('/labels', async req => {
      const l = {id: 'Label_' + nid(), name: String((req.body as {name: string}).name)};
      box(who(req.headers.authorization)).labels.push(l);
      return l;
    });
    gmail.post('/messages/:id/modify', async req => {
      const m = box(who(req.headers.authorization)).messages.find(x => x.id === (req.params as {id: string}).id);
      if (m) m.labelIds.push(...((req.body as {addLabelIds?: string[]}).addLabelIds ?? []));
      return m ? toApi(m, 'metadata') : {};
    });
  }, {prefix: '/gmail/v1/users/me'});
}
