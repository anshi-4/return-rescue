import { RefreshCw, Server, Database, AlertCircle } from 'lucide-react';
import Badge from './Badge';
import { useHealthCheck } from '../../hooks/useHealthCheck';

export default function HealthStatusCard({ compact = false }) {
  const { health, error, loading, refresh } = useHealthCheck();

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
        <span
          className={`h-2 w-2 rounded-full ${
            health?.serverStatus === 'ok' ? 'bg-sage-ink' : 'bg-terracotta'
          }`}
        />
        <span className="font-medium text-ink">
          API: {loading ? 'Checking…' : health?.serverStatus === 'ok' ? 'Online' : 'Offline'}
        </span>
        <span className="text-ink-muted">·</span>
        <span className="text-ink-secondary">
          DB: {loading ? '…' : health?.dbStatus || 'unreachable'}
        </span>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-forest" />
          <h2 className="text-sm font-semibold text-ink">Live Backend Health</h2>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-muted disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-terracotta/25 bg-terracotta-soft px-3.5 py-3 text-sm text-terracotta">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Could not reach /api/v1/health</p>
            <p className="mt-0.5 text-xs opacity-90">{error}</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-canvas/70 p-3">
            <p className="text-xs text-ink-muted">Server API</p>
            <div className="mt-1.5">
              <Badge variant={health?.serverStatus === 'ok' ? 'sage' : 'ochre'}>
                {loading ? 'Checking…' : health?.serverStatus || 'unknown'}
              </Badge>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-canvas/70 p-3">
            <div className="flex items-center gap-1 text-xs text-ink-muted">
              <Database className="h-3.5 w-3.5" />
              <span>MongoDB</span>
            </div>
            <div className="mt-1.5">
              <Badge variant={health?.dbConnected ? 'sage' : 'ochre'}>
                {loading ? 'Checking…' : health?.dbStatus || 'unknown'}
              </Badge>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-canvas/70 p-3">
            <p className="text-xs text-ink-muted">Policy Defaults</p>
            <p className="mt-1.5 text-xs font-medium text-ink">
              {health
                ? `${health.returnWindowDays} days (${health.returnWindowTimezone})`
                : 'Loading…'}
            </p>
          </div>
        </div>
      )}

      {health ? (
        <p className="mt-3 text-xs text-ink-muted">
          Environment: <span className="font-medium text-ink-secondary">{health.environment}</span>
          {' · '}Demo endpoints:{' '}
          <span className="font-medium text-ink-secondary">
            {health.demoFeaturesEnabled ? 'enabled' : 'disabled (default)'}
          </span>
        </p>
      ) : null}
    </section>
  );
}
