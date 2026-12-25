import { ShieldAlert, Sparkles } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

export default function SellerReturnReviewPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 9 · Seller Placeholder"
        title="Return Review Queue"
        description="Inspect product condition, review exception requests and safety flags, and approve, reject, or modify proposals with a recorded reason."
      />

      <PhaseBanner />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge variant="neutral">All</Badge>
            <Badge variant="ochre">EXCEPTION_REVIEW</Badge>
            <Badge variant="terracotta">Safety Flagged</Badge>
            <Badge variant="sage">UNDER_REVIEW</Badge>
          </div>
          <div className="rounded-xl border border-dashed border-border bg-canvas px-4 py-10 text-center">
            <p className="text-sm font-medium text-ink">No return requests to review yet</p>
            <p className="mt-1 text-xs text-ink-secondary">
              Return review workflows, inspection forms, and audit notes arrive in Phase 4.
            </p>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-forest" />
              <h2 className="text-sm font-semibold text-ink">AI Assessment Panel</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              In Phase 5, Gemini suggestions will appear here labeled <strong>Advisory Only</strong>.
              Human inspection is always required for final condition and seller decisions.
            </p>
          </div>

          <div className="rounded-2xl border border-terracotta/25 bg-terracotta-soft/50 p-5">
            <div className="flex items-center gap-2 text-terracotta">
              <ShieldAlert className="h-4 w-4" />
              <h2 className="text-sm font-semibold">Hazard Safety Lock</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              Items flagged for smoke, burning smell, overheating, swollen battery, or liquid near
              electricals are locked out of troubleshooting automatically.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
