import { expect, test } from '@playwright/test';
import { openVault } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
});

test('a click beside a form does not close it or lose what was typed; Close does, and so does a click beside the New menu', async ({ page }) => {
  await openVault(page, { 'a.md': '# A\n' });
  await page.getByRole('button', { name: '+ New' }).click();
  // The menu has nothing typed in it, so a click beside it closes it.
  await page.locator('.modal-back').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.modal')).toHaveCount(0);
  await page.getByRole('button', { name: '+ New' }).click();
  await page.locator('.menu-item[data-tpl="Meeting"]').click();
  await page.locator('#tpl-title').fill('Leadership sync');
  await page.locator('.modal-back').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.modal')).toBeVisible();
  await expect(page.locator('#tpl-title')).toHaveValue('Leadership sync');
  await page.locator('.modal').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.modal')).toHaveCount(0);
});

test('the New task form keeps what was typed when a click lands beside it', async ({ page }) => {
  await openVault(page, { 'a.md': '# A\n' });
  await page.getByRole('button', { name: '+ New' }).click();
  await page.locator('[data-new-task]').click();
  await page.locator('#new-task-text').fill('Call Dana about the quote');
  await page.locator('.modal-back').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('#new-task-text')).toHaveValue('Call Dana about the quote');
});
