import { test, expect } from '@playwright/test';

/**
 * Launch experience: Arabic-first start screen with a prominent New Project
 * action, language/theme switches, and a working path into the canvas.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear());
  await page.goto('http://localhost:5173');
});

test('opens in Arabic RTL with New Project on the start rail', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'مشروع جديد', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'إنشاء وبدء', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeVisible();
});

test('switches to English LTR and creates a project into the workspace', async ({ page }) => {
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('button', { name: 'New Project', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('application', { name: 'Bayan Design' })).toBeVisible();
});
