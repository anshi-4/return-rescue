import { Link } from 'react-router';
import Badge from '../../components/common/Badge';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center">
      <Badge variant="ochre" className="mb-3">
        404
      </Badge>
      <h1 className="font-display text-3xl font-semibold text-ink">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        The route you tried to open does not exist in Return Rescue.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-xl bg-forest px-5 py-2.5 text-sm font-medium text-surface transition hover:bg-forest-hover"
      >
        Back to Home
      </Link>
    </div>
  );
}
