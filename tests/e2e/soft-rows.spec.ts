import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault } from './helpers';

// A selected row is soft grey with a marker on its left edge. Solid inversion is kept for buttons and active filters.
for (const scheme of ['light', 'dark'] as const) {
  test(`${scheme}: the selected note in the list is a grey row with a marker, not inverted`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await openVault(page, { 'a.md': '# Alpha\n\nOne', 'b.md': '# Beta\n\nTwo' });
    await nav(page, 'Notes').click();
    await (await noteItem(page, /^Alpha$/)).first().click();
    const row = page.locator('.note-item[aria-current="true"]').first();
    await expect(row).toBeVisible();
    const s = await row.evaluate((e) => {
      const c = getComputedStyle(e);
      return { bg: c.backgroundColor, fg: c.color, shadow: c.boxShadow, weight: c.fontWeight };
    });
    const root = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(s.fg, 'text keeps its normal colour').toBe(root);
    expect(s.bg, 'the row is not the solid text colour').not.toBe(root);
    expect(s.shadow, 'a marker on the left edge').toContain('inset');
    expect(Number(s.weight)).toBeGreaterThanOrEqual(600);
  });
}

test('the selected task row is grey with a marker, and the active filter button stays solid', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await openVault(page, { 'n.md': '# N\n\n- [ ] First\n- [ ] Second\n' });
  await nav(page, 'Tasks').click();
  await page.locator('li.task').first().click();
  const sel = page.locator('li.task.sel').first();
  await expect(sel).toBeVisible();
  const s = await sel.evaluate((e) => {
    const c = getComputedStyle(e);
    return { bg: c.backgroundColor, shadow: c.boxShadow };
  });
  expect(s.bg).not.toBe('rgb(0, 0, 0)');
  expect(s.shadow).toContain('inset');
  const filter = page.locator('.side button.item[aria-current="true"]').first();
  if (await filter.count()) {
    expect(await filter.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(0, 0, 0)');
  }
});

test('the open note is a grey row with a marker in Pinned and Recent too, and in the Explore list', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await openVault(page, { 'a.md': '# Alpha\n\nSee [[Beta]]', 'b.md': '# Beta\n\nTwo' });
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Alpha$/)).first().click();
  const solid = async (loc: import('@playwright/test').Locator) =>
    loc.evaluate((e) => {
      const c = getComputedStyle(e);
      return { bg: c.backgroundColor, fg: c.color, shadow: c.boxShadow, text: getComputedStyle(document.body).color };
    });
  const recent = page.locator('.side button.note-quick[aria-current="true"]').first();
  await expect(recent).toBeVisible();
  const r = await solid(recent);
  expect(r.bg, 'Recent row is not the solid text colour').not.toBe(r.text);
  expect(r.fg).toBe(r.text);
  expect(r.shadow).toContain('inset');

  await page.locator('header.bar').getByRole('button', { name: 'Search', exact: true }).click();
  await page
    .locator('.finder')
    .getByRole('button', { name: /^Explore/ })
    .click();
  await page.locator('#explore-list button').first().click();
  const picked = page.locator('#explore-list button[aria-current="true"]').first();
  await expect(picked).toBeVisible();
  const e = await solid(picked);
  expect(e.bg, 'Explore row is not the solid text colour').not.toBe(e.text);
  expect(e.fg).toBe(e.text);
  expect(e.shadow).toContain('inset');
});
