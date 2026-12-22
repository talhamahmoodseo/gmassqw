import {useState, type FormEvent} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {api} from '../api';
import {Logo} from '../Shell';
import {Button, Field, Input, Notice} from '../ui';

export function Login() {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api('POST', '/api/auth/login', {email, password});
      await qc.invalidateQueries();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full grid place-items-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-[380px] bg-panel border border-line rounded-2xl p-7 grid gap-5 shadow-[var(--shadow)]">
        <Logo />
        <div>
          <h1 className="text-[20px] font-semibold m-0">Sign in</h1>
          <p className="text-muted mt-1 mb-0">Outreach for EditorialHQ.</p>
        </div>
        <Field label="Email"><Input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required autoFocus /></Field>
        <Field label="Password"><Input id="login-password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button variant="primary" busy={busy} type="submit" className="w-full">Sign in</Button>
      </form>
    </div>
  );
}
