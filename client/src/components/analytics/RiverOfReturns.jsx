import { ROUTES_CONFIG } from '../../config/secondLifeTheme';

export default function RiverOfReturns({ river, containsDemoData = false }) {
  const total = river?.totalReturns || 0;
  if (total === 0) return null;

  const branches = [
    ...ROUTES_CONFIG.map((r) => ({
      key: r.key,
      code: r.lineCode,
      label: r.label,
      color: r.hex,
      fillBg: r.fillBgHex || r.hex,
      textOnFill: r.onFillText,
      ink: r.inkHex,
      count: river.routes?.[r.key] || 0,
    })),
    {
      key: 'PENDING',
      code: 'RV',
      label: 'In Review / Open',
      color: '#9F9580',
      fillBg: '#595751',
      textOnFill: '#FFFFFF',
      ink: '#4A4944',
      count: river.pendingOrReview || 0,
    },
    {
      key: 'CLOSED_OUT',
      code: 'EX',
      label: 'Rejected / Cancelled',
      color: '#B8A99A',
      fillBg: '#595751',
      textOnFill: '#FFFFFF',
      ink: '#595751',
      count: river.rejectedOrCancelled || 0,
    },
  ];

  // Proportional river ribbon widths calculated in SVG user space (flat, zero gradients)
  const sourceHeight = 260;
  const startY = 40;
  const gap = 8;
  const availableHeight = 290 - gap * (branches.length - 1);

  let sourceCursor = startY;
  let targetCursor = 24;

  const ribbons = branches.map((b) => {
    const share = b.count / total;
    const srcH = Math.max(b.count > 0 ? 4 : 0, share * sourceHeight);
    const dstH = Math.max(18, share * availableHeight * 0.72 + (availableHeight / branches.length) * 0.28);

    const sy0 = sourceCursor;
    const sy1 = sourceCursor + srcH;
    sourceCursor += srcH;

    const ty0 = targetCursor;
    const ty1 = targetCursor + dstH;
    targetCursor += dstH + gap;

    const d = [
      `M 150 ${sy0}`,
      `C 310 ${sy0}, 340 ${ty0}, 510 ${ty0}`,
      `L 510 ${ty1}`,
      `C 340 ${ty1}, 310 ${sy1}, 150 ${sy1}`,
      'Z',
    ].join(' ');

    return { ...b, d, tyMid: (ty0 + ty1) / 2, ty0, dstH };
  });

  return (
    <section className="tag-card overflow-hidden rounded-lg border-2 border-ink bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-paper-deep px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
            River of Returns · Flow Diagram
          </span>
          {containsDemoData ? (
            <span className="rounded-sm border border-ochre bg-ochre-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-ochre">
              DEMO DATA
            </span>
          ) : null}
        </div>
        <span className="font-mono text-[11px] text-ink-muted">
          Total entering: <strong className="text-ink">{total}</strong>
        </span>
      </div>

      <div className="transit-paper overflow-x-auto p-4 sm:p-5">
        <svg
          viewBox="0 0 780 350"
          className="h-auto w-full min-w-[600px]"
          role="img"
          aria-label={`River of Returns flow diagram distributing ${total} returns across recovery routes and review buckets`}
        >
          {/* Source River Bank */}
          <rect x="24" y={startY} width="126" height={sourceHeight} rx="4" fill="#1F4D3A" />
          <text
            x="87"
            y={startY + sourceHeight / 2 - 10}
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="11"
            fontWeight="600"
          >
            TOTAL RETURNS
          </text>
          <text
            x="87"
            y={startY + sourceHeight / 2 + 22}
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Fraunces, serif"
            fontSize="30"
            fontWeight="700"
          >
            {total}
          </text>

          {/* Ribbons */}
          {ribbons.map((r) => (
            <g key={r.key}>
              {r.count > 0 ? (
                <path d={r.d} fill={r.color} fillOpacity="0.86" stroke="#FCF9F2" strokeWidth="1" />
              ) : (
                <line
                  x1="150"
                  y1={sourceCursor - 1}
                  x2="510"
                  y2={r.tyMid}
                  stroke="#DED6C4"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              )}

              {/* Destination Station Badge */}
              <rect
                x="516"
                y={r.tyMid - 12}
                width="34"
                height="24"
                rx="3"
                fill={r.fillBg}
              />
              <text
                x="533"
                y={r.tyMid + 4}
                textAnchor="middle"
                fill={r.textOnFill}
                fontFamily="IBM Plex Mono, monospace"
                fontSize="10.5"
                fontWeight="600"
              >
                {r.code}
              </text>

              <text
                x="560"
                y={r.tyMid + 4}
                fill={r.count > 0 ? '#2B2B28' : '#6F7670'}
                fontFamily="Instrument Sans, sans-serif"
                fontSize="13"
                fontWeight={r.count > 0 ? '600' : '400'}
              >
                {r.label}
              </text>

              <text
                x="756"
                y={r.tyMid + 4}
                textAnchor="end"
                fill={r.count > 0 ? r.ink : '#6F7670'}
                fontFamily="IBM Plex Mono, monospace"
                fontSize="12.5"
                fontWeight="600"
              >
                {r.count} ({Math.round((r.count / total) * 100)}%)
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="border-t border-border bg-paper-deep px-5 py-2.5 text-[11px] text-ink-secondary">
        Each return is counted once in its primary verified outcome (prevented intervention,
        completed/active recovery route, in review, or rejected/cancelled). Totals sum to{' '}
        <strong>{total}</strong>.
      </div>
    </section>
  );
}
