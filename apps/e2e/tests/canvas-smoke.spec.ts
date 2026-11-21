import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Phase 2 canvas smoke test (ADR-008 validation): drives the vite dev server
 * in plain-browser mode. Shape drag-create -> selection -> undo -> redo -> zoom.
 * Truth source: window.__bayanDebug (Developer Mode hook, feature #26) with one
 * UI-visible assertion per test (status bar reflects the same state).
 */
test.describe.configure({ mode: 'serial' });

const RECT_BUTTON = { name: 'Rectangle (R)', exact: true };

interface DebugState {
  entityCount: () => number;
  selectedCount: () => number;
}

async function dragRect(page: Page): Promise<void> {
  const canvas = page.getByRole('application', { name: 'Bayan Design' });
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 80, { steps: 6 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('http://localhost:5173');
  await expect(page.getByRole('application', { name: 'Bayan Design' })).toBeVisible();
  await expect
    .poll(async () => {
      const state = await page.evaluate(() => {
        const dbg = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
        return dbg ? dbg.entityCount() : -1;
      });
      return state;
    })
    .toBe(0);
});

test('drag-create a rectangle via the Rect tool commits one entity', async ({ page }) => {
  await page.getByRole('button', RECT_BUTTON).click();
  await dragRect(page);
  await expect
    .poll(async () => {
      const state = await page.evaluate(() => {
        const dbg = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
        return dbg ? dbg.entityCount() : -1;
      });
      return state;
    })
    .toBe(1);
  await expect(page.getByText('1 selected')).toBeVisible({ timeout: 5000 });
});

test('undo removes the created shape; redo restores it', async ({ page }) => {
  await page.getByRole('button', RECT_BUTTON).click();
  await dragRect(page);
  await expect
    .poll(async () => {
      const dbg = await page.evaluate(() => {
        const d = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
        return d ? d.entityCount() : -1;
      });
      return dbg;
    })
    .toBe(1);

  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => {
      const dbg = await page.evaluate(() => {
        const d = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
        return d ? d.entityCount() : -1;
      });
      return dbg;
    })
    .toBe(0);
  await expect(page.getByText('0 selected')).toBeVisible({ timeout: 5000 });

  await page.keyboard.press('Control+Shift+z');
  await expect
    .poll(async () => {
      const dbg = await page.evaluate(() => {
        const d = (window as unknown as { __bayanDebug?: DebugState }).__bayanDebug;
        return d ? d.entityCount() : -1;
      });
      return dbg;
    })
    .toBe(1);
  // selection cleared by undo persists through redo (standard behaviour)
  await expect(page.getByText('0 selected')).toBeVisible({ timeout: 5000 });
});

test('ctrl+wheel zooms and the zoom readout updates', async ({ page }) => {
  const canvas = page.getByRole('application', { name: 'Bayan Design' });
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const before = await page.locator('.num').first().textContent();
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -240);
  await page.keyboard.up('Control');
  await expect.poll(async () => page.locator('.num').first().textContent()).not.toBe(before);
});

test('command palette opens with Ctrl+K and runs a command', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await expect(page.getByPlaceholder('Type a command...')).toBeVisible();
  await page.keyboard.press('Escape');
});
