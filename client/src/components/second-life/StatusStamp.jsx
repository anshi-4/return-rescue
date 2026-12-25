import { STATUS_STAMP_CONFIG } from '../../config/secondLifeTheme';

export default function StatusStamp({
  status = 'APPROVED',
  subtext,
  stampKey = 0,
  size = 'md',
  className = '',
}) {
  const cfg = STATUS_STAMP_CONFIG[status] || STATUS_STAMP_CONFIG.UNDER_REVIEW;
  const Icon = cfg.icon;
  const sizeClass =
    size === 'sm'
      ? 'px-2 py-1 text-[10px] gap-1'
      : size === 'lg'
        ? 'px-4 py-2 text-sm gap-2'
        : 'px-3 py-1.5 text-xs gap-1.5';

  return (
    <span
      key={`${status}-${stampKey}`}
      style={{
        color: cfg.ink,
        borderColor: cfg.ink,
        '--stamp-angle': `${cfg.angle}deg`,
      }}
      className={`rr-stamp-animate inline-flex select-none flex-col items-center justify-center rounded-sm border-2 bg-surface font-mono font-semibold uppercase tracking-[0.12em] outline outline-1 -outline-offset-4 ${sizeClass} ${className}`}
    >
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon className={size === 'sm' ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
        <span>{cfg.label}</span>
      </span>
      {subtext ? (
        <span className="text-[9px] font-medium tracking-[0.08em] opacity-90 whitespace-nowrap">
          {subtext}
        </span>
      ) : null}
    </span>
  );
}
