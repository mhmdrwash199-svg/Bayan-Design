import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { dismissStartScreen, enterWorkspace } from './workspace';

/**
 * Round-4 regressions (agent.md §14):
 * - each drawing tool leaves a distinct, styled mark (point-to-point pen),
 * - the live stroke preview uses the exact committed width,
 * - the colour panel has only Background/Stroke, starts empty and persists
 *   user-added colours,
 * - pages are independent canvases inside one project.
 */
const APP = { name: 'Bayan Design' };

interface DebugEntity {
  type: string;
  tool?: string;
  points?: Array<{ x: number; y: number }>;
  smoothing?: number;
  style?: { stroke?: { width?: number; color?: string }; opacity?: number };
}

interface DebugPage {
  id: string;
  name: string;
  count: number;
  active: boolean;
}

interface DebugApi {
  entityCount: () => number;
  entities: () => DebugEntity[];
  pages: () => DebugPage[];
  camera: () => { zoom: number };
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function requireBox(box: Box | null, label: string): Box {
  if (!box) throw new Error(`${label} has no bounding box`);
  return box;
}

function strokeWidth(entity: DebugEntity | undefined): number | undefined {
  return entity?.style?.stroke?.width;
}

function strokeOpacity(entity: DebugEntity | undefined): number | undefined {
  return entity?.style?.opacity;
}

function vertexCount(entity: DebugEntity | undefined): number {
  return entity?.points?.length ?? 0;
}

async function entityCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugApi }).__bayanDebug;
    return dbg ? dbg.entityCount() : -1;
  });
}

async function entities(page: Page): Promise<DebugEntity[]> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugApi }).__bayanDebug;
    return dbg ? dbg.entities() : [];
  });
}

async function pages(page: Page): Promise<DebugPage[]> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugApi }).__bayanDebug;
    return dbg ? dbg.pages() : [];
  });
}

async function cameraZoom(page: Page): Promise<number> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugApi }).__bayanDebug;
    return dbg ? dbg.camera().zoom : -1;
  });
}

async function canvasBox(page: Page): Promise<Box> {
  return requireBox(await page.getByRole('application', APP).boundingBox(), 'canvas');
}

async function dragStroke(page: Page, from: [number, number], to: [number, number]): Promise<void> {
  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 8 });
  await page.mouse.up();
}

async function dragRect(page: Page): Promise<void> {
  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.7, { steps: 6 });
  await page.mouse.up();
}

/** Pick any tool through the always-available overflow menu. */
async function pickTool(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: 'More tools', exact: true }).click();
  await page
    .locator('[data-overflow-menu]')
    .getByRole('button', { name: label, exact: true })
    .click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-overflow-menu]')).toBeHidden();
}

async function openColors(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Colors', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Colors' })).toBeVisible();
}

/** Drive the native colour input without touching the OS picker dialog. */
async function chooseColor(page: Page, hex: string): Promise<void> {
  const input = page.locator('[data-color-palette] input[type="color"]').first();
  await input.evaluate((el, value) => {
    const field = el as HTMLInputElement;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- native setter must run with the input as `this`
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) Reflect.apply(setter, field, [value]);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }, hex);
}

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await expect(page.getByRole('application', APP)).toBeVisible();
  await expect.poll(async () => entityCount(page)).toBe(0);
});

test('pen connects clicked points and its preview matches the committed width', async ({
  page,
}) => {
  await pickTool(page, 'Pen (click points) (P)');
  const box = await canvasBox(page);
  const first = { x: box.x + box.width * 0.35, y: box.y + box.height * 0.35 };
  const second = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
  const third = { x: box.x + box.width * 0.65, y: box.y + box.height * 0.4 };
  await page.mouse.click(first.x, first.y);
  await page.mouse.click(second.x, second.y);
  await page.mouse.move(third.x, third.y);

  const preview = page.locator('[data-stroke-preview="pen"]');
  await expect(preview).toBeVisible();
  const previewWidth = Number(await preview.getAttribute('data-preview-width'));
  expect(previewWidth).toBeGreaterThan(0);

  await page.mouse.click(third.x, third.y);
  await page.keyboard.press('Enter');
  await expect.poll(async () => entityCount(page)).toBe(1);

  const [path] = await entities(page);
  expect(path?.type).toBe('path');
  expect(path?.tool).toBe('pen');
  expect(vertexCount(path)).toBe(3);
  expect(previewWidth).toBeCloseTo((strokeWidth(path) ?? 0) * (await cameraZoom(page)), 2);
});

test('laser pointer leaves a fading trail and nothing in the document', async ({ page }) => {
  await pickTool(page, 'Laser Pointer (no marks) (X)');
  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.45, { steps: 10 });

  const laser = page.locator('[data-laser-preview]');
  await expect(laser).toBeVisible();
  await expect(laser).toHaveAttribute('data-laser-fading', 'false');

  await page.mouse.up();
  await expect(laser).toHaveAttribute('data-laser-fading', 'true');
  await expect(laser).toHaveCount(0, { timeout: 2500 });
  expect(await entityCount(page)).toBe(0);
});

test('each drawing tool commits a visibly distinct mark', async ({ page }) => {
  await pickTool(page, 'Pencil (N)');
  await dragStroke(page, [0.25, 0.3], [0.35, 0.34]);
  await pickTool(page, 'Smooth ink');
  await dragStroke(page, [0.25, 0.42], [0.35, 0.46]);
  await pickTool(page, 'Brush (B)');
  await dragStroke(page, [0.25, 0.54], [0.35, 0.58]);
  await pickTool(page, 'Highlighter');
  await dragStroke(page, [0.25, 0.66], [0.35, 0.7]);
  await pickTool(page, 'Pen (click points) (P)');
  const box = await canvasBox(page);
  await page.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.3);
  await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.4);
  await page.keyboard.press('Enter');
  await expect.poll(async () => entityCount(page)).toBe(5);

  const byTool = new Map((await entities(page)).map((entity) => [entity.tool, entity]));
  expect(strokeWidth(byTool.get('pencil'))).toBeCloseTo(1.4, 1);
  expect(strokeWidth(byTool.get('freehand'))).toBeCloseTo(2.2, 1);
  expect(strokeWidth(byTool.get('brush'))).toBeCloseTo(4.8, 1);
  expect(strokeWidth(byTool.get('highlighter'))).toBeCloseTo(6.4, 1);
  expect(strokeOpacity(byTool.get('highlighter'))).toBeCloseTo(0.35, 2);
  expect(strokeWidth(byTool.get('pen'))).toBeCloseTo(2, 1);
  expect(byTool.get('pen')?.smoothing).toBe(0);
});

test('colour panel starts empty and keeps user-added colours', async ({ page }) => {
  await openColors(page);
  const panel = page.getByRole('dialog', { name: 'Colors' });
  await expect(panel.getByText('Background', { exact: true })).toBeVisible();
  await expect(panel.getByText('Stroke', { exact: true })).toBeVisible();
  await expect(page.locator('[data-color-palette]')).toHaveCount(2);

  const savedSwatches = page.locator('[data-color-palette] button[aria-label^="#"]');
  await expect(savedSwatches).toHaveCount(0);
  const addTiles = page.locator('[data-color-palette] label');
  await expect(addTiles).toHaveCount(2);

  const tile = requireBox(await addTiles.first().boundingBox(), 'add-colour tile');
  const panelBox = requireBox(await panel.boundingBox(), 'colours panel');
  expect(tile.width).toBeGreaterThan(34);
  expect(panelBox.width).toBeGreaterThanOrEqual(315);

  await chooseColor(page, '#d14343');
  await expect(page.locator('[data-color-palette] button[aria-label="#d14343"]')).toHaveCount(2);

  await page.reload();
  await dismissStartScreen(page);
  await openColors(page);
  await expect(page.locator('[data-color-palette] button[aria-label="#d14343"]')).toHaveCount(2);
});

test('pages are independent canvases inside one project', async ({ page }) => {
  const pill = page.locator('[data-pages-pill]');
  await expect(pill).toContainText('Page 1');
  await expect(pill).toContainText('1/1');

  await pill.getByRole('button', { name: 'Add page', exact: true }).click();
  await expect.poll(async () => (await pages(page)).length).toBe(2);
  await expect(pill).toContainText('2/2');
  await expect.poll(async () => entityCount(page)).toBe(0);

  await page.getByRole('button', { name: 'Rectangle (R)', exact: true }).click();
  await dragRect(page);
  await expect.poll(async () => entityCount(page)).toBe(1);
  let list = await pages(page);
  expect(list.map((entry) => entry.count)).toEqual([0, 1]);
  expect(list[1]?.active).toBe(true);

  await pill.getByRole('button', { name: 'Previous page', exact: true }).click();
  await expect.poll(async () => entityCount(page)).toBe(0);
  list = await pages(page);
  expect(list[0]?.active).toBe(true);

  await pill.getByRole('button', { name: 'Next page', exact: true }).click();
  await expect.poll(async () => entityCount(page)).toBe(1);

  await pill.getByRole('button', { name: /Page 2 — Open pages panel/ }).click();
  const pagesRegion = page.getByRole('region', { name: 'Pages' });
  await expect(pagesRegion).toBeVisible();
  await pagesRegion.getByRole('button', { name: 'Rename page', exact: true }).nth(1).click();
  const nameField = pagesRegion.getByRole('textbox', { name: 'Rename page' });
  await nameField.fill('Q3 lecture');
  await nameField.press('Enter');
  await expect(pill).toContainText('Q3 lecture');
});
