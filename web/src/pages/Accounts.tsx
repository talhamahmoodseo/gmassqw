/* All connected Gmail accounts with their health. */
import {useEffect} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {ChevronRight, Mail, Plus} from 'lucide-react';
import {api, type Account} from '../api';
import {Avatar, ButtonLink, Card, EmptyState, Notice, PageHeader, Spinner, StatusBadge, daysSince, timeAgo, useToast} from '../ui';

export function Accounts() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const q = useQuery({queryKey: ['accounts'], queryFn: () => api<{accounts: Account[]; max: number}>('GET', '/api/accounts'), refetchInterval: 30_000});
  const error = params.get('error');

  useEffect(() => {
    if (error) toast('error', error);
  }, [error, toast]);

  if (q.isLoading) return <Spinner />;
  const list = q.data?.accounts ?? [];
  const max = q.data?.max ?? 10;

  return (
    <>
      <PageHeader
        title="Accounts"
        subtitle={`${list.length} of ${max} Gmail accounts connected`}
        actions={list.length < max && <ButtonLink variant="primary" href="/api/accounts/connect" icon={<Plus size={15} />}>Connect account</ButtonLink>}
      />
      {error && <div className="mb-5"><Notice tone="error" action={<button className="text-muted cursor-pointer text-[13px]" onClick={() => setParams({})}>Dismiss</button>}>{error}</Notice></div>}

      {list.length === 0 ? (
        <Card><EmptyState icon={<Mail size={22} />} title="No Gmail accounts yet" action={<ButtonLink variant="primary" href="/api/accounts/connect" icon={<Plus size={15} />}>Connect your first account</ButtonLink>}>
          Connect the Gmail accounts you send outreach from. Each one signs in once with Google; you can connect up to {max}.
        </EmptyState></Card>
      ) : (
        <Card pad={false}>
          <div className="hidden md:grid grid-cols-[minmax(0,2fr)_150px_140px_120px_24px] gap-4 px-5 py-2.5 border-b border-line text-[12px] font-medium text-muted">
            <span>Account</span><span>Status</span><span>Signed in</span><span>Last check</span><span />
          </div>
          <ul className="m-0 p-0 list-none divide-y divide-line">
            {list.map(a => (
              <li key={a.id}>
                <Link to={`/accounts/${a.id}`} className="grid md:grid-cols-[minmax(0,2fr)_150px_140px_120px_24px] gap-x-4 gap-y-2 items-center px-5 py-3.5 text-ink no-underline hover:bg-sunken">
                  <span className="flex items-center gap-3 min-w-0">
                    <Avatar email={a.email} />
                    <span className="min-w-0">
                      <span className="block font-medium truncate">{a.email}</span>
                      <span className="block text-muted text-[13px] truncate">{a.lastError && a.status !== 'connected' ? a.lastError : `${a.displayName} · cap ${a.dailyCap}/day`}</span>
                    </span>
                  </span>
                  <span><StatusBadge account={a} /></span>
                  <span className="text-muted text-[13px] tabular">{daysSince(a.connectedAt) === 0 ? 'Today' : `${daysSince(a.connectedAt)} day${daysSince(a.connectedAt) === 1 ? '' : 's'} ago`}</span>
                  <span className="text-muted text-[13px]">{timeAgo(a.lastCheckAt)}</span>
                  <ChevronRight size={16} className="text-faint hidden md:block" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-muted text-[13px] mt-4">Each account is checked automatically every 10 minutes. If Google signs one out, it shows <strong>Reconnect needed</strong> here and on Today.</p>
    </>
  );
}
