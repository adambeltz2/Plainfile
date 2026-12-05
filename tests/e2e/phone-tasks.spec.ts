import { expect, test, type Page } from '@playwright/test';
import { expectNoSidewaysScroll, localDate, nav, openVault } from './helpers';

const FILES: Record<string, string> = {
  'a.md': `- [ ] First task due:${localDate(0)}\n- [ ] Second task\n`,
};

async function phone(page: Page): Promise<void> {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await openVault(page, FILES);
  await nav(page, 'Tasks').click();
  await expect(page.locator('li.task').first()).toBeVisible();
}

test.describe('Tasks on a phone: less above the list, and no footer under it', () => {
  test('Filters and View share one line, with Search full width under them', async ({ page }) => {
    await phone(page);
    const filters = await page.locator('.hub-filterbtn').boundingBox();
    const view = await page.locator('.hub-viewmenu > summary').boundingBox();
    const search = await page.locator('#hub-q').boundingBox();
    expect(Math.abs((filters?.y ?? 0) - (view?.y ?? 99))).toBeLessThan(6); // one line
    expect(view?.x ?? 0).toBeGreaterThan((filters?.x ?? 0) + (filters?.width ?? 0)); // View is the one on the right
    expect((view?.x ?? 0) + (view?.width ?? 0)).toBeGreaterThan(340); // at the right edge
    expect(search?.y ?? 0).toBeGreaterThan((filters?.y ?? 0) + (filters?.height ?? 0)); // Search is under them
    expect(search?.width ?? 0).toBeGreaterThan(300);
    await expectNoSidewaysScroll(page);
  });

  test('the View menu opens within the screen from its new place', async ({ page }) => {
    await phone(page);
    await page.locator('.hub-viewmenu > summary').click();
    const box = await page.locator('.hub-viewbox').boundingBox();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
  });

  test('there is no Overview bar', async ({ page }) => {
    await phone(page);
    await expect(page.locator('.ovbar')).toHaveCount(0);
  });

  test('the footer is hidden while a folder is open; its notes-scanned line, What is new and GitHub are at the end of More', async ({ page }) => {
    await phone(page);
    await expect(page.locator('.foot')).toBeHidden();
    await page.getByRole('button', { name: /^More/ }).click();
    const sheet = page.locator('.more-sheet');
    await expect(sheet.locator('.foot-stat')).toContainText('notes · scanned in');
    for (const name of ['What is new', 'GitHub']) {
      const link = sheet.getByRole('link', { name });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
    }
    await expect(sheet.getByRole('link', { name: 'What is new' })).toHaveAttribute('title', /^tendfile v\d/); // the version is one press away
    // The sheet fits the screen, with Close still reachable.
    const box = await sheet.boundingBox();
    expect((box?.y ?? -1) + (box?.height ?? 0)).toBeLessThanOrEqual(801);
    await expect(sheet.getByRole('button', { name: 'Close' })).toBeVisible();
    const [popup] = await Promise.all([page.waitForEvent('popup'), sheet.getByRole('link', { name: 'What is new' }).click()]);
    await popup.waitForLoadState();
    await expect(popup.locator('.title')).toHaveText('What is new');
    await popup.close();
  });

  test('before a folder is open the footer is still there on a phone, and a wide screen keeps its footer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await expect(page.locator('.foot')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await openVault(page, FILES);
    await expect(page.locator('.foot')).toBeVisible();
    await expect(page.locator('.foot').getByRole('link', { name: 'What is new' })).toBeVisible();
  });

  test('adding a task with the quick add keeps the list as it is: the new task is not opened, and the box is ready for the next', async ({ page }) => {
    await phone(page);
    await page.locator('#quick-text').fill('Water the plants due:today');
    await page.locator('#quick-text').press('Enter');
    await expect(page.locator('.task', { hasText: 'Water the plants' })).toBeVisible();
    await expect(page.locator('.hub-taskpanel')).toHaveCount(0); // no sheet over the list
    await expect(page.locator('#quick-text')).toBeFocused();
    await expect(page.locator('.task.sel, .task[aria-selected="true"]')).toHaveCount(0);
  });

  test('ticking a task ticks it and writes the file, without opening the task or its panel', async ({ page }) => {
    await phone(page);
    const row = page.locator('li.task', { hasText: 'First task' });
    await row.locator('.cb').click();
    await expect(row.locator('.cb')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.diff')).toHaveCount(0); // the row's saving state is the feedback, not a readout
    await expect(page.locator('.hub-taskpanel')).toHaveCount(0); // no sheet over the list
    await expect(page.locator('li.task.sel, li.task[aria-selected="true"]')).toHaveCount(0);
  });

  test('a task just ticked stays struck in place only until you change what is listed; with Show done off it then goes', async ({ page }) => {
    await phone(page);
    const row = page.locator('li.task', { hasText: 'First task' });
    await row.locator('.cb').click();
    await expect(row.locator('.cb')).toHaveAttribute('aria-pressed', 'true'); // stays, so it can be unticked
    await page.locator('#hub-q').fill('task');
    await expect(page.locator('li.task', { hasText: 'First task' })).toHaveCount(0); // Show done is off
    await expect(page.locator('li.task', { hasText: 'Second task' })).toBeVisible();
  });

  test('while a tick is being written the row dims with a spinner, and both go when the write returns', async ({ page }) => {
    await phone(page);
    await page.evaluate(() => {
      // Slow the write down, as a phone on Dropbox would be.
      const proto = FileSystemFileHandle.prototype as unknown as { createWritable: (o?: unknown) => Promise<{ close: () => Promise<void> }> };
      const orig = proto.createWritable;
      proto.createWritable = async function (this: unknown, o?: unknown) {
        const w = await orig.call(this, o);
        const close = w.close.bind(w);
        w.close = async () => {
          await new Promise((r) => setTimeout(r, 1200));
          return close();
        };
        return w;
      };
    });
    const row = page.locator('li.task', { hasText: 'First task' });
    await row.locator('.cb').click();
    await expect(row.locator('.cb')).toHaveAttribute('aria-pressed', 'true'); // ticked at once
    await expect(row).toHaveClass(/saving/);
    await expect(row.locator('.spin')).toBeVisible();
    await expect(page.locator('li.task.saving')).toHaveCount(0); // settled
    await expect(page.locator('.spin')).toHaveCount(0);
  });
});
