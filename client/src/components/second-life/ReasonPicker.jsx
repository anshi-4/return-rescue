import { Check, ShieldAlert } from 'lucide-react';
import { RETURN_REASONS } from '../../config/secondLifeTheme';

function ReasonIllustration({ reasonKey }) {
  switch (reasonKey) {
    case 'WRONG_SIZE_OR_VARIANT':
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#E6ECEF" stroke="#4F6D7A" strokeWidth="2" />
          <path d="M26 24 L35 19 H49 L58 24 L54 32 L49 29 V50 H35 V29 L30 32 Z" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" strokeLinejoin="round" />
          <path d="M62 28 H78 M74 24 L78 28 L74 32" fill="none" stroke="#4F6D7A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M78 44 H62 M66 40 L62 44 L66 48" fill="none" stroke="#1F4D3A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'NOT_WORKING':
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#F6ECD4" stroke="#C79A3B" strokeWidth="2" />
          <circle cx="44" cy="36" r="16" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" />
          <path d="M44 25 V37" stroke="#2B2B28" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M37 29 A10 10 0 1 0 51 29" fill="none" stroke="#2B2B28" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="69" cy="24" r="8" fill="#B8643E" />
          <path d="M69 20 V25 M69 28 V28.5" stroke="#FCF9F2" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'DAMAGED':
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#F5E6DF" stroke="#B8643E" strokeWidth="2" />
          <rect x="24" y="21" width="48" height="34" rx="2" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" />
          <line x1="24" y1="30" x2="72" y2="30" stroke="#B8643E" strokeWidth="3" />
          <path d="M48 21 L43 32 L51 37 L45 48" fill="none" stroke="#8C4627" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="59" y="18" width="16" height="8" transform="rotate(14 67 22)" fill="#C79A3B" stroke="#2B2B28" strokeWidth="1.5" />
        </svg>
      );
    case 'NOT_AS_DESCRIBED':
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#EFE7EB" stroke="#7A5568" strokeWidth="2" />
          <rect x="22" y="18" width="38" height="36" rx="2" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" />
          <line x1="28" y1="27" x2="48" y2="27" stroke="#7A5568" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="28" y1="35" x2="54" y2="35" stroke="#CFC6B2" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="28" y1="43" x2="44" y2="43" stroke="#CFC6B2" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="62" cy="39" r="10" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2.5" />
          <line x1="69" y1="46" x2="77" y2="54" stroke="#2B2B28" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'NO_LONGER_NEEDED':
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#E2E9DF" stroke="#1F4D3A" strokeWidth="2" />
          <rect x="26" y="23" width="44" height="30" rx="2" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" />
          <line x1="48" y1="23" x2="48" y2="53" stroke="#1F4D3A" strokeWidth="4" />
          <line x1="26" y1="38" x2="70" y2="38" stroke="#1F4D3A" strokeWidth="4" />
          <circle cx="48" cy="23" r="5" fill="#8FA98F" stroke="#2B2B28" strokeWidth="1.8" />
        </svg>
      );
    case 'MISSING_PARTS':
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#EAEEE0" stroke="#6B7A3A" strokeWidth="2" />
          <rect x="20" y="22" width="56" height="30" rx="2" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" />
          <rect x="27" y="29" width="14" height="16" rx="1.5" fill="#6B7A3A" />
          <rect x="46" y="29" width="10" height="16" rx="1.5" fill="#2B2B28" />
          <rect x="61" y="29" width="9" height="16" rx="1.5" fill="none" stroke="#8C4627" strokeWidth="2" strokeDasharray="3 2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 96 72" className="h-16 w-20" aria-hidden="true">
          <rect x="6" y="8" width="84" height="56" rx="4" fill="#EDE7D9" stroke="#595751" strokeWidth="2" />
          <rect x="28" y="17" width="40" height="38" rx="3" fill="#FCF9F2" stroke="#2B2B28" strokeWidth="2" />
          <rect x="40" y="13" width="16" height="8" rx="2" fill="#2B2B28" />
          <text x="48" y="43" textAnchor="middle" fill="#1F4D3A" fontFamily="Fraunces, serif" fontSize="22" fontWeight="700">
            ?
          </text>
        </svg>
      );
  }
}

export default function ReasonPicker({ value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Select a return reason"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {RETURN_REASONS.map((reason) => {
        const isSelected = reason.key === value;
        return (
          <button
            key={reason.key}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange && onChange(reason.key)}
            className={`tag-card relative flex flex-col items-start rounded-lg border-2 p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-forest ${
              isSelected
                ? 'border-forest bg-sage-soft'
                : 'border-border bg-surface hover:border-ink-muted'
            }`}
          >
            {/* Selected Check Stamp */}
            {isSelected ? (
              <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-sm bg-forest text-surface">
                <Check className="h-4 w-4" />
              </span>
            ) : null}

            <div className="mb-3">
              <ReasonIllustration reasonKey={reason.key} />
            </div>

            <h3 className="font-display text-base font-semibold leading-snug text-ink">
              {reason.label}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{reason.hint}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="rounded-sm border border-border bg-canvas px-2 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
                {reason.suggestedHint}
              </span>
              {reason.safetyCheck ? (
                <span className="inline-flex items-center gap-1 rounded-sm border border-terracotta/40 bg-terracotta-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-terracotta">
                  <ShieldAlert className="h-3 w-3" />
                  Safety check
                </span>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
