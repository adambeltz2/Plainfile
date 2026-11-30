import { expect, test } from '@playwright/test';

test('another tab holding the saved-folder database open does not stop a folder from opening', async ({ page }) => {
  await page.goto('/');
  // An older copy of the app in another tab: it opened the database at version 1 and never lets go.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase('plainfile');
        req.onsuccess = () => {
          const open = indexedDB.open('plainfile', 1);
          open.onupgradeneeded = () => open.result.createObjectStore('handles');
          open.onsuccess = () => {
            (window as unknown as { __held: IDBDatabase }).__held = open.result; // kept open on purpose
            resolve();
          };
          open.onerror = () => reject(open.error);
        };
        req.onerror = () => reject(req.error);
        req.onblocked = () => resolve();
      }),
  );
  const started = Date.now();
  const id = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const h = await root.getDirectoryHandle(`blocked-${Date.now()}`, { create: true });
    return (await window.__plainfile!.cacheNamespace(h)).id;
  });
  // It answers at once with the folder's name, instead of waiting for the other tab for ever.
  expect(id).toMatch(/^blocked-/);
  expect(Date.now() - started).toBeLessThan(3000);
});
