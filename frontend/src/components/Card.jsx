export function Card({
  children,
  className = '',
  hoverable = false,
  padded = true,
  ...props
}) {
  return (
    <div
      className={`rounded-lg border border-atelier-border/90 dark:border-noir-border bg-white dark:bg-noir-card shadow-editorial transition-all duration-300 ${
        hoverable ? 'hover:-translate-y-1 hover:shadow-editorial-hover hover:border-atelier-accent/50' : ''
      } ${padded ? 'p-6 sm:p-7' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
