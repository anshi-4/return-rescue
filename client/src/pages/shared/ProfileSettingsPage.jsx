import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';

export default function ProfileSettingsPage({ workspaceLabel = 'Shared' }) {
  return (
    <div>
      <PageHeader
        badgeLabel={`Screen 12 · ${workspaceLabel} Placeholder`}
        title="Profile & Settings"
        description="Manage your account details and review platform return-policy defaults."
      />

      <PhaseBanner text="Account profile updates and password changes will be enabled once authentication is added in Phase 2." />

      <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">Account Details</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-ink-muted">Name</label>
              <input
                type="text"
                disabled
                placeholder="Loads after login (Phase 2)"
                className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2 text-sm disabled:opacity-75"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-ink-muted">Email</label>
              <input
                type="email"
                disabled
                placeholder="Loads after login (Phase 2)"
                className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2 text-sm disabled:opacity-75"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">System Defaults (Read-only)</h2>
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <dt className="text-ink-secondary">Return Window</dt>
              <dd className="font-medium text-ink">7 days · 23:59:59 Asia/Kolkata</dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <dt className="text-ink-secondary">Currency Storage</dt>
              <dd className="font-medium text-ink">Integer paise (INR)</dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <dt className="text-ink-secondary">Photo Uploads</dt>
              <dd className="font-medium text-ink">images[] · max 3 optional</dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <dt className="text-ink-secondary">Cancelled Return Rule</dt>
              <dd className="font-medium text-ink">Re-open allowed (7-day rules apply)</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-secondary">Demo Endpoints Flag</dt>
              <dd>
                <Badge variant="neutral">ENABLE_DEMO_FEATURES=false</Badge>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
