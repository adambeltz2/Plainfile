import { expect, test, type Page } from '@playwright/test';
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

async function tasks(page: Page): Promise<void> {
  await openVault(page, FILES);
  await nav(page, 'Tasks').click();
}

test.describe('Tasks on a wide screen: the filters panel, a table, and a short top', () => {
  test('the tabs, search and View share one line, and the count tiles and Calendar link are gone from the top', async ({ page }) => {
    await tasks(page);
    await expect(page.locator('.fpane')).toBeVisible();
    const row = page.locator('.tabsrow');
    await expect(row.locator('.tabs')).toBeVisible();
    await expect(row.locator('#hub-q')).toBeVisible();
    await expect(row.locator('.hub-viewmenu')).toBeVisible();
    await expect(page.locator('.tab-link')).toHaveCount(0);
    await expect(page.locator('.hub-dash')).toBeHidden(); // the panel has the same counts
    await expect(page.locator('.fpane')).toContainText('Upcoming');
    // Search and the tabs sit on the same line.
    const a = await row.locator('.tabs').boundingBox();
    const b = await row.locator('#hub-q').boundingBox();
    expect(Math.abs((a?.y ?? 0) + (a?.height ?? 0) / 2 - ((b?.y ?? 0) + (b?.height ?? 0) / 2))).toBeLessThan(25);
    // And the list starts close to the top: the column heads are within 130px of the tabs.
    const head = await page.locator('.thead').boundingBox();
    expect((head?.y ?? 0) - ((a?.y ?? 0) + (a?.height ?? 0))).toBeLessThan(130);
  });

  test('rows are a table with one line each: task, project, who, due', async ({ page }) => {
    await tasks(page);
    await expect(page.locator('.thead')).toContainText('Project');
    const row = page.locator('li.trow', { hasText: 'Write copy' });
    await expect(row).toHaveCount(1);
    await expect(row.locator('.tc').nth(0)).toHaveText('Website relaunch');
    await expect(row.locator('.tc').nth(1)).toHaveText('@dana');
    await expect(row.locator('.due')).toContainText('2d late');
    await expect(row.locator('.tx')).toContainText('#web');
    expect((await row.boundingBox())?.height ?? 999).toBeLessThan(40); // one line, however long the title
    await expect(row.locator('.tt')).toHaveAttribute('title', /quite long indeed/);
  });

  test('a late badge is shown whole, not cut off', async ({ page }) => {
    await tasks(page);
    const r = page.locator('li.trow', { hasText: 'Write copy' });
    const box = await r.locator('.age').boundingBox();
    const cell = await r.locator('.due').boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((cell?.x ?? 0) + (cell?.width ?? 0) + 1);
  });

  test('quick add is the first row of the table, above the groups, and adds a task', async ({ page }) => {
    await tasks(page);
    const add = page.locator('form.quick.addrow');
    await expect(add).toBeVisible();
    const head = await page.locator('.thead').boundingBox();
    const form = await add.boundingBox();
    const first = await page.locator('.hub-group').first().boundingBox();
    expect(form?.y ?? 0).toBeGreaterThan(head?.y ?? 0);
    expect(form?.y ?? 0).toBeLessThan(first?.y ?? 0);
    await add.locator('input').fill(`Call Dana @dana due:${localDate(2)}`);
    await add.locator('input').press('Enter');
    await expect(page.locator('li.trow', { hasText: 'Call Dana' })).toHaveCount(1);
    await expect(add.locator('input')).toHaveValue('');
  });

  test('what is typed in the add row is kept when a group is folded or unfolded', async ({ page }) => {
    await tasks(page);
    const box = page.locator('form.quick.addrow input');
    await box.fill('Half a thought');
    await page.locator('.hub-group .grp').first().click();
    await expect(box).toHaveValue('Half a thought');
  });

  test('inside one project there is no Project column and no add row (the + Task button is there)', async ({ page }) => {
    await tasks(page);
    await page
      .getByRole('group', { name: 'Show' })
      .getByRole('button', { name: /^All\b/ })
      .first()
      .click();
    await page
      .locator('.fpane')
      .getByRole('button', { name: /Website relaunch/ })
      .click();
    await expect(page.locator('.thead')).not.toContainText('Project');
    await expect(page.locator('form.quick.addrow')).toHaveCount(0);
    await expect(page.locator('li.trow')).toHaveCount(2);
  });

  test('Detailed rows brings the longer rows back', async ({ page }) => {
    await tasks(page);
    await openViewMenu(page);
    await page.locator('#hub-detailed').check();
    await expect(page.locator('li.trow')).toHaveCount(0);
    await expect(page.locator('li.task.simple, li.task').first()).toBeVisible();
    await expect(page.locator('.thead')).toHaveCount(0);
  });

  test('a row still opens its task, in a wider detail pane that leaves the title room', async ({ page }) => {
    await tasks(page);
    await page.locator('li.trow', { hasText: 'Ship it' }).click();
    const pane = (await page.locator('.hub-status.has-editor').boundingBox())?.width ?? 0;
    expect(pane).toBeGreaterThan(440);
    await expect(page.locator('li.trow', { hasText: 'Ship it' }).locator('.tc:not(.due)').first()).toBeHidden();
    const title = (await page.locator('li.trow', { hasText: 'Ship it' }).locator('.tt').boundingBox())?.width ?? 0;
    expect(title).toBeGreaterThan(150);
  });

  test('with the panel folded, small count pills come back above the table', async ({ page }) => {
    await tasks(page);
    await expect(page.locator('.hub-dash')).toBeHidden();
    await page.getByRole('button', { name: 'Hide the filters panel' }).click();
    await expect(page.locator('.hub-dash')).toBeVisible();
    await expect(page.locator('.hub-dash .cell').first()).toContainText('Overdue');
    const h = (await page.locator('.hub-dash').boundingBox())?.height ?? 999;
    expect(h).toBeLessThan(40);
    // The list takes the room the panel left, instead of staying in a narrow first column.
    expect((await page.locator('.hub-main').boundingBox())?.width ?? 0).toBeGreaterThan(700);
  });

  test('a phone keeps its layout: count tiles, short rows, the Filters button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await tasks(page);
    await expect(page.locator('li.trow')).toHaveCount(0);
    await expect(page.locator('.hub-dash')).toBeVisible();
    await expect(page.locator('.hub-filterbtn')).toBeVisible();
  });
});
