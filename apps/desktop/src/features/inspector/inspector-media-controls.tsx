/**
 * Media panel (image, PDF page, table, frame, group): these objects take their
 * look from the source asset, so only opacity, order and actions apply.
 */
import { useTranslation } from 'react-i18next';
import { useDocStore } from '../../stores/doc-store';
import { PropSection } from './inspector-swatches';
import { SelectionFooterControls } from './inspector-footer';

export function MediaInspectorPanel({ opacity }: { opacity: number }) {
  const { t } = useTranslation();
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  return (
    <div className="flex flex-col gap-3">
      <PropSection label={`${t('app.inspector.opacity')} (${opacity}%)`}>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={opacity}
          aria-label={t('app.inspector.opacity')}
          onChange={(e) => updateSelectedStyle({ opacity: Number(e.target.value) / 100 })}
          className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
        />
      </PropSection>
      <SelectionFooterControls />
    </div>
  );
}
