import { localDateOf } from './dates';
import { dirname } from './index';
import { noteKind, type NoteKind } from './note-kind';
import type { Note } from './parse';

/** How the Notes list is arranged: by folder, one flat A to Z list, by when it changed, or by what kind of note it is. */
export type NoteSort = 'folders' | 'az' | 'changed' | 'type';
export const NOTE_SORTS: [NoteSort, string][] = [
  ['folders', 'Folders'],
  ['az', 'A to Z'],
  ['changed', 'Changed'],
  ['type', 'Type'],
];

export interface NoteGroup {
  /** The heading above the group. Empty for a list with none. */
  label: string;
  notes: Note[];
}

const byTitle = (a: Note, b: Note): number => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }) || a.path.localeCompare(b.path);
const KIND_ORDER: NoteKind[] = ['project', 'person', 'task', 'meeting', 'journal', 'note'];
const PLURAL: Record<NoteKind, string> = { project: 'Projects', person: 'People', task: 'Tasks', meeting: 'Meetings', journal: 'Journals', note: 'Notes' };

/** Whole days from `a` to `b` (YYYY-MM-DD each). */
const daysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** The notes in the order and groups the list shows them. Every note appears once; nothing is dropped. */
export function groupNotes(all: readonly Note[], sort: NoteSort, today: string): NoteGroup[] {
  if (sort === 'az') return [{ label: '', notes: [...all].sort(byTitle) }];
  if (sort === 'folders') {
    const out: NoteGroup[] = [];
    // By folder first, so a folder's notes are together (sorting whole paths split the top level in two).
    for (const n of [...all].sort((a, b) => dirname(a.path).localeCompare(dirname(b.path)) || a.path.localeCompare(b.path))) {
      const d = dirname(n.path);
      const label = d ? `${d}/` : '(top level)';
      const last = out[out.length - 1];
      if (last?.label === label) last.notes.push(n);
      else out.push({ label, notes: [n] });
    }
    return out;
  }
  if (sort === 'type') {
    const groups = new Map<NoteKind, Note[]>();
    for (const n of [...all].sort(byTitle)) groups.set(noteKind(n), [...(groups.get(noteKind(n)) ?? []), n]);
    return KIND_ORDER.filter((k) => groups.has(k)).map((k) => ({ label: `${PLURAL[k]} (${groups.get(k)!.length})`, notes: groups.get(k)! }));
  }
  const label = (n: Note): string => {
    const d = daysBetween(localDateOf(n.mtime), today);
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? 'Earlier this week' : d < 31 ? 'Earlier this month' : 'Older';
  };
  const out: NoteGroup[] = [];
  for (const n of [...all].sort((a, b) => b.mtime - a.mtime || byTitle(a, b))) {
    const l = label(n);
    const last = out[out.length - 1];
    if (last?.label === l) last.notes.push(n);
    else out.push({ label: l, notes: [n] });
  }
  return out;
}
