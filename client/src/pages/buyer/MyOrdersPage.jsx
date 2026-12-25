import { Link } from 'react-router';
import { Package, Calendar } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';
import { formatInrFromPaise } from '../../utils/formatters';

const PLACEHOLDER_ORDERS = [
  {
    id: 'demo-order-item-1',
    orderNumber: 'RR-DEMO-1001',
    product: 'Organic Cotton Kurta (Size M)',
    pricePaise: 149900,
    deliveryLabel: 'Sample delivered item (Phase 3 will use real UTC dates)',
    statusVariant: 'sage',
    statusLabel: 'Window Placeholder',
  },
  {
    id: 'demo-order-item-2',
    orderNumber: 'RR-DEMO-1002',
    product: 'Rechargeable Desk Lamp',
    pricePaise: 249900,
    deliveryLabel: 'No delivery date recorded yet',
    statusVariant: 'neutral',
    statusLabel: 'Window Not Started',
  },
];

export default function MyOrdersPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 3 · Buyer Placeholder"
        title="My Orders"
        description="View your purchased items, delivery dates, and start a return for a full order item quantity."
      />

      <PhaseBanner text="Placeholder preview only: demo order endpoints are gated behind ENABLE_DEMO_FEATURES (default false) and will be added in Phase 3." />

      <div className="space-y-4">
        {PLACEHOLDER_ORDERS.map((order) => (
          <article
            key={order.id}
            className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-forest">
                <Package className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-ink-muted">{order.orderNumber}</span>
                  <Badge variant="ochre">Placeholder Data</Badge>
                  <Badge variant={order.statusVariant}>{order.statusLabel}</Badge>
                </div>
                <h2 className="mt-1 text-base font-semibold text-ink">{order.product}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                  <span className="font-medium text-ink">{formatInrFromPaise(order.pricePaise)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {order.deliveryLabel}
                  </span>
                </div>
              </div>
            </div>

            <Link
              to={`/buyer/orders/${order.id}/return`}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-forest bg-surface px-4 py-2 text-sm font-medium text-forest transition hover:bg-sage"
            >
              Request Return
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
