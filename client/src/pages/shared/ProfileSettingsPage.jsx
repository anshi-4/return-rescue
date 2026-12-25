import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Lock, LogOut, Save, CheckCircle2 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatusStamp from '../../components/second-life/StatusStamp';
import { ErrorState } from '../../components/second-life/FeedbackStates';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../services/apiClient';
import { formatUtcToIst } from '../../utils/formatters';

export default function ProfileSettingsPage({ workspaceLabel = 'Account' }) {
  const { user, updateProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSaveName = async (e) => {
    e.preventDefault();
    setSavedNotice('');
    setErrorMessage('');

    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setErrorMessage('Name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateProfile({ name: trimmed });
      setName(updated.name);
      setSavedNotice('Name updated successfully.');
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div>
      <PageHeader
        badgeLabel={`Screen 12 · ${workspaceLabel} Pass`}
        title="Profile & Settings"
        description="View your signed-in account pass, update your display name, and review locked role & policy defaults."
        action={
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-sm border-2 border-ink bg-surface px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink transition hover:bg-muted disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? 'Signing out…' : 'Log out'}
          </button>
        }
      />

      {/* Luggage-Tag Account Passport */}
      <div className="tag-card mb-6 max-w-4xl overflow-hidden rounded-lg border-2 border-ink bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-paper-deep px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-canvas"
            >
              <span className="h-2 w-2 rounded-full border border-ink-muted" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Account Pass ID
              </p>
              <p className="truncate font-mono text-xs font-semibold text-ink sm:text-sm">
                {user?.id}
              </p>
            </div>
          </div>

          <StatusStamp
            status={user?.isActive ? 'APPROVED' : 'REJECTED'}
            subtext={user?.role}
            size="sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-2">
          {/* Editable Name Form */}
          <form onSubmit={handleSaveName} className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-ink">Account Details</h2>

            {errorMessage ? (
              <ErrorState code="PROFILE_ERROR" title="Could not update profile" message={errorMessage} />
            ) : null}

            {savedNotice ? (
              <div className="flex items-center gap-2 rounded-sm border border-forest bg-sage-soft px-3 py-2 text-xs font-medium text-forest">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {savedNotice}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="profile-name"
                className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={100}
                required
                className="w-full rounded-sm border-2 border-border bg-canvas px-3.5 py-2 text-sm text-ink focus:border-forest focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
              >
                Email (read-only)
              </label>
              <input
                id="profile-email"
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                className="w-full rounded-sm border border-border bg-paper-deep px-3.5 py-2 font-mono text-xs text-ink-secondary"
              />
            </div>

            <div>
              <span className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Account Role (locked after signup)
              </span>
              <div className="flex items-center justify-between rounded-sm border border-border bg-paper-deep px-3.5 py-2">
                <span className="font-mono text-xs font-semibold text-ink">{user?.role}</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  <Lock className="h-3 w-3" />
                  Immutable
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-sm font-semibold text-surface transition hover:bg-forest-hover disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving…' : 'Save Name'}
            </button>
          </form>

          {/* Read-only System Defaults */}
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Pass &amp; Policy Info</h2>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <dt className="text-ink-secondary">Member Since (IST)</dt>
                <dd className="font-mono font-medium text-ink">
                  {formatUtcToIst(user?.createdAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <dt className="text-ink-secondary">Session Storage</dt>
                <dd className="font-mono font-medium text-ink">httpOnly cookie + CSRF</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <dt className="text-ink-secondary">Return Window</dt>
                <dd className="font-mono font-medium text-ink">7 days · 23:59:59 IST</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <dt className="text-ink-secondary">Currency Storage</dt>
                <dd className="font-mono font-medium text-ink">Integer paise (INR)</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <dt className="text-ink-secondary">Photo Uploads</dt>
                <dd className="font-mono font-medium text-ink">images[] · max 3 optional</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-secondary">Demo Endpoints Flag</dt>
                <dd className="rounded-sm border border-border bg-paper-deep px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                  ENABLE_DEMO_FEATURES=false
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
