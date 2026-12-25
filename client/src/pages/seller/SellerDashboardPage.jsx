import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ClipboardCheck, AlertTriangle, Recycle, ArrowRight } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import HealthStatusCard from '../../components/common/HealthStatusCard';
import { getAnalyticsOverviewRequest } from '../../services/analyticsService';

export default function SellerDashboardPage() {
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    let active = true;
    getAnalyticsOverviewRequest()
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch(() => {
        if (active) setOverview(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      label: 'Pending Review',
      value: overview ? overview.pendingReview : '—',
      note: 'UNDER_REVIEW returns',
      icon: ClipboardCheck,
    },
    {
      label: 'Exception Reviews',
      value: overview ? overview.exceptionReview : '—',
      note: 'Expired 7-day IST windows',
      icon: AlertTriangle,
    },
    {
      label: 'Verified Prevented',
      value: overview ? overview.preventedReturns : '—',
      note: 'Completed & no follow-up return',
      icon: Recycle,
    },
    {
      label: 'Completed Recoveries',
      value: overview ? overview.completedRecoveryCount : '—',
      note: 'Verified COMPLETED routes',
      icon: Recycle,
    },
  ];

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 7 · Seller Workspace"
        title="Seller Dashboard"
        description="Monitor incoming return requests, safety alerts, exception reviews, and circular recovery routes."
        action={
          <Link
            to="/seller/returns"
            className="inline-flex items-center gap-2 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-sm font-semibold text-surface transition hover:bg-forest-hover"
          >
            <ClipboardCheck className="h-4 w-4" />
            Open Return Queue
          </Link>
        }
      />

      {overview?.labels?.containsDemoData ? (
        <div className="mb-5 rounded-sm border border-ochre bg-ochre-soft px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-ochre">
          DEMO DATA PRESENT in your seller metrics
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="tag-card rounded-lg border-2 border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-forest" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">{card.value}</p>
              <p className="mt-1 text-xs text-ink-muted">{card.note}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="tag-card rounded-lg border-2 border-border bg-surface p-5">
          <h2 className="font-display text-lg font-semibold text-ink">Seller Modules</h2>
          <div className="mt-4 space-y-2.5">
            {[
              { to: '/seller/products', label: 'Manage Product Catalog & Archive' },
              { to: '/seller/recovery', label: 'Manage 6 Circular Recovery Routes' },
              { to: '/seller/analytics', label: 'Open Analytics & River of Returns' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between rounded-sm border border-border bg-canvas px-4 py-3 text-sm font-medium text-ink transition hover:border-forest"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-4 w-4 text-forest" />
              </Link>
            ))}
          </div>
        </section>

        <HealthStatusCard />
      </div>
    </div>
  );
}
