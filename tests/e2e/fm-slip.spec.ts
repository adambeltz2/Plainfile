import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault, readFileOrEmpty } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
});

const SLIPPED = '---\ntitle: Weekly PMO\ntype: meeting\ndate: 2026-11-30\npeople: []\nseries:HJ-SI-PMO-Weekly\ntags: [meeting]\n---\n\nBody\n';

test('a missing space after a colon is read as meant, shown in Properties, and fixed with one click', async ({ page }) => {
  const dir = await openVault(page, { 'm.md': SLIPPED });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Weekly PMO$/)).first().click();
  await expect(page.locator('#prop-series')).toHaveValue('HJ-SI-PMO-Weekly');
  const notice = page.locator('#note-side .notice.err');
  await expect(notice).toContainText('needs a space after the colon');
  await expect(notice).toContainText('series: HJ-SI-PMO-Weekly');
  await page.getByRole('button', { name: 'Add the missing space' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.locator('#prop-series')).toHaveValue('HJ-SI-PMO-Weekly');
  await expect.poll(() => readFileOrEmpty(page, dir, 'm.md')).toBe(SLIPPED.replace('series:HJ', 'series: HJ'));
});

test('series: offers the recurring meetings already named, even with spaces in them', async ({ page }) => {
  await openVault(page, {
    'a.md': '---\ntitle: First\ntype: meeting\nseries: Leadership sync\n---\nx\n',
    'b.md': '---\ntitle: Second\ntype: meeting\nseries: HJ weekly\n---\nx\n',
    'c.md': '---\ntitle: Third\ntype: meeting\nseries: \n---\nx\n',
  });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Third$/)).first().click();
  await page.locator('.cm-fmfold').click();
  await page.locator('.cm-content').getByText('series:').click();
  await page.keyboard.press('End');
  await page.keyboard.type('Lead');
  const tip = page.locator('.cm-tooltip-autocomplete');
  await expect(tip).toContainText('Leadership sync');
  await expect(tip).not.toContainText('HJ weekly');
  await page.waitForTimeout(400); // the list settles after the autosave adds what was typed
  await page.keyboard.press('ArrowDown');
  await expect(tip.locator('[aria-selected=true]')).toContainText('Leadership sync');
  await page.keyboard.press('Enter');
  await expect(page.locator('.cm-content')).toContainText('series: Leadership sync');
});
