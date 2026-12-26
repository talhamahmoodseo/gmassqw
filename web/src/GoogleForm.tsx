/* The Google connection form, used in the setup wizard and in Settings. */
import {useState, type FormEvent} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {ExternalLink} from 'lucide-react';
import {api} from './api';
import {Button, CopyBox, Field, Input, Notice, useToast} from './ui';

const GUIDE = 'https://github.com/talhamahmoodseo/gmassqw/blob/main/docs/SETUP-GOOGLE.md';

export function GoogleForm({onSaved, demo}: {onSaved?: () => void; demo?: boolean}) {
  const qc = useQueryClient();
  const toast = useToast();
  const g = useQuery({queryKey: ['google'], queryFn: () => api<{clientId: string; secretHint: string; redirectUri: string; appUrl: string}>('GET', '/api/settings/google')});
  const [clientId, setClientId] = useState<string | null>(null);
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api('POST', '/api/settings/google', {clientId: clientId ?? g.data?.clientId ?? '', clientSecret: secret});
      setSecret('');
      await qc.invalidateQueries({queryKey: ['google']});
      await qc.invalidateQueries({queryKey: ['state']});
      toast('success', 'Google connection details saved.');
      onSaved?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!g.data) return null;
  return (
    <form onSubmit={save} className="grid gap-5">
      {demo
        ? <Notice tone="info">Demo mode: type anything in both boxes. No real Google project is needed.</Notice>
        : <Notice tone="info">
            You create these once in Google Cloud (free, about 15 minutes). Follow the{' '}
            <a className="text-blue font-medium" href={GUIDE} target="_blank" rel="noreferrer">step-by-step Google setup guide <ExternalLink size={12} className="inline -mt-0.5" /></a>.
          </Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Authorised JavaScript origin" hint="Paste into Google Cloud → Credentials → your OAuth client.">
          <CopyBox value={g.data.appUrl} label="origin" />
        </Field>
        <Field label="Authorised redirect URI" hint="Must match exactly, or Google refuses the sign-in.">
          <CopyBox value={g.data.redirectUri} label="redirect URI" />
        </Field>
      </div>
      <Field label="Client ID" hint="Ends with .apps.googleusercontent.com">
        <Input id="client-id" value={clientId ?? g.data.clientId} onChange={e => setClientId(e.target.value)} placeholder="123456789-abc.apps.googleusercontent.com" name="oauth-client-id" autoComplete="off" data-1p-ignore data-lpignore="true" spellCheck={false} />
      </Field>
      <Field label="Client secret" hint={g.data.secretHint ? `Saved (${g.data.secretHint}). Leave empty to keep it.` : 'Starts with GOCSPX-. Stored encrypted.'}>
        <Input id="client-secret" type="password" value={secret} onChange={e => setSecret(e.target.value)} placeholder={g.data.secretHint ? 'Leave empty to keep the saved secret' : 'GOCSPX-…'} name="oauth-client-secret" autoComplete="new-password" data-1p-ignore data-lpignore="true" />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <div><Button variant="primary" busy={busy} type="submit">Save Google connection</Button></div>
    </form>
  );
}
