import { Link } from 'react-router';
import {
  Leaf,
  ShoppingBag,
  Store,
  ShieldCheck,
  ArrowRight,
  Recycle,
  Scale,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import Badge from '../components/common/Badge';
import HealthStatusCard from '../components/common/HealthStatusCard';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-surface">
              <Leaf className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-lg font-semibold leading-none">Return Rescue</p>
              <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wide text-ink-muted">
                Second Life Line
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/design"
              className="hidden rounded-sm border border-border bg-canvas px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-muted sm:inline-flex sm:text-sm"
            >
              Design System
            </Link>
            {user ? (
              <Link
                to={user.role === 'SELLER' ? '/seller/dashboard' : '/buyer/dashboard'}
                className="rounded-sm bg-forest px-3.5 py-2 text-xs font-medium text-surface transition hover:bg-forest-hover sm:text-sm"
              >
                Open {user.role === 'SELLER' ? 'Seller' : 'Buyer'} Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-sm border border-border bg-canvas px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-muted sm:text-sm"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="rounded-sm bg-forest px-3.5 py-2 text-xs font-medium text-surface transition hover:bg-forest-hover sm:text-sm"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-10 max-w-3xl">
          <Badge variant="sage" className="mb-4">
            Phase 2 Auth Active · Second Life Line UI
          </Badge>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
            Smarter returns that protect buyers and recover product value.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-secondary">
            Return Rescue helps shoppers resolve sizing or setup issues quickly while keeping full
            return rights intact—and helps sellers route returned items to exchange, repair,
            resale, donation, or recycling instead of waste.
          </p>
        </div>

        {/* Workspace Picker */}
        <section className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            to="/buyer/dashboard"
            className="group rounded-2xl border border-border bg-surface p-6 transition hover:border-forest/40"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-sage text-sage-ink">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink">Buyer Workspace</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Preview Dashboard, My Orders, Return Reason Form (with up to 3 photos &amp; safety
              checks), Suggested Fix, Return Status Timeline, and Profile.
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-forest group-hover:gap-2 transition-all">
              Open Buyer Layout
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>

          <Link
            to="/seller/dashboard"
            className="group rounded-2xl border border-border bg-surface p-6 transition hover:border-forest/40"
          >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-forest text-surface">
              <Store className="h-5 w-5" />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink">Seller Workspace</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Preview Seller Dashboard, Product Management, Return Review Queue, 6 Circular
              Recovery Routes, Analytics Empty States, and Profile.
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-forest group-hover:gap-2 transition-all">
              Open Seller Layout
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </section>

        {/* Live Health Check */}
        <div className="mb-8">
          <HealthStatusCard />
        </div>

        {/* Principles Strip */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <ShieldCheck className="mb-2.5 h-5 w-5 text-forest" />
            <h3 className="text-sm font-semibold text-ink">Rules Over AI</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Deterministic rules enforce safety hazards and the 7-day Asia/Kolkata window. AI only
              suggests.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <Scale className="mb-2.5 h-5 w-5 text-forest" />
            <h3 className="text-sm font-semibold text-ink">Buyer Choice Respected</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Expired windows go to exception review—never auto-rejection—and buyers can decline
              any alternative.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <Recycle className="mb-2.5 h-5 w-5 text-forest" />
            <h3 className="text-sm font-semibold text-ink">Honest Metrics</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              No fake impact numbers or invented savings. Estimates and demo data are clearly
              labeled.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
