import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import SortingBay from '../../components/second-life/SortingBay';
import RouteBadge from '../../components/second-life/RouteBadge';
import StatusStamp from '../../components/second-life/StatusStamp';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import {
  createRecoveryRecordRequest,
  getRecoverySummaryRequest,
  listRecoveryRecordsRequest,
  updateRecoveryStatusRequest,
} from '../../services/recoveryService';
import { listSellerReturnsRequest } from '../../services/returnService';
import { extractApiError } from '../../services/apiClient';
import { formatInrFromPaise } from '../../utils/formatters';

const NEXT_STATUSES = {
  SUGGESTED: ['ACCEPTED', 'FAILED'],
  ACCEPTED: ['IN_PROGRESS', 'FAILED'],
  IN_PROGRESS: ['COMPLETED', 'FAILED'],
  COMPLETED: [],
  FAILED: [],
};

const ALL_ROUTES = ['EXCHANGE', 'TROUBLESHOOTING', 'RESALE', 'REPAIR', 'DONATION', 'RECYCLING'];

export default function RecoveryManagementPage() {
  const [selectedRoute, setSelectedRoute] = useState('');
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [returnsList, setReturnsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // New recovery record form
  const [newReturnId, setNewReturnId] = useState('');
  const [newRoute, setNewRoute] = useState('RESALE');
  const [recoveredRupees, setRecoveredRupees] = useState('0');
  const [costRupees, setCostRupees] = useState('0');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const [recData, sumData, retData] = await Promise.all([
        listRecoveryRecordsRequest({ limit: 50, route: selectedRoute || undefined }),
        getRecoverySummaryRequest(),
        listSellerReturnsRequest({ limit: 50 }),
      ]);
      setRecords(recData.items || []);
      setSummary(sumData);
      const rets = retData.items || [];
      setReturnsList(rets);
      if (!newReturnId && rets.length > 0) {
        setNewReturnId(rets[0]._id);
      }
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedRoute]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newReturnId) return;
    setBusy(true);
    setErrorMessage('');
    try {
      await createRecoveryRecordRequest({
        returnId: newReturnId,
        route: newRoute,
        recoveredValuePaise: Math.max(0, Math.round(Number(recoveredRupees || 0) * 100)),
        estimatedCostPaise: Math.max(0, Math.round(Number(costRupees || 0) * 100)),
        notes: notes.trim(),
      });
      setNotes('');
      await loadData();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAdvance = async (recordId, nextStatus) => {
    setBusy(true);
    setErrorMessage('');
    try {
      await updateRecoveryStatusRequest(recordId, { recoveryStatus: nextStatus });
      await loadData();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badgeLabel="Screen 10 · Circular Recovery"
        title="Recovery Management"
        description="Track all six circular recovery routes from SUGGESTED through verified COMPLETED or FAILED outcomes."
        action={
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-surface px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {errorMessage ? (
        <ErrorState code="RECOVERY_ERROR" title="Could not update recovery records" message={errorMessage} />
      ) : null}

      {/* SortingBay synced to real DB counts */}
      <SortingBay
        selectedRoute={selectedRoute}
        onSelectRoute={(key) => setSelectedRoute((prev) => (prev === key ? '' : key))}
        counts={summary?.byRoute || {}}
        isDemo={false}
      />

      {/* Estimate Summary Strip */}
      {summary ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="tag-card rounded-lg border border-border bg-surface p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Estimated Recovered (Completed)
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-forest">
              {formatInrFromPaise(summary.estimatedRecoveredPaise)}
            </p>
          </div>
          <div className="tag-card rounded-lg border border-border bg-surface p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Estimated Handling Cost
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {formatInrFromPaise(summary.estimatedCostPaise)}
            </p>
          </div>
          <div className="tag-card rounded-lg border border-ochre bg-ochre-soft/50 p-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ochre">
              Estimated Net Value · ESTIMATE
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {formatInrFromPaise(summary.estimatedNetPaise)}
            </p>
          </div>
        </div>
      ) : null}

      {/* Create New Recovery Record */}
      {returnsList.length > 0 ? (
        <form
          onSubmit={handleCreate}
          className="tag-card grid grid-cols-1 gap-3 rounded-lg border-2 border-ink bg-surface p-5 sm:grid-cols-2 lg:grid-cols-5"
        >
          <select
            aria-label="Select return for recovery record"
            value={newReturnId}
            onChange={(e) => setNewReturnId(e.target.value)}
            className="rounded-sm border-2 border-border bg-canvas px-3 py-2 text-xs lg:col-span-2"
          >
            {returnsList.map((r) => (
              <option key={r._id} value={r._id}>
                {r.productId?.name || 'Item'} ({r.status})
              </option>
            ))}
          </select>

          <select
            aria-label="Select circular recovery route"
            value={newRoute}
            onChange={(e) => setNewRoute(e.target.value)}
            className="rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-xs"
          >
            {ALL_ROUTES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <input
            type="number"
            aria-label="Estimated recovered value in INR"
            step="0.01"
            min="0"
            value={recoveredRupees}
            onChange={(e) => setRecoveredRupees(e.target.value)}
            placeholder="Est. value ₹"
            className="rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-xs"
          />

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            Add Route
          </button>

          <input
            type="number"
            aria-label="Estimated handling cost in INR"
            step="0.01"
            min="0"
            value={costRupees}
            onChange={(e) => setCostRupees(e.target.value)}
            placeholder="Est. cost ₹"
            className="rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-xs"
          />
          <input
            type="text"
            aria-label="Workshop note"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Workshop note (optional)..."
            className="rounded-sm border-2 border-border bg-canvas px-3 py-2 text-xs sm:col-span-1 lg:col-span-4"
          />
        </form>
      ) : null}

      {/* Recovery Records Table */}
      {loading ? (
        <LoadingState title="Loading recovery trays…" description="Reading active and completed recovery routes." />
      ) : records.length === 0 ? (
        <EmptyState
          code="REC-00"
          title="No recovery records yet"
          description="Assign a route above or override a return route in Seller Review."
        />
      ) : (
        <div className="space-y-3">
          {records.map((rec) => {
            const nextSteps = NEXT_STATUSES[rec.recoveryStatus] || [];
            return (
              <article
                key={rec._id}
                className="tag-card flex flex-col gap-3 rounded-lg border-2 border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <RouteBadge routeKey={rec.route} solid />
                    <StatusStamp status={rec.recoveryStatus} size="sm" />
                    <span className="font-mono text-[10px] text-ink-muted">
                      {rec.conditionAfterInspection}
                    </span>
                  </div>
                  <p className="font-display text-base font-semibold text-ink">
                    {rec.productId?.name || 'Product'}
                  </p>
                  <p className="font-mono text-[11px] text-ink-secondary">
                    Est. value {formatInrFromPaise(rec.recoveredValuePaise)} · Est. cost{' '}
                    {formatInrFromPaise(rec.estimatedCostPaise)}
                    {rec.notes ? ` · ${rec.notes}` : ''}
                  </p>
                </div>

                {nextSteps.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {nextSteps.map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        disabled={busy}
                        onClick={() => handleAdvance(rec._id, nextStatus)}
                        className={`rounded-sm border-2 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider disabled:opacity-60 ${
                          nextStatus === 'FAILED'
                            ? 'border-terracotta bg-surface text-terracotta hover:bg-terracotta-soft'
                            : 'border-forest bg-forest text-surface hover:bg-forest-hover'
                        }`}
                      >
                        Mark {nextStatus}
                      </button>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
