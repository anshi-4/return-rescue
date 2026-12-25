import { Link, useParams } from 'react-router';
import { Lightbulb, CheckCircle2, ArrowRight } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

export default function SuggestedFixPage() {
  const { id } = useParams();

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 5 · Buyer Placeholder"
        title="Suggested Fix & Alternatives"
        description={
          id
            ? `Reviewing suggested options for return "${id}".`
            : 'See why a troubleshooting or exchange option was suggested—you can always decline and continue your return.'
        }
      />

      <PhaseBanner text="Placeholder screen: deterministic rules (Phase 4) and optional Gemini suggestions (Phase 5) will populate this page." />

      <div className="max-w-3xl space-y-5">
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sage">Proposed Alternative</Badge>
            <Badge variant="neutral">Rule Engine Preview</Badge>
          </div>
          <div className="mt-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage text-sage-ink">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">
                Why this option would be suggested
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Every suggestion includes a transparent plain-English explanation based on return
                reason, stock availability, safety check, and the 7-day return window.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-canvas p-4 text-sm text-ink-secondary">
            <p className="font-medium text-ink">Example: Wrong size exchange</p>
            <p className="mt-1 text-xs">
              If your requested size is in stock, Return Rescue offers an exchange first. If out of
              stock, it moves directly to seller review.
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-medium text-surface opacity-60 cursor-not-allowed"
            >
              <CheckCircle2 className="h-4 w-4" />
              Accept Option (Phase 4)
            </button>
            <Link
              to="/buyer/returns"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-muted"
            >
              Decline &amp; Continue Return
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
