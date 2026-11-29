import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault, readFileOrEmpty } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('the header stays in the same place on every screen of a wide window', async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await openVault(page, { 'a.md': '# A\n- [ ] task due:2026-12-01\n', 'b.md': '# B\n' }, true, 'home');
  const left = async (): Promise<number[]> =>
    page.evaluate(() => [...document.querySelectorAll('.bar h1, .wrap')].map((e) => Math.round(e.getBoundingClientRect().left)));
  const first = await left();
  for (const name of ['Tasks', 'Projects', 'Notes', 'Search', 'Calendar', 'People', 'Insight', 'Home']) {
    await nav(page, name).click();
    expect(await left(), name).toEqual(first);
  }
});

test('clicking the tendfile name goes Home, on a wide screen and on a phone', async ({ page }) => {
  await openVault(page, { 'a.md': '# A\n' }, true, 'home');
  await nav(page, 'Notes').click();
  await expect(page.locator('.notes-home, .frame.notes').first()).toBeVisible();
  await page.getByRole('button', { name: 'tendfile, go to Home' }).click();
  await expect(page.locator('.home')).toBeVisible();
  await expect(page.locator('.bar h1 .logo .logo-mark')).toBeVisible(); // the small mark before the name
  await page.setViewportSize({ width: 390, height: 800 });
  await nav(page, 'Notes').click();
  await expect(page.locator('.home')).toHaveCount(0);
  await page.getByRole('button', { name: 'tendfile, go to Home' }).click();
  await expect(page.locator('.home')).toBeVisible();
});

test.describe('the header on a wide screen', () => {
  test('shows the everyday tabs, with the rest under More', async ({ page }) => {
    await openVault(page, { 'a.md': '# A\n' }, true, 'home');
    const nav = page.locator('.nav');
    for (const t of ['Home', 'Tasks', 'Projects', 'Notes', 'Calendar', 'Search']) await expect(nav.getByRole('button', { name: t, exact: true })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Today', exact: true })).toHaveCount(0); // it is the Tasks tab's first view now
    for (const t of ['Journal', 'People', 'Insight']) await expect(nav.getByRole('button', { name: t, exact: true })).toHaveCount(0);
  });

  test('More opens a menu, goes to a screen, marks it current, and closes on Escape or an outside click', async ({ page }) => {
    await openVault(page, { 'a.md': '# A\n' }, true, 'home');
    const more = page.locator('.nav-more');
    await more.click();
    await expect(page.locator('.nav-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.nav-menu')).toHaveCount(0);
    await more.click();
    await page.locator('h1').click(); // away from the menu
    await expect(page.locator('.nav-menu')).toHaveCount(0);
    await more.click();
    await page.locator('.nav-menu').getByRole('menuitem', { name: 'Journal' }).click();
    await expect(page.locator('.nav-menu')).toHaveCount(0);
    await expect(more).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.jgrid')).toBeVisible();
  });
});

test('on a phone the open task count is on the Tasks tab', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openVault(page, { 'a.md': '- [ ] One\n- [ ] Two\n- [x] Done\n' }, true, 'home');
  await expect(
    page
      .locator('.tabbar')
      .getByRole('button', { name: /^Tasks/ })
      .locator('.badge'),
  ).toHaveText('2');
});

test('the header has one ⋯ folder menu instead of two buttons, and More says what its number is', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
  await openVault(page, { 'a.md': 'See [[Nowhere]].\n' }); // a broken link, so Vault health has something to say
  await expect(page.getByRole('button', { name: 'Rescan', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open folder', exact: true })).toHaveCount(0);
  const menu = page.getByRole('button', { name: 'Folder actions' });
  await menu.click();
  await expect(page.getByRole('menuitem', { name: /Check for changes/ })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Change folder or service/ })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Open another folder/ })).toHaveCount(0); // one way out, not two
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name: /Check for changes/ })).toHaveCount(0);
  await menu.click();
  await page.locator('h1').click(); // a click elsewhere closes it too
  await expect(page.getByRole('menuitem', { name: /Check for changes/ })).toHaveCount(0);
  await expect(page.locator('.nav-more .badge')).toHaveAttribute('title', /to look at in Vault health/);
});

test('Change folder or service goes back to the first screen, on a wide screen and from a phone, without closing anything', async ({ page }) => {
  const dir = await openVault(page, { 'a.md': '# A\n' }, true, 'home');
  await page.getByRole('button', { name: 'Folder actions' }).click();
  await page.getByRole('menuitem', { name: /Change folder or service/ }).click();
  await expect(page.getByRole('button', { name: 'Try the sample vault' })).toBeVisible();
  await expect(page.locator('.nav')).toHaveCount(0);
  expect(await readFileOrEmpty(page, dir, 'a.md')).toBe('# A\n');
  await page.getByRole('button', { name: 'Try the sample vault' }).click();
  await expect(page.locator('.nav')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByRole('button', { name: 'Change folder or service…' }).click();
  await expect(page.getByRole('button', { name: 'Try the sample vault' })).toBeVisible();
});

test('on a phone the bottom bar stays with a note open, so the other screens are one tap away', async ({ page }) => {
  await page.goto('/');
  await page.setViewportSize({ width: 390, height: 800 });
  await openVault(page, { 'a.md': '# A\nbody\n' }, true, 'home');
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^A$/)).click();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page.locator('.tabbar')).toBeVisible();
  await page.locator('.tabbar').getByRole('button', { name: 'Home' }).click();
  await expect(page.locator('.home')).toBeVisible();
});
