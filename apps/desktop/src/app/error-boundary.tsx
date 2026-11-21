import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import i18next from 'i18next';
import { createLogger } from '../services/logger';

const log = createLogger('error-boundary');

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Error boundary (design.md §11 Error banner): explains what happened, states
 * what is safe, offers actions — never a raw stack trace to the user.
 */
export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Logged once at the boundary that handles it (agent.md §11).
    log.error('unhandled UI error', { message: error.message, componentStack: info.componentStack?.slice(0, 500) });
  }

  private readonly retry = (): void => {
    this.setState({ hasError: false });
  };

  private readonly copyDiagnostics = (): void => {
    void navigator.clipboard
      .writeText(JSON.stringify({ time: new Date().toISOString(), userAgent: navigator.userAgent }))
      .then(() => undefined)
      .catch((e: unknown) => log.warn('clipboard write failed', e));
  };

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" className="flex h-screen flex-col items-center justify-center gap-3 bg-app p-6 text-center">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">{i18next.t('app.name')}</h1>
        <p className="max-w-md text-sm text-[var(--text-secondary)]">{i18next.t('app.errors.genericBody')}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={this.retry}
            className="rounded-[var(--radius-input)] bg-[var(--accent-primary)] px-3 py-1.5 text-sm text-[var(--bg-app)]"
          >
            {i18next.t('app.errors.retry')}
          </button>
          <button
            type="button"
            onClick={this.copyDiagnostics}
            className="rounded-[var(--radius-input)] border border-[var(--border-default)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
          >
            {i18next.t('app.errors.copyDiagnostics')}
          </button>
        </div>
      </div>
    );
  }
}
