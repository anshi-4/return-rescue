const VARIANT_CLASSES = {
  neutral: 'bg-muted text-ink-secondary border-border',
  sage: 'bg-sage text-sage-ink border-sage-ink/15',
  forest: 'bg-forest text-surface border-forest',
  ochre: 'bg-ochre-soft text-ochre border-ochre/20',
  terracotta: 'bg-terracotta-soft text-terracotta border-terracotta/20',
};

export default function Badge({ children, variant = 'neutral', className = '' }) {
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles} ${className}`}
    >
      {children}
    </span>
  );
}
