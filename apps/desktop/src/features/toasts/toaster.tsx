/**
 * Lightweight toast stack for file/export/update feedback. Mounted once in the
 * app shell; messages auto-dismiss and never swallow the underlying error text.
 */
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import type { ToastKind, ToastMessage } from '../../stores/ui-store';

const KIND_BORDER: Record<ToastKind, string> = {
  info: 'border-s-[var(--status-info)]',
  success: 'border-s-[var(--status-success)]',
  warning: 'border-s-[var(--status-warning)]',
  error: 'border-s-[var(--status-danger)]',
};

const AUTO_DISMISS_MS = 6_000;

function ToastItem({ toast }: { toast: ToastMessage }) {
  const { t } = useTranslation();
  const dismiss = useUiStore((s) => s.dismissToast);
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(toast.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, dismiss]);
  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start gap-3 rounded-[var(--radius-panel)] border border-[var(--border-default)] border-s-2 bg-[var(--bg-elevated)] px-3.5 py-2.5 shadow-[var(--shadow-flyout)] ${KIND_BORDER[toast.kind]}`}
    >
      <div className="min-w-0 flex-1">
        {toast.titleKey ? <p className="text-sm font-medium text-[var(--text-primary)]">{t(toast.titleKey)}</p> : null}
        <p className="break-words text-xs leading-relaxed text-[var(--text-secondary)]">{toast.message}</p>
        {toast.action ? (
          <button
            type="button"
            onClick={() => {
              toast.action?.run();
              dismiss(toast.id);
            }}
            className="mt-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            {t(toast.action.labelKey)}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => dismiss(toast.id)}
        aria-label={t('app.settings.close')}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
      >
        <X size={14} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-12 end-3 z-[var(--z-toasts)] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
