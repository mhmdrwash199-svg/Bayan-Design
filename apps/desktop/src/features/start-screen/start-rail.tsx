/**
 * Start screen side rail: brand plus the primary project actions, theme and
 * language switches, and the installed version. RTL/LTR aware via logical CSS.
 */
import { useTranslation } from 'react-i18next';
import { FilePlus, FolderKanban, FolderOpen, Languages, Moon, Settings, Sun } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';

const NAV_BUTTON =
  'flex w-full items-center gap-3 rounded-[var(--radius-panel)] border border-transparent px-3 py-2.5 text-start text-sm text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]';

const FOOT_BUTTON =
  'flex items-center gap-2 rounded-[var(--radius-input)] px-2 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]';

export interface StartRailProps {
  version: string;
  onNew: () => void;
  onOpen: () => void;
  onProjects: () => void;
  onSettings: () => void;
}

function StartBrand() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 px-2 py-1">
      <span
        aria-hidden
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-2xl font-semibold text-[var(--accent-primary)]"
      >
        ب
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{t('app.name')}</p>
        <p className="truncate text-[11px] text-[var(--text-muted)]">{t('app.start.tagline')}</p>
      </div>
    </div>
  );
}

function StartNav({ onNew, onOpen, onProjects, onSettings }: Omit<StartRailProps, 'version'>) {
  const { t } = useTranslation();
  return (
    <nav className="mt-8 flex flex-col gap-1.5" aria-label={t('app.start.primaryNav')}>
      <button type="button" onClick={onNew} className={`${NAV_BUTTON} border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]`}>
        <FilePlus size={18} strokeWidth={1.75} aria-hidden />
        <span className="flex-1 font-medium">{t('app.file.newProject')}</span>
      </button>
      <button type="button" onClick={onOpen} className={NAV_BUTTON}>
        <FolderOpen size={18} strokeWidth={1.75} aria-hidden />
        <span className="flex-1">{t('app.start.openFile')}</span>
      </button>
      <button type="button" onClick={onProjects} className={NAV_BUTTON}>
        <FolderKanban size={18} strokeWidth={1.75} aria-hidden />
        <span className="flex-1">{t('app.projects.title')}</span>
      </button>
      <button type="button" onClick={onSettings} className={NAV_BUTTON}>
        <Settings size={18} strokeWidth={1.75} aria-hidden />
        <span className="flex-1">{t('app.settings.title')}</span>
      </button>
    </nav>
  );
}

function StartRailFooter({ version }: { version: string }) {
  const { t } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  return (
    <div className="mt-auto flex flex-col gap-1 border-t border-[var(--border-default)] pt-3">
      <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={FOOT_BUTTON}>
        {theme === 'dark' ? <Sun size={14} strokeWidth={1.75} aria-hidden /> : <Moon size={14} strokeWidth={1.75} aria-hidden />}
        {theme === 'dark' ? t('app.settings.themeLight') : t('app.settings.themeDark')}
      </button>
      <button type="button" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')} className={FOOT_BUTTON}>
        <Languages size={14} strokeWidth={1.75} aria-hidden />
        {locale === 'ar' ? t('app.settings.languageEn') : t('app.settings.languageAr')}
      </button>
      <p className="px-2 pt-1 text-[11px] text-[var(--text-muted)]" dir="ltr">
        {t('app.start.version', { version })}
      </p>
    </div>
  );
}

export function StartRail({ version, onNew, onOpen, onProjects, onSettings }: StartRailProps) {
  return (
    <aside className="flex min-h-0 flex-col border-e border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
      <StartBrand />
      <StartNav onNew={onNew} onOpen={onOpen} onProjects={onProjects} onSettings={onSettings} />
      <StartRailFooter version={version} />
    </aside>
  );
}
