import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Clock, ShieldAlert, ArrowLeft, Ban, Lightbulb } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import ProductPassport from '../../components/second-life/ProductPassport';
import RouteMap from '../../components/second-life/RouteMap';
import StatusStamp from '../../components/second-life/StatusStamp';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import {
  cancelReturnRequest,
  getReturnDetailsRequest,
  listMyReturnsRequest,
} from '../../services/returnService';
import { extractApiError } from '../../services/apiClient';
import { formatUtcToIst } from '../../utils/formatters';

const CANCELLABLE = ['REQUESTED', 'EXCEPTION_REVIEW', 'UNDER_REVIEW'];
const VALID_ROUTES = ['EXCHANGE', 'TROUBLESHOOTING', 'RESALE', 'REPAIR', 'DONATION', 'RECYCLING'];

export default function ReturnStatusPage() {
  const { id } = useParams();

  const [returnsList, setReturnsList] = useState([]);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      if (id) {
        const data = await getReturnDetailsRequest(id);
        setDetail(data);
      } else {
        const data = await listMyReturnsRequest({ limit: 50 });
        setReturnsList(data.items || []);
      }
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCancel = async () => {
    if (!detail?.return?._id) return;
    setCancelling(true);
    setErrorMessage('');
    try {
      await cancelReturnRequest(detail.return._id);
      await loadData();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <LoadingState
        title="Loading return status…"
        description="Reading ProductPassport details and immutable timeline events."
      />
    );
  }

  if (id && detail?.return) {
    const ret = detail.return;
    const events = detail.events || [];
    const canCancel = CANCELLABLE.includes(ret.status) && ret.isActive;
    const routeKey = VALID_ROUTES.includes(ret.decision?.suggestedRoute)
      ? ret.decision.suggestedRoute
      : 'RESALE';

    return (
      <div className="space-y-6">
        <PageHeader
          badgeLabel={`Screen 6 · ${ret.isDemo ? 'DEMO' : 'LIVE'} Return Tag`}
          title={ret.productId?.name || 'Return Request'}
          description={ret.decision?.explanation || `Reason: ${ret.reason}`}
          action={
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/buyer/returns/${ret._id}/suggested-fix`}
                className="inline-flex items-center gap-1.5 rounded-sm border-2 border-forest bg-forest px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-surface hover:bg-forest-hover"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                Suggested Fix
              </Link>
              <Link
                to="/buyer/returns"
                className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-surface px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Returns
              </Link>
            </div>
          }
        />

        {errorMessage ? (
          <ErrorState code="RETURN_ERROR" title="Action failed" message={errorMessage} />
        ) : null}

        {/* Product Passport Tag */}
        <ProductPassport
          returnId={ret._id}
          orderNumber={ret.orderId?.orderNumber || 'ORDER'}
          productName={ret.productId?.name || 'Returned Item'}
          variant={`Qty ${ret.quantity} · Reason: ${ret.reason}`}
          category={ret.productId?.category || 'OTHER'}
          pricePaise={ret.unitPricePaise * ret.quantity}
          reportedCondition={ret.reportedCondition}
          verifiedCondition={ret.verifiedCondition}
          routeKey={routeKey}
          status={ret.status}
          windowEndsIst={
            ret.eligibility?.windowEndsAt
              ? formatUtcToIst(ret.eligibility.windowEndsAt)
              : 'Not started'
          }
          safetyStatus={
            ret.hasSafetyHazard
              ? `Safety flagged (${ret.safetyFlags.join(', ')})`
              : 'No hazard reported'
          }
          isDemo={Boolean(ret.isDemo)}
        />

        {ret.hasSafetyHazard ? (
          <div className="flex items-start gap-2.5 rounded-lg border-2 border-terracotta bg-terracotta-soft p-4 text-sm text-ink">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
            <p>
              <strong>Safety Lock:</strong> Troubleshooting is strictly disabled for this return.
              The seller will review this directly.
            </p>
          </div>
        ) : null}

        {/* Second Life Line Transit Map */}
        <RouteMap
          selectedRoute={routeKey}
          parcelCode={ret.orderId?.orderNumber || ret._id.slice(-8).toUpperCase()}
          isDemo={Boolean(ret.isDemo)}
        />

        {/* Evidence Photos & Cancel Button */}
        {(ret.images?.length > 0 || canCancel) && (
          <div className="tag-card flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5">
            {ret.images?.length > 0 ? (
              <div>
                <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  Attached Photos ({ret.images.length}/3)
                </p>
                <div className="flex flex-wrap gap-2">
                  {ret.images.map((img) => (
                    <a
                      key={img.publicId}
                      href={img.url}
                      target="_blank"
                      rel="noreferrer"
                      className="h-20 w-20 overflow-hidden rounded-sm border-2 border-ink bg-canvas"
                    >
                      <img src={img.url} alt="Return attachment" className="h-full w-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-ink-secondary">
                Changed your mind? Cancelling sets <code>isActive: false</code> so you can re-open
                later under the 7-day rules.
              </p>
            )}

            {canCancel ? (
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="inline-flex items-center gap-2 rounded-sm border-2 border-ink bg-surface px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted disabled:opacity-60"
              >
                <Ban className="h-3.5 w-3.5" />
                {cancelling ? 'Cancelling…' : 'Cancel Return (can re-open)'}
              </button>
            ) : null}
          </div>
        )}

        {/* Immutable Return Events Timeline */}
        <section className="tag-card rounded-lg border-2 border-border bg-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-forest" />
            <h2 className="font-display text-lg font-semibold text-ink">
              Immutable Status Timeline ({events.length})
            </h2>
          </div>
          <ol className="space-y-4">
            {events.map((event) => (
              <li key={event._id} className="border-l-2 border-forest pl-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink">
                    {event.newStatus || event.eventType}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {formatUtcToIst(event.timestamp)} · {event.changedByRole}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{event.note}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 6 · Buyer Returns"
        title="Return Status & Timeline"
        description="Track every return passport, route suggestion, and immutable timeline event."
      />

      {errorMessage ? (
        <div className="mb-5">
          <ErrorState code="RETURNS_ERROR" title="Could not load returns" message={errorMessage} onRetry={loadData} />
        </div>
      ) : null}

      {returnsList.length === 0 ? (
        <EmptyState
          code="RET-00"
          title="No return requests yet"
          description="When you submit a return from My Orders, its passport and timeline will appear here."
        />
      ) : (
        <div className="space-y-3">
          {returnsList.map((ret) => (
            <Link
              key={ret._id}
              to={`/buyer/returns/${ret._id}`}
              className="tag-card flex flex-col gap-3 rounded-lg border-2 border-border bg-surface p-4 transition hover:border-forest sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-ink-muted">
                    {ret.orderId?.orderNumber || ret._id.slice(-8).toUpperCase()}
                  </span>
                  {ret.isDemo ? (
                    <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold text-ochre">
                      DEMO
                    </span>
                  ) : null}
                  {ret.hasSafetyHazard ? (
                    <span className="rounded-sm border border-terracotta bg-terracotta-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold text-terracotta">
                      SAFETY FLAG
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-1 font-display text-lg font-semibold text-ink">
                  {ret.productId?.name || 'Returned Product'}
                </h2>
                <p className="font-mono text-xs text-ink-secondary">
                  {ret.reason} · {ret.decision?.suggestedRoute || 'PENDING'} · {formatUtcToIst(ret.createdAt)}
                </p>
              </div>
              <StatusStamp
                status={ret.status}
                subtext={ret.isActive ? 'ACTIVE' : 'RE-OPENABLE'}
                size="sm"
              />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
