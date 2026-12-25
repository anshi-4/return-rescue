import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldAlert,
  Wrench,
  ArrowLeftRight,
  Sparkles,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import RouteMap from '../../components/second-life/RouteMap';
import RouteBadge from '../../components/second-life/RouteBadge';
import StatusStamp from '../../components/second-life/StatusStamp';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import { classifyReturnWithAiRequest } from '../../services/aiService';
import {
  getReturnDetailsRequest,
  listMyReturnsRequest,
  recordInterventionOutcomeRequest,
  respondToInterventionRequest,
} from '../../services/returnService';
import { extractApiError } from '../../services/apiClient';

const VALID_ROUTE_KEYS = [
  'EXCHANGE',
  'TROUBLESHOOTING',
  'RESALE',
  'REPAIR',
  'DONATION',
  'RECYCLING',
];

export default function SuggestedFixPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [returnsList, setReturnsList] = useState([]);
  const [selectedId, setSelectedId] = useState(id || '');
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDisclosure, setAiDisclosure] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadListAndDetail = useCallback(async (targetId) => {
    setLoading(true);
    setErrorMessage('');
    try {
      const listData = await listMyReturnsRequest({ limit: 50 });
      const items = listData.items || [];
      setReturnsList(items);

      const resolvedId = targetId || items[0]?._id || '';
      setSelectedId(resolvedId);

      if (resolvedId) {
        const fetched = await getReturnDetailsRequest(resolvedId);
        setDetail(fetched);
      } else {
        setDetail(null);
      }
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadListAndDetail(id || '');
  }, [id, loadListAndDetail]);

  const handleSelectReturn = async (nextId) => {
    setSelectedId(nextId);
    setNote('');
    setErrorMessage('');
    if (!nextId) return;
    setLoading(true);
    try {
      const fetched = await getReturnDetailsRequest(nextId);
      setDetail(fetched);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRespond = async (interventionId, response) => {
    if (!detail?.return?._id) return;
    setBusy(true);
    setErrorMessage('');
    try {
      await respondToInterventionRequest(detail.return._id, interventionId, {
        response,
        note: note.trim(),
      });
      setNote('');
      const refreshed = await getReturnDetailsRequest(detail.return._id);
      setDetail(refreshed);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOutcome = async (interventionId, successful) => {
    if (!detail?.return?._id) return;
    setBusy(true);
    setErrorMessage('');
    try {
      await recordInterventionOutcomeRequest(detail.return._id, interventionId, {
        successful,
        note: note.trim(),
      });
      setNote('');
      if (successful) {
        navigate(`/buyer/returns/${detail.return._id}`);
        return;
      }
      const refreshed = await getReturnDetailsRequest(detail.return._id);
      setDetail(refreshed);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRunAiAssist = async () => {
    if (!detail?.return?._id) return;
    setAiBusy(true);
    setErrorMessage('');
    setAiDisclosure('');
    try {
      const res = await classifyReturnWithAiRequest(detail.return._id);
      setAiDisclosure(res.disclosure || '');
      const refreshed = await getReturnDetailsRequest(detail.return._id);
      setDetail(refreshed);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setAiBusy(false);
    }
  };

  if (loading) {
    return (
      <LoadingState
        title="Checking suggested options…"
        description="Reading the deterministic decision rule output and your active interventions."
      />
    );
  }

  const ret = detail?.return;
  const latestIntervention = detail?.interventions?.[0] || null;
  const latestAi = detail?.latestAiAssessment || null;
  const routeKey = VALID_ROUTE_KEYS.includes(ret?.decision?.suggestedRoute)
    ? ret.decision.suggestedRoute
    : 'RESALE';

  return (
    <div className="space-y-6">
      <PageHeader
        badgeLabel="Screen 5 · Suggested Fix"
        title="Suggested Fix & Alternatives"
        description="Accept or decline any suggested option freely—declining never takes away your return rights."
      />

      {errorMessage ? (
        <ErrorState code="INTERVENTION_ERROR" title="Could not update suggestion" message={errorMessage} />
      ) : null}

      {returnsList.length === 0 ? (
        <EmptyState
          code="FIX-00"
          title="No return requests yet"
          description="Submit a return from My Orders to see rule-based suggestions and plain-English reasons."
          actionLabel="Go to My Orders"
          onAction={() => navigate('/buyer/orders')}
        />
      ) : (
        <>
          {/* Return Selector */}
          <div className="tag-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
            <label
              htmlFor="select-return-fix"
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              Viewing Return Tag
            </label>
            <select
              id="select-return-fix"
              value={selectedId}
              onChange={(e) => handleSelectReturn(e.target.value)}
              className="w-full max-w-md rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
            >
              {returnsList.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.orderId?.orderNumber || item._id.slice(-8)} · {item.productId?.name || 'Product'} ({item.status})
                </option>
              ))}
            </select>
          </div>

          {ret ? (
            <>
              {/* Decision Explanation Card */}
              <section className="tag-card overflow-hidden rounded-lg border-2 border-ink bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-paper-deep px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink">
                      {ret.decision?.ruleId || 'PENDING_EVALUATION'}
                    </span>
                    {ret.decision?.isProposal ? (
                      <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-ochre">
                        Proposal Only
                      </span>
                    ) : null}
                    {ret.isDemo ? (
                      <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ochre">
                        DEMO
                      </span>
                    ) : null}
                  </div>
                  <StatusStamp status={ret.status} size="sm" />
                </div>

                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {VALID_ROUTE_KEYS.includes(ret.decision?.suggestedRoute) ? (
                      <RouteBadge routeKey={ret.decision.suggestedRoute} solid />
                    ) : (
                      <span className="rounded-sm border border-ink bg-paper-deep px-2.5 py-1 font-mono text-xs font-semibold text-ink">
                        {ret.decision?.suggestedRoute || 'SELLER_REVIEW'}
                      </span>
                    )}
                    <span className="text-xs text-ink-muted">
                      Why this route was suggested:
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-ink">
                    {ret.decision?.explanation ||
                      'Your return is awaiting review. No suggestion has been locked in.'}
                  </p>

                  {ret.hasSafetyHazard ? (
                    <div className="flex items-start gap-2.5 rounded-sm border-2 border-terracotta bg-terracotta-soft p-4 text-xs text-ink">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
                      <div>
                        <p className="font-semibold text-terracotta">
                          Safety Lock Active ({ret.safetyFlags.join(', ')})
                        </p>
                        <p className="mt-1">
                          For your safety, troubleshooting is strictly blocked. Please do not use
                          or charge the item; the seller will review your return directly.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {/* Active Intervention Box */}
                  {latestIntervention && !ret.hasSafetyHazard ? (
                    <div className="rounded-lg border-2 border-forest bg-sage-soft/50 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {latestIntervention.type === 'EXCHANGE' ? (
                            <ArrowLeftRight className="h-4 w-4 text-forest" />
                          ) : (
                            <Wrench className="h-4 w-4 text-forest" />
                          )}
                          <h3 className="font-display text-lg font-semibold text-ink">
                            Suggested {latestIntervention.type}
                          </h3>
                        </div>
                        <StatusStamp status={latestIntervention.status} size="sm" />
                      </div>

                      <p className="mt-2 text-sm text-ink-secondary">
                        {latestIntervention.description}
                      </p>

                      {latestIntervention.steps?.length > 0 ? (
                        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs text-ink">
                          {latestIntervention.steps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      ) : null}

                      {(latestIntervention.status === 'SUGGESTED' ||
                        latestIntervention.status === 'ACCEPTED') && (
                        <div className="mt-4 space-y-3 border-t border-forest/20 pt-4">
                          <input
                            type="text"
                            aria-label="Optional note for the seller"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Optional note for the seller..."
                            className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-xs focus:border-forest focus:outline-none"
                          />

                          {latestIntervention.status === 'SUGGESTED' ? (
                            <div className="flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRespond(latestIntervention._id, 'ACCEPTED')}
                                className="inline-flex items-center gap-1.5 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                Accept &amp; Try Option
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRespond(latestIntervention._id, 'DECLINED')}
                                className="inline-flex items-center gap-1.5 rounded-sm border-2 border-ink bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-muted disabled:opacity-60"
                              >
                                <XCircle className="h-4 w-4" />
                                Decline &amp; Continue Return
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleOutcome(latestIntervention._id, true)}
                                className="inline-flex items-center gap-1.5 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                This Fixed My Issue (Close)
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleOutcome(latestIntervention._id, false)}
                                className="inline-flex items-center gap-1.5 rounded-sm border-2 border-terracotta bg-surface px-4 py-2 text-xs font-semibold text-terracotta hover:bg-terracotta-soft disabled:opacity-60"
                              >
                                <XCircle className="h-4 w-4" />
                                Still Not Resolved (Continue Return)
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Optional AI Advisory Panel (with clear buyer transparency) */}
                  <div className="rounded-lg border border-border bg-canvas p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-forest" />
                        <h3 className="text-sm font-semibold text-ink">
                          AI-Assisted Summary (Advisory Only)
                        </h3>
                      </div>
                      <button
                        type="button"
                        disabled={aiBusy || ret.hasSafetyHazard}
                        onClick={handleRunAiAssist}
                        className="rounded-sm border border-ink bg-surface px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink hover:bg-muted disabled:opacity-50"
                      >
                        {aiBusy
                          ? 'Analyzing…'
                          : ret.hasSafetyHazard
                            ? 'Blocked (Safety Lock)'
                            : 'Get AI Summary'}
                      </button>
                    </div>

                    <p className="text-[11px] text-ink-muted">
                      No names or emails are sent to AI. AI never decides eligibility, refunds, or
                      rejections—business rules and human review stay in charge.
                    </p>

                    {aiDisclosure ? (
                      <p className="rounded-sm border border-forest/30 bg-sage-soft px-3 py-2 text-xs text-forest">
                        {aiDisclosure}
                      </p>
                    ) : null}

                    {latestAi ? (
                      <div className="space-y-2 border-t border-border pt-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-sm border border-ink bg-paper-deep px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                            {latestAi.usedAi ? `AI USED · ${latestAi.model}` : `RULE FALLBACK · ${latestAi.status}`}
                          </span>
                          {latestAi.suggestedRoute ? (
                            <span className="font-mono text-[10px] text-ink-secondary">
                              Suggested route: {latestAi.suggestedRoute}
                            </span>
                          ) : null}
                        </div>
                        {latestAi.summary ? (
                          <p className="text-ink-secondary">{latestAi.summary}</p>
                        ) : null}
                        {!ret.hasSafetyHazard && latestAi.troubleshootingSuggestions?.length > 0 ? (
                          <ul className="list-disc space-y-1 pl-5 text-ink">
                            {latestAi.troubleshootingSuggestions.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        ) : null}
                        {latestAi.imageObservations?.length > 0 ? (
                          <div className="rounded-sm border border-ochre/40 bg-ochre-soft/40 p-2.5">
                            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ochre">
                              Preliminary Photo Notes (Human inspection required)
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-secondary">
                              {latestAi.imageObservations.map((obs, i) => (
                                <li key={i}>{obs}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <Link
                      to={`/buyer/returns/${ret._id}`}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-canvas px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted"
                    >
                      Open Status &amp; Timeline
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </section>

              {/* Visual Transit Line */}
              <RouteMap
                selectedRoute={routeKey}
                parcelCode={ret.orderId?.orderNumber || ret._id.slice(-8).toUpperCase()}
                isDemo={Boolean(ret.isDemo)}
              />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
