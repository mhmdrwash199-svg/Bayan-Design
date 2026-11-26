/** Arrange + layers + actions footer shared by every inspector variant. */
import { useTranslation } from 'react-i18next';
import {
  ArrowDownToLine,
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Group,
  Trash2,
  ArrowLeftToLine,
  ArrowRightToLine,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
} from '@bayan/ui-kit';
import { useDocStore } from '../../stores/doc-store';
import { PropSection, OptionButton } from './inspector-swatches';

function AlignControls() {
  const { t } = useTranslation();
  const alignSelected = useDocStore((s) => s.alignSelected);
  const distributeSelected = useDocStore((s) => s.distributeSelected);
  const count = useDocStore((s) => s.selectedIds.length);
  if (count < 2) return null;
  return (
    <PropSection label={t('app.arrange.label')}>
      <div className="flex flex-wrap gap-1">
        <OptionButton label={t('app.arrange.alignLeft')} active={false} onClick={() => alignSelected('left')}>
          <ArrowLeftToLine size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.alignCenterX')} active={false} onClick={() => alignSelected('centerX')}>
          <AlignHorizontalJustifyCenter size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.alignRight')} active={false} onClick={() => alignSelected('right')}>
          <ArrowRightToLine size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.alignTop')} active={false} onClick={() => alignSelected('top')}>
          <ArrowUpToLine size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.alignCenterY')} active={false} onClick={() => alignSelected('centerY')}>
          <AlignVerticalJustifyCenter size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.alignBottom')} active={false} onClick={() => alignSelected('bottom')}>
          <ArrowDownToLine size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.distributeH')} active={false} onClick={() => distributeSelected('horizontal')}>
          <AlignHorizontalSpaceAround size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.arrange.distributeV')} active={false} onClick={() => distributeSelected('vertical')}>
          <AlignVerticalSpaceAround size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
      </div>
    </PropSection>
  );
}

export function SelectionFooterControls({ showGroup = true }: { showGroup?: boolean }) {
  const { t } = useTranslation();
  const reorderSelected = useDocStore((s) => s.reorderSelected);
  const duplicateSelected = useDocStore((s) => s.duplicateSelected);
  const groupSelected = useDocStore((s) => s.groupSelected);
  const deleteSelected = useDocStore((s) => s.deleteSelected);
  const count = useDocStore((s) => s.selectedIds.length);
  // Pre-draw the card edits defaults only; layer/action buttons would be dead.
  if (count === 0) return null;
  return (
    <>
      <AlignControls />
      <PropSection label={t('app.inspector.layers')}>
        <div className="flex gap-1">
          <OptionButton label={t('app.inspector.sendBack')} active={false} onClick={() => reorderSelected('back')}>
            <ArrowDownToLine size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.sendBackward')} active={false} onClick={() => reorderSelected('backward')}>
            <ArrowDown size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.bringForward')} active={false} onClick={() => reorderSelected('forward')}>
            <ArrowUp size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.bringFront')} active={false} onClick={() => reorderSelected('front')}>
            <ArrowUpToLine size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
      <PropSection label={t('app.inspector.actions')}>
        <div className="flex gap-1.5">
          <OptionButton label={t('app.edit.duplicate')} active={false} onClick={() => duplicateSelected()}>
            <Copy size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          {showGroup && count > 1 ? (
            <OptionButton label={t('app.edit.group')} active={false} onClick={() => groupSelected()}>
              <Group size={14} strokeWidth={1.75} aria-hidden />
            </OptionButton>
          ) : null}
          <OptionButton label={t('app.inspector.delete')} active={false} onClick={() => deleteSelected()}>
            <Trash2 size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
    </>
  );
}
