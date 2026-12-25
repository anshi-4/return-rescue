import { ShieldCheck, Calendar, MapPin } from 'lucide-react';
import { formatInrFromPaise } from '../../utils/formatters';
import { ROUTE_BY_KEY } from '../../config/secondLifeTheme';
import RouteBadge from './RouteBadge';
import StatusStamp from './StatusStamp';

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1];

export default function ProductPassport({
  returnId = 'RR-RET-2026-0418',
  orderNumber = 'RR-ORD-1042',
  productName = 'Brushed Brass Desk Lamp',
  variant = 'Matte Olive · Warm LED',
  category = 'HOME & LIGHTING',
  pricePaise = 249900,
  reportedCondition = 'DAMAGED_FIXABLE',
  verifiedCondition = 'NOT_INSPECTED',
  routeKey = 'REPAIR',
  status = 'UNDER_REVIEW',
  windowEndsIst = '01 Jan 2027, 23:59 IST',
  safetyStatus = 'No hazard reported',
  stampKey = 0,
  isDemo = true,
}) {
  const activeRoute = ROUTE_BY_KEY[routeKey] || ROUTE_BY_KEY.REPAIR;

  return (
    <article className="tag-card relative overflow-hidden rounded-lg border-2 border-ink bg-surface">
      {/* Luggage Tag Top Band with Punched Hole */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-paper-deep px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          {/* Punched Grommet Hole */}
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-canvas"
          >
            <span className="h-2 w-2 rounded-full border border-ink-muted" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Product Passport · Return Tag
            </p>
            <p className="truncate font-mono text-sm font-semibold text-ink">{returnId}</p>
          </div>
        </div>

        {isDemo ? (
          <span className="shrink-0 rounded-sm border border-ochre bg-ochre-soft px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ochre">
            DEMO
          </span>
        ) : null}
      </div>

      {/* Main Passport Body */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
              {category}
            </p>
            <h3 className="mt-0.5 font-display text-xl font-semibold text-ink sm:text-2xl">
              {productName}
            </h3>
            <p className="mt-0.5 text-sm text-ink-secondary">{variant}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <RouteBadge routeKey={routeKey} solid />
              <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-canvas px-2 py-1 font-mono text-[11px] font-medium text-ink">
                {formatInrFromPaise(pricePaise)}
              </span>
            </div>
          </div>

          <div className="shrink-0 self-start sm:pt-1">
            <StatusStamp status={status} subtext="DEMO TAG" stampKey={stampKey} />
          </div>
        </div>

        {/* Perforation Divider */}
        <div className="tag-perforation my-5" />

        {/* Manifest Grid */}
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Order Ref
            </dt>
            <dd className="mt-0.5 font-mono font-medium text-ink">{orderNumber}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Return Window Ends
            </dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-mono font-medium text-ink">
              <Calendar className="h-3.5 w-3.5 text-forest" />
              {windowEndsIst}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Reported Condition
            </dt>
            <dd className="mt-0.5 font-mono font-medium text-ink">{reportedCondition}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Verified Condition
            </dt>
            <dd className="mt-0.5 font-mono font-medium text-ink">{verifiedCondition}</dd>
          </div>
        </dl>

        {/* Bottom Safety & Barcode Strip */}
        <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1 font-medium text-forest">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              {safetyStatus}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {activeRoute.stationName} · {activeRoute.lineCode}
            </span>
          </div>

          {/* Flat Decorative Ticket Barcode */}
          <div className="flex items-center gap-2" aria-hidden="true">
            <div className="flex h-7 items-stretch gap-[2px]">
              {BARCODE_WIDTHS.map((w, idx) => (
                <span
                  key={idx}
                  style={{ width: `${w}px` }}
                  className="bg-ink"
                />
              ))}
            </div>
            <span className="font-mono text-[10px] text-ink-muted">0418</span>
          </div>
        </div>
      </div>
    </article>
  );
}
