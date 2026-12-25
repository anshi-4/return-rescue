import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { LoadingState } from '../second-life/FeedbackStates';
import StatusStamp from '../second-life/StatusStamp';

export default function ProtectedRoute({ allowedRoles }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-md">
          <LoadingState
            title="Checking your pass…"
            description="Verifying your httpOnly session cookie with Return Rescue."
          />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homePath = user.role === 'SELLER' ? '/seller/dashboard' : '/buyer/dashboard';
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
        <div className="tag-card w-full max-w-md rounded-lg border-2 border-ink bg-surface p-6 text-center">
          <div className="mb-4 flex justify-center">
            <StatusStamp status="REJECTED" subtext="WRONG PLATFORM" />
          </div>
          <div className="mb-2 flex items-center justify-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            <Lock className="h-3.5 w-3.5" />
            <span>403 · Role Restricted</span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            This line belongs to {allowedRoles.join(' / ')}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            You are signed in as <strong className="font-mono">{user.role}</strong>. Account roles
            are locked after signup and cannot be switched.
          </p>
          <Link
            to={homePath}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-sm border-2 border-forest bg-forest px-4 py-2.5 text-sm font-semibold text-surface transition hover:bg-forest-hover"
          >
            Go to my {user.role === 'SELLER' ? 'Seller' : 'Buyer'} Dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
