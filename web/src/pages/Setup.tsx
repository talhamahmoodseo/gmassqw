/* First-run wizard: owner login → Google connection → first Gmail account. */
import {useState, type FormEvent} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {useNavigate} from 'react-router-dom';
import {Check, Mail} from 'lucide-react';
import {api, type AppState} from '../api';
import {Logo} from '../Shell';
import {GoogleForm} from '../GoogleForm';
import {Button, ButtonLink, Field, Input, Notice, cx} from '../ui';

const steps = ['Your login', 'Connect to Google', 'First Gmail account'];

export function Setup({state}: {state: AppState}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const step = !state.setup.hasOwner ? 0 : !state.setup.hasGoogle ? 1 : 2;
  const [form, setForm] = useState({name: '', email: '', password: ''});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const createOwner = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api('POST', '/api/setup/owner', form);
      await qc.invalidateQueries({queryKey: ['state']});
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full bg-bg px-4 py-10">
      <div className="max-w-[680px] mx-auto">
        <div className="flex justify-between items-center mb-8"><Logo /><span className="text-muted text-[13px]">Setup · step {step + 1} of 3</span></div>

        <ol className="grid grid-cols-3 gap-2 mb-6 p-0 list-none">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-col gap-2">
              <span className={cx('h-1 rounded-full', i <= step ? 'bg-brand' : 'bg-line')} />
              <span className={cx('text-[12.5px] flex items-center gap-1', i === step ? 'text-ink font-semibold' : 'text-muted')}>
                {i < step && <Check size={13} className="text-brand-ink" />}{s}
              </span>
            </li>
          ))}
        </ol>

        <section className="bg-panel border border-line rounded-2xl p-6 sm:p-8 shadow-[var(--shadow)]">
          {step === 0 && (
            <form onSubmit={createOwner} className="grid gap-5">
              <div>
                <h1 className="text-[22px] font-semibold m-0">Welcome to EditorialHQ Outreach</h1>
                <p className="text-muted mt-1 mb-0">First, create the owner login. You'll use it to sign in to this app. It's separate from your Gmail accounts.</p>
              </div>
              <Field label="Your name"><Input id="owner-name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} autoComplete="name" required /></Field>
              <Field label="Email for signing in"><Input id="owner-email" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} autoComplete="email" required /></Field>
              <Field label="Password" hint="At least 10 characters."><Input id="owner-password" type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} autoComplete="new-password" required minLength={10} /></Field>
              {error && <Notice tone="error">{error}</Notice>}
              <div><Button variant="primary" busy={busy} type="submit">Create login and continue</Button></div>
            </form>
          )}

          {step === 1 && (
            <div className="grid gap-5">
              <div>
                <h1 className="text-[22px] font-semibold m-0">Connect to Google</h1>
                <p className="text-muted mt-1 mb-0">This app talks to Gmail through your own private Google Cloud project. It's free, and Google never sees this app's other data.</p>
              </div>
              <GoogleForm demo={state.demo} onSaved={() => navigate('/setup')} />
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-5">
              <div>
                <h1 className="text-[22px] font-semibold m-0">Connect your first Gmail account</h1>
                <p className="text-muted mt-1 mb-0">Google will ask you to pick an account and allow access.</p>
              </div>
              {!state.demo && (
                <Notice tone="warning">
                  You'll see <strong>“Google hasn't verified this app”</strong>. That's expected: it's your own private app. Click <strong>Advanced</strong>, then <strong>Go to EditorialHQ Outreach (unsafe)</strong>, then tick every box and click <strong>Continue</strong>.
                </Notice>
              )}
              <div className="flex flex-wrap gap-2">
                <ButtonLink variant="primary" href="/api/accounts/connect" icon={<Mail size={15} />}>Connect a Gmail account</ButtonLink>
                <ButtonLink href="/" variant="ghost">Skip for now</ButtonLink>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
