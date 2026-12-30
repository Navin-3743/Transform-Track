import React from 'react';
import { X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'success' | 'info' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const toneBorder =
          t.tone === 'error'
            ? 'border-red-300 dark:border-red-800'
            : t.tone === 'info'
            ? 'border-sky-300 dark:border-sky-800'
            : 'border-emerald-300 dark:border-emerald-800';
        return (
          <div
            key={t.id}
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#151E2E] border ${toneBorder} shadow-lg text-sm text-[#172033] dark:text-[#F8FAFC]`}
          >
            <span className="flex-1 leading-snug">{t.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    t.onAction?.();
                    onDismiss(t.id);
                  }}
                  className="text-xs font-semibold text-[#16A34A] dark:text-[#22C55E] hover:underline whitespace-nowrap"
                >
                  {t.actionLabel}
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(t.id)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
