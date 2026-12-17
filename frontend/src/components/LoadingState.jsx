import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading atelier workspace...', className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-12 ${className}`}>
      <Loader2 className="h-6 w-6 animate-spin text-atelier-accent" />
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-atelier-muted dark:text-noir-muted">
        {label}
      </p>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-3 animate-pulse">
      <div className="aspect-[3/4] w-full rounded-sm bg-atelier-surface dark:bg-noir-surface" />
      <div className="mt-4 space-y-2.5 px-1 pb-2">
        <div className="h-2.5 w-1/3 rounded-sm bg-atelier-surface dark:bg-noir-surface" />
        <div className="h-4 w-4/5 rounded-sm bg-atelier-surface dark:bg-noir-surface" />
        <div className="flex items-center justify-between pt-2">
          <div className="h-3.5 w-14 rounded-sm bg-atelier-surface dark:bg-noir-surface" />
          <div className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-atelier-surface dark:bg-noir-surface" />
            <span className="h-3 w-3 rounded-full bg-atelier-surface dark:bg-noir-surface" />
          </div>
        </div>
      </div>
    </div>
  );
}
