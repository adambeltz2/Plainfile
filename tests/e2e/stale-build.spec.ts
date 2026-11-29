import { expect, test } from '@playwright/test';
import { nav, noteItem, openVault } from './helpers';

test('if the site was updated while the page was open (the editor file is gone), opening a note reloads the page once instead of showing an error', async ({
  page,
}) => {
  await page.goto('/');
  // No service worker and no cache, so the missing file really is missing; and the editor file is not loaded yet.
  await page.evaluate(async () => {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const k of await caches.keys()) await caches.delete(k);
  });
  await page.route(/\/chunk-[^/]*\.js$/, (route) => route.fulfill({ status: 404, body: 'gone' }));
  await openVault(page, { 'a.md': '# A\nbody\n' }, true, 'home');
  await nav(page, 'Notes').click();
  const reloaded = page.waitForEvent('load', { timeout: 10000 }); // the page reloads itself
  await (await noteItem(page, /^A$/)).click();
  await reloaded;
  expect(await page.evaluate(() => sessionStorage.getItem('plainfile:stale-reload'))).toBe('1');
});
