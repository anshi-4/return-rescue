import { useParams } from 'react-router';
import { Clock, RotateCcw } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

const STATUS_FLOW = [
  'REQUESTED',
  'EXCEPTION_REVIEW',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'ITEM_RECEIVED',
  'INSPECTED',
  'CLOSED',
  'CANCELLED',
];

export default function ReturnStatusPage() {
  const { id } = useParams();

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 6 · Buyer Placeholder"
        title="Return Status & Timeline"
        description={
          id
            ? `Status timeline placeholder for return "${id}".`
            : 'Track every decision, note, and recovery update from your return request.'
        }
      />

      <PhaseBanner />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-forest" />
            <h2 className="text-sm font-semibold text-ink">Return Timeline (Empty State)</h2>
          </div>
          <div className="rounded-xl border border-dashed border-border bg-canvas p-8 text-center">
            <p className="text-sm font-medium text-ink">No return events yet</p>
            <p className="mt-1 text-xs text-ink-secondary">
              In Phase 4, every status change, buyer response, and seller decision will appear here
              in chronological order (UTC stored, displayed in IST).
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">All 9 Return Statuses</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {STATUS_FLOW.map((status) => (
              <Badge
                key={status}
                variant={status === 'EXCEPTION_REVIEW' ? 'ochre' : 'neutral'}
              >
                {status}
              </Badge>
            ))}
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-border bg-canvas p-3 text-xs text-ink-secondary">
            <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
            <p>
              Cancelling a return sets <code>isActive: false</code> so you can re-open a return
              later. The 7-day rules still apply.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
