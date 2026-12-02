import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const LONG = 'This is a long line of ordinary prose that keeps going and going so that it is wider than a comfortable reading width on a big screen, '.repeat(
  4,
);

test('prose stops at a reading width on a wide screen, tables do not, and the ⋯ menu lets text fill the width', async ({ page }) => {
  await page.setViewportSize({ width: 1900, height: 1000 });
  await openVault(page, { 'n.md': `# Wide\n\n${LONG}\n\n| A | B | C |\n| --- | --- | --- |\n| one | two | three |\n` });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Wide$/)).first().click();
  const prose = page.locator('.cm-line', { hasText: 'This is a long line' }).first();
  const reading = (await prose.boundingBox())!.width;
  const column = (await page.locator('.editor-slot').boundingBox())!.width;
  expect(reading).toBeLessThan(column - 100); // narrower than the column it sits in
  expect(reading).toBeLessThan(1000);
  expect((await page.locator('.cm-table').first().boundingBox())!.width).toBeGreaterThan(reading); // the table keeps the whole width
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.locator('.ctx').getByRole('menuitem', { name: 'Let text fill the width' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-textwide', '');
  expect((await prose.boundingBox())!.width).toBeGreaterThan(reading + 100);
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.locator('.ctx').getByRole('menuitem', { name: 'Use a reading width for text' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-textwide', '');
});

test('the editor header keeps the title and the note actions, with the tools as one small group of icon buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openVault(page, { 'n.md': '# Note\n\nText\n' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Note$/)).first().click();
  const tools = page.getByRole('group', { name: 'Editor tools' });
  for (const name of ['Undo', 'Redo', 'Notes list', 'Details', 'Focus']) await expect(tools.getByRole('button', { name })).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Focus' })).toHaveText('⤢');
  await expect(page.getByRole('button', { name: 'More actions' })).toBeVisible();
  await tools.getByRole('button', { name: 'Details' }).click();
  await expect(page.locator('#note-side')).toBeHidden();
});
