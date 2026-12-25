import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { RefreshCw, Info } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import RiverOfReturns from '../../components/analytics/RiverOfReturns';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import {
  getAnalyticsInterventionsRequest,
  getAnalyticsOverviewRequest,
  getAnalyticsProductsRequest,
  getAnalyticsReasonsRequest,
  getAnalyticsRecoveryRequest,
  getAnalyticsRiverRequest,
} from '../../services/analyticsService';
import { extractApiError } from '../../services/apiClient';
import { formatInrFromPaise } from '../../utils/formatters';
import { ROUTE_BY_KEY } from '../../config/secondLifeTheme';

const ROUTE_ORDER = ['EXCHANGE', 'TROUBLESHOOTING', 'RESALE', 'REPAIR', 'DONATION', 'RECYCLING'];

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const [overview, reasons, products, recovery, interventions, river] = await Promise.all([
        getAnalyticsOverviewRequest(),
        getAnalyticsReasonsRequest(),
        getAnalyticsProductsRequest(),
        getAnalyticsRecoveryRequest(),
        getAnalyticsInterventionsRequest(),
        getAnalyticsRiverRequest(),
      ]);
      setData({ overview, reasons, products, recovery, interventions, river });
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (loading) {
    return (
      <LoadingState
        title="Calculating honest metrics…"
        description="Running live MongoDB aggregations strictly for your seller account."
      />
    );
  }

  if (errorMessage) {
    return (
      <ErrorState
        code="ANALYTICS_ERROR"
        title="Could not load seller analytics"
        message={errorMessage}
        onRetry={loadAll}
      />
    );
  }

  const { overview, reasons, products, recovery, interventions, river } = data;
  const hasDemoData = Boolean(
    overview.labels?.containsDemoData ||
      reasons.labels?.containsDemoData ||
      products.labels?.containsDemoData
  );

  const routeChartData = ROUTE_ORDER.map((key) => ({
    key,
    label: ROUTE_BY_KEY[key]?.label || key,
    color: ROUTE_BY_KEY[key]?.hex || '#1F4D3A',
    count: recovery.routeDistribution?.[key] || 0,
  }));

  const reasonChartData = (reasons.items || []).map((item) => ({
    reason: item.reason.replaceAll('_', ' '),
    count: item.count,
    percentage: item.percentage,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        badgeLabel="Screen 11 · Seller Analytics"
        title="Analytics & Reports"
        description="Live figures scoped strictly to your own products and returns. Blank (—) means there is no basis yet to compute a figure."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {hasDemoData ? (
              <span className="rounded-sm border border-ochre bg-ochre-soft px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ochre">
                DEMO DATA PRESENT
              </span>
            ) : null}
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-surface px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        }
      />

      {overview.totalReturns === 0 ? (
        <EmptyState
          code="METRICS-00"
          title="No return data yet"
          description="Charts and calculations stay empty until buyers submit returns on your products. We never display fake or placeholder charts."
        />
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="tag-card rounded-lg border-2 border-border bg-surface p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Total Returns
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {overview.totalReturns}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                Review: {overview.pendingReview} · Exception: {overview.exceptionReview}
              </p>
            </div>

            <div className="tag-card rounded-lg border-2 border-forest bg-sage-soft/50 p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-forest">
                Verified Prevented Returns
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-forest">
                {overview.preventedReturns}
              </p>
              <p className="mt-1 text-[11px] text-ink-secondary">
                Excludes accepted-only suggestions
              </p>
            </div>

            <div className="tag-card rounded-lg border-2 border-border bg-surface p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Avg Decision Time
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {overview.avgDecisionTimeHours !== null
                  ? `${overview.avgDecisionTimeHours}h`
                  : '—'}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                {overview.decidedReturnsCount > 0
                  ? `From ${overview.decidedReturnsCount} decided return(s)`
                  : 'No seller decisions recorded yet'}
              </p>
            </div>

            <div className="tag-card rounded-lg border-2 border-ochre bg-ochre-soft/50 p-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ochre">
                Est. Net Savings · ESTIMATE
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {overview.estimatedNetSavingsPaise !== null
                  ? formatInrFromPaise(overview.estimatedNetSavingsPaise)
                  : '—'}
              </p>
              <p className="mt-1 text-[11px] text-ink-secondary">
                {overview.completedRecoveryCount > 0
                  ? `${overview.completedRecoveryCount} completed recovery record(s)`
                  : 'No completed recoveries yet'}
              </p>
            </div>
          </div>

          {/* Completed Circular Outcomes Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { key: 'REPAIR', label: 'Items Repaired' },
              { key: 'RESALE', label: 'Items Resold' },
              { key: 'DONATION', label: 'Items Donated' },
              { key: 'RECYCLING', label: 'Items Recycled' },
            ].map((item) => (
              <div
                key={item.key}
                className="tag-card rounded-lg border border-border bg-surface p-4"
              >
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {item.label} (Completed)
                </p>
                <p
                  style={{ color: ROUTE_BY_KEY[item.key]?.inkHex }}
                  className="mt-1 font-display text-2xl font-semibold"
                >
                  {recovery.completedCounts?.[item.key] || 0}
                </p>
              </div>
            ))}
          </div>

          {/* River of Returns Flow Diagram */}
          <RiverOfReturns river={river} containsDemoData={hasDemoData} />

          {/* Recharts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Top Return Reasons */}
            <section className="tag-card rounded-lg border-2 border-border bg-surface p-5">
              <h2 className="mb-4 font-display text-lg font-semibold text-ink">
                Top Return Reasons
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={reasonChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E6DFCF" strokeDasharray="3 3" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#595751' }} />
                    <YAxis
                      type="category"
                      dataKey="reason"
                      width={130}
                      tick={{ fontSize: 10, fill: '#2B2B28' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FCF9F2',
                        border: '1px solid #2B2B28',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" fill="#1F4D3A" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Route Distribution */}
            <section className="tag-card rounded-lg border-2 border-border bg-surface p-5">
              <h2 className="mb-4 font-display text-lg font-semibold text-ink">
                Recovery Route Distribution
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={routeChartData} margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="#E6DFCF" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#2B2B28' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#595751' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FCF9F2',
                        border: '1px solid #2B2B28',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                      {routeChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Return Rate by Product Table */}
          <section className="tag-card overflow-hidden rounded-lg border-2 border-border bg-surface">
            <div className="border-b border-border bg-paper-deep px-5 py-3">
              <h2 className="font-display text-lg font-semibold text-ink">
                Return Rate by Product
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-border font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Ordered Items</th>
                    <th className="px-5 py-3">Returns</th>
                    <th className="px-5 py-3">Return Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(products.items || []).map((row) => (
                    <tr key={row.productId}>
                      <td className="px-5 py-3 font-medium text-ink">{row.name}</td>
                      <td className="px-5 py-3 font-mono text-xs">{row.orderItemCount}</td>
                      <td className="px-5 py-3 font-mono text-xs">{row.returnCount}</td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">
                        {row.returnRatePercent !== null ? `${row.returnRatePercent}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Interventions Honesty Breakdown */}
          <section className="tag-card rounded-lg border-2 border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-ink">
              Interventions vs. Verified Prevention
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { label: 'Suggested', val: interventions.suggestedCount },
                { label: 'Accepted (Not Counted)', val: interventions.acceptedCount },
                { label: 'Declined', val: interventions.declinedCount },
                { label: 'Failed', val: interventions.completedFailedCount },
                { label: 'Verified Prevented', val: interventions.preventedReturnsCount },
              ].map((item) => (
                <div key={item.label} className="rounded-sm border border-border bg-canvas p-3">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    {item.label}
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink">{item.val}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Formulas & Assumptions Disclosure */}
      <section className="tag-card rounded-lg border border-border bg-paper-deep p-5 text-xs text-ink-secondary">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
          <Info className="h-4 w-4 text-forest" />
          Formulas, Estimates &amp; Assumptions
        </div>
        <ul className="space-y-1.5 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Return Rate:</strong> {overview.formulas?.returnRatePercent}
          </li>
          <li>
            <strong>Prevented Returns:</strong> {overview.formulas?.preventedReturns}
          </li>
          <li>
            <strong>Average Decision Time:</strong> {overview.formulas?.avgDecisionTimeHours}
          </li>
          <li>
            <strong>Estimated Net Savings:</strong> {overview.formulas?.estimatedNetSavingsPaise}
          </li>
          <li>
            Environmental CO₂ and landfill figures are intentionally omitted until backed by
            documented, category-specific emission factors.
          </li>
        </ul>
      </section>
    </div>
  );
}
