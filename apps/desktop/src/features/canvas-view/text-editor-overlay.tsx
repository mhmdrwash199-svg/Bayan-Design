/**
 * Inline canvas text editing (ADR-010): a positioned textarea exactly over the
 * text entity. Double-click a text object (or create one with a text tool) to
 * edit in place; Escape cancels, blur / Ctrl+Enter commits one undo entry.
 */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react';
import { worldToScreen } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import type { Camera, EntityId, WorldPoint } from '@bayan/shared-types';
import type { TextEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';

type TextAlignCss = CSSProperties['textAlign'];

function resolveAlign(entity: TextEntity): TextAlignCss {
  if (entity.textAlign === 'center' || entity.textAlign === 'justify') return entity.textAlign;
  const rtl = entity.direction === 'rtl';
  if (entity.textAlign === 'end') return rtl ? 'left' : 'right';
  return rtl ? 'right' : 'left';
}

function editorStyle(entity: TextEntity, camera: Camera, viewport: Viewport, draft: string): CSSProperties {
  const topLeft = worldToScreen({ x: entity.transform.x, y: entity.transform.y } as WorldPoint, camera, viewport);
  const zoom = camera.zoom;
  const lineBox = entity.fontSize * entity.lineHeight * zoom;
  const lines = Math.max(1, draft.split('\n').length);
  return {
    left: topLeft.x,
    top: topLeft.y,
    width: Math.max(60, entity.transform.width * zoom),
    height: Math.max(lineBox, lines * lineBox) + 8,
    fontFamily: entity.fontFamily,
    fontSize: entity.fontSize * zoom,
    fontWeight: entity.fontWeight,
    lineHeight: entity.lineHeight,
    textAlign: resolveAlign(entity),
    direction: entity.direction === 'auto' ? 'inherit' : entity.direction,
    color: entity.style.fill?.kind === 'solid' ? entity.style.fill.color : 'var(--text-primary)',
  };
}

function editorKeyHandler(finish: (save: boolean) => void) {
  return (e: ReactKeyboardEvent<HTMLTextAreaElement>): void => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      finish(false);
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      finish(true);
    }
  };
}

export function TextEditorOverlay({ camera, viewport }: { camera: Camera; viewport: Viewport }) {
  const editingTextId = useUiStore((s) => s.editingTextId);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const active = editingTextId ? page?.entities[editingTextId] : undefined;
  if (!active || active.type !== 'text' || !editingTextId) return null;
  return <TextAreaEditor entity={active} editingTextId={editingTextId} camera={camera} viewport={viewport} />;
}

function TextAreaEditor({
  entity,
  editingTextId,
  camera,
  viewport,
}: {
  entity: TextEntity;
  editingTextId: EntityId;
  camera: Camera;
  viewport: Viewport;
}) {
  const setEditingTextId = useUiStore((s) => s.setEditingTextId);
  const updateTextContent = useDocStore((s) => s.updateTextContent);
  const [draft, setDraft] = useState(entity.content);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const finish = (save: boolean): void => {
    if (save && draft !== entity.content) updateTextContent(editingTextId, draft);
    setEditingTextId(null);
  };

  return (
    <textarea
      ref={textareaRef}
      data-text-editor
      aria-label={`Edit ${entity.name}`}
      value={draft}
      onChange={(e) => { setDraft(e.target.value); }}
      onBlur={() => { finish(true); }}
      onKeyDown={editorKeyHandler(finish)}
      onPointerDown={(e) => { e.stopPropagation(); }}
      onDoubleClick={(e) => { e.stopPropagation(); }}
      spellCheck={false}
      className="absolute z-[var(--z-canvas-overlays)] resize-none overflow-hidden rounded-[var(--radius-input)] border border-[var(--accent-primary)] bg-[var(--bg-app)] px-0 py-0 outline-none"
      style={editorStyle(entity, camera, viewport, draft)}
    />
  );
}
