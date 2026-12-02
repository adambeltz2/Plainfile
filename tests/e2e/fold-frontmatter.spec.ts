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

test('pressing the line opens the frontmatter for editing, and it stays open until you press the bar again', async ({ page }) => {
  const dir = await open(page);
  await page.locator('.cm-fmfold').click();
  await expect(page.locator('.cm-fm').first()).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  await expect(page.locator('.cm-fmfold')).toHaveAttribute('aria-expanded', 'true');
  // Edit a value in it; the file follows.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.type(' v2');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toContain('title: Herff Jones Daily PMO v2');
  // Clicking into the text does not fold it.
  await page.locator('.cm-content').getByText('Agenda text here.').click();
  await expect(page.locator('.cm-fm').first()).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  // Neither does clicking outside the editor.
  await page.locator('#note-title').click();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  // Pressing the bar closes it, and the text stays where it was.
  await page.locator('.cm-fmfold').click();
  await expect(page.locator('.cm-fm')).toHaveCount(0);
  await expect(page.locator('.cm-fmfold')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.cm-fmfold')).toContainText('meeting');
  await expect(page.locator('.cm-content')).toContainText('Agenda text here.');
  // And it can be opened again.
  await page.locator('.cm-fmfold').click();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
});

test('closing it while the cursor is in it moves the cursor to the text, so typing goes there', async ({ page }) => {
  const dir = await open(page);
  await page.locator('.cm-fmfold').click();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  await page.locator('.cm-fmfold').click();
  await page.keyboard.type('ZZ');
  await expect.poll(() => readFileOrEmpty(page, dir, 'n.md')).toContain('ZZ');
  const file = await readFileOrEmpty(page, dir, 'n.md');
  // The properties are exactly as they were; the typing went into the text below them.
  expect(file.slice(0, file.indexOf('\n---\n', 4) + 5)).toBe(NOTE.slice(0, NOTE.indexOf('\n---\n', 4) + 5));
});

test('moving the cursor up into a folded frontmatter opens it', async ({ page }) => {
  await open(page);
  await page.locator('.cm-content').getByText('Agenda text here.').click();
  await page.keyboard.press('Control+Home');
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  await expect(page.locator('.cm-fmfold')).toHaveAttribute('aria-expanded', 'true');
});

test('each note remembers whether you opened it: another note starts folded, and coming back finds it as you left it', async ({ page }) => {
  await openVault(page, { 'n.md': NOTE, 'other.md': '---\ntitle: Other note\ntype: meeting\n---\n\nSecond.\n' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Herff Jones Daily PMO$/)).first().click();
  await page.locator('.cm-fmfold').click();
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
  await (await noteItem(page, /^Other note$/)).first().click();
  await expect(page.locator('.cm-fmfold')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.cm-content')).not.toContainText('type: meeting');
  await (await noteItem(page, /^Herff Jones Daily PMO$/)).first().click();
  await expect(page.locator('.cm-fmfold')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.cm-content')).toContainText('type: meeting');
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
