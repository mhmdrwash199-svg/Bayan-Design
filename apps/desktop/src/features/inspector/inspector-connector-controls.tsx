/**
 * Arrow (connector) panel: routing kind, arrow heads on each end and the
 * stroke. Arrows have no width/height controls — their shape is defined by
 * the two endpoints dragged on the canvas.
 */
import { useTranslation } from 'react-i18next';
import { ArrowRight, Circle, CornerDownRight, GitBranch, GitFork, Link2, Minus, Spline, Square, Triangle, Waypoints, X } from '@bayan/ui-kit';
import type { LucideIcon } from '@bayan/ui-kit';
import type { ConnectorEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { STROKE_SWATCH_VARS, PropSection, SwatchRow, OptionButton } from './inspector-swatches';
import { SelectionFooterControls } from './inspector-footer';
import { StrokeControls } from './inspector-style-controls';

const ROUTING: { value: ConnectorEntity['connectorKind']; labelKey: string; icon: LucideIcon }[] = [
  { value: 'straight', labelKey: 'app.inspector.lineStraight', icon: ArrowRight },
  { value: 'curved', labelKey: 'app.inspector.lineCurved', icon: Spline },
  { value: 'elbow', labelKey: 'app.inspector.lineElbow', icon: CornerDownRight },
  { value: 'orthogonal', labelKey: 'app.inspector.lineOrthogonal', icon: Waypoints },
  { value: 'flowchart', labelKey: 'app.inspector.lineFlowchart', icon: GitBranch },
  { value: 'branch', labelKey: 'app.inspector.lineBranch', icon: GitFork },
];

const HEADS: { value: ConnectorEntity['endArrow']['kind']; labelKey: string; icon: LucideIcon }[] = [
  { value: 'none', labelKey: 'app.inspector.headNone', icon: Minus },
  { value: 'arrow', labelKey: 'app.inspector.headArrow', icon: ArrowRight },
  { value: 'triangle', labelKey: 'app.inspector.headTriangle', icon: Triangle },
  { value: 'dot', labelKey: 'app.inspector.headDot', icon: Circle },
  { value: 'bar', labelKey: 'app.inspector.headBar', icon: Square },
];

function AttachEndsRow({ onAttach, onDetach, bound }: { onAttach: () => void; onDetach: () => void; bound: boolean }) {
  const { t } = useTranslation();
  return (
    <PropSection label={t('app.inspector.attachLabel')}>
      <div className="flex gap-1.5">
        <OptionButton label={t('app.inspector.attachEnds')} active={false} onClick={onAttach}>
          <span className="flex items-center gap-1 text-[11px]">
            <Link2 size={12} strokeWidth={1.75} aria-hidden />
            {t('app.inspector.attach')}
          </span>
        </OptionButton>
        {bound ? (
          <OptionButton label={t('app.inspector.detachEnds')} active={false} onClick={onDetach}>
            <span className="flex items-center gap-1 text-[11px]">
              <X size={12} strokeWidth={2} aria-hidden />
              {t('app.inspector.detach')}
            </span>
          </OptionButton>
        ) : null}
      </div>
    </PropSection>
  );
}

function OptionPicker<T extends string>({
  title,
  options,
  active,
  onPick,
}: {
  title: string;
  options: { value: T; labelKey: string; icon: LucideIcon }[];
  active: T;
  onPick: (value: T) => void;
}) {
  const { t } = useTranslation();
  return (
    <PropSection label={title}>
      <div className="flex flex-wrap gap-1">
        {options.map(({ value, labelKey, icon: Icon }) => (
          <OptionButton key={value} label={t(labelKey)} active={active === value} onClick={() => onPick(value)}>
            <Icon size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        ))}
      </div>
    </PropSection>
  );
}

/** Arrow routes with corners: sharp (miter) or rounded joins. */
const ROUNDABLE_ROUTES = new Set<ConnectorEntity['connectorKind']>(['elbow', 'orthogonal', 'flowchart', 'branch']);

function CornerJoinRow({ active }: { active: 'miter' | 'round' | 'bevel' }) {
  const { t } = useTranslation();
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  return (
    <PropSection label={t('app.inspector.corners')}>
      <div className="flex gap-1.5">
        <OptionButton label={t('app.inspector.sharp')} active={active !== 'round'} onClick={() => updateSelectedStyle({ lineJoin: 'miter' })}>
          <Square size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.inspector.rounded')} active={active === 'round'} onClick={() => updateSelectedStyle({ lineJoin: 'round' })}>
          <CornerDownRight size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
      </div>
    </PropSection>
  );
}

function ConnectorStrokeSection({
  opacity,
  stroke,
  activeWidth,
  activeStrokeStyle,
}: {
  opacity: number;
  stroke: string | null;
  activeWidth: number;
  activeStrokeStyle: 'solid' | 'dashed' | 'dotted';
}) {
  const { t } = useTranslation();
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  const updateExtendedStyle = useDocStore((s) => s.updateExtendedStyle);
  return (
    <>
      <PropSection label={t('app.inspector.stroke')}>
        <SwatchRow
          label={t('app.inspector.stroke')}
          vars={STROKE_SWATCH_VARS}
          activeColor={stroke}
          onPick={(c) => {
            if (c) updateSelectedStyle({ strokeColor: c });
          }}
        />
      </PropSection>
      <StrokeControls
        activeWidth={activeWidth}
        activeStrokeStyle={activeStrokeStyle}
        onWidth={(w) => updateSelectedStyle({ strokeWidth: w })}
        onStyle={(s) => updateExtendedStyle({ strokeStyle: s })}
      />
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
    </>
  );
}

function ConnectorRouteSection({ entity }: { entity: ConnectorEntity }) {
  const { t } = useTranslation();
  const updateConnector = useDocStore((s) => s.updateConnector);
  return (
    <>
      <OptionPicker
        title={t('app.inspector.routing')}
        options={ROUTING}
        active={entity.connectorKind}
        onPick={(connectorKind) => updateConnector({ connectorKind })}
      />
      <OptionPicker
        title={t('app.inspector.startArrow')}
        options={HEADS}
        active={entity.startArrow.kind}
        onPick={(startArrow) => updateConnector({ startArrow })}
      />
      <OptionPicker
        title={t('app.inspector.endArrow')}
        options={HEADS}
        active={entity.endArrow.kind}
        onPick={(endArrow) => updateConnector({ endArrow })}
      />
    </>
  );
}

export function ConnectorInspectorPanel({
  entity,
  opacity,
  stroke,
  activeWidth,
  activeStrokeStyle,
}: {
  entity: ConnectorEntity;
  opacity: number;
  stroke: string | null;
  activeWidth: number;
  activeStrokeStyle: 'solid' | 'dashed' | 'dotted';
}) {
  const attachConnectorEnds = useDocStore((s) => s.attachConnectorEnds);
  const detachConnectorEnds = useDocStore((s) => s.detachConnectorEnds);
  const bound = entity.startBinding !== null || entity.endBinding !== null;

  return (
    <div className="flex flex-col gap-3">
      <ConnectorRouteSection entity={entity} />
      <AttachEndsRow
        onAttach={() => attachConnectorEnds(entity.id)}
        onDetach={() => detachConnectorEnds(entity.id)}
        bound={bound}
      />
      {ROUNDABLE_ROUTES.has(entity.connectorKind) ? (
        <CornerJoinRow active={entity.style.stroke?.lineJoin ?? 'round'} />
      ) : null}
      <ConnectorStrokeSection
        opacity={opacity}
        stroke={stroke}
        activeWidth={activeWidth}
        activeStrokeStyle={activeStrokeStyle}
      />
      <SelectionFooterControls showGroup={false} />
    </div>
  );
}
