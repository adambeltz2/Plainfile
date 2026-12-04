import { expect, test } from '@playwright/test';
import { localDate, nav, openFilterSection, openVault } from './helpers';

const FILES: Record<string, string> = {
  'a.md': [
    '- [ ] Early created:2026-10-30',
    '- [ ] First day created:2026-11-01',
    '- [ ] Middle created:2026-11-10',
    '- [ ] Last day created:2026-11-15',
    '- [ ] After created:2026-11-16',
    '- [ ] Unknown date',
    `- [ ] Fresh created:${localDate(0)}`,
    '',
  ].join('\n'),
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
  await openVault(page, FILES);
  await nav(page, 'Tasks').click();
  await openFilterSection(page, 'Created');
});

test('From and To keep the tasks created between two days, ends included, and show a chip that clears it', async ({ page }) => {
  await expect(page.locator('li.task')).toHaveCount(7);
  await page.locator('#created-from').fill('2026-11-01');
  await expect(page.locator('li.task')).toHaveCount(5); // First day, Middle, Last day, After, Fresh
  await page.locator('#created-to').fill('2026-11-15');
  await expect(page.locator('li.task')).toHaveCount(3);
  for (const t of ['First day', 'Middle', 'Last day']) await expect(page.locator('li.task', { hasText: t })).toBeVisible();
  await expect(page.locator('li.task', { hasText: 'Unknown date' })).toHaveCount(0); // no created date is left out of a range
  await expect(page.locator('.hub-active')).toContainText(/Created: .*1 Nov.*15 Nov/);
  await expect(page.locator('.fsec[data-sec="created"]')).toContainText('3 tasks');
  await page.getByRole('button', { name: 'Remove the created date range' }).click();
  await expect(page.locator('li.task')).toHaveCount(7);
  await expect(page.locator('#created-from')).toHaveValue('');
  await expect(page.locator('#created-to')).toHaveValue('');
});

test('one end alone means since or until, and Clear all removes the range', async ({ page }) => {
  await page.locator('#created-to').fill('2026-11-01');
  await expect(page.locator('li.task')).toHaveCount(2); // Early, First day
  await expect(page.locator('.hub-active')).toContainText('until');
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page.locator('li.task')).toHaveCount(7);
});

test('a quick choice and a range replace each other, and two dates the wrong way round are put right', async ({ page }) => {
  await page.locator('#created-from').fill('2026-11-01');
  await page
    .locator('.fsec[data-sec="created"]')
    .getByRole('button', { name: /^Last 7 days/ })
    .click();
  await expect(page.locator('#created-from')).toHaveValue('');
  await expect(page.locator('.hub-active')).toContainText('Created: Last 7 days');
  await page.locator('#created-to').fill('2026-11-15');
  await expect(page.locator('.hub-active')).not.toContainText('Last 7 days');
  await page.locator('#created-from').fill('2026-12-31'); // after the To date
  await expect(page.locator('#created-from')).toHaveValue('2026-11-15');
  await expect(page.locator('#created-to')).toHaveValue('2026-12-31');
});
