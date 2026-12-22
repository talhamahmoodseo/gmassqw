import {useState} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {Play} from 'lucide-react';
import {api, type AppState, type Engine} from '../api';
import {GoogleForm} from '../GoogleForm';
import {engineHealth} from './Today';
import {Badge, Button, Card, CopyBox, Field, Notice, PageHeader, formatDate, timeAgo, useToast} from '../ui';

export function SettingsPage({state}: {state: AppState}) {
  const qc = useQueryClient();
  const toast = useToast();
  const engine = useQuery({queryKey: ['engine'], queryFn: () => api<Engine>('GET', '/api/engine'), refetchInterval: 30_000});
  const [busy, setBusy] = useState(false);
  const eh = engineHealth(engine.data);
  const error = new URLSearchParams(window.location.search).get('error');

  const runNow = async () => {
    setBusy(true);
    try {
      const r = await api<{ran: boolean; checked: number; reason?: string}>('POST', '/api/engine/run');
      toast('success', r.ran ? `Engine ran: checked ${r.checked} account${r.checked === 1 ? '' : 's'}.` : r.reason || 'Skipped.');
      qc.invalidateQueries();
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" />
      {error && <div className="mb-5"><Notice tone="error">{error}</Notice></div>}
      <div className="grid gap-5">
        <Card title="Google connection">
          {state.user?.role === 'owner' ? <GoogleForm demo={state.demo} /> : <p className="text-muted m-0">Only the owner can change this.</p>}
        </Card>

        <Card title="Background engine" action={<Badge tone={eh.tone} dot>{eh.label}</Badge>}>
          <div className="grid gap-4">
            <p className="m-0 text-muted">
              Last run {timeAgo(engine.data?.lastTick?.at)}{engine.data?.lastTick ? ` (${formatDate(engine.data.lastTick.at)}, by ${engine.data.lastTick.source === 'cron' ? 'the cron job' : engine.data.lastTick.source === 'local' ? 'this app' : 'you'})` : ''}.
              {state.local ? ' On your computer, the app runs the engine itself every minute while this window is open.' : ' On Hostinger, a cron job must run it every minute.'}
            </p>
            {engine.data && (
              <Field label="Cron command for Hostinger" hint="hPanel → Advanced → Cron Jobs → Custom, schedule * * * * * (every minute). This contains a private key: don't share it.">
                <CopyBox value={engine.data.cronCommand} label="cron command" />
              </Field>
            )}
            <div><Button icon={<Play size={15} />} busy={busy} onClick={runNow}>Run engine now</Button></div>
          </div>
        </Card>

        <Card title="About this installation">
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[13.5px]">
            <dt className="text-muted">Version</dt><dd className="m-0">{state.version} (Phase 0)</dd>
            <dt className="text-muted">Database</dt><dd className="m-0">{state.database === 'mysql' ? 'MySQL (server)' : 'Local file on this computer (data folder)'}</dd>
            <dt className="text-muted">Mode</dt><dd className="m-0">{state.demo ? 'Demo (fake Gmail)' : 'Real Gmail'}</dd>
            <dt className="text-muted">Signed in as</dt><dd className="m-0">{state.user?.email}</dd>
          </dl>
        </Card>
      </div>
    </>
  );
}
