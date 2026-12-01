import { expect, test } from '@playwright/test';
import { nav, openVault, readFileOrEmpty } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const FILES: Record<string, string> = {
  'tasks/Messy.md': '---\ntitle: Messy\nstatus: In Progress\ndeadline: Nov 23 2026\n---\n',
  'tasks/Other.md': '---\ntitle: Other\nstatus: wip\n---\n',
  'a.md': '# A\n',
};

test('Vault health lists fields to tidy, fixes one line at a time, and Fix all does the rest', async ({ page }) => {
  const dir = await openVault(page, FILES);
  await nav(page, /^Vault health/).click();
  await page.getByRole('button', { name: /^Fields to tidy/ }).click();
  const list = page.locator('.main');
  await expect(list).toContainText('status: In Progress → status: doing');
  await expect(list).toContainText('status: wip → status: doing');
  // One fix changes one line in one note, and the readout shows it.
  await list.locator('li.res', { hasText: 'tasks/Other.md' }).getByRole('button', { name: 'Fix', exact: true }).click();
  await expect.poll(() => readFileOrEmpty(page, dir, 'tasks/Other.md')).toBe('---\ntitle: Other\nstatus: doing\n---\n');
  await expect(page.locator('.diff')).toContainText('status: doing');
  expect(await readFileOrEmpty(page, dir, 'tasks/Messy.md')).toContain('status: In Progress'); // the other note was not touched
  // The rest in one go (a note with two fixes gets both).
  await page.getByRole('button', { name: /^Fix all/ }).click();
  await expect.poll(() => readFileOrEmpty(page, dir, 'tasks/Messy.md')).toBe('---\ntitle: Messy\nstatus: doing\ndue: 2026-11-23\n---\n');
  await expect(page.locator('.main')).toContainText('Nothing to fix here');
});

test('Insight is gone from the ⋯ menu and the palette', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openVault(page, FILES);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.locator('.hdr-menu').getByRole('menuitem', { name: /^Insight/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+p');
  await page.keyboard.type('Insight');
  await expect(page.locator('.pal-item', { hasText: 'Go to Insight' })).toHaveCount(0);
});
