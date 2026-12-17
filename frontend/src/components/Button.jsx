import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-atelier-ink text-white hover:bg-neutral-800 dark:bg-noir-ink dark:text-noir-canvas dark:hover:bg-neutral-200',
  accent:
    'bg-atelier-accent text-white hover:bg-[#937953]',
  burgundy:
    'bg-atelier-burgundy text-white hover:bg-[#5E323B]',
  secondary:
    'bg-atelier-surface text-atelier-ink hover:bg-[#E4DED4] dark:bg-noir-surface dark:text-noir-ink dark:hover:bg-noir-card border border-atelier-border dark:border-noir-border',
  outline:
    'border border-atelier-ink/25 dark:border-noir-border bg-transparent text-atelier-ink dark:text-noir-ink hover:border-atelier-ink dark:hover:border-noir-ink hover:bg-atelier-surface/60 dark:hover:bg-noir-surface',
  ghost:
    'bg-transparent text-atelier-muted dark:text-noir-muted hover:text-atelier-ink dark:hover:text-noir-ink hover:bg-atelier-surface/60 dark:hover:bg-noir-surface',
};

const SIZE_CLASSES = {
  sm: 'h-9 px-4 text-xs gap-1.5 rounded-md',
  md: 'h-11 px-6 text-xs uppercase tracking-[0.14em] gap-2 rounded-md',
  lg: 'h-12 px-7 text-xs uppercase tracking-[0.16em] gap-2.5 rounded-md',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-accent/60 disabled:opacity-55 disabled:pointer-events-none active:scale-[0.99] ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
