import { expect, test, type Page } from '@playwright/test';
import { nav, noteItem, openVault } from './helpers';

// The page carries a Content Security Policy. These tests use the app the way a person does and fail if the browser blocks anything.
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} blocked ${e.blockedURI}`),
    );
  });
  const console: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) console.push(m.text());
  });
  return async () => [...(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)), ...console];
}

test('the page has the policy, and the app works under it with nothing blocked', async ({ page }) => {
  const violations = await watchViolations(page);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("script-src 'self'");
  await openVault(page, {
    'Media.md': '# Media\n\n- [ ] Plan the launch due:2999-01-01 @dana #launch\n\n![x](pic.svg)\n',
    'pic.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
  });
  // Every screen, the editor with a picture (a blob address), the palette, a theme change and the print view.
  for (const name of ['Home', 'Inbox', 'Tasks', 'Projects', 'Calendar', 'Search', 'People', 'Topics', /^Vault health/, 'Cheat sheet'])
    await nav(page, name).click();
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Media$/)).first().click();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page.locator('.cm-img-el')).toBeVisible();
  await page.keyboard.press('Control+p');
  await page.keyboard.type('plan');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('.hdr-menu').getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload(); // the saved theme is applied by theme.js before the first paint
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await violations()).toEqual([]);
});

test('an inline script cannot run on the page', async ({ page }) => {
  await page.goto('/');
  const ran = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        (window as unknown as { __ran: boolean }).__ran = false;
        const s = document.createElement('script');
        s.textContent = 'window.__ran = true';
        document.head.appendChild(s);
        setTimeout(() => resolve((window as unknown as { __ran: boolean }).__ran), 100);
      }),
  );
  expect(ran).toBe(false);
});
