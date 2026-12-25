import { Link } from 'react-router';
import { ShoppingBag, RotateCcw, Clock, ArrowRight } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import HealthStatusCard from '../../components/common/HealthStatusCard';
import Badge from '../../components/common/Badge';

export default function BuyerDashboardPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 2 · Buyer Placeholder"
        title="Buyer Dashboard"
        description="Track your orders, start a return within the 7-day Asia/Kolkata window, and check suggested fixes."
        action={
          <Link
            to="/buyer/returns/new"
            className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-medium text-surface transition hover:bg-forest-hover"
          >
            <RotateCcw className="h-4 w-4" />
            Request Return
          </Link>
        }
      />

      <PhaseBanner />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Delivered Orders</span>
            <ShoppingBag className="h-4 w-4 text-forest" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink">—</p>
          <p className="mt-1 text-xs text-ink-muted">Loads from MongoDB in Phase 3</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Active Returns</span>
            <Clock className="h-4 w-4 text-ochre" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink">—</p>
          <p className="mt-1 text-xs text-ink-muted">1 active return per order item</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Standard Window</span>
            <Badge variant="sage">7 Days IST</Badge>
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink">23:59:59</p>
          <p className="mt-1 text-xs text-ink-muted">Ends 7th day after delivery</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">Quick Links</h2>
          <div className="mt-4 space-y-2.5">
            {[
              { to: '/buyer/orders', label: 'View My Orders & Return Windows' },
              { to: '/buyer/suggested-fix', label: 'Preview Suggested Fix Screen' },
              { to: '/buyer/returns', label: 'Track Return Status & Timeline' },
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
