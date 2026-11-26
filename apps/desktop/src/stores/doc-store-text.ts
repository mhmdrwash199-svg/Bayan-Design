/**
 * Inline text editing command: commits the canvas text overlay as one undoable
 * entry and keeps the text box height in sync with its line count.
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import type { HistoryEngine } from '@bayan/history-engine';
import { addEntities, removeEntities, updateEntity } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition } from './doc-store-actions';
import type { ActiveDrawDefaults, TextDefaults, TextDefaultsOverrides } from './doc-draw-defaults';

/** Typography preset for every text-family tool (heading/caption/code included). */
export interface TextPreset {
  variant: 'text' | 'sticky-note' | 'callout' | 'label';
  name: string;
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
}

const BASE_TEXT: TextPreset = {
  variant: 'text',
  name: 'Text',
  content: 'Text',
  fontFamily: 'Inter, sans-serif',
  fontSize: 20,
  fontWeight: 400,
};

export const TEXT_PRESETS: Record<string, TextPreset> = {
  text: BASE_TEXT,
  heading: { variant: 'text', name: 'Heading', content: 'Heading', fontFamily: 'Inter, sans-serif', fontSize: 36, fontWeight: 700 },
  caption: { variant: 'text', name: 'Caption', content: 'Caption', fontFamily: 'Inter, sans-serif', fontSize: 14, fontWeight: 400 },
  code: { variant: 'text', name: 'Code', content: 'const x = 1;', fontFamily: 'JetBrains Mono, monospace', fontSize: 16, fontWeight: 400 },
  stickyNote: { variant: 'sticky-note', name: 'Sticky Note', content: 'Note', fontFamily: 'Inter, sans-serif', fontSize: 20, fontWeight: 400 },
  callout: { variant: 'callout', name: 'Callout', content: 'Text', fontFamily: 'Inter, sans-serif', fontSize: 20, fontWeight: 400 },
  comment: { variant: 'sticky-note', name: 'Sticky Note', content: 'Comment', fontFamily: 'Inter, sans-serif', fontSize: 20, fontWeight: 400 },
  label: { variant: 'label', name: 'Label', content: 'Text', fontFamily: 'Inter, sans-serif', fontSize: 20, fontWeight: 400 },
};

/** Resolve a text tool's live typography: user overrides on top of its preset. */
export function textDefaultsFor(tool: string, overrides: TextDefaultsOverrides): TextDefaults {
  const preset = TEXT_PRESETS[tool] ?? BASE_TEXT;
  const override = overrides[tool];
  return {
    fontFamily: override?.fontFamily ?? preset.fontFamily,
    fontSize: override?.fontSize ?? preset.fontSize,
    fontWeight: override?.fontWeight ?? preset.fontWeight,
    textAlign: override?.textAlign ?? 'start',
  };
}

/** Immutable draw-default update for one text tool's typography. */
export function withTextDefaults(defaults: ActiveDrawDefaults, tool: string, patch: Partial<TextDefaults>): ActiveDrawDefaults {
  return {
    ...defaults,
    textDefaults: {
      ...defaults.textDefaults,
      [tool]: { ...defaults.textDefaults[tool], ...patch },
    },
  };
}

export interface TextStylePatch {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  textAlign?: 'start' | 'center' | 'end' | 'justify';
  lineHeight?: number;
}

/** Typography changes for every selected text entity (single undo entry). */
export function actionUpdateTextStyle(api: StoreApi, engine: HistoryEngine, patch: TextStylePatch): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const prev = engine.document;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity || entity.type !== 'text') continue;
    const after = {
      fontFamily: patch.fontFamily ?? entity.fontFamily,
      fontSize: patch.fontSize ?? entity.fontSize,
      fontWeight: patch.fontWeight ?? entity.fontWeight,
      textAlign: patch.textAlign ?? entity.textAlign,
      lineHeight: patch.lineHeight ?? entity.lineHeight,
    };
    // Keep the box snug around the glyphs so the selection frame follows a
    // larger font instead of clipping it.
    const lines = Math.max(1, entity.content.split('\n').length);
    const height = Math.max(after.fontSize, lines * after.fontSize) * after.lineHeight + 6;
    const transform = { ...entity.transform, height };
    engine.execute({
      id: `cmd-typo-${createId()}` as EntityId,
      label: 'Change typography',
      timestamp: Date.now(),
      apply: (doc) => updateEntity(doc, activePageId, id, { ...after, transform }),
      revert: (doc) =>
        updateEntity(doc, activePageId, id, {
          fontFamily: entity.fontFamily,
          fontSize: entity.fontSize,
          fontWeight: entity.fontWeight,
          textAlign: entity.textAlign,
          lineHeight: entity.lineHeight,
          transform: entity.transform,
        }),
    });
  }
  commitTransition(api, engine, prev, activePageId);
}

export function actionUpdateTextContent(
  api: StoreApi,
  engine: HistoryEngine,
  id: EntityId,
  content: string,
): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity || entity.type !== 'text') return;
  const prev = engine.document;
  if (content.trim() === '') {
    engine.execute({
      id: `cmd-text-${createId()}` as EntityId,
      label: 'Delete empty text',
      timestamp: Date.now(),
      apply: (doc) => removeEntities(doc, activePageId, [id]),
      revert: (doc) => addEntities(doc, activePageId, [entity]),
    });
    commitTransition(api, engine, prev, activePageId);
    api.set({ selectedIds: [] });
    return;
  }
  const lines = content.split('\n').length;
  const height = Math.max(entity.fontSize * entity.lineHeight, lines * entity.fontSize * entity.lineHeight) + 6;
  const transform = { ...entity.transform, height };
  engine.execute({
    id: `cmd-text-${createId()}` as EntityId,
    label: 'Edit text',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, activePageId, id, { content, transform }),
    revert: (doc) => updateEntity(doc, activePageId, id, { content: entity.content, transform: entity.transform }),
  });
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: [id] });
}
