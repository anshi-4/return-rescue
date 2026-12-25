import { useEffect, useRef, useState } from 'react';
import { ROUTES_CONFIG, ROUTE_BY_KEY } from '../../config/secondLifeTheme';
import RouteBadge from './RouteBadge';

const DESKTOP_PATHS = {
  EXCHANGE: 'M 72 195 L 250 195 L 330 48 L 548 48',
  TROUBLESHOOTING: 'M 72 195 L 250 195 L 320 107 L 548 107',
  RESALE: 'M 72 195 L 250 195 L 308 166 L 548 166',
  REPAIR: 'M 72 195 L 250 195 L 308 224 L 548 224',
  DONATION: 'M 72 195 L 250 195 L 320 283 L 548 283',
  RECYCLING: 'M 72 195 L 250 195 L 330 342 L 548 342',
};

const DESKTOP_ENDPOINTS = {
  EXCHANGE: { x: 548, y: 48 },
  TROUBLESHOOTING: { x: 548, y: 107 },
  RESALE: { x: 548, y: 166 },
  REPAIR: { x: 548, y: 224 },
  DONATION: { x: 548, y: 283 },
  RECYCLING: { x: 548, y: 342 },
};

const MOBILE_PATHS = {
  EXCHANGE: 'M 52 46 L 52 132 L 52 192 L 108 192',
  TROUBLESHOOTING: 'M 52 46 L 52 132 L 52 256 L 108 256',
  RESALE: 'M 52 46 L 52 132 L 52 320 L 108 320',
  REPAIR: 'M 52 46 L 52 132 L 52 384 L 108 384',
  DONATION: 'M 52 46 L 52 132 L 52 448 L 108 448',
  RECYCLING: 'M 52 46 L 52 132 L 52 512 L 108 512',
};

const MOBILE_ENDPOINTS = {
  EXCHANGE: { x: 108, y: 192 },
  TROUBLESHOOTING: { x: 108, y: 256 },
  RESALE: { x: 108, y: 320 },
  REPAIR: { x: 108, y: 384 },
  DONATION: { x: 108, y: 448 },
  RECYCLING: { x: 108, y: 512 },
};

function useParcelPosition(pathRefs, activeKey, fallbackPoint) {
  const [point, setPoint] = useState(fallbackPoint);

  useEffect(() => {
    const pathEl = pathRefs.current[activeKey];
    if (!pathEl) {
      setPoint(fallbackPoint);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const totalLength = pathEl.getTotalLength();

    if (prefersReduced || totalLength === 0) {
      const end = pathEl.getPointAtLength(totalLength);
      setPoint({ x: end.x, y: end.y });
      return;
    }

    let frameId = null;
    const duration = 760;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const pos = pathEl.getPointAtLength(totalLength * eased);
      setPoint({ x: pos.x, y: pos.y });
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, [activeKey, fallbackPoint, pathRefs]);

  return point;
}

export default function RouteMap({
  selectedRoute = 'RESALE',
  onSelectRoute,
  parcelCode = 'RR-2026-0418',
  isDemo = true,
}) {
  const desktopPathRefs = useRef({});
  const mobilePathRefs = useRef({});

  const activeRoute = ROUTE_BY_KEY[selectedRoute] || ROUTE_BY_KEY.RESALE;

  const desktopPoint = useParcelPosition(
    desktopPathRefs,
    selectedRoute,
    DESKTOP_ENDPOINTS[selectedRoute] || DESKTOP_ENDPOINTS.RESALE
  );

  const mobilePoint = useParcelPosition(
    mobilePathRefs,
    selectedRoute,
    MOBILE_ENDPOINTS[selectedRoute] || MOBILE_ENDPOINTS.RESALE
  );

  const select = (key) => {
    if (onSelectRoute) onSelectRoute(key);
  };

  return (
    <div className="tag-card overflow-hidden rounded-lg border border-border bg-surface">
      {/* Transit Map Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-paper-deep px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
            Second Life Line · Transit Map
          </span>
          {isDemo ? (
            <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ochre">
              DEMO
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-ink-muted">Parcel:</span>
          <span className="rounded-sm border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-medium text-ink">
            {parcelCode}
          </span>
        </div>
      </div>

      {/* Interactive Line Selector Buttons */}
      <div
        className="flex flex-wrap gap-2 border-b border-border bg-canvas px-4 py-3 sm:px-5"
        role="tablist"
        aria-label="Select recovery route line"
      >
        {ROUTES_CONFIG.map((route) => {
          const isSelected = route.key === selectedRoute;
          const Icon = route.icon;
          return (
            <button
              key={route.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => select(route.key)}
              style={
                isSelected
                  ? {
                      backgroundColor: route.fillBgHex || route.hex,
                      borderColor: route.fillBgHex || route.hex,
                      color: route.onFillText,
                    }
                  : {
                      backgroundColor: '#FCF9F2',
                      borderColor: '#CFC6B2',
                      color: route.inkHex,
                    }
              }
              className="rr-motion-safe-transition inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-forest"
            >
              <span className="font-mono text-[10px] tracking-wider opacity-90">
                {route.lineCode}
              </span>
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{route.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Horizontal SVG Transit Map */}
      <div className="transit-paper hidden p-4 md:block sm:p-5">
        <svg
          viewBox="0 0 860 390"
          className="h-auto w-full"
          role="img"
          aria-label={`Horizontal transit diagram routing parcel ${parcelCode} along ${activeRoute.lineCode} ${activeRoute.label}`}
        >
          {/* Decorative Station Alignment Line */}
          <line x1="250" y1="22" x2="250" y2="368" stroke="#DED6C4" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="548" y1="22" x2="548" y2="368" stroke="#DED6C4" strokeWidth="1" strokeDasharray="4 4" />

          {/* Inactive Branch Lines */}
          {ROUTES_CONFIG.map((route) => {
            const isActive = route.key === selectedRoute;
            return (
              <path
                key={`bg-${route.key}`}
                ref={(el) => {
                  desktopPathRefs.current[route.key] = el;
                }}
                d={DESKTOP_PATHS[route.key]}
                fill="none"
                stroke={route.hex}
                strokeWidth={isActive ? 7 : 4}
                strokeOpacity={isActive ? 1 : 0.32}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

          {/* Origin Station: Return Intake */}
          <g>
            <circle cx="72" cy="195" r="13" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="4" />
            <circle cx="72" cy="195" r="4" fill="#2B2B28" />
            <text
              x="72"
              y="228"
              textAnchor="middle"
              fill="#2B2B28"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="11"
              fontWeight="600"
            >
              INTAKE
            </text>
            <text
              x="72"
              y="244"
              textAnchor="middle"
              fill="#595751"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="11"
            >
              Buyer Request
            </text>
          </g>

          {/* Junction Station: Rule Check */}
          <g>
            <rect
              x="236"
              y="181"
              width="28"
              height="28"
              rx="4"
              fill="#FCF9F2"
              stroke="#1F4D3A"
              strokeWidth="3.5"
            />
            <circle cx="250" cy="195" r="5" fill="#1F4D3A" />
            {/* Placed clear to the left of the junction so no diagonal branch line ever crosses it */}
            <rect
              x="110"
              y="141"
              width="124"
              height="38"
              rx="3"
              fill="#FCF9F2"
              stroke="#DED6C4"
              strokeWidth="1"
            />
            <text
              x="226"
              y="157"
              textAnchor="end"
              fill="#2B2B28"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="10.5"
              fontWeight="600"
            >
              RULES JUNCTION
            </text>
            <text
              x="226"
              y="172"
              textAnchor="end"
              fill="#595751"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="10.5"
            >
              Safety &amp; 7-Day IST
            </text>
            <line
              x1="234"
              y1="176"
              x2="241"
              y2="181"
              stroke="#9F9580"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          </g>

          {/* 6 Terminus Stations (Clickable) */}
          {ROUTES_CONFIG.map((route) => {
            const ep = DESKTOP_ENDPOINTS[route.key];
            const isActive = route.key === selectedRoute;
            return (
              <g
                key={`st-${route.key}`}
                onClick={() => select(route.key)}
                className="cursor-pointer"
              >
                {isActive ? (
                  <circle
                    cx={ep.x}
                    cy={ep.y}
                    r="11"
                    fill="none"
                    stroke={route.hex}
                    strokeWidth="2.5"
                    className="rr-station-pulse"
                  />
                ) : null}
                <circle
                  cx={ep.x}
                  cy={ep.y}
                  r={isActive ? 11 : 8}
                  fill={isActive ? route.hex : '#FCF9F2'}
                  stroke={route.hex}
                  strokeWidth="3.5"
                />
                {/* Route Code Pill (uses WCAG AA text fill) */}
                <rect
                  x={ep.x + 22}
                  y={ep.y - 12}
                  width="32"
                  height="22"
                  rx="3"
                  fill={route.fillBgHex || route.hex}
                />
                <text
                  x={ep.x + 38}
                  y={ep.y + 3}
                  textAnchor="middle"
                  fill={route.onFillText}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="11"
                  fontWeight="600"
                >
                  {route.lineCode}
                </text>
                {/* Label & Station */}
                <text
                  x={ep.x + 64}
                  y={ep.y - 1}
                  fill={isActive ? '#2B2B28' : '#4A4944'}
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize="14"
                  fontWeight={isActive ? '700' : '600'}
                >
                  {route.label}
                </text>
                <text
                  x={ep.x + 64}
                  y={ep.y + 15}
                  fill="#595751"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10.5"
                >
                  {route.stationName}
                </text>
              </g>
            );
          })}

          {/* Gliding Parcel Marker */}
          <g transform={`translate(${desktopPoint.x}, ${desktopPoint.y})`}>
            <rect
              x="-12"
              y="-10"
              width="24"
              height="20"
              rx="3"
              fill="#FCF9F2"
              stroke="#2B2B28"
              strokeWidth="2.5"
            />
            <line x1="-12" y1="0" x2="12" y2="0" stroke={activeRoute.hex} strokeWidth="3" />
            <line x1="0" y1="-10" x2="0" y2="10" stroke="#2B2B28" strokeWidth="1.5" />
          </g>
        </svg>
      </div>

      {/* Mobile Vertical SVG Transit Map */}
      <div className="transit-paper block p-3 md:hidden">
        <svg
          viewBox="0 0 330 556"
          className="h-auto w-full"
          role="img"
          aria-label={`Vertical transit diagram routing parcel ${parcelCode} along ${activeRoute.lineCode} ${activeRoute.label}`}
        >
          {/* Branch Paths */}
          {ROUTES_CONFIG.map((route) => {
            const isActive = route.key === selectedRoute;
            return (
              <path
                key={`mbg-${route.key}`}
                ref={(el) => {
                  mobilePathRefs.current[route.key] = el;
                }}
                d={MOBILE_PATHS[route.key]}
                fill="none"
                stroke={route.hex}
                strokeWidth={isActive ? 6 : 3.5}
                strokeOpacity={isActive ? 1 : 0.3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

          {/* Origin: Intake */}
          <g>
            <circle cx="52" cy="46" r="11" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="3.5" />
            <circle cx="52" cy="46" r="3.5" fill="#2B2B28" />
            <text
              x="78"
              y="43"
              fill="#2B2B28"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="11.5"
              fontWeight="600"
            >
              INTAKE STATION
            </text>
            <text
              x="78"
              y="59"
              fill="#595751"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="11"
            >
              Buyer Return Request
            </text>
          </g>

          {/* Junction */}
          <g>
            <rect
              x="39"
              y="119"
              width="26"
              height="26"
              rx="4"
              fill="#FCF9F2"
              stroke="#1F4D3A"
              strokeWidth="3.5"
            />
            <circle cx="52" cy="132" r="4.5" fill="#1F4D3A" />
            <text
              x="78"
              y="129"
              fill="#2B2B28"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="11"
              fontWeight="600"
            >
              RULES JUNCTION
            </text>
            <text
              x="78"
              y="144"
              fill="#595751"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="10.5"
            >
              Safety Gate &amp; 7-Day IST
            </text>
          </g>

          {/* 6 Vertical Stations */}
          {ROUTES_CONFIG.map((route) => {
            const ep = MOBILE_ENDPOINTS[route.key];
            const isActive = route.key === selectedRoute;
            return (
              <g
                key={`mst-${route.key}`}
                onClick={() => select(route.key)}
                className="cursor-pointer"
              >
                {isActive ? (
                  <circle
                    cx={ep.x}
                    cy={ep.y}
                    r="10"
                    fill="none"
                    stroke={route.hex}
                    strokeWidth="2.5"
                    className="rr-station-pulse"
                  />
                ) : null}
                <circle
                  cx={ep.x}
                  cy={ep.y}
                  r={isActive ? 10 : 7.5}
                  fill={isActive ? route.hex : '#FCF9F2'}
                  stroke={route.hex}
                  strokeWidth="3"
                />
                <rect
                  x="128"
                  y={ep.y - 12}
                  width="32"
                  height="22"
                  rx="3"
                  fill={route.fillBgHex || route.hex}
                />
                <text
                  x="144"
                  y={ep.y + 3}
                  textAnchor="middle"
                  fill={route.onFillText}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="11"
                  fontWeight="600"
                >
                  {route.lineCode}
                </text>
                <text
                  x="170"
                  y={ep.y - 1}
                  fill="#2B2B28"
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize="14"
                  fontWeight={isActive ? '700' : '600'}
                >
                  {route.label}
                </text>
                <text
                  x="170"
                  y={ep.y + 15}
                  fill="#595751"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10.5"
                >
                  {route.stationName}
                </text>
              </g>
            );
          })}

          {/* Gliding Parcel Marker */}
          <g transform={`translate(${mobilePoint.x}, ${mobilePoint.y})`}>
            <rect
              x="-10"
              y="-9"
              width="20"
              height="18"
              rx="2.5"
              fill="#FCF9F2"
              stroke="#2B2B28"
              strokeWidth="2.5"
            />
            <line x1="-10" y1="0" x2="10" y2="0" stroke={activeRoute.hex} strokeWidth="2.5" />
            <line x1="0" y1="-9" x2="0" y2="9" stroke="#2B2B28" strokeWidth="1.5" />
          </g>
        </svg>
      </div>

      {/* Selected Route Summary Footer */}
      <div className="flex flex-col gap-2 border-t border-border bg-paper-deep px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <RouteBadge routeKey={activeRoute.key} solid />
          <span className="text-sm text-ink-secondary">{activeRoute.description}</span>
        </div>
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Click any line to route
        </span>
      </div>
    </div>
  );
}
