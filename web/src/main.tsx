import {StrictMode, useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider, useQuery} from '@tanstack/react-query';
import './styles.css';
import {api, type AppState} from './api';
import {Shell} from './Shell';
import {Spinner, ToastProvider} from './ui';
import {Setup} from './pages/Setup';
import {Login} from './pages/Login';
import {Today} from './pages/Today';
import {Accounts} from './pages/Accounts';
import {AccountDetail} from './pages/AccountDetail';
import {SettingsPage} from './pages/Settings';
import {ComingSoon} from './pages/ComingSoon';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: 1, refetchOnWindowFocus: true, staleTime: 5_000}}});

function App() {
  const state = useQuery({queryKey: ['state'], queryFn: () => api<AppState>('GET', '/api/state')});
  useEffect(() => {
    const out = () => queryClient.invalidateQueries({queryKey: ['state']});
    window.addEventListener('ehq:signed-out', out);
    return () => window.removeEventListener('ehq:signed-out', out);
  }, []);

  if (state.isLoading) return <Spinner />;
  if (state.error || !state.data) return <div className="p-10 text-center text-muted">Can't reach the EditorialHQ app. Make sure it's running, then refresh this page.</div>;
  const s = state.data;

  if (!s.setup.hasOwner) return <Routes><Route path="*" element={<Setup state={s} />} /></Routes>;
  if (!s.user) return <Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Navigate to="/login" replace />} /></Routes>;
  if (!s.setup.hasGoogle && s.user.role === 'owner') return <Routes><Route path="*" element={<Setup state={s} />} /></Routes>;

  return (
    <Routes>
      <Route path="/setup" element={<Setup state={s} />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<Shell state={s} />}>
        <Route index element={<Today state={s} />} />
        <Route path="accounts" element={<Accounts />} />
        <Route path="accounts/:id" element={<AccountDetail state={s} />} />
        <Route path="settings" element={<SettingsPage state={s} />} />
        <Route path="inbox" element={<ComingSoon page="inbox" />} />
        <Route path="campaigns" element={<ComingSoon page="campaigns" />} />
        <Route path="library" element={<ComingSoon page="library" />} />
        <Route path="sites" element={<ComingSoon page="sites" />} />
        <Route path="reports" element={<ComingSoon page="reports" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter><App /></BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>
);
