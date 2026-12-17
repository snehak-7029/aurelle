const BADGE_VARIANTS = {
  neutral:
    'bg-atelier-surface text-atelier-ink border-atelier-border dark:bg-noir-surface dark:text-noir-ink dark:border-noir-border',
  accent:
    'bg-atelier-accentSoft text-atelier-ink border-atelier-accent/35 dark:bg-atelier-accent/15 dark:text-[#D4BC96] dark:border-atelier-accent/35',
  burgundy:
    'bg-atelier-burgundySoft text-atelier-burgundy border-atelier-burgundy/25 dark:bg-atelier-burgundy/20 dark:text-[#E2A8B4] dark:border-atelier-burgundy/40',
  success:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  warning:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  const style = BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] ${style} ${className}`}
    >
      {children}
    </span>
  );
}
