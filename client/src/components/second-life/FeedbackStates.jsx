import { AlertTriangle, RotateCcw } from 'lucide-react';

export function EmptyState({
  title = 'Shelf is clear',
  description = 'No return tags have been logged at this station yet.',
  code = 'BAY-00',
  actionLabel,
  onAction,
}) {
  return (
    <div className="tag-card flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border-strong bg-surface px-5 py-10 text-center">
      {/* Blank Luggage Tag Illustration */}
      <svg viewBox="0 0 110 72" className="mb-4 h-16 w-24" aria-hidden="true">
        <path
          d="M16 18 H84 L98 36 L84 54 H16 Z"
          fill="#F7F3EA"
          stroke="#595751"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="80" cy="36" r="5" fill="#FCF9F2" stroke="#595751" strokeWidth="2" />
        <line x1="28" y1="30" x2="62" y2="30" stroke="#CFC6B2" strokeWidth="3" strokeLinecap="round" />
        <line x1="28" y1="41" x2="50" y2="41" stroke="#CFC6B2" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {code} · EMPTY BAY
      </span>
      <h3 className="mt-1 font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-secondary">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface transition hover:bg-forest-hover"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function LoadingState({
  title = 'Routing parcel manifest…',
  description = 'Checking rules junction and reading bay status.',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="tag-card flex flex-col items-center justify-center rounded-lg border-2 border-border bg-surface px-5 py-10 text-center"
    >
      {/* Flat Transit Rail Shuttle (no spinner, no gradient) */}
      <div className="mb-4 w-56 max-w-full">
        <div className="mb-2 flex justify-between font-mono text-[9px] font-semibold uppercase tracking-wider text-ink-muted">
          <span>Intake</span>
          <span>Rules</span>
          <span>Bay</span>
        </div>
        <div className="relative h-3 w-full overflow-hidden rounded-sm border border-ink bg-paper-deep">
          <div className="rr-rail-shuttle h-full w-1/3 bg-forest" />
        </div>
      </div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-secondary">{description}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Dispatch check failed',
  code = 'ERR_CONNECTION',
  message = 'We could not read the return manifest right now. Please check your connection and try again.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="tag-card rounded-lg border-2 border-terracotta bg-terracotta-soft px-5 py-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border-2 border-terracotta bg-surface text-terracotta">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-terracotta">
              STAMP · {code}
            </span>
            <h3 className="mt-0.5 font-display text-lg font-semibold text-ink">{title}</h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-secondary">{message}</p>
          </div>
        </div>

        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm border-2 border-ink bg-surface px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink transition hover:bg-muted"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </button>
        ) : null}
      </div>
    </div>
  );
}
