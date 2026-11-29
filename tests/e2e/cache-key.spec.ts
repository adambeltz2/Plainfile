import { expect, test } from '@playwright/test';
import { openVault } from './helpers';

/** The namespaces ("<id>" before the NUL) of every saved index in the browser. */
async function namespaces(page: import('@playwright/test').Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const req = indexedDB.open('plainfile-index', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const k = req.result.transaction('notes', 'readonly').objectStore('notes').getAllKeys();
          k.onsuccess = () => resolve([...new Set((k.result as string[]).map((x) => x.split('\u0000')[0] as string))]);
        };
      }),
  );
}

test.describe('the saved index is kept per folder, not per folder name', () => {
  test('two different folders that are both called "Notes" do not share a saved index, and reopening one finds its own', async ({ page }) => {
    await page.goto('/');
    const dirA = await openVault(page, { 'a.md': '# Alpha' }, false);
    const dirB = await openVault(page, { 'a.md': '# Beta' }, false);
    const open = (dir: string) =>
      page.evaluate(async (dir) => {
        const h = await (await navigator.storage.getDirectory()).getDirectoryHandle(dir);
        await window.__plainfile!.openHandle(h, 'Notes');
      }, dir);
    await open(dirA);
    await open(dirB);
    await open(dirA);
    const ns = await namespaces(page);
    // Two folders, two ids; none of them is the shared display name.
    expect(ns).toHaveLength(2);
    expect(ns).not.toContain('Notes');
    for (const n of ns) expect(n).toMatch(/^[0-9a-f]{8}-/);
  });

  test('saved indexes from before folders had ids (named by the folder name) are removed once a folder is opened', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open('plainfile-index', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('notes');
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const tx = req.result.transaction('notes', 'readwrite');
            tx.objectStore('notes').put({ parser: 9, note: { path: 'x.md' } }, 'Notes\u0000x.md');
            tx.objectStore('notes').put({ parser: 9, note: { path: 'y.md' } }, 'Dropbox: /Work\u0000y.md');
            tx.oncomplete = () => resolve();
          };
        }),
    );
    await openVault(page, { 'a.md': '# Alpha' });
    await expect.poll(() => namespaces(page)).not.toContain('Notes');
    expect(await namespaces(page)).toContain('Dropbox: /Work');
  });
});
