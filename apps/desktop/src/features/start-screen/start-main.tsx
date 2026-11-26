/** Start screen main column: heading, new-project form, continue and recents. */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowRight, FilePlus, WifiOff } from '@bayan/ui-kit';
import type { ProjectSummary } from '../../services/projects';
import { StartRecent } from './start-recent';

function StartHeading() {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] text-[var(--text-secondary)]">
        <WifiOff size={13} strokeWidth={1.75} aria-hidden />
        {t('app.start.offlineBadge')}
      </p>
      <DialogPrimitive.Title className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] lg:text-4xl">
        {t('app.start.title')}
      </DialogPrimitive.Title>
      <DialogPrimitive.Description className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
        {t('app.start.subtitle')}
      </DialogPrimitive.Description>
    </div>
  );
}

function NewProjectForm({ busy, onStart }: { busy: boolean; onStart: (name: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  return (
    <form
      className="mt-7 flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        onStart(name.trim() || t('app.start.untitled'));
      }}
    >
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={t('app.start.namePlaceholder')}
        aria-label={t('app.start.namePlaceholder')}
        maxLength={80}
        className="h-11 min-w-0 flex-1 rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
      />
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-input)] bg-[var(--accent-primary)] px-5 text-sm font-medium text-[var(--bg-surface)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        <FilePlus size={16} strokeWidth={1.75} aria-hidden />
        {t('app.start.create')}
      </button>
    </form>
  );
}

export interface StartMainProps {
  projectName: string;
  recents: ProjectSummary[];
  locale: string;
  busy: boolean;
  onStart: (name: string) => void;
  onContinue: () => void;
  onRecent: (id: string) => void;
  onProjects: () => void;
}

export function StartMain({ projectName, recents, locale, busy, onStart, onContinue, onRecent, onProjects }: StartMainProps) {
  const { t } = useTranslation();
  return (
    <div className="min-h-0 overflow-y-auto p-6 lg:p-12">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col">
        <StartHeading />
        <NewProjectForm busy={busy} onStart={onStart} />
        <button
          type="button"
          onClick={onContinue}
          className="mt-3 inline-flex w-fit items-center gap-1.5 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-primary)]"
        >
          {t('app.start.continue', { name: projectName })}
          <ArrowRight size={14} strokeWidth={1.75} className="rtl:-scale-x-100" aria-hidden />
        </button>
        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">{t('app.start.recentTitle')}</h2>
            <button type="button" onClick={onProjects} className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-primary)]">
              {t('app.start.manage')}
            </button>
          </div>
          <StartRecent items={recents} locale={locale} onOpen={onRecent} />
        </section>
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-5 text-[11px] text-[var(--text-muted)]">
          <span>{t('app.start.fileHint')}</span>
          <span>{t('app.start.localHint')}</span>
        </footer>
      </div>
    </div>
  );
}
