import { expect, test, type Page } from '@playwright/test';
import { noteMenu, nav, openVault } from './helpers';

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:4173' });
  await page.goto('/');
});

const NOTE =
  '---\ntitle: Kickoff\ntags: [launch]\n---\n# Kickoff call\n\nMet **Dana** about [[Other|pricing]].\n\n- [ ] Send logos @dana due:2026-11-23 #launch\n- [x] Share link\n\n| A | B |\n|---|---|\n| 1 | 2 |\n';
const VAULT = { 'meetings/Kickoff.md': NOTE, 'Other.md': 'x' };

async function openKickoff(page: Page): Promise<string> {
  const dir = await openVault(page, VAULT);
  await nav(page, 'Notes').click();
  await (await (await import('./helpers')).noteItem(page, /^Kickoff$/)).click();
  await expect(page.locator('.cm-content')).toBeVisible();
  return dir;
}

/** The clipboard after a copy finished (the page says so in the status line). */
const clip = async (page: Page) => {
  await expect(page.locator('#note-status')).toContainText(/^Copied/);
  return readClip(page);
};
const readClip = (page: Page) =>
  page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const html = item?.types.includes('text/html') ? await (await item.getType('text/html')).text() : '';
    const plain = item?.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
    return { html, plain };
  });

test.describe('export', () => {
  test('Copy as formatted text puts clean HTML and plain text on the clipboard', async ({ page }) => {
    await openKickoff(page);
    await noteMenu(page, 'Copy as formatted text');
    await expect(page.locator('#note-status')).toContainText('Copied as formatted text');
    const { html, plain } = await clip(page);
    expect(html).toContain('<h1>Kickoff call</h1>');
    expect(html).toContain('<b>Dana</b>');
    expect(html).toContain('pricing');
    expect(html).toContain('☐ Send logos');
    expect(html).toContain('<table');
    for (const bad of ['title: Kickoff', '#launch', '@dana', 'due:', '[[']) expect(html, bad).not.toContain(bad);
    expect(plain).toContain('☑ Share link');
    expect(plain).not.toContain('**');
  });

  test('a selection is copied instead of the whole note', async ({ page }) => {
    await openKickoff(page);
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+a');
    await noteMenu(page, 'Copy as formatted text');
    const all = await clip(page);
    expect(all.html).toContain('Kickoff call');
    // Select only the last lines: move to the end and select back two lines.
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Shift+ArrowUp');
    await page.keyboard.press('Shift+ArrowUp');
    await page.keyboard.press('Shift+ArrowUp');
    await noteMenu(page, 'Copy as formatted text');
    await page.waitForTimeout(400);
    const part = await readClip(page);
    expect(part.html).toContain('<table');
    expect(part.html).not.toContain('Kickoff call');
  });

  test('the note menu has Copy as formatted text and Print, and no Word, markdown, web page or keep-tags items', async ({ page }) => {
    await openKickoff(page);
    await page.getByRole('button', { name: 'More actions' }).click();
    const menu = page.locator('.ctx');
    for (const n of ['Copy as formatted text', 'Print or save as PDF']) await expect(menu.getByRole('menuitem', { name: n })).toBeVisible();
    for (const n of [/^Download as Word/, /^Download as markdown/, /^Download as a web page/, /^Copies are clean/, /^Copies keep tags/])
      await expect(menu.getByRole('menuitem', { name: n })).toHaveCount(0);
  });

  test('Print or save as PDF is in the menu and the palette, and tells you what it is doing', async ({ page }) => {
    await openKickoff(page);
    await page.evaluate(() => {
      // The real print dialog is not something a test can drive; note that it was asked for.
      (window as unknown as { __printed: number }).__printed = 0;
      const real = HTMLIFrameElement.prototype;
      Object.defineProperty(real, 'contentWindow', {
        configurable: true,
        get() {
          const w = Object.getOwnPropertyDescriptor(Node.prototype, 'ownerDocument') ? null : null;
          return {
            focus() {},
            print() {
              (window as unknown as { __printed: number }).__printed++;
            },
            document: w,
          };
        },
      });
    });
    await page.keyboard.press('Control+p');
    await page.keyboard.type('pdf');
    await expect(page.locator('.pal-item', { hasText: 'Print this note' })).toBeVisible();
    await page.keyboard.press('Escape');
    await noteMenu(page, /^Print or save as PDF/);
    await expect(page.locator('#note-status')).toContainText('print view');
  });
});
