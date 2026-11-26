import { test, expect } from '@playwright/test';
import { enterWorkspace } from './workspace';

/**
 * The Settings update section must explain that updates only run inside the
 * installed desktop app. The real download/install path is exercised manually
 * against a published GitHub release (docs/RELEASING.md).
 */
test('settings explains that updates require the installed desktop app', async ({ page }) => {
  await enterWorkspace(page);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await page.getByRole('menuitem').filter({ hasText: 'Settings' }).click();

  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings).toBeVisible();
  await expect(settings.getByRole('heading', { name: 'Application updates' })).toBeVisible();
  await expect(
    settings.getByText('Updates are available in the installed desktop app only.'),
  ).toBeVisible();
});
