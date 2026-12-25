import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { AlertTriangle, Camera } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

const REASONS = [
  'Wrong size or variant',
  'Product not working',
  'Product damaged',
  'Product not as described',
  'No longer needed',
  'Missing parts or accessories',
  'Other',
];

const HAZARDS = [
  'Smoke',
  'Burning smell',
  'Overheating',
  'Swollen battery',
  'Liquid near electricals',
];

export default function RequestReturnPage() {
  const { orderItemId } = useParams();
  const [selectedReason, setSelectedReason] = useState(REASONS[0]);

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 4 · Buyer Placeholder"
        title="Request a Return"
        description={
          orderItemId
            ? `Draft form preview for order item "${orderItemId}".`
            : 'Select a return reason, answer conditional follow-up questions, and optionally upload up to 3 photos.'
        }
      />

      <PhaseBanner text="Placeholder form: submitting, validation, Cloudinary image upload (images[], max 3 optional photos), and server-side 7-day eligibility checks will be wired up in Phase 3." />

      <div className="max-w-3xl space-y-6">
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">1. Return Reason</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setSelectedReason(reason)}
                className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                  selectedReason === reason
                    ? 'border-forest bg-sage font-medium text-sage-ink'
                    : 'border-border bg-canvas text-ink-secondary hover:bg-muted'
                }`}
              >
                {reason}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">2. Conditional Follow-Up Questions</h2>
            <Badge variant="neutral">{selectedReason}</Badge>
          </div>
          <p className="mt-2 text-xs text-ink-secondary">
            In Phase 3, this section will dynamically ask size exchange details, whether the item
            turns on, or damage severity &amp; packaging condition based on the reason chosen.
          </p>
          <textarea
            rows={3}
            disabled
            placeholder="Describe the issue (Phase 3)..."
            className="mt-3 w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted disabled:opacity-75"
          />
        </section>

        <section className="rounded-2xl border border-terracotta/30 bg-terracotta-soft/50 p-5 sm:p-6">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
            <div>
              <h2 className="text-sm font-semibold text-terracotta">
                3. Safety Check (Never skipped)
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                If any of these apply, Return Rescue will <strong>never</strong> suggest
                troubleshooting and will route directly to seller safety review.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {HAZARDS.map((hazard) => (
                  <span
                    key={hazard}
                    className="rounded-full border border-terracotta/25 bg-surface px-3 py-1 text-xs text-terracotta"
                  >
                    {hazard}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">
            4. Product Photos (Optional · max 3 images)
          </h2>
          <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas px-4 py-8 text-center">
            <Camera className="mb-2 h-6 w-6 text-ink-muted" />
            <p className="text-sm font-medium text-ink">Upload slot placeholder (images[])</p>
            <p className="mt-1 text-xs text-ink-muted">
              Supports JPG, PNG, or WebP up to 5 MB each via Cloudinary in Phase 3.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/buyer/suggested-fix"
            className="inline-flex items-center justify-center rounded-xl bg-forest px-5 py-2.5 text-sm font-medium text-surface transition hover:bg-forest-hover"
          >
            Preview Suggested Fix Screen
          </Link>
          <Link
            to="/buyer/orders"
            className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:bg-muted"
          >
            Back to My Orders
          </Link>
        </div>
      </div>
    </div>
  );
}
