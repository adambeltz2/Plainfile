import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault, readFileOrEmpty } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
});

const NOTE =
  '---\ntitle: Herff Jones Daily PMO\ntype: meeting\ndate: 2026-11-30\nproject: transformhj\npeople: [wayne, xavier, adam]\ntags: [meeting]\n---\n\nAgenda text here.\n';

async function open(page: import('@playwright/test').Page) {
  const dir = await openVault(page, { 'n.md': NOTE, 'plain.md': 'No frontmatter here.\n' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Herff Jones Daily PMO$/)).first().click();
  await expect(page.locator('.cm-content')).toBeVisible();
  return dir;
}

test('the frontmatter is folded into one line saying what it holds, and the text starts right below it', async ({ page }) => {
  await open(page);
  const fold = page.locator('.cm-fmfold');
  await expect(fold).toContainText('meeting · 2026-11-30 · transformhj · 3 people · #meeting');
  await expect(page.locator('.cm-fm')).toHaveCount(0);
  await expect(page.locator('.cm-content')).toContainText('Agenda text here.');
  await expect(page.locator('.cm-content')).not.toContainText('title: Herff Jones');
});

test('pressing the line opens the frontmatter for editing, and it folds again when you click into the text', async ({ page }) => {
  const dir = await open(page);
  await page.locator('.cm-fmfold').click();
  await expect(page.locator('.cm-fm').first()).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  // Edit a value in it; the file follows.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.type(' v2');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toContain('title: Herff Jones Daily PMO v2');
  // Clicking into the body folds it again.
  await page.locator('.cm-content').getByText('Agenda text here.').click();
  await expect(page.locator('.cm-fmfold')).toBeVisible();
  await expect(page.locator('.cm-fmfold')).toContainText('meeting');
});

test('X-ray shows the whole file with nothing folded, and a note with no frontmatter has no folded line', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Control+Shift+x');
  await expect(page.locator('.cm-fmfold')).toHaveCount(0);
  await expect(page.locator('.cm-content')).toContainText('title: Herff Jones Daily PMO');
  await page.keyboard.press('Control+Shift+x');
  await expect(page.locator('.cm-fmfold')).toBeVisible();
  await (await noteItem(page, /^plain$/)).first().click();
  await expect(page.locator('.cm-content')).toContainText('No frontmatter here.');
  await expect(page.locator('.cm-fmfold')).toHaveCount(0);
});
