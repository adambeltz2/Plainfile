import { expect, test, type Page } from '@playwright/test';
import { localDate, nav, openVault } from './helpers';

const FILES: Record<string, string> = {
  'notes/Plan.md': `# Plan\n\n- [ ] First task @sam due:${localDate(-1)}\n- [x] Done task\n- [ ] Third task\n`,
};

async function open(page: Page, w = 1400): Promise<void> {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('/');
  await openVault(page, FILES);
  await nav(page, 'Tasks').click();
  await expect(page.locator('li.task').first()).toBeVisible();
}

test.describe('the Overview bar replaces the Progress column', () => {
  test('wide: one closed line above the list, no right column, and the list takes the room', async ({ page }) => {
    await open(page);
    const bar = page.locator('.ovbar');
    await expect(bar).toBeVisible();
    await expect(bar).not.toHaveAttribute('open', '');
    await expect(bar.locator('summary')).toContainText('1 of 3 done');
    await expect(bar.locator('summary')).toContainText('1 overdue');
    await expect(page.locator('.hub-status')).toHaveCount(0);
    const wrap = (await page.locator('.hubwrap').boundingBox())!;
    const list = (await page.locator('.hub-content').boundingBox())!;
    expect(list.x + list.width, 'the list reaches the right edge of the page').toBeGreaterThan(wrap.x + wrap.width - 4);
  });

  test('it opens and closes like a toggle, and stays open while you work', async ({ page }) => {
    await open(page);
    const bar = page.locator('.ovbar');
    await bar.locator('summary').click();
    await expect(bar).toHaveAttribute('open', '');
    await expect(bar).toContainText('Progress');
    await expect(bar).toContainText('Who has what');
    await expect(bar).toContainText('@sam');
    await expect(bar).toContainText('Due soonest');
    await expect(bar).toContainText('Done per week');
    await page.locator('li.task', { hasText: 'Third task' }).locator('.t').click();
    await expect(page.locator('.ovbar')).toHaveAttribute('open', ''); // a redraw does not close it
    await page.locator('.ovbar > summary').click();
    await expect(page.locator('.ovbar')).not.toHaveAttribute('open', '');
  });

  test('the right column comes back only while a task is selected', async ({ page }) => {
    await open(page);
    await page.locator('li.task', { hasText: 'Third task' }).locator('.t').click();
    await expect(page.locator('.hub-status')).toBeVisible();
    await page.getByRole('button', { name: 'Close the editor' }).click();
    await expect(page.locator('.hub-status')).toHaveCount(0);
  });

  test('phone: the bar is there, closed, and opens in the page', async ({ page }) => {
    await open(page, 390);
    const bar = page.locator('.ovbar');
    await expect(bar).toBeVisible();
    await bar.locator('summary').click();
    await expect(bar).toContainText('Who has what');
  });
});
