import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
  success: {
    icon: CheckCircle2,
    border: 'border-atelier-accent/40',
    accent: 'text-atelier-accent',
  },
  info: {
    icon: Info,
    border: 'border-atelier-border dark:border-noir-border',
    accent: 'text-atelier-ink dark:text-noir-ink',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-500/40',
    accent: 'text-amber-700 dark:text-amber-400',
  },
  error: {
    icon: XCircle,
    border: 'border-atelier-burgundy/40',
    accent: 'text-atelier-burgundy',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message, variant = 'info', duration = 3600 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, message, variant }]);

      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = VARIANT_STYLES[toast.variant] || VARIANT_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-lg border bg-white/95 dark:bg-noir-card/95 backdrop-blur-md p-4 shadow-editorial-hover transition-all duration-300 ${style.border}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.accent}`} />
              <div className="min-w-0 flex-1">
                {toast.title && (
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-atelier-ink dark:text-noir-ink">
                    {toast.title}
                  </p>
                )}
                {toast.message && (
                  <p className="mt-1 text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-atelier-muted hover:bg-atelier-surface hover:text-atelier-ink dark:text-noir-muted dark:hover:bg-noir-surface dark:hover:text-noir-ink transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
