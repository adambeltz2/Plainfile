import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault, readFileOrEmpty } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('indenting a numbered item starts its own list and renumbers the rest; taking it back out numbers it again', async ({ page }) => {
  const dir = await openVault(page, { 'n.md': 'Start\n' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^n$/)).first().click();
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\n1. First\nSecond\nThird'); // Enter carries the list on: 2. and 3.
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toBe('Start\n\n1. First\n2. Second\n3. Third');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Tab');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toBe('Start\n\n1. First\n  1. Second\n2. Third');
  await page.keyboard.press('Shift+Tab');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toBe('Start\n\n1. First\n2. Second\n3. Third');
});

test('the item you have just started typing is renumbered too, with the cursor where it was', async ({ page }) => {
  const dir = await openVault(page, { 'n.md': 'Start\n' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^n$/)).first().click();
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\n1. We need customers\n'); // the next line is an empty "2. "
  await page.keyboard.press('Tab');
  await page.keyboard.type('Orgs in MDM');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toBe('Start\n\n1. We need customers\n  1. Orgs in MDM');
});
