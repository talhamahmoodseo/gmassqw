/* Home: what needs attention, the Phase 0 checklist, accounts and engine at a glance. */
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {Activity, ArrowRight, Check, Circle, Mail} from 'lucide-react';
import {api, type Account, type AppState, type Engine, type EventItem} from '../api';
import {Badge, ButtonLink, Card, PageHeader, StatusBadge, Avatar, cx, daysSince, timeAgo} from '../ui';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export function engineHealth(e?: Engine | null): {tone: 'green' | 'amber' | 'red'; label: string} {
  const at = e?.lastTick?.at;
  if (!at) return {tone: 'amber', label: 'Not run yet'};
  const mins = (Date.now() - at) / 60000;
  if (mins < 3) return {tone: 'green', label: 'Running'};
  if (mins < 15) return {tone: 'amber', label: 'Late'};
  return {tone: 'red', label: 'Stopped'};
}

export function Today({state}: {state: AppState}) {
  const accounts = useQuery({queryKey: ['accounts'], queryFn: () => api<{accounts: Account[]; max: number}>('GET', '/api/accounts')});
  const engine = useQuery({queryKey: ['engine'], queryFn: () => api<Engine>('GET', '/api/engine'), refetchInterval: 30_000});
  const events = useQuery({queryKey: ['events'], queryFn: () => api<{events: EventItem[]}>('GET', '/api/events'), refetchInterval: 30_000});

  const list = accounts.data?.accounts ?? [];
  const healthy = list.filter(a => a.status === 'connected' && !a.paused).length;
  const attention = list.filter(a => a.status !== 'connected' && !a.paused);
  const sentTest = (events.data?.events ?? []).some(e => e.kind === 'test.sent');
  const oldest = list.filter(a => a.status === 'connected').sort((a, b) => a.connectedAt - b.connectedAt)[0];
  const tokenDays = oldest ? daysSince(oldest.connectedAt) : 0;
  const eh = engineHealth(engine.data);

  const checklist = [
    {done: true, label: 'Create your login'},
    {done: state.setup.hasGoogle, label: 'Connect the app to Google', to: '/settings'},
    {done: list.length >= 2, label: `Connect at least 2 Gmail accounts (${list.length} connected)`, to: '/accounts'},
    {done: sentTest, label: 'Send a test email and reply in a thread', to: list[0] ? `/accounts/${list[0].id}` : '/accounts'},
    {done: eh.tone === 'green', label: 'Background engine runs every minute', to: '/settings'},
    {done: tokenDays >= 8, label: oldest ? `8-day sign-in test: day ${Math.min(tokenDays, 8)} of 8` : '8-day sign-in test (starts when an account is connected)', to: oldest ? `/accounts/${oldest.id}` : undefined}
  ];
  const doneCount = checklist.filter(c => c.done).length;

  return (
    <>
      <PageHeader title={`${greeting()}, ${state.user?.name.split(' ')[0] ?? ''}`} subtitle={new Date().toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})} />

      {attention.length > 0 && (
        <Card className="mb-5 border-red/30" title={<span className="text-red">{attention.length} account{attention.length > 1 ? 's need' : ' needs'} attention</span>}>
          <ul className="m-0 p-0 list-none grid gap-3">
            {attention.map(a => (
              <li key={a.id} className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 gap-y-0.5 items-center">
                <Avatar email={a.email} size={28} />
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link to={`/accounts/${a.id}`} className="font-medium text-ink no-underline hover:underline">{a.email}</Link>
                  <StatusBadge account={a} />
                </span>
                <span className="col-start-2 text-muted text-[13px]">{a.lastError}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Phase 0: prove the connection works" action={<Badge tone={doneCount === checklist.length ? 'green' : 'blue'}>{doneCount} of {checklist.length} done</Badge>}>
          <p className="text-muted mt-0 mb-4">Before we build campaigns, these checks prove Gmail works on your real accounts, including that Google keeps them signed in past day 8.</p>
          <ol className="m-0 p-0 list-none grid gap-1">
            {checklist.map(c => {
              const body = (
                <span className="flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-sunken">
                  {c.done
                    ? <span className="grid place-items-center size-5 rounded-full bg-brand text-white"><Check size={13} strokeWidth={3} /></span>
                    : <Circle size={20} className="text-line" />}
                  <span className={cx('flex-1', c.done && 'text-muted')}>{c.label}</span>
                  {!c.done && c.to && <ArrowRight size={15} className="text-faint" />}
                </span>
              );
              return <li key={c.label}>{c.to && !c.done ? <Link to={c.to} className="text-ink no-underline">{body}</Link> : body}</li>;
            })}
          </ol>
        </Card>

        <div className="grid gap-5 content-start">
          <Card title="Accounts" action={<Link to="/accounts" className="text-[13px] text-muted hover:text-ink">View all</Link>}>
            <div className="flex items-end gap-6">
              <div><div className="text-[32px] font-semibold leading-none tabular">{healthy}<span className="text-faint text-[18px]">/{list.length || 0}</span></div><div className="text-muted text-[13px] mt-1.5">healthy</div></div>
              <div><div className="text-[32px] font-semibold leading-none tabular">{list.length}<span className="text-faint text-[18px]">/10</span></div><div className="text-muted text-[13px] mt-1.5">connected</div></div>
            </div>
            {list.length === 0 && <div className="mt-4"><ButtonLink variant="primary" href="/api/accounts/connect" icon={<Mail size={15} />}>Connect a Gmail account</ButtonLink></div>}
          </Card>

          <Card title="Background engine" action={<Badge tone={eh.tone} dot>{eh.label}</Badge>}>
            <p className="m-0 text-muted">Last run {timeAgo(engine.data?.lastTick?.at)}{engine.data?.lastTick ? ` · checked ${engine.data.lastTick.checked} account${engine.data.lastTick.checked === 1 ? '' : 's'}` : ''}.</p>
            <p className="m-0 mt-1 text-muted text-[13px]">It checks every account's health every 10 minutes. From Phase 1 it also sends your campaigns.</p>
          </Card>
        </div>
      </div>

      <Card className="mt-5" title="Recent activity" action={<Activity size={16} className="text-faint" />}>
        <ActivityList events={(events.data?.events ?? []).slice(0, 12)} />
      </Card>
    </>
  );
}

export function ActivityList({events}: {events: EventItem[]}) {
  if (!events.length) return <p className="text-muted m-0">Nothing yet. Activity shows up here as you use the app.</p>;
  const dot = {info: 'bg-faint', success: 'bg-brand', warning: 'bg-amber', error: 'bg-red'};
  return (
    <ul className="m-0 p-0 list-none divide-y divide-line">
      {events.map(e => (
        <li key={e.id} className="flex items-start gap-3 py-2.5">
          <span className={cx('mt-[7px] size-2 rounded-full shrink-0', dot[e.level])} />
          <span className="flex-1 min-w-0 break-words">{e.message}</span>
          <span className="text-faint text-[12.5px] whitespace-nowrap">{timeAgo(e.at)}</span>
        </li>
      ))}
    </ul>
  );
}
