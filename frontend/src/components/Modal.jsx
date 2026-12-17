import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ isOpen, onClose, title, subtitle, children, footer, maxWidth = 'max-w-xl' }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0 bg-atelier-ink/55 dark:bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${maxWidth} overflow-hidden rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card shadow-editorial-hover`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-atelier-border dark:border-noir-border px-6 py-5 sm:px-8">
          <div>
            {subtitle && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-accent">
                {subtitle}
              </p>
            )}
            {title && (
              <h3
                id="modal-title"
                className="mt-1 font-display text-2xl font-medium tracking-tight text-atelier-ink dark:text-noir-ink sm:text-3xl"
              >
                {title}
              </h3>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-2 text-atelier-muted hover:bg-atelier-surface hover:text-atelier-ink dark:text-noir-muted dark:hover:bg-noir-surface dark:hover:text-noir-ink transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-6 py-6 sm:px-8">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-atelier-border dark:border-noir-border bg-atelier-canvas/60 dark:bg-noir-surface/40 px-6 py-4 sm:px-8">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
