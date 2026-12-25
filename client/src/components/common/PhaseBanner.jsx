import { Info } from 'lucide-react';

export default function PhaseBanner({ text }) {
  return (
    <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-ochre/25 bg-ochre-soft/70 px-4 py-3 text-sm text-ochre">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        {text ||
          'Phase 1 skeleton: authentication, real database records, and actions are not connected yet. Sample items shown below are labeled placeholder previews.'}
      </p>
    </div>
  );
}
