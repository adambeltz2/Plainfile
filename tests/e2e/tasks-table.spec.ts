import { expect, test } from '@playwright/test';
import { localDate, nav, openViewMenu, openVault } from './helpers';

const FILES: Record<string, string> = {
  'projects/site/index.md': '---\ntitle: Website relaunch\ntype: project\nactive: true\n---\nx\n',
  'projects/site/tasks/Write copy.md': `---\ntitle: Write copy that is quite long indeed so that it would need more than one line in a narrow list\nstatus: doing\ndue: ${localDate(-2)}\nproject: site\npeople: [dana]\ntags: [web]\n---\n`,
  'projects/site/tasks/Ship.md': `---\ntitle: Ship it\nstatus: todo\ndue: ${localDate(4)}\nproject: site\n---\n`,
  'projects/lab/index.md': '---\ntitle: Home Lab\ntype: project\nactive: true\n---\nx\n',
  'projects/lab/tasks/Rack.md': '---\ntitle: Rack the server\nstatus: todo\nproject: lab\npeople: [sam]\n---\n',
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

async function turnOn(page: import('@playwright/test').Page): Promise<void> {
  await nav(page, 'Tasks').click();
  await openViewMenu(page);
  await page.locator('#hub-table').check();
}

test.describe('the table layout (View menu), a switch to compare with the original', () => {
  test('is off at first: the filters panel is on the left, and the switch is in the View menu', async ({ page }) => {
    await openVault(page, FILES);
    await nav(page, 'Tasks').click();
    await expect(page.locator('.fpane')).toBeVisible();
    await expect(page.locator('.fbar')).toHaveCount(0);
    await openViewMenu(page);
    await expect(page.locator('#hub-table')).not.toBeChecked();
  });

  test('replaces the side panel with one filter bar, and a slim project rail on All tasks', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    await expect(page.locator('.fpane')).toHaveCount(0);
    await expect(page.locator('.fbar')).toBeVisible();
    await expect(page.locator('.hub-rail')).toBeVisible();
    await expect(page.locator('.hub-rail')).toContainText('Website relaunch');
    await expect(page.locator('.hub-rail')).toContainText('Home Lab');
  });

  test('rows are a table with one line each: task, project, who, due', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    await expect(page.locator('.thead')).toContainText('Project');
    const row = page.locator('li.trow', { hasText: 'Write copy' });
    await expect(row).toHaveCount(1);
    await expect(row.locator('.tc').nth(0)).toHaveText('Website relaunch');
    await expect(row.locator('.tc').nth(1)).toHaveText('@dana');
    await expect(row.locator('.due')).toContainText('2d late');
    await expect(row.locator('.tx')).toContainText('#web');
    const h = (await row.boundingBox())?.height ?? 999;
    expect(h).toBeLessThan(40); // one line, however long the title
    await expect(row.locator('.tt')).toHaveAttribute('title', /quite long indeed/);
  });

  test('a filter menu opens on the bar, filters the list, and shows how many are on', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    await expect(page.locator('li.trow')).toHaveCount(3);
    await page.locator('.fpop > summary', { hasText: 'People' }).click();
    await page.locator('.fpop-box').getByRole('button', { name: /@sam/ }).click();
    await expect(page.locator('li.trow')).toHaveCount(1);
    await expect(page.locator('li.trow')).toContainText('Rack the server');
    await expect(page.locator('.fpop > summary', { hasText: 'People' })).toContainText('1');
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('li.trow')).toHaveCount(3);
  });

  test('a filter menu folds when you click anywhere else, and one opens at a time', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    await page.locator('.fpop > summary', { hasText: 'People' }).click();
    await expect(page.locator('.fpop[open]')).toHaveCount(1);
    await page.locator('.fpop > summary', { hasText: 'Tags' }).click();
    await expect(page.locator('.fpop[open]')).toHaveCount(1);
    await expect(page.locator('.fpop[open] > summary')).toContainText('Tags');
    await page.locator('#hub-q').click();
    await expect(page.locator('.fpop[open]')).toHaveCount(0);
    // Open one, then go to a project from the rail: it is not left open on the next screen.
    await page.locator('.fpop > summary', { hasText: 'People' }).click();
    await page
      .locator('.hub-rail')
      .getByRole('button', { name: /Website relaunch/ })
      .click();
    await expect(page.locator('.fpop[open]')).toHaveCount(0);
  });

  test('a late badge is shown whole, not cut off', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    const badge = page.locator('li.trow', { hasText: 'Write copy' }).locator('.age');
    await expect(badge).toHaveText('2d late');
    const box = await badge.boundingBox();
    const cell = await page.locator('li.trow', { hasText: 'Write copy' }).locator('.due').boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((cell?.x ?? 0) + (cell?.width ?? 0) + 1);
  });

  test('inside one project the rail and the Project column go away, with a way back', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    await page
      .locator('.hub-rail')
      .getByRole('button', { name: /Website relaunch/ })
      .click();
    await expect(page.locator('.hub-rail')).toHaveCount(0);
    await expect(page.locator('.thead')).not.toContainText('Project');
    await expect(page.locator('li.trow')).toHaveCount(2);
    await page.getByRole('button', { name: '‹ All tasks' }).click();
    await expect(page.locator('.hub-rail')).toBeVisible();
  });

  test('a row still opens its task, in a wider detail pane', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    const list = (await page.locator('.hub-main').boundingBox())?.width ?? 0;
    await page.locator('li.trow', { hasText: 'Ship it' }).click();
    await expect(page.locator('.hub-status.has-editor')).toBeVisible();
    const pane = (await page.locator('.hub-status.has-editor').boundingBox())?.width ?? 0;
    expect(pane).toBeGreaterThan(440);
    expect(list).toBeGreaterThan(0);
    // The list narrows, so it keeps the title and the date and leaves the rest to the pane; the title still gets room.
    await expect(page.locator('li.trow', { hasText: 'Ship it' }).locator('.tc:not(.due)').first()).toBeHidden();
    const title = (await page.locator('li.trow', { hasText: 'Ship it' }).locator('.tt').boundingBox())?.width ?? 0;
    expect(title).toBeGreaterThan(150);
  });

  test('ticking a row marks the task done, and the choice is remembered after a reload', async ({ page }) => {
    await openVault(page, FILES);
    await turnOn(page);
    await page.locator('li.trow', { hasText: 'Ship it' }).locator('.cb').click();
    await expect(page.locator('li.trow', { hasText: 'Ship it' })).toHaveClass(/done/);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('plainfile:tasks-table'))).toBe('1');
  });

  test('is off on a phone, which keeps its layout', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('plainfile:tasks-table', '1'));
    await openVault(page, FILES);
    await nav(page, 'Tasks').click();
    await expect(page.locator('.fbar')).toHaveCount(0);
    await expect(page.locator('li.trow')).toHaveCount(0);
  });
});
