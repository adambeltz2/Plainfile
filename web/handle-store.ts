/**
 * Remembers the folder the user picked, so the next visit can offer to reopen it.
 * A FileSystemDirectoryHandle can be stored in IndexedDB. The browser still asks
 * for permission again on a new visit, so this only saves the choosing step.
 * Everything here is best effort: private windows and blocked storage just mean
 * the user picks the folder again.
 */
const DB = 'plainfile';
const STORE = 'handles';
const IDS = 'cache-ids';
const KEY = 'vault';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      for (const s of [STORE, IDS]) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => {
      // Let another tab (an older copy of the app, say) upgrade or delete the database instead of waiting on this connection.
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    // Another tab still holds an older version open and has not let go. Do not wait for it: say so and carry on without the saved copy.
    req.onblocked = () => reject(new Error('The saved-folder database is in use by another tab.'));
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  let db: IDBDatabase | undefined;
  try {
    db = await open();
    const d = db;
    return await new Promise<T>((resolve, reject) => {
      const req = fn(d.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  } finally {
    db?.close();
  }
}

export async function saveHandle(h: FileSystemDirectoryHandle): Promise<void> {
  await run('readwrite', (s) => s.put(h, KEY));
}

export async function loadHandle(): Promise<FileSystemDirectoryHandle | undefined> {
  return (await run<FileSystemDirectoryHandle | undefined>('readonly', (s) => s.get(KEY))) ?? undefined;
}

export async function forgetHandle(): Promise<void> {
  await run('readwrite', (s) => s.delete(KEY));
}

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission(d: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(d: { mode: 'readwrite' }): Promise<PermissionState>;
};

/** True if we can read and write the folder. Only call with `ask` from a click. */
export async function hasPermission(h: FileSystemDirectoryHandle, ask: boolean): Promise<boolean> {
  const p = h as PermissionHandle;
  try {
    if ((await p.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
    return ask && (await p.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

/** A folder not opened for this long loses its saved index, so the database does not grow for ever. */
const UNUSED_DAYS = 90;

interface CacheId {
  handle: FileSystemDirectoryHandle;
  used: number;
}

/**
 * The name that keeps one folder's saved index apart from every other folder's. A folder's display name is not
 * enough (two folders can both be called "Notes"), so each folder the browser hands us gets a random id, found again
 * with `isSameEntry`. Folders not opened for 90 days are forgotten, and their saved index is returned in `drop`.
 * Best effort: if storage is blocked this falls back to the folder name, which is what it used to be.
 */
export async function cacheNamespace(h: FileSystemDirectoryHandle): Promise<{ id: string; keep: Set<string> }> {
  let db: IDBDatabase | undefined;
  try {
    db = await open();
    const d = db;
    // Read everything first: a transaction closes as soon as we wait on anything but IndexedDB (isSameEntry), so writing comes after.
    const all = await new Promise<{ key: string; value: CacheId }[]>((resolve, reject) => {
      const out: { key: string; value: CacheId }[] = [];
      const req = d.transaction(IDS, 'readonly').objectStore(IDS).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return resolve(out);
        out.push({ key: String(c.key), value: c.value as CacheId });
        c.continue();
      };
      req.onerror = () => reject(req.error);
    });
    const now = Date.now();
    let id = '';
    const keep = new Set<string>();
    const forget: string[] = [];
    for (const e of all) {
      if (!id && (await e.value.handle.isSameEntry(h).catch(() => false))) id = e.key;
      else if (now - e.value.used > UNUSED_DAYS * 86400000) forget.push(e.key);
      else keep.add(e.key);
    }
    if (!id) id = crypto.randomUUID();
    keep.add(id);
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction(IDS, 'readwrite');
      const store = tx.objectStore(IDS);
      for (const k of forget) store.delete(k);
      store.put({ handle: h, used: now } satisfies CacheId, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return { id, keep };
  } catch {
    return { id: h.name, keep: new Set<string>() };
  } finally {
    db?.close();
  }
}
