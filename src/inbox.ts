import { setFrontmatterField } from './frontmatter';
import { triage, type TriageItem } from './home';
import type { VaultIndex } from './index';
import { applyMove, planMove, type MoveResult } from './move';
import type { VaultStorage } from './storage';
import type { ChangeResult } from './writeback';

/**
 * The Inbox is a workflow over files that already exist: quick notes in `inbox/` and task notes nobody has placed yet.
 * Nothing is stored about it. Each action below is an ordinary guarded edit of one note (or one move), and each one
 * takes the item out of the Inbox because the Inbox is simply "what has not been decided yet".
 */
export const INBOX_KEEP_FOLDER = 'notes';

/** What needs a decision, newest first. Items put off until a later day are not here until that day. */
export function inboxItems(index: VaultIndex, today: string): TriageItem[] {
  return triage(index, today);
}

/** Put an item off until a day: writes `start: <day>` and nothing else. It returns to the Inbox that day. */
export async function deferItem(storage: VaultStorage, index: VaultIndex, path: string, day: string): Promise<ChangeResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('A day looks like 2026-12-01.');
  const stat = await storage.stat(path);
  const text = await storage.read(path);
  const next = setFrontmatterField(text, 'start', day);
  if (next === text) return { path, line: 1, before: '', after: '', written: false };
  const a = text.split('\n');
  const b = next.split('\n');
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const entry = await storage.write(path, next, stat.mtime);
  await index.refreshFile(path, { text: next, entry });
  const strip = (l: string | undefined): string => (l ?? '').replace(/\r$/, '');
  return { path, line: i + 1, before: strip(a[i]), after: strip(b[i]), written: true };
}

/**
 * Keep a quick note as an ordinary note: move it out of `inbox/` into `notes/`, fixing links to and from it the same way
 * Move does. The note's text is not changed.
 */
export async function keepNote(storage: VaultStorage, index: VaultIndex, path: string): Promise<MoveResult> {
  const plan = planMove(index, path, INBOX_KEEP_FOLDER);
  return applyMove(storage, index, plan, new Set(plan.inbound.map((e) => e.id)));
}
