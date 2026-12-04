import { expect, test, type Page } from '@playwright/test';
import { nav, noteItem, openVault } from './helpers';

const FILES: Record<string, string> = {
  'a.md': '# Alpha\n\nOne',
  'b.md': '# Beta\n\nTwo',
};

async function open(page: Page, w = 1400): Promise<void> {
  await page.setViewportSize({ width: w, height: 800 });
  await page.goto('/');
  await openVault(page, FILES);
  await nav(page, 'Notes').click();
  await (await noteItem(page, /Alpha/)).first().click();
  await expect(page.locator('.cm-content')).toBeVisible();
}

const listWidth = async (page: Page): Promise<number> => Math.round((await page.locator('.frame.notes > .side').boundingBox())!.width);

test.describe('the Notes list can be resized', () => {
  test('dragging the handle changes the width, and it is remembered after a reload and after leaving the screen', async ({ page }) => {
    await open(page);
    expect(await listWidth(page)).toBe(220);
    const h = (await page.locator('.list-resize').boundingBox())!;
    const frame = (await page.locator('.frame.notes').boundingBox())!;
    await page.mouse.move(h.x + h.width / 2, h.y + 200);
    await page.mouse.down();
    await page.mouse.move(frame.x + 400, h.y + 200, { steps: 6 });
    await expect(page.locator('.frame.notes.resizing')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator('.frame.notes.resizing')).toHaveCount(0);
    expect(Math.abs((await listWidth(page)) - 400)).toBeLessThanOrEqual(2);
    await expect(page.locator('.list-resize')).toHaveAttribute('aria-valuenow', /^(39[89]|40[012])$/);
    // The editor keeps working beside it.
    await expect(page.locator('.cm-content')).toContainText('One');
    // Another screen and back.
    await nav(page, 'Tasks').click();
    await nav(page, 'Notes').click();
    expect(Math.abs((await listWidth(page)) - 400)).toBeLessThanOrEqual(2);
    // And a reload.
    const saved = await page.evaluate(() => localStorage.getItem('plainfile.listwidth'));
    expect(Number(saved)).toBeGreaterThan(390);
    await page.reload();
    await openVault(page, FILES);
    await nav(page, 'Notes').click();
    expect(Math.abs((await listWidth(page)) - 400)).toBeLessThanOrEqual(2);
  });

  test('it stops at a narrowest and a widest width, and never squeezes the editor out', async ({ page }) => {
    await open(page);
    const h = (await page.locator('.list-resize').boundingBox())!;
    const frame = (await page.locator('.frame.notes').boundingBox())!;
    await page.mouse.move(h.x + 5, h.y + 200);
    await page.mouse.down();
    await page.mouse.move(frame.x + 20, h.y + 200, { steps: 4 });
    await page.mouse.up();
    expect(await listWidth(page)).toBe(170);
    const h2 = (await page.locator('.list-resize').boundingBox())!;
    await page.mouse.move(h2.x + 5, h2.y + 200);
    await page.mouse.down();
    await page.mouse.move(frame.x + frame.width - 20, h2.y + 200, { steps: 6 });
    await page.mouse.up();
    expect(await listWidth(page)).toBeLessThanOrEqual(560);
    expect((await page.locator('.editor-main').boundingBox())!.width).toBeGreaterThanOrEqual(355);
  });

  test('the arrow keys resize it, Home resets it, and a double-click resets it too', async ({ page }) => {
    await open(page);
    const handle = page.locator('.list-resize');
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    expect(await listWidth(page)).toBe(236);
    await page.keyboard.press('Shift+ArrowRight');
    expect(await listWidth(page)).toBe(284);
    await page.keyboard.press('ArrowLeft');
    expect(await listWidth(page)).toBe(268);
    await page.keyboard.press('Home');
    expect(await listWidth(page)).toBe(220);
    await page.keyboard.press('End');
    expect(await listWidth(page)).toBeGreaterThan(400);
    await handle.dblclick();
    expect(await listWidth(page)).toBe(220);
    expect(await page.evaluate(() => localStorage.getItem('plainfile.listwidth'))).toBeNull(); // the usual width is not stored
  });

  test('on a phone there is no handle', async ({ page }) => {
    await open(page, 390);
    await expect(page.locator('.list-resize')).toBeHidden();
  });
});
