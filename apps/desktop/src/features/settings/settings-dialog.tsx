import { useTranslation } from 'react-i18next';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Maximize2, Monitor, Moon, Presentation, Sun } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import type { UiScale } from '../../stores/ui-store';
import { UpdateSection } from './update-section';

/**
 * Settings dialog (design.md §2.5 Theme Preview): live mini-preview swatch
 * cards for Dark vs Light, language selection. Everything persists via the
 * ui store (SQLite preferences).
 */
export function SettingsDialog() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.settingsOpen);
  const setOpen = useUiStore((s) => s.setSettingsOpen);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-dialogs)] bg-black/40" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[15%] z-[var(--z-dialogs)] max-h-[80vh] w-[min(480px,calc(100vw-32px))] -translate-x-1/2 overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-panel)]">
          <DialogPrimitive.Title className="text-md font-semibold text-[var(--text-primary)]">
            {t('app.settings.title')}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('app.settings.appearance')}
          </DialogPrimitive.Description>
          <ThemePreviewSection />
          <LanguageSection />
          <InterfaceSizeSection />
          <UpdateSection />

          <div className="mt-4 flex justify-end">
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="rounded-[var(--radius-input)] border border-[var(--border-default)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
              >
                {t('app.settings.close')}
              </button>
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ThemePreviewSection() {
  const { t } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  return (
    <div className="mt-4 flex gap-3">
      <ThemePreviewCard
        selected={theme === 'dark'}
        label={t('app.settings.themeDark')}
        icon={Moon}
        bg="var(--preview-dark-bg)"
        accent="var(--preview-dark-accent)"
        onClick={() => setTheme('dark')}
      />
      <ThemePreviewCard
        selected={theme === 'light'}
        label={t('app.settings.themeLight')}
        icon={Sun}
        bg="var(--preview-light-bg)"
        accent="var(--preview-light-accent)"
        onClick={() => setTheme('light')}
      />
    </div>
  );
}

function LanguageSection() {
  const { t } = useTranslation();
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  return (
    <div className="mt-4">
      <p className="mb-1 text-sm text-[var(--text-secondary)]">{t('app.settings.language')}</p>
      <div className="flex gap-2">
        <LanguageOption selected={locale === 'en'} label={t('app.settings.languageEn')} onClick={() => setLocale('en')} />
        <LanguageOption selected={locale === 'ar'} label={t('app.settings.languageAr')} onClick={() => setLocale('ar')} />
      </div>
    </div>
  );
}

const SCALE_OPTIONS: Array<{ value: UiScale; labelKey: string; icon: typeof Monitor }> = [
  { value: 'normal', labelKey: 'interfaceNormal', icon: Monitor },
  { value: 'large', labelKey: 'interfaceLarge', icon: Maximize2 },
  { value: 'presentation', labelKey: 'interfacePresentation', icon: Presentation },
];

/** Interface size for classroom/projector screens — enlarges all chrome at once. */
function InterfaceSizeSection() {
  const { t } = useTranslation();
  const uiScale = useUiStore((s) => s.uiScale);
  const setUiScale = useUiStore((s) => s.setUiScale);
  return (
    <div className="mt-4">
      <p className="mb-1 text-sm text-[var(--text-secondary)]">{t('app.settings.interfaceSize')}</p>
      <div className="flex gap-2">
        {SCALE_OPTIONS.map((option) => {
          const OptionIcon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setUiScale(option.value)}
              aria-pressed={uiScale === option.value}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-input)] border px-2 py-2 text-sm ${
                uiScale === option.value
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
              }`}
            >
              <OptionIcon size={16} strokeWidth={1.75} aria-hidden />
              {t(`app.settings.${option.labelKey}`)}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-[var(--text-muted)]">{t('app.settings.interfaceHint')}</p>
    </div>
  );
}

function ThemePreviewCard({
  selected,
  label,
  icon,
  bg,
  accent,
  onClick,
}: {
  selected: boolean;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  bg: string;
  accent: string;
  onClick: () => void;
}) {
  const I = icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex-1 rounded-[var(--radius-panel)] border p-2 text-start ${
        selected ? 'border-[var(--accent-primary)]' : 'border-[var(--border-default)]'
      }`}
    >
      {/* Mini-preview: token-free swatch values replicate the theme being previewed. */}
      <span className="flex h-12 items-center justify-center rounded-[var(--radius-input)]" style={{ background: bg }}>
        <I size={20} strokeWidth={1.75} />
        <span aria-hidden className="ms-2 h-3 w-6 rounded-full" style={{ background: accent }} />
      </span>
      <span className="mt-1 flex items-center gap-1 text-sm text-[var(--text-primary)]">
        <Monitor size={14} strokeWidth={1.75} aria-hidden /> {label}
      </span>
    </button>
  );
}

function LanguageOption({ selected, label, onClick }: { selected: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-[var(--radius-input)] border px-3 py-1.5 text-sm ${
        selected
          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
          : 'border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
      }`}
    >
      {label}
    </button>
  );
}
