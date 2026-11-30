import { expect, test } from '@playwright/test';
import { localDate, nav, openVault, readFile } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
});

const DUE = localDate(-1);
const FILES: Record<string, string> = {
  'tasks/Plan the launch.md': `---\ntitle: Plan the launch\nstatus: todo\ndue: ${DUE}\n---\n\nFirst draft of the plan.\n`,
  'notes/Meeting.md': `# Meeting\n\nAgenda\n\n- [ ] Send the deck due:${DUE}\n- [ ] Book the room due:${DUE}\n`,
};

async function openTasks(page: import('@playwright/test').Page) {
  const dir = await openVault(page, FILES);
  await nav(page, 'Tasks').click();
  return dir;
}
const row = (page: import('@playwright/test').Page, t: string) => page.locator('li.task', { hasText: t });

test.describe('the Tasks split view', () => {
  test('clicking a task opens its whole file in the editor beside the list, which stays', async ({ page }) => {
    await openTasks(page);
    await row(page, 'Plan the launch').locator('.t').click();
    const pane = page.getByRole('complementary', { name: 'Task editor' });
    await expect(pane).toBeVisible();
    await expect(pane.locator('.cm-content')).toContainText('First draft of the plan.');
    await expect(pane).toContainText('tasks/Plan the launch.md');
    await expect(row(page, 'Send the deck')).toBeVisible(); // the list is still there
    await expect(page.locator('.hubwrap')).toHaveClass(/has-editor/);
  });

  test('typing in the pane saves the file by itself, and a changed title shows in the list', async ({ page }) => {
    const dir = await openTasks(page);
    await row(page, 'Plan the launch').locator('.t').click();
    const content = page.locator('#task-editor-slot .cm-content');
    await content.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' Then review it.');
    await expect.poll(() => readFile(page, dir, 'tasks/Plan the launch.md')).toContain('Then review it.');
    // Change the title line in the frontmatter: the list follows after the save.
    await content.click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.type(' v2');
    await expect(row(page, 'Plan the launch v2')).toBeVisible();
    expect(await readFile(page, dir, 'tasks/Plan the launch.md')).toContain('title: Plan the launch v2');
  });

  test('an inline task opens its note at that line', async ({ page }) => {
    await openTasks(page);
    await row(page, 'Book the room').locator('.t').click();
    const pane = page.getByRole('complementary', { name: 'Task editor' });
    await expect(pane).toContainText('notes/Meeting.md');
    await expect(pane).toContainText('line 6');
    await expect(pane.locator('.cm-content')).toContainText('Agenda');
  });

  test('ticking a task in the list while there are unsaved words in the editor keeps both, with no conflict', async ({ page }) => {
    const dir = await openTasks(page);
    await row(page, 'Send the deck').locator('.t').click();
    const content = page.locator('#task-editor-slot .cm-content');
    await content.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type('Typed just now.');
    await row(page, 'Book the room').locator('.cb').click(); // before the autosave pause is over
    await expect.poll(() => readFile(page, dir, 'notes/Meeting.md')).toContain('- [x] Book the room');
    const text = await readFile(page, dir, 'notes/Meeting.md');
    expect(text).toContain('Typed just now.');
    expect(text).toContain('- [ ] Send the deck');
    await expect(page.locator('#note-banner .notice.err, .notice:has-text("changed on disk")')).toHaveCount(0);
    await expect(page.locator('#task-editor-slot .cm-content')).toContainText('Typed just now.');
  });

  test('Open in full goes to the Notes page with the file at its line, and the close button puts the status column back', async ({ page }) => {
    await openTasks(page);
    await row(page, 'Book the room').locator('.t').click();
    await page.getByRole('button', { name: 'Close the editor' }).click();
    await expect(page.getByRole('complementary', { name: 'Task editor' })).toHaveCount(0);
    await expect(page.locator('.hub-status')).toContainText('Progress');
    await row(page, 'Book the room').locator('.t').click();
    await page.getByRole('button', { name: /^Open in full/ }).click();
    await expect(page.locator('.frame.notes')).toBeVisible();
    await expect(page.locator('.cm-content')).toContainText('Book the room');
  });

  test('on a phone there is no editor pane: the task opens as a sheet, as before', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openTasks(page);
    await row(page, 'Plan the launch').locator('.t').click();
    await expect(page.getByRole('complementary', { name: 'Task editor' })).toHaveCount(0);
    await expect(page.locator('.hub-status.has-task')).toBeVisible();
  });
});
