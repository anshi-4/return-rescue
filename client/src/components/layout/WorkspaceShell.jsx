import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { Leaf, Menu, X, LogOut, Palette } from 'lucide-react';
import Badge from '../common/Badge';
import { useAuth } from '../../hooks/useAuth';

export default function WorkspaceShell({
  roleLabel,
  badgeVariant,
  navItems,
  accentClass = 'bg-surface border-border',
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const renderLinks = (onNavigate) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-sm px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-forest text-surface'
                  : 'text-ink-secondary hover:bg-muted hover:text-ink'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-sm border border-border bg-canvas p-2 text-ink hover:bg-muted"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-forest text-surface">
              <Leaf className="h-4 w-4" />
            </span>
            <span className="truncate font-display text-base font-semibold">Return Rescue</span>
          </Link>
        </div>
        <Badge variant={badgeVariant}>{roleLabel}</Badge>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-forest text-surface">
                  <Leaf className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-sm font-semibold leading-tight">Return Rescue</p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    {user?.name || roleLabel}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-sm p-1.5 text-ink-secondary hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
            <div className="space-y-2 border-t border-border p-3">
              <Link
                to="/design"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-sm border border-border bg-canvas px-3 py-2 text-xs font-medium text-ink hover:bg-muted"
              >
                <Palette className="h-3.5 w-3.5" />
                Second Life Design
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-ink bg-surface px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:bg-muted disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" />
                {loggingOut ? 'Signing out…' : 'Log out'}
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden w-64 shrink-0 flex-col border-r lg:flex lg:sticky lg:top-0 lg:h-screen ${accentClass}`}
        >
          <div className="border-b border-border px-5 py-5">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-forest text-surface">
                <Leaf className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold leading-tight text-ink">
                  Return Rescue
                </p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Second Life Line
                </p>
              </div>
            </Link>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge variant={badgeVariant}>{roleLabel} Pass</Badge>
            </div>
            {user ? (
              <div className="mt-3 rounded-sm border border-border bg-canvas px-3 py-2">
                <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                <p className="truncate font-mono text-[10px] text-ink-muted">{user.email}</p>
              </div>
            ) : null}
          </div>

          {renderLinks()}

          <div className="space-y-2 border-t border-border p-4">
            <Link
              to="/design"
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-border bg-canvas px-3 py-2 text-xs font-medium text-ink transition hover:bg-muted"
            >
              <Palette className="h-3.5 w-3.5" />
              Design System
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-ink bg-surface px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink transition hover:bg-muted disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? 'Signing out…' : 'Log out'}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
