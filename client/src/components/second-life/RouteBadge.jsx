import { ROUTE_BY_KEY } from '../../config/secondLifeTheme';

export default function RouteBadge({ routeKey, showCode = true, solid = false, className = '' }) {
  const route = ROUTE_BY_KEY[routeKey] || ROUTE_BY_KEY.RESALE;
  const Icon = route.icon;

  const style = solid
    ? {
        backgroundColor: route.fillBgHex || route.hex,
        borderColor: route.fillBgHex || route.hex,
        color: route.onFillText,
      }
    : {
        backgroundColor: route.tintBg,
        borderColor: route.hex,
        color: route.inkHex,
      };

  return (
    <span
      style={style}
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}
    >
      {showCode ? (
        <span className="font-mono text-[10px] font-semibold tracking-wider opacity-90">
          {route.lineCode}
        </span>
      ) : null}
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{route.label}</span>
    </span>
  );
}
