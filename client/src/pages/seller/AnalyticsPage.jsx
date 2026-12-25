import { BarChart3 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

const CHARTS = [
  'Return Rate by Product',
  'Top Return Reasons',
  'Recovery Route Distribution',
  'Verified Prevented Returns',
];

export default function AnalyticsPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 11 · Seller Placeholder"
        title="Analytics & Reports"
        description="Honest operational reporting powered by real MongoDB aggregations—no fake charts or invented impact numbers."
      />

      <PhaseBanner text="Placeholder empty state: Recharts visualizations and real aggregations arrive in Phase 6. Environmental CO₂ estimates are postponed until backed by documented factors." />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {CHARTS.map((title) => (
          <section key={title} className="rounded-2xl border border-border bg-surface p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">{title}</h2>
              <Badge variant="neutral">Phase 6</Badge>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas px-4 py-12 text-center">
              <BarChart3 className="mb-2 h-6 w-6 text-ink-muted" />
              <p className="text-xs font-medium text-ink-secondary">
                Waiting for real return and recovery data
              </p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
