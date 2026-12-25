import { Check } from 'lucide-react';
import { ROUTES_CONFIG } from '../../config/secondLifeTheme';

const DEFAULT_DEMO_COUNTS = {
  EXCHANGE: 4,
  TROUBLESHOOTING: 6,
  RESALE: 9,
  REPAIR: 3,
  DONATION: 2,
  RECYCLING: 1,
};

export default function SortingBay({
  selectedRoute,
  onSelectRoute,
  counts = DEFAULT_DEMO_COUNTS,
  isDemo = true,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {ROUTES_CONFIG.map((route) => {
        const Icon = route.icon;
        const isSelected = route.key === selectedRoute;
        const count = counts[route.key] ?? 0;

        return (
          <button
            key={route.key}
            type="button"
            onClick={() => onSelectRoute && onSelectRoute(route.key)}
            aria-pressed={isSelected}
            style={{
              borderColor: isSelected ? route.hex : '#CFC6B2',
            }}
            className={`tag-card group relative flex flex-col overflow-hidden rounded-lg border-2 bg-surface text-left transition focus:outline-none focus:ring-2 focus:ring-forest ${
              isSelected ? 'ring-1 ring-ink/15' : 'hover:border-ink-muted'
            }`}
          >
            {/* Solid Route Colour Header Strip (no gradients, WCAG AA text fill) */}
            <div
              style={{ backgroundColor: route.fillBgHex || route.hex, color: route.onFillText }}
              className="flex items-center justify-between gap-2 px-4 py-2"
            >
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider">
                <span>{route.lineCode}</span>
                <span>·</span>
                <span>{route.label.toUpperCase()}</span>
              </span>
              <Icon className="h-4 w-4 shrink-0" />
            </div>

            {/* Bin Body */}
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                      Bay Station
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-ink">
                      {route.stationName}
                    </h3>
                  </div>

                  {/* Stamped Slot Number */}
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-2xl font-semibold leading-none text-ink">
                      {String(count).padStart(2, '0')}
                    </span>
                    <span className="mt-1 font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                      {isDemo ? 'DEMO ITEMS' : 'ITEMS'}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  {route.description}
                </p>
              </div>

              <div className="tag-perforation mt-4 flex items-center justify-between pt-3">
                <span
                  style={{ color: route.inkHex }}
                  className="font-mono text-[11px] font-semibold uppercase tracking-wider"
                >
                  {isSelected ? 'Selected Line' : 'Route Here'}
                </span>
                {isSelected ? (
                  <span
                    style={{
                      backgroundColor: route.fillBgHex || route.hex,
                      borderColor: route.fillBgHex || route.hex,
                      color: route.onFillText,
                    }}
                    aria-hidden="true"
                    className="flex h-4 w-4 items-center justify-center rounded-full border"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full border border-border-strong bg-canvas"
                  />
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
