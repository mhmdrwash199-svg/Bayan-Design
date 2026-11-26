import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import { enterWorkspace } from './workspace';

/**
 * End-to-end export verification (plain browser mode): draw one rectangle and
 * export the active page in every supported format. Magic bytes prove the
 * libraries produced real files, not empty downloads.
 */
interface ExportCase {
  label: string;
  extension: string;
  verify: (bytes: Buffer) => boolean;
}

const CASES: ExportCase[] = [
  {
    label: 'PNG',
    extension: '.png',
    verify: (bytes) =>
      bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    label: 'JPG',
    extension: '.jpg',
    verify: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    label: 'WebP',
    extension: '.webp',
    verify: (bytes) =>
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  { label: 'SVG', extension: '.svg', verify: (bytes) => bytes.toString('utf8').includes('<svg') },
  {
    label: 'PDF',
    extension: '.pdf',
    verify: (bytes) => bytes.subarray(0, 5).toString('ascii') === '%PDF-',
  },
];

async function drawRectangle(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Rectangle (R)', exact: true }).click();
  const canvas = page.getByRole('application', { name: 'Bayan Design' });
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 140, box.y + box.height / 2 + 90, { steps: 6 });
  await page.mouse.up();
}

async function downloadFor(page: Page, format: string): Promise<Download> {
  await page.keyboard.press('Control+e');
  const dialog = page.getByRole('dialog', { name: 'Export page' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: format, exact: true }).click();
  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Export & save', exact: true }).click();
  return downloadPromise;
}

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await drawRectangle(page);
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const dbg = (window as unknown as { __bayanDebug?: { entityCount: () => number } })
          .__bayanDebug;
        return dbg ? dbg.entityCount() : -1;
      }),
    )
    .toBe(1);
});

for (const testCase of CASES) {
  test(`exports the page as ${testCase.label}`, async ({ page }) => {
    const download = await downloadFor(page, testCase.label);
    expect(download.suggestedFilename().toLowerCase()).toContain(testCase.extension);
    const path = await download.path();
    if (!path) throw new Error('download path missing');
    const bytes = readFileSync(path);
    expect(bytes.length).toBeGreaterThan(100);
    expect(testCase.verify(bytes)).toBe(true);
  });
}
