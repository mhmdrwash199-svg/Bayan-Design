import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const CLEAR_ONCE = (): void => {
  const key = 'bayan-e2e-cleared';
  if (!sessionStorage.getItem(key)) {
    localStorage.clear();
    sessionStorage.setItem(key, '1');
  }
};

/**
 * Close the Arabic-first start screen and enter an empty project.
 * Kept separate so persistence tests can reload the page and pass through the
 * start screen again without wiping the storage they are verifying.
 */
export async function dismissStartScreen(page: Page): Promise<void> {
  const startDialog = page.getByRole('dialog');
  await expect(startDialog).toBeVisible();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  await expect(startDialog).toBeHidden();
  await expect(page.getByRole('application', { name: 'Bayan Design' })).toBeVisible();
}

/**
 * Enter the editor from the Arabic-first start screen.
 * Storage is cleared once per tab so each test starts isolated, while reloads
 * inside a test keep their localStorage (colour/palette persistence checks).
 */
export async function enterWorkspace(page: Page): Promise<void> {
  await page.addInitScript(CLEAR_ONCE);
  await page.goto('http://localhost:5173');
  await dismissStartScreen(page);
}
