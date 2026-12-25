import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff, ShoppingBag, Store, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../services/apiClient';
import StatusStamp from '../../components/second-life/StatusStamp';
import { ErrorState } from '../../components/second-life/FeedbackStates';

export default function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [role, setRole] = useState('BUYER');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (isSignup && trimmedName.length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (isSignup && password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }

    if (!password) {
      setErrorMessage('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      const user = isSignup
        ? await register({ name: trimmedName, email: trimmedEmail, password, role })
        : await login({ email: trimmedEmail, password });

      const destination = user.role === 'SELLER' ? '/seller/dashboard' : '/buyer/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tag-card w-full max-w-md overflow-hidden rounded-lg border-2 border-ink bg-surface">
      {/* Luggage Tag Header Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-paper-deep px-5 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-canvas"
          >
            <span className="h-1.5 w-1.5 rounded-full border border-ink-muted" />
          </span>
          <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink">
            {isSignup ? 'Issue Station Pass · Signup' : 'Pass Check · Login'}
          </span>
        </div>
        <StatusStamp status={isSignup ? 'REQUESTED' : 'ACCEPTED'} size="sm" />
      </div>

      <div className="p-5 sm:p-7">
        <div className="mb-5">
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            {isSignup ? 'Create an account' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {isSignup
              ? 'Choose Buyer or Seller carefully—your role is locked after signup.'
              : 'Sign in with your Return Rescue account to continue.'}
          </p>
        </div>

        {errorMessage ? (
          <div className="mb-5">
            <ErrorState code="AUTH_ERROR" title="Could not sign in" message={errorMessage} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isSignup ? (
            <div>
              <span className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                Account Role (Permanent)
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('BUYER')}
                  aria-pressed={role === 'BUYER'}
                  className={`flex flex-col items-start gap-1 rounded-sm border-2 px-3.5 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-forest ${
                    role === 'BUYER'
                      ? 'border-forest bg-sage-soft text-ink'
                      : 'border-border bg-canvas text-ink-secondary hover:border-ink-muted'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <ShoppingBag className="h-4 w-4 shrink-0 text-forest" />
                    Buyer
                  </span>
                  <span className="text-[11px] text-ink-muted">Shop &amp; request returns</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('SELLER')}
                  aria-pressed={role === 'SELLER'}
                  className={`flex flex-col items-start gap-1 rounded-sm border-2 px-3.5 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-forest ${
                    role === 'SELLER'
                      ? 'border-forest bg-sage-soft text-ink'
                      : 'border-border bg-canvas text-ink-secondary hover:border-ink-muted'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                    <Store className="h-4 w-4 shrink-0 text-forest" />
                    Seller
                  </span>
                  <span className="text-[11px] text-ink-muted">Review &amp; recover items</span>
                </button>
              </div>
            </div>
          ) : null}

          {isSignup ? (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Sharma"
                required
                className="w-full rounded-sm border-2 border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none"
              />
            </div>
          ) : null}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-sm border-2 border-border bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? 'Minimum 8 characters' : 'Enter your password'}
                required
                className="w-full rounded-sm border-2 border-border bg-canvas py-2.5 pl-3.5 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-forest focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-sm border-2 border-forest bg-forest px-4 py-2.5 text-sm font-semibold text-surface transition hover:bg-forest-hover disabled:opacity-60"
          >
            {submitting
              ? isSignup
                ? 'Creating account…'
                : 'Signing in…'
              : isSignup
                ? `Sign up as ${role === 'BUYER' ? 'Buyer' : 'Seller'}`
                : 'Sign in'}
          </button>
        </form>

        <div className="tag-perforation mt-6 pt-4">
          <div className="flex items-start gap-2 text-[11px] text-ink-secondary">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest" />
            <p>
              Sessions use an <strong>httpOnly cookie</strong> and CSRF token protection—no JWT is
              stored in localStorage.
            </p>
          </div>
          <p className="mt-3 text-center text-xs text-ink-secondary">
            {isSignup ? 'Already have an account? ' : 'New to Return Rescue? '}
            <Link
              to={isSignup ? '/login' : '/signup'}
              className="font-semibold text-forest hover:underline"
            >
              {isSignup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
