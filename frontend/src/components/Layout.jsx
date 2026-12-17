import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Server, Database, CheckCircle2, AlertCircle } from 'lucide-react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { FloatingAssistant } from './FloatingAssistant';
import { Modal } from './Modal';
import { Button } from './Button';
import { Badge } from './Badge';
import { LoadingSpinner } from './LoadingState';
import { fetchBackendHealth, fetchSystemOverview } from '../services/api';

export function Layout({ children }) {
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState('checking');
  const [healthData, setHealthData] = useState(null);
  const [overviewData, setOverviewData] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const refreshSystemStatus = useCallback(async () => {
    setBackendStatus('checking');
    setLoadingDetails(true);
    setErrorMessage('');
    try {
      const [health, overview] = await Promise.all([
        fetchBackendHealth(),
        fetchSystemOverview(),
      ]);
      setHealthData(health);
      setOverviewData(overview);
      setBackendStatus(health.status === 'ok' ? 'online' : 'degraded');
    } catch (err) {
      setBackendStatus('offline');
      setHealthData(null);
      setOverviewData(null);
      setErrorMessage(err?.message || 'Unable to reach FastAPI server on port 8000.');
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    refreshSystemStatus();
  }, [refreshSystemStatus]);

  return (
    <div className="flex min-h-screen flex-col bg-atelier-canvas text-atelier-ink dark:bg-noir-canvas dark:text-noir-ink">
      <Navbar
        backendStatus={backendStatus}
        onOpenStatusModal={() => setStatusModalOpen(true)}
      />

      <main className="flex-1">{children}</main>

      <Footer />
      <FloatingAssistant />

      <Modal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title="Backend & Database Diagnostics"
        subtitle="FastAPI + SQLite Connectivity"
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusModalOpen(false)}>
              Close
            </Button>
            <Button variant="accent" onClick={refreshSystemStatus} loading={loadingDetails}>
              <RefreshCw className="h-3.5 w-3.5" />
              Re-check /api/health
            </Button>
          </>
        }
      >
        {loadingDetails && !healthData ? (
          <LoadingSpinner label="Querying FastAPI /api/health..." />
        ) : healthData ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-atelier-muted dark:text-noir-muted">
                  <Server className="h-4 w-4 text-atelier-accent" />
                  FastAPI Service
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-semibold">{healthData.status.toUpperCase()}</span>
                  <span className="text-xs font-mono text-atelier-muted dark:text-noir-muted">
                    v{healthData.version}
                  </span>
                </div>
              </div>

              <div className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-atelier-muted dark:text-noir-muted">
                  <Database className="h-4 w-4 text-atelier-burgundy" />
                  SQLite Engine
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-semibold">
                    {healthData.database_connected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
              </div>
            </div>

            {overviewData?.modules && (
              <div>
                <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-muted dark:text-noir-muted">
                  Active API Modules
                </h4>
                <div className="space-y-2">
                  {overviewData.modules.map((mod) => (
                    <div
                      key={mod.route_prefix}
                      className="flex items-center justify-between gap-3 rounded-md border border-atelier-border dark:border-noir-border px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{mod.name}</p>
                        <p className="truncate text-xs font-mono text-atelier-muted dark:text-noir-muted">
                          {mod.route_prefix}
                        </p>
                      </div>
                      <Badge variant={mod.status === 'active' ? 'success' : 'neutral'}>
                        {mod.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-atelier-burgundy/30 bg-atelier-burgundySoft dark:bg-atelier-burgundy/15 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-atelier-burgundy" />
              <div className="space-y-2">
                <p className="text-sm font-semibold text-atelier-ink dark:text-noir-ink">
                  FastAPI Backend Not Reachable
                </p>
                <p className="text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                  {errorMessage} Start the backend server with{' '}
                  <code className="rounded bg-black/5 dark:bg-white/10 px-1.5 py-0.5 font-mono">
                    uvicorn app.main:app --reload
                  </code>{' '}
                  inside <code className="font-mono">backend/</code>, then click Re-check.
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
