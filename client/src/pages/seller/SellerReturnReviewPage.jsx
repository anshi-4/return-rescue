import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, CheckCircle2, XCircle, ClipboardCheck, PackageCheck, RefreshCw, Sparkles } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import RouteBadge from '../../components/second-life/RouteBadge';
import StatusStamp from '../../components/second-life/StatusStamp';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import {
  classifyReturnWithAiRequest,
  reviewAiAssessmentRequest,
} from '../../services/aiService';
import {
  assessReturnRequest,
  getReturnDetailsRequest,
  listSellerReturnsRequest,
  recordSellerDecisionRequest,
  updateReturnStatusRequest,
} from '../../services/returnService';
import { extractApiError } from '../../services/apiClient';
import { formatUtcToIst } from '../../utils/formatters';

const VERIFIED_CONDITIONS = [
  { value: 'UNOPENED', label: 'Unopened → Resale' },
  { value: 'UNUSED_OPENED', label: 'Unused / opened → Resale' },
  { value: 'DAMAGED_FIXABLE', label: 'Fixable damage → Repair' },
  { value: 'LIGHTLY_USED', label: 'Usable, not resalable → Donation' },
  { value: 'DAMAGED_UNUSABLE', label: 'Unusable → Recycling' },
  { value: 'DEFECTIVE', label: 'Non-fixable defect → Recycling' },
];

const ALL_ROUTES = ['EXCHANGE', 'TROUBLESHOOTING', 'RESALE', 'REPAIR', 'DONATION', 'RECYCLING'];

export default function SellerReturnReviewPage() {
  const [returnsList, setReturnsList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  // Form inputs for seller action
  const [reasonText, setReasonText] = useState('');
  const [overrideRoute, setOverrideRoute] = useState('REPAIR');
  const [verifiedCondition, setVerifiedCondition] = useState('UNOPENED');
  const [latestAi, setLatestAi] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);

  const loadReturns = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await listSellerReturnsRequest({
        limit: 50,
        status: statusFilter || undefined,
      });
      const items = data.items || [];
      setReturnsList(items);
      if (selected) {
        const refreshed = items.find((r) => r._id === selected._id) || items[0] || null;
        setSelected(refreshed);
      } else {
        setSelected(items[0] || null);
      }
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  useEffect(() => {
    if (!selected?._id) {
      setLatestAi(null);
      return;
    }
    let active = true;
    getReturnDetailsRequest(selected._id)
      .then((d) => {
        if (active) setLatestAi(d.latestAiAssessment || null);
      })
      .catch(() => {
        if (active) setLatestAi(null);
      });
    return () => {
      active = false;
    };
  }, [selected?._id]);

  const handleRunAi = async () => {
    if (!selected?._id) return;
    setAiBusy(true);
    setErrorMessage('');
    setNotice('');
    try {
      const res = await classifyReturnWithAiRequest(selected._id);
      setLatestAi(res.assessment);
      setNotice(res.disclosure || 'AI assessment recorded.');
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleReviewAi = async (acceptedBySeller) => {
    if (!latestAi?._id) return;
    setAiBusy(true);
    setErrorMessage('');
    setNotice('');
    try {
      const updated = await reviewAiAssessmentRequest(latestAi._id, {
        acceptedBySeller,
        reviewNote: reasonText.trim(),
      });
      setLatestAi(updated);
      setNotice(`AI assessment marked reviewed (${acceptedBySeller ? 'accepted' : 'dismissed'}).`);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setAiBusy(false);
    }
  };

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setErrorMessage('');
    setNotice('');
    try {
      await fn();
      setNotice(successMsg);
      setReasonText('');
      await loadReturns();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = (action) => {
    if (!selected) return;
    if (reasonText.trim().length < 3) {
      setErrorMessage('A plain-English reason (at least 3 characters) is required for any decision or override.');
      return;
    }
    runAction(
      () =>
        recordSellerDecisionRequest(selected._id, {
          action,
          suggestedRoute: action === 'MODIFY_ROUTE' ? overrideRoute : undefined,
          reason: reasonText.trim(),
        }),
      `Recorded seller decision: ${action}.`
    );
  };

  const handleStatusMove = (newStatus, defaultNote) => {
    if (!selected) return;
    runAction(
      () =>
        updateReturnStatusRequest(selected._id, {
          newStatus,
          note: reasonText.trim() || defaultNote,
        }),
      `Return moved to ${newStatus}.`
    );
  };

  const handleInspect = () => {
    if (!selected) return;
    runAction(
      () =>
        assessReturnRequest(selected._id, {
          verifiedCondition,
          note: reasonText.trim(),
        }),
      `Inspection saved (${verifiedCondition}). Decision engine updated route.`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badgeLabel="Screen 9 · Seller Review"
        title="Return Review Queue"
        description="Review exception requests and safety flags, record physical inspection, and approve, reject, or override routes with a required reason."
        action={
          <button
            type="button"
            onClick={loadReturns}
            className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-surface px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {errorMessage ? (
        <ErrorState code="REVIEW_ERROR" title="Action failed" message={errorMessage} />
      ) : null}

      {notice ? (
        <div className="rounded-sm border-2 border-forest bg-sage-soft px-4 py-2.5 text-xs font-semibold text-forest">
          {notice}
        </div>
      ) : null}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['', 'REQUESTED', 'EXCEPTION_REVIEW', 'UNDER_REVIEW', 'APPROVED', 'ITEM_RECEIVED', 'INSPECTED', 'CLOSED', 'REJECTED'].map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
              statusFilter === st
                ? 'border-forest bg-forest text-surface'
                : 'border-border bg-surface text-ink-secondary hover:bg-muted'
            }`}
          >
            {st || 'ALL'}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState title="Loading seller queue…" description="Fetching return requests for your products." />
      ) : returnsList.length === 0 ? (
        <EmptyState
          code="QUEUE-00"
          title="No returns in this filter"
          description="Incoming return requests for your products will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Queue List */}
          <div className="space-y-3 lg:col-span-2">
            {returnsList.map((ret) => {
              const isSelected = selected?._id === ret._id;
              return (
                <button
                  key={ret._id}
                  type="button"
                  onClick={() => {
                    setSelected(ret);
                    setErrorMessage('');
                    setNotice('');
                  }}
                  className={`tag-card w-full rounded-lg border-2 p-4 text-left transition ${
                    isSelected
                      ? 'border-forest bg-sage-soft/60'
                      : 'border-border bg-surface hover:border-ink-muted'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-ink-muted">
                      {ret.orderId?.orderNumber || ret._id.slice(-8)}
                    </span>
                    <StatusStamp status={ret.status} size="sm" />
                  </div>
                  <p className="mt-1.5 font-display text-base font-semibold text-ink">
                    {ret.productId?.name || 'Product'}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {ret.buyerId?.name || 'Buyer'} · {ret.reason}
                  </p>
                  {ret.hasSafetyHazard ? (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-sm border border-terracotta bg-terracotta-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-terracotta">
                      <ShieldAlert className="h-3 w-3" />
                      Safety Flagged
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Review Action Panel */}
          {selected ? (
            <section className="tag-card space-y-5 rounded-lg border-2 border-ink bg-surface p-5 lg:col-span-3">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    Return ID: {selected._id}
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">
                    {selected.productId?.name || 'Returned Item'}
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    Submitted {formatUtcToIst(selected.createdAt)} · Reported:{' '}
                    <span className="font-mono font-semibold">{selected.reportedCondition}</span> ·
                    Verified:{' '}
                    <span className="font-mono font-semibold">{selected.verifiedCondition}</span>
                  </p>
                </div>
                <StatusStamp status={selected.status} size="sm" />
              </div>

              {selected.hasSafetyHazard ? (
                <div className="flex items-start gap-2 rounded-sm border-2 border-terracotta bg-terracotta-soft p-3 text-xs text-ink">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                  <p>
                    <strong>Safety Lock:</strong> {selected.safetyFlags.join(', ')}. Never suggest
                    troubleshooting for this item.
                  </p>
                </div>
              ) : null}

              {/* Current Rule Decision */}
              <div className="rounded-sm border border-border bg-canvas p-4 text-xs">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {selected.decision?.ruleId || 'RULE_ENGINE'}
                  </span>
                  {ALL_ROUTES.includes(selected.decision?.suggestedRoute) ? (
                    <RouteBadge routeKey={selected.decision.suggestedRoute} solid />
                  ) : (
                    <span className="rounded-sm border border-ink bg-paper-deep px-2 py-0.5 font-mono text-[10px] font-semibold">
                      {selected.decision?.suggestedRoute || 'SELLER_REVIEW'}
                    </span>
                  )}
                  {selected.decision?.isProposal ? (
                    <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold text-ochre">
                      Proposal (Before Inspection)
                    </span>
                  ) : null}
                </div>
                <p className="leading-relaxed text-ink-secondary">
                  {selected.decision?.explanation || 'No decision recorded yet.'}
                </p>
              </div>

              {/* AI Advisory Review Panel */}
              <div className="space-y-3 rounded-sm border border-border bg-canvas p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-forest" />
                    <span className="font-semibold text-ink">AI Assessment (Advisory Only)</span>
                  </div>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleRunAi}
                    className="rounded-sm border border-ink bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink hover:bg-muted disabled:opacity-50"
                  >
                    {aiBusy ? 'Running…' : 'Run AI Assist'}
                  </button>
                </div>

                {latestAi ? (
                  <div className="space-y-2 border-t border-border pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm border border-ink bg-paper-deep px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                        {latestAi.model} · {latestAi.status}
                      </span>
                      {latestAi.confidence !== null && latestAi.confidence !== undefined ? (
                        <span className="font-mono text-[10px] text-ink-muted">
                          Confidence (advisory): {Math.round(latestAi.confidence * 100)}%
                        </span>
                      ) : null}
                      {latestAi.humanReviewed ? (
                        <span className="rounded-sm border border-forest bg-sage-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-forest">
                          Reviewed ({latestAi.acceptedBySeller ? 'Accepted' : 'Dismissed'})
                        </span>
                      ) : null}
                    </div>
                    <p className="text-ink-secondary">{latestAi.summary}</p>
                    {latestAi.imageObservations?.length > 0 ? (
                      <ul className="list-disc space-y-0.5 pl-4 text-ink-secondary">
                        {latestAi.imageObservations.map((obs, i) => (
                          <li key={i}>{obs}</li>
                        ))}
                      </ul>
                    ) : null}
                    {!latestAi.humanReviewed ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() => handleReviewAi(true)}
                          className="rounded-sm border border-forest bg-forest px-3 py-1 font-mono text-[10px] font-semibold uppercase text-surface hover:bg-forest-hover disabled:opacity-50"
                        >
                          Mark Reviewed · Useful
                        </button>
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() => handleReviewAi(false)}
                          className="rounded-sm border border-ink bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase text-ink hover:bg-muted disabled:opacity-50"
                        >
                          Mark Reviewed · Dismiss
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-ink-muted">
                    No AI assessment recorded yet. Click Run AI Assist to request a PII-free
                    summary and preliminary image note.
                  </p>
                )}
              </div>

              {/* Required Reason Input */}
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Seller Reason / Audit Note (Required for Approve, Reject &amp; Override)
                </label>
                <textarea
                  aria-label="Seller reason or audit note"
                  rows={2}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder="Write a clear plain-English reason recorded in returnEvents..."
                  className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                />
              </div>

              {/* Step 1: Exception Review / Under Review Actions */}
              {['EXCEPTION_REVIEW', 'UNDER_REVIEW'].includes(selected.status) ? (
                <div className="flex flex-wrap gap-2.5">
                  {selected.status === 'EXCEPTION_REVIEW' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusMove('UNDER_REVIEW', 'Seller opened exception review.')}
                      className="rounded-sm border border-ink bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:bg-muted disabled:opacity-60"
                    >
                      Open Review
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('APPROVE')}
                    className="inline-flex items-center gap-1.5 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Return
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('REJECT')}
                    className="inline-flex items-center gap-1.5 rounded-sm border-2 border-terracotta bg-surface px-4 py-2 text-xs font-semibold text-terracotta hover:bg-terracotta-soft disabled:opacity-60"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject (Reason Required)
                  </button>
                </div>
              ) : null}

              {/* Step 2: Mark Received */}
              {selected.status === 'APPROVED' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusMove('ITEM_RECEIVED', 'Item received by seller for inspection.')}
                  className="inline-flex items-center gap-2 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
                >
                  <PackageCheck className="h-4 w-4" />
                  Mark Item Received
                </button>
              ) : null}

              {/* Step 3: Physical Inspection (authoritative post-inspection rule evaluation) */}
              {['ITEM_RECEIVED', 'INSPECTED'].includes(selected.status) ? (
                <div className="space-y-3 rounded-sm border-2 border-forest/40 bg-sage-soft/40 p-4">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-forest" />
                    <h3 className="text-sm font-semibold text-ink">Physical Inspection</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Verified condition after physical inspection"
                      value={verifiedCondition}
                      onChange={(e) => setVerifiedCondition(e.target.value)}
                      className="flex-1 rounded-sm border-2 border-border bg-surface px-3 py-2 text-xs focus:border-forest focus:outline-none"
                    >
                      {VERIFIED_CONDITIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleInspect}
                      className="rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
                    >
                      Record Inspection
                    </button>
                  </div>

                  {selected.status === 'INSPECTED' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusMove('CLOSED', 'Return completed and closed after inspection.')}
                      className="rounded-sm border-2 border-ink bg-surface px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted disabled:opacity-60"
                    >
                      Close Return
                    </button>
                  ) : null}
                </div>
              ) : null}

              {/* Route Override (Always Requires Reason) */}
              {!['REJECTED', 'CLOSED', 'CANCELLED'].includes(selected.status) ? (
                <div className="tag-perforation pt-4">
                  <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Override Recovery Route (Creates RecoveryRecord + Audit Event)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Select override recovery route"
                      value={overrideRoute}
                      onChange={(e) => setOverrideRoute(e.target.value)}
                      className="rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-xs focus:border-forest focus:outline-none"
                    >
                      {ALL_ROUTES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('MODIFY_ROUTE')}
                      className="rounded-sm border-2 border-ink bg-surface px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted disabled:opacity-60"
                    >
                      Override Route
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
