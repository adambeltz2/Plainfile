import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault, readFileOrEmpty } from './helpers';

test('HTML in a note is plain text to the editor: it types as written, offers no tag suggestions, and lists still continue', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
  const dir = await openVault(page, { 'n.md': 'Start\n' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^n$/)).first().click();
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\n<div class="x">hello</div> and 1 < 2');
  await expect(page.locator('.cm-tooltip-autocomplete')).toHaveCount(0);
  // Markdown behaviour is unchanged: Enter after a list item starts the next one, and a numbered list counts on.
  await page.keyboard.type('\n\n1. one\ntwo');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toBe('Start\n\n<div class="x">hello</div> and 1 < 2\n\n1. one\n2. two');
});
