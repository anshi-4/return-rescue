import {
  ArrowLeftRight,
  Wrench,
  RefreshCcw,
  ShoppingCart,
  HeartHandshake,
  Recycle,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

const ROUTES = [
  { name: 'EXCHANGE', desc: 'Offer alternate size/variant when stock exists.', icon: ArrowLeftRight },
  { name: 'TROUBLESHOOTING', desc: 'Guided safe steps (blocked for safety hazards).', icon: RefreshCcw },
  { name: 'RESALE', desc: 'Assess unopened or unused items after inspection.', icon: ShoppingCart },
  { name: 'REPAIR', desc: 'Route fixable damaged items for refurbishment.', icon: Wrench },
  { name: 'DONATION', desc: 'Usable items unsuitable for direct resale.', icon: HeartHandshake },
  { name: 'RECYCLING', desc: 'Items that cannot reasonably be reused or repaired.', icon: Recycle },
];

const ROUTE_STATUSES = ['SUGGESTED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'FAILED'];

export default function RecoveryManagementPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 10 · Seller Placeholder"
        title="Recovery Management"
        description="Track all six circular recovery routes from initial proposal through verified completion."
      />

      <PhaseBanner />

      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-4">
        <span className="mr-1 text-xs font-medium text-ink-secondary">Route Statuses:</span>
        {ROUTE_STATUSES.map((status) => (
          <Badge key={status} variant="neutral">
            {status}
          </Badge>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ROUTES.map((route) => {
          const Icon = route.icon;
          return (
            <article key={route.name} className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sage text-sage-ink">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-semibold text-ink">{route.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{route.desc}</p>
              <p className="mt-4 text-xs font-medium text-ink-muted">0 records (Phase 4)</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
