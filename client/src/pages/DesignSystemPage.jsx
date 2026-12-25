import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Stamp, Leaf } from 'lucide-react';
import { ROUTES_CONFIG, STATUS_STAMP_CONFIG } from '../config/secondLifeTheme';
import RouteMap from '../components/second-life/RouteMap';
import ProductPassport from '../components/second-life/ProductPassport';
import StatusStamp from '../components/second-life/StatusStamp';
import RouteBadge from '../components/second-life/RouteBadge';
import SortingBay from '../components/second-life/SortingBay';
import ReasonPicker from '../components/second-life/ReasonPicker';
import { EmptyState, LoadingState, ErrorState } from '../components/second-life/FeedbackStates';

const ALL_STATUS_KEYS = Object.keys(STATUS_STAMP_CONFIG);

const CORE_SWATCHES = [
  { name: 'Ivory Paper', role: 'Background', hex: '#F7F3EA', textHex: '#2B2B28', note: 'Primary canvas' },
  { name: 'Charcoal Ink', role: 'Text', hex: '#2B2B28', textHex: '#F7F3EA', note: '12.82:1 on ivory' },
  { name: 'Workshop Forest', role: 'Primary', hex: '#1F4D3A', textHex: '#FFFFFF', note: '8.70:1 on ivory' },
  { name: 'Muted Sage', role: 'Secondary Accent', hex: '#8FA98F', textHex: '#2B2B28', note: '5.57:1 charcoal on fill' },
];

export default function DesignSystemPage() {
  const [selectedRoute, setSelectedRoute] = useState('REPAIR');
  const [selectedReason, setSelectedReason] = useState('DAMAGED');
  const [stampKey, setStampKey] = useState(0);
  const [retryNote, setRetryNote] = useState('');

  const replayStamps = () => setStampKey((n) => n + 1);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Specimen Header */}
      <header className="border-b-2 border-ink bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-forest text-surface">
              <Leaf className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-semibold leading-tight text-ink">
                The Second Life Line
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Return Rescue · Visual Identity Specimen
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-sm border border-ochre bg-ochre-soft px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ochre">
              DEMO DATA
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-sm border border-ink bg-canvas px-3 py-1.5 font-mono text-[11px] font-medium text-ink hover:bg-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-12">
        {/* Intro */}
        <section className="border-b border-border pb-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              00 · System Overview
            </span>
            <span className="text-ink-muted">·</span>
            <span className="font-mono text-[11px] text-ink-muted">
              Transit Map · Luggage Tags · Repair Workshop
            </span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
            Every return is a station, not a dead end.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            Flat cotton-paper surfaces, crisp ink borders, solid route lines, and tactile rubber
            stamps. Zero gradients, zero neon, zero glassmorphism. Every route pairs colour with
            its own line code, icon, and label so colour is never the only clue.
          </p>
        </section>

        {/* 01 Palette & Contrast */}
        <section className="space-y-5">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              01 · Colour Palette &amp; Contrast
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
              Core Surfaces &amp; Six Route Lines
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_SWATCHES.map((s) => (
              <div
                key={s.name}
                className="tag-card overflow-hidden rounded-lg border border-border bg-surface"
              >
                <div
                  style={{ backgroundColor: s.hex, color: s.textHex }}
                  className="flex h-20 items-end justify-between p-3"
                >
                  <span className="font-mono text-xs font-semibold">{s.hex}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider">{s.role}</span>
                </div>
                <div className="px-3 py-2.5">
                  <p className="text-sm font-semibold text-ink">{s.name}</p>
                  <p className="font-mono text-[10px] text-ink-muted">{s.note}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROUTES_CONFIG.map((r) => (
              <div
                key={r.key}
                className="tag-card overflow-hidden rounded-lg border border-border bg-surface"
              >
                <div
                  style={{ backgroundColor: r.fillBgHex || r.hex, color: r.onFillText }}
                  className="flex items-center justify-between px-3.5 py-3"
                >
                  <RouteBadge routeKey={r.key} solid />
                  <span className="font-mono text-xs font-semibold">
                    {r.fillBgHex && r.fillBgHex !== r.hex ? `${r.fillBgHex} / ${r.hex}` : r.hex}
                  </span>
                </div>
                <div className="space-y-1 px-3.5 py-3">
                  <p className="text-xs font-medium text-ink">
                    Text-on-ivory ink:{' '}
                    <span style={{ color: r.inkHex }} className="font-mono font-semibold">
                      {r.inkHex}
                    </span>
                  </p>
                  <p className="font-mono text-[10px] text-ink-muted">{r.contrastNote}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 02 Typography */}
        <section className="space-y-5">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              02 · Typography
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
              Editorial Display, Clear Body, Ticket Mono
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="tag-card rounded-lg border border-border bg-surface p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Headings · Fraunces
              </p>
              <p className="mt-3 font-display text-3xl font-semibold leading-tight text-ink">
                Mending Bay L4
              </p>
              <p className="mt-2 text-xs text-ink-secondary">
                Warm serif character for station titles, page headings, and passport headers.
              </p>
            </div>
            <div className="tag-card rounded-lg border border-border bg-surface p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Body · Instrument Sans
              </p>
              <p className="mt-3 text-sm leading-relaxed text-ink">
                Buyers can always decline a suggested alternative and continue their return without
                penalty.
              </p>
              <p className="mt-2 text-xs text-ink-secondary">
                Clean, legible grotesque tuned for calm instructions and dense seller queues.
              </p>
            </div>
            <div className="tag-card rounded-lg border border-border bg-surface p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Return IDs · IBM Plex Mono
              </p>
              <p className="mt-3 font-mono text-lg font-semibold text-ink">RR-RET-2026-0418</p>
              <p className="mt-1 font-mono text-xs text-ink-secondary">
                ₹2,499.00 · 01 Jan 2027 23:59 IST
              </p>
              <p className="mt-2 text-xs text-ink-secondary">
                Tabular rhythm for IDs, line codes, stamps, and IST deadline timestamps.
              </p>
            </div>
          </div>
        </section>

        {/* 03 Interactive Transit Map */}
        <section className="space-y-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              03 · RouteMap (Custom SVG · Vertical on Mobile)
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
              Interactive Branching Transit Diagram
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Select a line below or click a station dot to watch the parcel marker glide smoothly
              along the track (respects <code>prefers-reduced-motion</code>).
            </p>
          </div>
          <RouteMap
            selectedRoute={selectedRoute}
            onSelectRoute={setSelectedRoute}
            parcelCode="RR-RET-2026-0418"
            isDemo
          />
        </section>

        {/* 04 Sorting Bays (synced with RouteMap) */}
        <section className="space-y-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              04 · SortingBay (Synced With Map Above)
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
              Workshop Sorting Trays
            </h2>
          </div>
          <SortingBay
            selectedRoute={selectedRoute}
            onSelectRoute={setSelectedRoute}
            isDemo
          />
        </section>

        {/* 05 Product Passport & Rubber Stamps */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
                05 · ProductPassport &amp; StatusStamp
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                Luggage-Tag Dossier &amp; One-Shot Ink Stamps
              </h2>
            </div>
            <button
              type="button"
              onClick={replayStamps}
              className="inline-flex items-center gap-2 rounded-sm border-2 border-ink bg-surface px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink transition hover:bg-muted"
            >
              <Stamp className="h-4 w-4" />
              Press Stamps Again
            </button>
          </div>

          <ProductPassport
            routeKey={selectedRoute}
            status={selectedRoute === 'TROUBLESHOOTING' ? 'REQUESTED' : 'UNDER_REVIEW'}
            stampKey={stampKey}
            isDemo
          />

          <div className="tag-card rounded-lg border border-border bg-surface p-5">
            <p className="mb-4 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              All 9 Return Statuses + 5 Route Statuses (DEMO Stamps)
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {ALL_STATUS_KEYS.map((key) => (
                <StatusStamp key={key} status={key} stampKey={stampKey} size="sm" />
              ))}
            </div>
          </div>
        </section>

        {/* 06 Reason Picker */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
                06 · ReasonPicker (Illustrated Tiles)
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                Return Intake Reason Tiles
              </h2>
            </div>
            <span className="font-mono text-xs text-ink-muted">
              Selected: <strong className="text-ink">{selectedReason}</strong>
            </span>
          </div>
          <ReasonPicker value={selectedReason} onChange={setSelectedReason} />
        </section>

        {/* 07 States: Empty, Loading, Error */}
        <section className="space-y-4 pb-6">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
              07 · Feedback States
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
              Empty, Loading &amp; Error Panels
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <EmptyState
              code="BAY-L3"
              title="Resale shelf is empty"
              description="DEMO empty state: unopened items awaiting human verification will show up in this tray."
              actionLabel="Browse Returns"
              onAction={() => setSelectedRoute('RESALE')}
            />
            <LoadingState
              title="Routing parcel manifest…"
              description="DEMO loading rail: moves smoothly along the track and pauses automatically under reduced motion."
            />
          </div>

          <ErrorState
            code="ERR_DEMO_TIMEOUT"
            title="Could not load workshop manifest"
            message="DEMO error state: the server took too long to respond. No data was lost; retry safely."
            onRetry={() => setRetryNote(`Retry clicked at ${new Date().toLocaleTimeString()}`)}
          />
          {retryNote ? (
            <p className="font-mono text-xs text-forest">{retryNote}</p>
          ) : null}
        </section>
      </main>
    </div>
  );
}
