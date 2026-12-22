/* One Gmail account: health, the 8-day sign-in test, and the Phase 0 test tools
   (send a test email, read the inbox, reply in a thread). */
import {useEffect, useState, type FormEvent} from 'react';
import {Link, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {ArrowLeft, ExternalLink, Inbox, Pause, Play, RefreshCw, Send, Trash2} from 'lucide-react';
import {api, type Account, type AppState, type EventItem, type ThreadMessage, type ThreadSummary} from '../api';
import {ActivityList} from './Today';
import {Avatar, Badge, Button, ButtonLink, Card, Field, Input, Notice, PageHeader, Spinner, StatusBadge, Textarea, cx, daysSince, formatDate, timeAgo, useToast} from '../ui';

type Tab = 'test' | 'inbox' | 'settings';

export function AccountDetail({state}: {state: AppState}) {
  const {id = ''} = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('test');
  const [busy, setBusy] = useState('');
  const q = useQuery({queryKey: ['account', id], queryFn: () => api<{account: Account}>('GET', `/api/accounts/${id}`), refetchInterval: 30_000});
  const events = useQuery({queryKey: ['events'], queryFn: () => api<{events: EventItem[]}>('GET', '/api/events')});

  useEffect(() => {
    if (params.get('connected')) {
      toast('success', 'Account connected. Send a test email to check it works.');
      setParams({}, {replace: true});
    }
  }, [params, setParams, toast]);

  if (q.isLoading) return <Spinner />;
  if (!q.data) return <Notice tone="error">This account isn't connected any more. <Link to="/accounts">Back to accounts</Link></Notice>;
  const a = q.data.account;
  const isOwner = state.user?.role === 'owner';

  const act = async (name: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(name);
    try {
      await fn();
      await qc.invalidateQueries();
      if (ok) toast('success', ok);
    } catch (e) {
      toast('error', (e as Error).message);
      await qc.invalidateQueries();
    } finally {
      setBusy('');
    }
  };

  const remove = () => {
    if (!window.confirm(`Disconnect ${a.email}? The app will lose access to it. You can connect it again later.`)) return;
    act('remove', () => api('DELETE', `/api/accounts/${a.id}`), `${a.email} disconnected.`).then(() => navigate('/accounts'));
  };

  const day = daysSince(a.connectedAt);
  const tokenOk = a.status === 'connected' || a.status === 'limit';

  return (
    <>
      <Link to="/accounts" className="inline-flex items-center gap-1.5 text-muted hover:text-ink text-[13px] no-underline mb-4"><ArrowLeft size={14} />Accounts</Link>
      <PageHeader
        title={<span className="flex items-center gap-3 min-w-0"><Avatar email={a.email} size={40} /><span className="truncate">{a.email}</span></span>}
        subtitle={<span className="flex flex-wrap items-center gap-2"><StatusBadge account={a} /><span>{a.displayName} · checked {timeAgo(a.lastCheckAt)}</span></span>}
        actions={<>
          <Button icon={<RefreshCw size={15} />} busy={busy === 'check'} onClick={() => act('check', async () => {
            const r = await api<{account: Account}>('POST', `/api/accounts/${a.id}/check`);
            if (r.account.status !== 'connected') throw new Error(r.account.lastError || 'Google reported a problem with this account.');
            toast('success', 'Healthy: Google accepts this account.');
          })}>Check now</Button>
          {isOwner && <Button icon={a.paused ? <Play size={15} /> : <Pause size={15} />} busy={busy === 'pause'} onClick={() => act('pause', () => api('POST', `/api/accounts/${a.id}/pause`, {paused: !a.paused}))}>{a.paused ? 'Resume' : 'Pause'}</Button>}
          {isOwner && <Button variant="danger" icon={<Trash2 size={15} />} busy={busy === 'remove'} onClick={remove}>Disconnect</Button>}
        </>}
      />

      {a.status === 'reconnect' && (
        <div className="mb-5"><Notice tone="error" action={<ButtonLink variant="primary" href={`/api/accounts/connect?hint=${encodeURIComponent(a.email)}`}>Reconnect</ButtonLink>}>{a.lastError}</Notice></div>
      )}
      {a.status === 'error' && <div className="mb-5"><Notice tone="warning">{a.lastError}</Notice></div>}
      {a.status === 'limit' && <div className="mb-5"><Notice tone="warning">{a.lastError} Resets around {formatDate(a.limitUntil)}.</Notice></div>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div role="tablist" className="flex gap-1 border-b border-line mb-5">
            {([['test', 'Test email'], ['inbox', 'Inbox'], ['settings', 'Settings']] as [Tab, string][]).map(([t, label]) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={cx('h-10 px-3 -mb-px border-b-2 text-[13.5px] font-medium cursor-pointer', tab === t ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink')}>{label}</button>
            ))}
          </div>
          {tab === 'test' && <TestSend account={a} ownerEmail={state.user?.email ?? ''} />}
          {tab === 'inbox' && <InboxTab account={a} />}
          {tab === 'settings' && <SettingsTab account={a} canEdit={isOwner} />}
        </div>

        <div className="grid gap-5 content-start">
          <Card title="8-day sign-in test" action={<Badge tone={!tokenOk ? 'red' : day >= 8 ? 'green' : 'blue'}>{!tokenOk ? 'Failed' : day >= 8 ? 'Passed' : `Day ${day} of 8`}</Badge>}>
            <div className="h-2 rounded-full bg-sunken overflow-hidden mb-3">
              <div className={cx('h-full rounded-full', tokenOk ? 'bg-brand' : 'bg-red')} style={{width: `${Math.min(100, (day / 8) * 100)}%`}} />
            </div>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
              <dt className="text-muted">Connected</dt><dd className="m-0">{formatDate(a.connectedAt)}</dd>
              <dt className="text-muted">Last sign-in refresh</dt><dd className="m-0">{timeAgo(a.tokenRefreshedAt)}</dd>
              <dt className="text-muted">Last success</dt><dd className="m-0">{timeAgo(a.lastOkAt)}</dd>
            </dl>
            <p className="text-muted text-[12.5px] mt-3 mb-0">Google's "Testing" mode signs accounts out after 7 days. If this still shows healthy after day 8, the connection setup is right.</p>
          </Card>
          <Card title="Activity">
            <ActivityList events={(events.data?.events ?? []).filter(e => e.mailboxId === a.id).slice(0, 8)} />
          </Card>
        </div>
      </div>
    </>
  );
}

function TestSend({account, ownerEmail}: {account: Account; ownerEmail: string}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({to: ownerEmail, subject: 'EditorialHQ test email', body: `Hi,\n\nThis is a test email sent through EditorialHQ Outreach from ${account.email}.\n\nThanks`});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{gmailUrl: string} | null>(null);
  const [error, setError] = useState('');

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setResult(null);
    try {
      setResult(await api('POST', `/api/accounts/${account.id}/test-send`, form));
      qc.invalidateQueries({queryKey: ['events']});
    } catch (err) {
      setError((err as Error).message);
      qc.invalidateQueries();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form onSubmit={send} className="grid gap-4">
        <p className="text-muted m-0">Sends one real email from <strong className="text-ink">{account.email}</strong> through Gmail. It appears in that account's Sent folder with the label <strong className="text-ink">EditorialHQ</strong>.</p>
        <Field label="To" hint="Use an address you can check, like your own."><Input id="test-to" type="email" value={form.to} onChange={e => setForm({...form, to: e.target.value})} required /></Field>
        <Field label="Subject"><Input id="test-subject" value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} required /></Field>
        <Field label="Message"><Textarea id="test-body" rows={6} value={form.body} onChange={e => setForm({...form, body: e.target.value})} required /></Field>
        {error && <Notice tone="error">{error}</Notice>}
        {result && <Notice tone="success" action={<a href={result.gmailUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-ink whitespace-nowrap">Open in Gmail <ExternalLink size={13} /></a>}>Sent. Check the inbox of {form.to}.</Notice>}
        <div><Button variant="primary" type="submit" busy={busy} icon={<Send size={15} />}>Send test email</Button></div>
      </form>
    </Card>
  );
}

function InboxTab({account}: {account: Account}) {
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox');
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['threads', account.id, folder],
    queryFn: () => api<{threads: ThreadSummary[]}>('GET', `/api/accounts/${account.id}/threads?folder=${folder}`),
    retry: false
  });

  if (open) return <ThreadView account={account} threadId={open} onBack={() => setOpen(null)} />;

  return (
    <Card pad={false} title={
      <span className="flex gap-1">
        {(['inbox', 'sent'] as const).map(f => (
          <button key={f} onClick={() => setFolder(f)} className={cx('h-8 px-3 rounded-lg text-[13px] font-medium cursor-pointer', folder === f ? 'bg-sunken text-ink' : 'text-muted hover:text-ink')}>{f === 'inbox' ? 'Inbox' : 'Sent'}</button>
        ))}
      </span>
    } action={<Button variant="ghost" icon={<RefreshCw size={14} />} onClick={() => q.refetch()} busy={q.isFetching}>Refresh</Button>}>
      <p className="text-muted text-[12.5px] px-5 mt-2 mb-2">Live from Gmail: the 15 most recent conversations. The full shared inbox for all accounts arrives in Phase 3.</p>
      {q.isLoading ? <Spinner /> : q.error ? <div className="p-5"><Notice tone="error">{(q.error as Error).message}</Notice></div> : (
        <ul className="m-0 p-0 list-none divide-y divide-line border-t border-line">
          {(q.data?.threads ?? []).map(t => (
            <li key={t.id}>
              <button onClick={() => setOpen(t.id)} className="w-full text-left grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-5 py-3 hover:bg-sunken cursor-pointer">
                <span className={cx('truncate', t.unread ? 'font-semibold' : 'font-medium')}>{folder === 'sent' ? `To: ${t.to}` : t.from.replace(/<.*>/, '').trim() || t.from}{t.count > 1 && <span className="text-faint font-normal"> · {t.count}</span>}</span>
                <span className="text-faint text-[12.5px] whitespace-nowrap">{formatDate(t.date)}</span>
                <span className="col-span-2 truncate text-[13.5px]">{t.subject}<span className="text-muted"> · {t.snippet}</span></span>
              </button>
            </li>
          ))}
          {q.data?.threads.length === 0 && <li className="px-5 py-10 text-center text-muted"><Inbox className="mx-auto mb-2 text-faint" />Nothing here.</li>}
        </ul>
      )}
    </Card>
  );
}

function ThreadView({account, threadId, onBack}: {account: Account; threadId: string; onBack: () => void}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ['thread', account.id, threadId],
    queryFn: () => api<{subject: string; messages: ThreadMessage[]; gmailUrl: string}>('GET', `/api/accounts/${account.id}/threads/${threadId}`),
    retry: false
  });

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('POST', `/api/accounts/${account.id}/threads/${threadId}/reply`, {body: reply});
      setReply('');
      toast('success', 'Reply sent in the same conversation.');
      await qc.invalidateQueries({queryKey: ['thread', account.id, threadId]});
      qc.invalidateQueries({queryKey: ['events']});
    } catch (err) {
      toast('error', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" icon={<ArrowLeft size={15} />} onClick={onBack}>Back</Button>
        {q.data && <a href={q.data.gmailUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">Open in Gmail <ExternalLink size={13} /></a>}
      </div>
      {q.isLoading ? <Spinner /> : q.error ? <Notice tone="error">{(q.error as Error).message}</Notice> : q.data && (
        <>
          <h2 className="text-[18px] font-semibold m-0">{q.data.subject}</h2>
          {q.data.messages.map(m => (
            <article key={m.id} className={cx('rounded-xl border px-5 py-4', m.mine ? 'bg-sunken border-line' : 'bg-panel border-line')}>
              <header className="flex flex-wrap justify-between gap-2 text-[13px] mb-2">
                <span className="font-medium">{m.mine ? `You (${account.email})` : m.from}</span>
                <span className="text-faint">{formatDate(m.date)}</span>
              </header>
              <div className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">{m.body || <span className="text-muted">(no text)</span>}</div>
            </article>
          ))}
          <form onSubmit={send} className="grid gap-3">
            <Textarea id="reply-body" rows={4} placeholder="Write a reply… it goes into this same conversation." value={reply} onChange={e => setReply(e.target.value)} />
            <div><Button variant="primary" type="submit" busy={busy} disabled={!reply.trim()} icon={<Send size={15} />}>Send reply</Button></div>
          </form>
        </>
      )}
    </div>
  );
}

const zones = ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney', 'UTC'];

function SettingsTab({account, canEdit}: {account: Account; canEdit: boolean}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({displayName: account.displayName, dailyCap: String(account.dailyCap), timezone: account.timezone});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api('PATCH', `/api/accounts/${account.id}`, {...form, dailyCap: Number(form.dailyCap)});
      await qc.invalidateQueries();
      toast('success', 'Account settings saved.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form onSubmit={save} className="grid gap-4 max-w-lg">
        <Field label="Sender name" hint="Shown as the From name on emails from this account."><Input id="acc-name" value={form.displayName} onChange={e => setForm({...form, displayName: e.target.value})} disabled={!canEdit} /></Field>
        <Field label="Daily sending cap" hint="Used from Phase 1. For free Gmail, start around 20 and raise slowly. Gmail's hard limit is about 500.">
          <Input id="acc-cap" type="number" min={1} max={500} value={form.dailyCap} onChange={e => setForm({...form, dailyCap: e.target.value})} disabled={!canEdit} />
        </Field>
        <Field label="Time zone" hint="Sending hours are worked out in this time zone.">
          <select id="acc-tz" value={form.timezone} onChange={e => setForm({...form, timezone: e.target.value})} disabled={!canEdit}
            className="w-full h-10 rounded-lg border border-line bg-panel px-3 text-[15px]">
            {[...new Set([form.timezone, ...zones])].map(z => <option key={z} value={z}>{z}</option>)}
          </select>
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        {canEdit && <div><Button variant="primary" type="submit" busy={busy}>Save</Button></div>}
      </form>
    </Card>
  );
}
