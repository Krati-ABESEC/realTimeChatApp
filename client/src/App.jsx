import { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { MessageSquare, CheckCircle2, XCircle } from 'lucide-react';
import api from './services/api';

function App() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    api
      .get('/health')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('error'));
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <Toaster position="top-right" />
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-lg border border-slate-200 dark:border-slate-800 p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <MessageSquare className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">PulseChat</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Phase 1: Project setup &amp; database connectivity
        </p>

        <div className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-sm font-medium">
          {status === 'checking' && (
            <span className="text-slate-500">Checking API connection...</span>
          )}
          {status === 'connected' && (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Backend &amp; API Connected</span>
            </>
          )}
          {status === 'error' && (
            <>
              <XCircle className="h-4 w-4 text-red-500" />
              <span className="text-red-600 dark:text-red-400">Cannot reach backend API</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;