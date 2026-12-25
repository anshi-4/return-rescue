import { Link } from 'react-router';
import { ClipboardCheck, AlertTriangle, Recycle, ArrowRight } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import HealthStatusCard from '../../components/common/HealthStatusCard';

export default function SellerDashboardPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 7 · Seller Placeholder"
        title="Seller Dashboard"
        description="Monitor incoming return requests, safety alerts, exception reviews, and circular recovery routes."
        action={
          <Link
            to="/seller/returns"
            className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-medium text-surface transition hover:bg-forest-hover"
          >
            <ClipboardCheck className="h-4 w-4" />
            Open Return Queue
          </Link>
        }
      />

      <PhaseBanner />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Pending Review', value: '—', note: 'Live counts in Phase 6', icon: ClipboardCheck },
          { label: 'Exception Reviews', value: '—', note: 'Expired 7-day windows', icon: AlertTriangle },
          { label: 'Safety Flagged', value: '—', note: 'No troubleshooting allowed', icon: AlertTriangle },
          { label: 'Completed Recoveries', value: '—', note: 'Verified outcomes only', icon: Recycle },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">{card.label}</span>
                <Icon className="h-4 w-4 text-forest" />
              </div>
              <p className="mt-2 font-display text-2xl font-semibold text-ink">{card.value}</p>
              <p className="mt-1 text-xs text-ink-muted">{card.note}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">Seller Modules</h2>
          <div className="mt-4 space-y-2.5">
            {[
              { to: '/seller/products', label: 'Manage Product Catalog & Variant Stock' },
              { to: '/seller/recovery', label: 'Manage 6 Circular Recovery Routes' },
              { to: '/seller/analytics', label: 'Analytics & Recovery Reports (Phase 6)' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between rounded-xl border border-border bg-canvas px-4 py-3 text-sm font-medium text-ink transition hover:border-forest/40"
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
