/* App frame: sidebar navigation, mobile top bar and the demo-mode banner. */
import {NavLink, Outlet} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {BarChart3, BookOpen, Globe2, Inbox, LayoutDashboard, LogOut, Mail, Send, Settings} from 'lucide-react';
import {api, type Account, type AppState} from './api';
import {cx} from './ui';

const nav = [
  {to: '/', label: 'Today', icon: LayoutDashboard, end: true},
  {to: '/inbox', label: 'Inbox', icon: Inbox},
  {to: '/campaigns', label: 'Campaigns', icon: Send},
  {to: '/library', label: 'Library', icon: BookOpen},
  {to: '/sites', label: 'Sites & deals', icon: Globe2},
  {to: '/accounts', label: 'Accounts', icon: Mail},
  {to: '/reports', label: 'Reports', icon: BarChart3}
];

export function Logo() {
  return (
    <div className="flex items-center gap-2.5 font-semibold text-[15px] tracking-[-0.01em]">
      <span className="grid place-items-center size-7 rounded-lg bg-brand text-white">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 4h10M3 8h7M3 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </span>
      EditorialHQ
    </div>
  );
}

export function Shell({state}: {state: AppState}) {
  const accounts = useQuery({queryKey: ['accounts'], queryFn: () => api<{accounts: Account[]}>('GET', '/api/accounts'), refetchInterval: 30_000});
  const needsAttention = (accounts.data?.accounts ?? []).filter(a => a.status !== 'connected' && !a.paused).length;

  const signOut = async () => {
    await api('POST', '/api/auth/logout').catch(() => {});
    window.location.href = '/login';
  };

  const link = (n: typeof nav[number], mobile = false) => (
    <NavLink key={n.to} to={n.to} end={n.end}
      className={({isActive}) => cx(
        'flex items-center gap-2.5 rounded-lg text-[13.5px] no-underline transition-colors',
        mobile ? 'px-3 h-9 shrink-0' : 'px-2.5 h-9',
        isActive ? 'bg-sunken text-ink font-semibold' : 'text-muted hover:text-ink hover:bg-sunken'
      )}>
      <n.icon size={16} strokeWidth={2} />
      <span className="flex-1">{n.label}</span>
      {n.to === '/accounts' && needsAttention > 0 && <span className="size-2 rounded-full bg-red" aria-label="needs attention" />}
    </NavLink>
  );

  return (
    <div className="min-h-full md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="hidden md:flex flex-col gap-1 border-r border-line bg-panel px-3 py-4 sticky top-0 h-screen">
        <div className="px-2 pb-4"><Logo /></div>
        {nav.map(n => link(n))}
        <div className="mt-auto flex flex-col gap-1 border-t border-line pt-3">
          {link({to: '/settings', label: 'Settings', icon: Settings, end: false})}
          <div className="flex items-center gap-2 px-2.5 pt-2 text-[12.5px] text-muted">
            <span className="flex-1 truncate" title={state.user?.email}>{state.user?.name}</span>
            <button onClick={signOut} className="cursor-pointer hover:text-ink inline-flex items-center gap-1" aria-label="Sign out"><LogOut size={14} /></button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <div className="md:hidden sticky top-0 z-20 bg-panel border-b border-line">
          <div className="flex items-center justify-between px-4 h-12"><Logo /><button onClick={signOut} className="text-muted text-[13px] cursor-pointer">Sign out</button></div>
          <nav className="flex gap-1 overflow-x-auto px-2 pb-2">{[...nav, {to: '/settings', label: 'Settings', icon: Settings, end: false}].map(n => link(n, true))}</nav>
        </div>
        {state.demo && (
          <div className="bg-amber-soft text-ink text-[13px] px-5 py-2 border-b border-amber/20">
            <strong>Demo mode.</strong> Gmail is simulated, so nothing is really sent. Demo data is kept apart from your real data. Use start.bat for real accounts.
          </div>
        )}
        <main className="max-w-[1120px] mx-auto px-4 sm:px-8 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
