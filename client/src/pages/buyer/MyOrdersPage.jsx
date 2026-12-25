import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Package, Calendar, Plus, Truck } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatusStamp from '../../components/second-life/StatusStamp';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import {
  createDemoOrderRequest,
  demoDeliverOrderRequest,
  listMyOrdersRequest,
} from '../../services/orderService';
import { listProductsRequest } from '../../services/productService';
import { fetchHealthStatus } from '../../services/healthService';
import { extractApiError } from '../../services/apiClient';
import { formatInrFromPaise, formatUtcToIst } from '../../utils/formatters';

const ELIGIBILITY_LABELS = {
  ELIGIBLE: { label: 'In 7-day window', stamp: 'APPROVED' },
  WINDOW_NOT_STARTED: { label: 'Window not started', stamp: 'UNDER_REVIEW' },
  EXPIRED_EXCEPTION_REVIEW: { label: 'Expired · Exception Review', stamp: 'EXCEPTION_REVIEW' },
};

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Demo order creator state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [deliveredDaysAgo, setDeliveredDaysAgo] = useState('2');
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [demoMessage, setDemoMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const [ordersData, health, catalog] = await Promise.all([
        listMyOrdersRequest({ limit: 50 }),
        fetchHealthStatus(),
        listProductsRequest({ limit: 50 }),
      ]);
      setOrders(ordersData.items || []);
      setDemoEnabled(Boolean(health?.demoFeaturesEnabled));
      const activeProducts = catalog.items || [];
      setProducts(activeProducts);
      if (!selectedProductId && activeProducts.length > 0) {
        setSelectedProductId(activeProducts[0]._id);
      }
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedProductId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDemoOrder = async (e) => {
    e.preventDefault();
    if (!selectedProductId) return;
    setCreatingDemo(true);
    setDemoMessage('');
    setErrorMessage('');
    try {
      const daysValue = deliveredDaysAgo === 'none' ? null : Number.parseInt(deliveredDaysAgo, 10);
      await createDemoOrderRequest({
        productId: selectedProductId,
        quantity: 1,
        deliveredDaysAgo: daysValue,
      });
      setDemoMessage('DEMO order created using real seller product price.');
      await loadData();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setCreatingDemo(false);
    }
  };

  const handleMarkDelivered = async (orderId, daysAgo) => {
    setErrorMessage('');
    try {
      const targetDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
      await demoDeliverOrderRequest(orderId, targetDate);
      await loadData();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 3 · Buyer Orders"
        title="My Orders"
        description="View your purchased items, server-checked Asia/Kolkata return windows, and request returns for full item quantity."
      />

      {errorMessage ? (
        <div className="mb-5">
          <ErrorState code="ORDER_ERROR" title="Could not load orders" message={errorMessage} onRetry={loadData} />
        </div>
      ) : null}

      {/* Dev/Demo Order Creator (only active when ENABLE_DEMO_FEATURES=true) */}
      {demoEnabled ? (
        <section className="tag-card mb-6 rounded-lg border-2 border-ochre bg-ochre-soft/50 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">
              Place a DEMO Order (Real Seller Product)
            </h2>
            <span className="rounded-sm border border-ochre bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ochre">
              DEMO · ENABLE_DEMO_FEATURES=true
            </span>
          </div>

          {products.length === 0 ? (
            <p className="text-xs text-ink-secondary">
              No active seller products exist yet. Log in as a Seller and add a product first.
            </p>
          ) : (
            <form onSubmit={handleCreateDemoOrder} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                aria-label="Select a seller product for demo order"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="rounded-sm border-2 border-border bg-surface px-3 py-2 text-sm focus:border-forest focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({formatInrFromPaise(p.pricePaise)})
                  </option>
                ))}
              </select>

              <select
                aria-label="Select simulated delivery date"
                value={deliveredDaysAgo}
                onChange={(e) => setDeliveredDaysAgo(e.target.value)}
                className="rounded-sm border-2 border-border bg-surface px-3 py-2 text-sm focus:border-forest focus:outline-none"
              >
                <option value="2">Delivered 2 days ago (eligible)</option>
                <option value="7">Delivered 7 days ago (boundary)</option>
                <option value="9">Delivered 9 days ago (expired → exception)</option>
                <option value="none">Not delivered yet (window not started)</option>
              </select>

              <button
                type="submit"
                disabled={creatingDemo}
                className="inline-flex items-center justify-center gap-1.5 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-sm font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {creatingDemo ? 'Creating…' : 'Create DEMO Order'}
              </button>
            </form>
          )}

          {demoMessage ? (
            <p className="mt-2 font-mono text-xs text-forest">{demoMessage}</p>
          ) : null}
        </section>
      ) : (
        <div className="mb-6 rounded-sm border border-border bg-paper-deep px-4 py-3 text-xs text-ink-secondary">
          Demo order creation is disabled (<code>ENABLE_DEMO_FEATURES=false</code>). Set it to{' '}
          <code>true</code> in <code>server/.env</code> only for local testing.
        </div>
      )}

      {loading ? (
        <LoadingState title="Loading orders…" description="Checking delivery dates and return windows in Asia/Kolkata." />
      ) : orders.length === 0 ? (
        <EmptyState
          code="ORDERS-00"
          title="No orders yet"
          description={
            demoEnabled
              ? 'Use the DEMO order bar above with a real seller product to test return workflows.'
              : 'Your orders will appear here once placed.'
          }
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article
              key={order._id}
              className="tag-card overflow-hidden rounded-lg border-2 border-ink bg-surface"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-paper-deep px-4 py-2.5 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink">
                    {order.orderNumber}
                  </span>
                  {order.isDemo ? (
                    <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ochre">
                      DEMO
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <Calendar className="h-3.5 w-3.5" />
                    {order.deliveredAt
                      ? `Delivered: ${formatUtcToIst(order.deliveredAt)}`
                      : 'Not delivered yet'}
                  </span>
                  {demoEnabled && !order.deliveredAt ? (
                    <button
                      type="button"
                      onClick={() => handleMarkDelivered(order._id, 0)}
                      className="inline-flex items-center gap-1 rounded-sm border border-ochre bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-ochre hover:bg-ochre-soft"
                    >
                      <Truck className="h-3 w-3" />
                      Demo Deliver Now
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="divide-y divide-border">
                {order.items.map((item) => {
                  const elig = item.eligibilityPreview;
                  const meta = ELIGIBILITY_LABELS[elig?.status] || ELIGIBILITY_LABELS.WINDOW_NOT_STARTED;
                  const activeReturn = item.activeReturn;

                  return (
                    <div
                      key={item._id}
                      className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-border bg-canvas text-forest">
                          <Package className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-semibold text-ink">
                            {item.productNameSnapshot}
                          </h3>
                          <p className="font-mono text-xs text-ink-secondary">
                            Qty: {item.quantity} × {formatInrFromPaise(item.unitPricePaise)} ·{' '}
                            {item.categorySnapshot}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <StatusStamp status={meta.stamp} size="sm" />
                            <span className="text-[11px] text-ink-muted">
                              {elig?.windowEndsAt
                                ? `Ends: ${formatUtcToIst(elig.windowEndsAt)}`
                                : 'Standard 7-day window has not started'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {activeReturn ? (
                          <Link
                            to={`/buyer/returns/${activeReturn._id}`}
                            className="inline-flex items-center justify-center rounded-sm border-2 border-ink bg-canvas px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted"
                          >
                            View Return ({activeReturn.status})
                          </Link>
                        ) : (
                          <Link
                            to={`/buyer/orders/${item._id}/return?orderId=${order._id}`}
                            className="inline-flex items-center justify-center rounded-sm border-2 border-forest bg-forest px-4 py-2 text-sm font-semibold text-surface hover:bg-forest-hover"
                          >
                            Request Return
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
