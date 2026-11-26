/**
 * Page export dialog: format, scale and background for full-page output.
 * Raster + PDF go through the mounted Fabric adapter (Arabic shaping intact);
 * SVG is generated from the document model. Saves via native OS dialog.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { FileCode2, FileText, Image as ImageIcon, LoaderCircle } from '@bayan/ui-kit';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import type { ExportFormat } from '../../stores/ui-store';
import { estimateExportSize, exportActivePage } from '../../services/export-service';
import type { ExportBackground } from '../../services/export-service';

const FORMATS: Array<{ value: ExportFormat; labelKey: string; hintKey: string; icon: typeof ImageIcon }> = [
  { value: 'png', labelKey: 'app.export.formats.png', hintKey: 'app.export.hints.png', icon: ImageIcon },
  { value: 'jpeg', labelKey: 'app.export.formats.jpeg', hintKey: 'app.export.hints.jpeg', icon: ImageIcon },
  { value: 'webp', labelKey: 'app.export.formats.webp', hintKey: 'app.export.hints.webp', icon: ImageIcon },
  { value: 'svg', labelKey: 'app.export.formats.svg', hintKey: 'app.export.hints.svg', icon: FileCode2 },
  { value: 'pdf', labelKey: 'app.export.formats.pdf', hintKey: 'app.export.hints.pdf', icon: FileText },
];

const SCALES = [1, 2, 3, 4] as const;

function FormatGrid({ value, onChange }: { value: ExportFormat; onChange: (format: ExportFormat) => void }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {FORMATS.map((format) => {
        const Icon = format.icon;
        const selected = format.value === value;
        return (
          <button
            key={format.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(format.value)}
            className={`flex flex-col items-center gap-1.5 rounded-[var(--radius-panel)] border px-2 py-3 text-xs transition-colors ${
              selected
                ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
            }`}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden />
            <span className="font-medium">{t(format.labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}

function ScalePicker({ value, onChange }: { value: number; onChange: (scale: number) => void }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-1.5 text-xs text-[var(--text-secondary)]">{t('app.export.scale')}</p>
      <div className="flex gap-2">
        {SCALES.map((scale) => (
          <button
            key={scale}
            type="button"
            aria-pressed={value === scale}
            onClick={() => onChange(scale)}
            className={`flex-1 rounded-[var(--radius-input)] border px-2 py-1.5 text-xs ${
              value === scale
                ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                : 'border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
            }`}
          >
            {scale}×
          </button>
        ))}
      </div>
    </div>
  );
}

function BackgroundPicker({ value, onChange }: { value: ExportBackground; onChange: (bg: ExportBackground) => void }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-1.5 text-xs text-[var(--text-secondary)]">{t('app.export.background')}</p>
      <div className="flex gap-2">
        {(['transparent', 'white'] as const).map((background) => (
          <button
            key={background}
            type="button"
            aria-pressed={value === background}
            onClick={() => onChange(background)}
            className={`flex-1 rounded-[var(--radius-input)] border px-2 py-1.5 text-xs ${
              value === background
                ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                : 'border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
            }`}
          >
            {t(`app.export.backgrounds.${background}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

interface ExportFieldsProps {
  format: ExportFormat;
  scale: number;
  background: ExportBackground;
  size: { width: number; height: number };
  onFormat: (format: ExportFormat) => void;
  onScale: (scale: number) => void;
  onBackground: (background: ExportBackground) => void;
}

function ExportFields({ format, scale, background, size, onFormat, onScale, onBackground }: ExportFieldsProps) {
  const { t } = useTranslation();
  const hint = FORMATS.find((item) => item.value === format)?.hintKey ?? 'app.export.hints.png';
  const fixed = format === 'svg' || format === 'pdf';
  return (
    <div className="mt-4 flex flex-col gap-4">
      <FormatGrid value={format} onChange={onFormat} />
      <p className="rounded-[var(--radius-input)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">{t(hint)}</p>
      {fixed ? null : <ScalePicker value={scale} onChange={onScale} />}
      {fixed ? null : <BackgroundPicker value={background} onChange={onBackground} />}
      <p className="text-[11px] text-[var(--text-muted)]">{t('app.export.estimated', { width: size.width, height: size.height })}</p>
    </div>
  );
}

function ExportActions({ busy, onRun }: { busy: boolean; onRun: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="mt-4 flex justify-end gap-2">
      <DialogPrimitive.Close asChild>
        <button type="button" className="rounded-[var(--radius-input)] border border-[var(--border-default)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]">
          {t('app.settings.close')}
        </button>
      </DialogPrimitive.Close>
      <button
        type="button"
        onClick={onRun}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-[var(--radius-input)] bg-[var(--accent-primary)] px-4 py-1.5 text-sm font-medium text-[var(--bg-surface)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        {busy ? <LoaderCircle size={15} strokeWidth={1.75} className="animate-spin" aria-hidden /> : null}
        {busy ? t('app.export.working') : t('app.export.action')}
      </button>
    </div>
  );
}

function ExportForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const format = useUiStore((s) => s.exportFormat);
  const openFormat = useUiStore((s) => s.openExportDialog);
  const pushToast = useUiStore((s) => s.pushToast);
  const [scale, setScale] = useState(2);
  const [background, setBackground] = useState<ExportBackground>('transparent');
  const [busy, setBusy] = useState(false);
  const size = useMemo(() => estimateExportSize(scale), [scale]);

  const run = async (): Promise<void> => {
    setBusy(true);
    const outcome = await exportActivePage({ format, scale, background: format === 'pdf' ? 'white' : background });
    setBusy(false);
    if (outcome.status === 'saved') {
      pushToast({ kind: 'success', message: t('app.export.savedToast') });
      onClose();
    } else if (outcome.status === 'failed') {
      pushToast({ kind: 'error', message: outcome.message ?? t('app.export.failedToast') });
    }
  };

  return (
    <>
      <ExportFields format={format} scale={scale} background={background} size={size} onFormat={openFormat} onScale={setScale} onBackground={setBackground} />
      <ExportActions busy={busy} onRun={() => void run()} />
    </>
  );
}

export function ExportDialog() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.exportDialogOpen);
  const setOpen = useUiStore((s) => s.setExportDialogOpen);
  const projectName = useDocStore((s) => s.bundle.project.name);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-dialogs)] bg-black/40" />
        <DialogPrimitive.Content className="fixed inset-x-0 top-[10%] z-[var(--z-dialogs)] mx-auto w-[min(520px,calc(100vw-32px))] rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-panel)]">
          <DialogPrimitive.Title className="text-md font-semibold text-[var(--text-primary)]">{t('app.export.title')}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('app.export.subtitle', { name: projectName })}
          </DialogPrimitive.Description>
          {open ? <ExportForm onClose={() => setOpen(false)} /> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
