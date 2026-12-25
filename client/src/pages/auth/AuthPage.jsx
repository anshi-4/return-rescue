import { useState } from 'react';
import { Link } from 'react-router';
import { ShieldAlert, ShoppingBag, Store } from 'lucide-react';
import Badge from '../../components/common/Badge';

export default function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup';
  const [role, setRole] = useState('BUYER');

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="mb-5">
        <Badge variant="ochre" className="mb-3">
          Screen 1 · Phase 2 Auth Placeholder
        </Badge>
        <h1 className="font-display text-2xl font-semibold text-ink">
          {isSignup ? 'Create an account' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {isSignup
            ? 'Choose Buyer or Seller to preview the signup flow.'
            : 'Sign-in will be powered by JWT and bcryptjs in Phase 2.'}
        </p>
      </div>

      <div className="mb-5 flex items-start gap-2 rounded-xl border border-ochre/25 bg-ochre-soft/70 px-3.5 py-2.5 text-xs text-ochre">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Authentication is intentionally disabled in Phase 1. Use the workspace links below to preview screens.</p>
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
        {isSignup ? (
          <div>
            <span className="mb-1.5 block text-xs font-medium text-ink">Account Role</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRole('BUYER')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  role === 'BUYER'
                    ? 'border-forest bg-sage text-sage-ink'
                    : 'border-border bg-canvas text-ink-secondary hover:bg-muted'
                }`}
              >
                <ShoppingBag className="h-4 w-4" />
                Buyer
              </button>
              <button
                type="button"
                onClick={() => setRole('SELLER')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  role === 'SELLER'
                    ? 'border-forest bg-sage text-sage-ink'
                    : 'border-border bg-canvas text-ink-secondary hover:bg-muted'
                }`}
              >
                <Store className="h-4 w-4" />
                Seller
              </button>
            </div>
          </div>
        ) : null}

        {isSignup ? (
          <div>
            <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-ink">
              Full Name
            </label>
            <input
              id="auth-name"
              type="text"
              placeholder="Priya Sharma"
              disabled
              className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted disabled:opacity-70"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-ink">
            Email Address
          </label>
          <input
            id="auth-email"
            type="email"
            placeholder="you@example.com"
            disabled
            className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted disabled:opacity-70"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-ink">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            placeholder="••••••••"
            disabled
            className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted disabled:opacity-70"
          />
        </div>

        <button
          type="button"
          disabled
          className="w-full rounded-xl bg-forest px-4 py-2.5 text-sm font-medium text-surface opacity-60 cursor-not-allowed"
        >
          {isSignup ? `Sign up as ${role === 'BUYER' ? 'Buyer' : 'Seller'} (Phase 2)` : 'Sign in (Phase 2)'}
        </button>
      </form>

      <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4 text-center text-xs text-ink-secondary">
        <p>
          {isSignup ? 'Already have an account? ' : 'New to Return Rescue? '}
          <Link
            to={isSignup ? '/login' : '/signup'}
            className="font-semibold text-forest hover:underline"
          >
            {isSignup ? 'Log in' : 'Create an account'}
          </Link>
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Link to="/buyer/dashboard" className="text-ink-secondary hover:text-forest hover:underline">
            Preview Buyer View
          </Link>
          <Link to="/seller/dashboard" className="text-ink-secondary hover:text-forest hover:underline">
            Preview Seller View
          </Link>
        </div>
      </div>
    </div>
  );
}
