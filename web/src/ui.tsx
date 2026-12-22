/* The shared design system: every screen is built from these pieces. */
import {createContext, useCallback, useContext, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes} from 'react';
import {Check, CircleAlert, Copy, Info, Loader2, X} from 'lucide-react';
import type {Account, Status} from './api';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------- Buttons and fields ---------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-ink text-panel hover:opacity-90 border-transparent',
  secondary: 'bg-panel text-ink border-line hover:bg-sunken',
  ghost: 'bg-transparent text-muted border-transparent hover:bg-sunken hover:text-ink',
  danger: 'bg-panel text-red border-line hover:bg-red-soft'
};

export function Button({variant = 'secondary', busy, icon, children, className, ...rest}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: Variant; busy?: boolean; icon?: ReactNode}) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || busy}
      className={cx('inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg border text-[13.5px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap', variants[variant], className)}
    >
      {busy ? <Loader2 size={15} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function ButtonLink({href, variant = 'secondary', icon, children}: {href: string; variant?: Variant; icon?: ReactNode; children: ReactNode}) {
  return (
    <a href={href} className={cx('inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg border text-[13.5px] font-medium transition-colors no-underline whitespace-nowrap', variants[variant])}>
      {icon}{children}
    </a>
  );
}

export function Field({label, hint, children}: {label: string; hint?: ReactNode; children: ReactNode}) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[12.5px] text-muted mt-1.5">{hint}</span>}
    </label>
  );
}

const fieldClass = 'w-full rounded-lg border border-line bg-panel px-3 text-[15px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(fieldClass, 'h-10', p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(fieldClass, 'py-2.5 leading-relaxed', p.className)} />;

/* ---------- Layout ---------- */

export function Card({title, action, children, className, pad = true}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean}) {
  return (
    <section className={cx('bg-panel border border-line rounded-xl shadow-[var(--shadow)]', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-1">
          <h2 className="text-[14px] font-semibold m-0">{title}</h2>
          {action}
        </header>
      )}
      <div className={pad ? 'px-5 pb-5 pt-3' : ''}>{children}</div>
    </section>
  );
}

export function PageHeader({title, subtitle, actions}: {title: ReactNode; subtitle?: ReactNode; actions?: ReactNode}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.01em] m-0">{title}</h1>
        {subtitle && <p className="text-muted mt-1 mb-0">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({icon, title, children, action}: {icon: ReactNode; title: string; children: ReactNode; action?: ReactNode}) {
  return (
    <div className="text-center py-12 px-6">
      <div className="mx-auto mb-4 grid place-items-center size-12 rounded-xl bg-brand-soft text-brand-ink">{icon}</div>
      <h3 className="text-[16px] font-semibold m-0">{title}</h3>
      <div className="text-muted max-w-md mx-auto mt-1.5">{children}</div>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({tone = 'info', children, action}: {tone?: 'info' | 'warning' | 'error' | 'success'; children: ReactNode; action?: ReactNode}) {
  const tones = {
    info: 'bg-blue-soft text-ink border-blue/20',
    warning: 'bg-amber-soft text-ink border-amber/25',
    error: 'bg-red-soft text-ink border-red/25',
    success: 'bg-brand-soft text-ink border-brand/25'
  };
  const icons = {info: <Info size={16} className="text-blue" />, warning: <CircleAlert size={16} className="text-amber" />, error: <CircleAlert size={16} className="text-red" />, success: <Check size={16} className="text-brand-ink" />};
  return (
    <div className={cx('flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[13.5px]', tones[tone])}>
      <span className="mt-0.5 shrink-0">{icons[tone]}</span>
      <div className="flex-1 min-w-0">{children}</div>
      {action}
    </div>
  );
}

/* ---------- Status ---------- */

type Tone = 'green' | 'blue' | 'amber' | 'red' | 'grey';
const toneClass: Record<Tone, string> = {
  green: 'bg-brand-soft text-brand-ink',
  blue: 'bg-blue-soft text-blue',
  amber: 'bg-amber-soft text-amber',
  red: 'bg-red-soft text-red',
  grey: 'bg-grey-soft text-muted'
};

export function Badge({tone = 'grey', children, dot}: {tone?: Tone; children: ReactNode; dot?: boolean}) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 h-[22px] px-2 rounded-md text-[12px] font-medium whitespace-nowrap', toneClass[tone])}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function accountStatus(a: Pick<Account, 'status' | 'paused'>): {tone: Tone; label: string} {
  if (a.paused) return {tone: 'grey', label: 'Paused'};
  const map: Record<Status, {tone: Tone; label: string}> = {
    connected: {tone: 'green', label: 'Healthy'},
    error: {tone: 'amber', label: 'Having trouble'},
    reconnect: {tone: 'red', label: 'Reconnect needed'},
    limit: {tone: 'amber', label: 'Daily limit reached'}
  };
  return map[a.status];
}

export const StatusBadge = ({account}: {account: Pick<Account, 'status' | 'paused'>}) => {
  const s = accountStatus(account);
  return <Badge tone={s.tone} dot>{s.label}</Badge>;
};

export function Avatar({email, size = 36}: {email: string; size?: number}) {
  const hue = [...email].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span className="grid place-items-center rounded-full font-semibold text-white shrink-0"
      style={{width: size, height: size, fontSize: size * 0.4, background: `oklch(0.62 0.12 ${hue})`}}>
      {email.slice(0, 1).toUpperCase()}
    </span>
  );
}

/* ---------- Copy box ---------- */

export function CopyBox({value, label}: {value: string; label?: string}) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-stretch rounded-lg border border-line bg-sunken overflow-hidden">
      <code className="flex-1 min-w-0 px-3 py-2 text-[12.5px] break-all font-mono">{value}</code>
      <button
        type="button"
        aria-label={label ? `Copy ${label}` : 'Copy'}
        onClick={() => navigator.clipboard.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
        className="shrink-0 px-3 border-l border-line text-muted hover:text-ink hover:bg-panel cursor-pointer inline-flex items-center gap-1.5 text-[12.5px]"
      >
        {done ? <Check size={14} /> : <Copy size={14} />}{done ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

/* ---------- Time ---------- */

export function timeAgo(ms: number | null | undefined): string {
  if (!ms) return 'never';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 0) return 'just now';
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function formatDate(ms: number | null | undefined, withTime = true): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, withTime ? {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'} : {day: 'numeric', month: 'short', year: 'numeric'});
}

export const daysSince = (ms: number) => Math.floor((Date.now() - ms) / 86400_000);

/* ---------- Toasts ---------- */

interface Toast { id: number; tone: 'success' | 'error'; text: string }
const ToastCtx = createContext<(tone: Toast['tone'], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({children}: {children: ReactNode}) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((tone: Toast['tone'], text: string) => {
    const id = Date.now() + Math.random();
    setItems(list => [...list, {id, tone, text}]);
    setTimeout(() => setItems(list => list.filter(t => t.id !== id)), tone === 'error' ? 8000 : 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2 sm:w-[380px]" role="status" aria-live="polite">
        {items.map(t => (
          <div key={t.id} className="flex items-start gap-2.5 rounded-xl bg-ink text-panel px-4 py-3 shadow-lg text-[13.5px]">
            {t.tone === 'success' ? <Check size={16} className="mt-0.5 text-brand shrink-0" /> : <CircleAlert size={16} className="mt-0.5 text-red shrink-0" />}
            <span className="flex-1">{t.text}</span>
            <button aria-label="Dismiss" className="opacity-60 hover:opacity-100 cursor-pointer" onClick={() => setItems(l => l.filter(x => x.id !== t.id))}><X size={14} /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const Spinner = () => <div className="grid place-items-center py-16 text-muted"><Loader2 className="animate-spin" /></div>;
