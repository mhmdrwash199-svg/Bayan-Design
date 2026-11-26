import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { enterWorkspace } from './workspace';

/**
 * UI regressions from classroom/projector feedback (agent.md §14):
 * - colour targets and chrome grow with the interface scale,
 * - shape radius is adjustable before the first draw,
 * - the properties card is tool-specific and never clips its subtitle,
 * - Arabic (RTL) chrome keeps the minimap and inspector apart.
 */
const RECT_BUTTON = { name: 'Rectangle (R)', exact: true };

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DebugEntity {
  cornerRadius?: number;
}

interface DebugState {
  entityCount: () => number;
  selectedCount: () => number;
  selected: () => DebugEntity[];
}

function requireBox(box: Box | null, label: string): Box {
  if (!box) throw new Error(`${label} has no bounding box`);
  return box;
}

async function readRootFontSize(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
}

async function readBodyFontSize(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).fontSize);
}

async function entityCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
    return dbg ? dbg.entityCount() : -1;
  });
}

async function selectedCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
    return dbg ? dbg.selectedCount() : -1;
  });
}

async function firstSelectedCornerRadius(page: Page): Promise<number> {
  return page.evaluate(() => {
    const dbg = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
    return dbg?.selected()[0]?.cornerRadius ?? -1;
  });
}

async function dragRect(page: Page): Promise<void> {
  const canvas = page.getByRole('application', { name: 'Bayan Design' });
  const box = requireBox(await canvas.boundingBox(), 'canvas');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 80, { steps: 6 });
  await page.mouse.up();
}

async function openSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem').filter({ hasText: 'Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await expect.poll(async () => entityCount(page)).toBe(0);
});

test('interface scale enlarges colour targets for projector screens', async ({ page }) => {
  await expect.poll(async () => readRootFontSize(page)).toBe('16px');
  expect(await readBodyFontSize(page)).toBe('13px');

  const colorsButton = page.getByRole('button', { name: 'Colors', exact: true });
  await colorsButton.click();
  const colorsPanel = page.getByRole('dialog', { name: 'Colors' });
  await expect(colorsPanel).toBeVisible();
  const addTile = colorsPanel.locator('[data-color-palette] label').first();
  await expect(addTile).toBeVisible();

  const standardAddTile = requireBox(await addTile.boundingBox(), 'standard add-colour tile');
  const standardPanel = requireBox(await colorsPanel.boundingBox(), 'standard colours panel');
  expect(standardAddTile.width).toBeGreaterThan(34);
  expect(standardPanel.width).toBeGreaterThanOrEqual(315);

  await colorsButton.click();
  await expect(colorsPanel).toBeHidden();

  await openSettings(page);
  await page.getByRole('button', { name: 'Presentation', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Settings' })
    .getByRole('button', { name: 'Close', exact: true })
    .click();

  await expect.poll(async () => readRootFontSize(page)).toBe('21.6px');
  expect(await readBodyFontSize(page)).toBe('17.55px');

  await colorsButton.click();
  await expect(colorsPanel).toBeVisible();
  const presentationAddTile = requireBox(
    await addTile.boundingBox(),
    'presentation add-colour tile',
  );
  const presentationPanel = requireBox(
    await colorsPanel.boundingBox(),
    'presentation colours panel',
  );
  expect(presentationAddTile.width).toBeGreaterThan(45);
  expect(presentationAddTile.width).toBeGreaterThan(standardAddTile.width * 1.3);
  expect(presentationPanel.width).toBeGreaterThan(standardPanel.width * 1.3);
});

test('rectangle radius is set before drawing and the text card is tool-specific', async ({
  page,
}) => {
  await page.getByRole('button', RECT_BUTTON).click();
  const inspector = page.locator('aside').first();
  await expect(inspector).toBeVisible();

  const radius32 = page.getByRole('button', { name: 'Corner radius 32', exact: true });
  await expect(radius32).toBeVisible();
  await radius32.click();
  await dragRect(page);
  await expect.poll(async () => entityCount(page)).toBe(1);
  await expect.poll(async () => firstSelectedCornerRadius(page)).toBe(32);

  // Switch to selection and click empty canvas to deselect without creating a shape.
  await page.getByRole('button', { name: 'Select (V)', exact: true }).click();
  const canvas = page.getByRole('application', { name: 'Bayan Design' });
  const canvasBox = requireBox(await canvas.boundingBox(), 'canvas');
  await page.mouse.click(
    canvasBox.x + canvasBox.width * 0.7,
    canvasBox.y + canvasBox.height * 0.75,
  );
  await expect.poll(async () => selectedCount(page)).toBe(0);

  await page.getByRole('button', { name: 'Text (T)', exact: true }).click();
  await expect(inspector.getByRole('heading', { name: 'Text', exact: true })).toBeVisible();
  await expect(inspector.getByRole('spinbutton', { name: 'Font size' })).toHaveValue('20');
  await expect(inspector.getByText('Text color', { exact: true })).toBeVisible();

  const subtitle = inspector.getByText('Next object defaults');
  await expect(subtitle).toBeVisible();
  const clipped = await subtitle.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(clipped).toBe(false);
});

test('Arabic chrome mirrors and keeps the minimap clear of the inspector', async ({ page }) => {
  await page.getByRole('button', RECT_BUTTON).click();
  await dragRect(page);
  await expect.poll(async () => entityCount(page)).toBe(1);

  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem').filter({ hasText: 'العربية' }).click();

  await expect.poll(async () => page.evaluate(() => document.documentElement.dir)).toBe('rtl');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('ar');

  // A late preference reply must not flip the user's choice back to English.
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('ar');

  const inspector = page.locator('aside[aria-label="الخصائص"]');
  await expect(inspector).toBeVisible();
  const minimap = page.getByRole('button', { name: 'الخريطة المصغرة' });
  await expect(minimap).toBeVisible();

  const inspectorBox = requireBox(await inspector.boundingBox(), 'inspector');
  const minimapBox = await minimap.evaluate((el) => {
    const panel = el.parentElement;
    if (!panel) return null;
    const rect = panel.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });

  const minimapPanel = requireBox(minimapBox, 'minimap');
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('viewport is missing');
  expect(minimapPanel.x).toBeLessThan(viewport.width / 2);
  expect(inspectorBox.x).toBeGreaterThan(viewport.width / 2);
  expect(minimapPanel.x + minimapPanel.width).toBeLessThanOrEqual(inspectorBox.x);
});
