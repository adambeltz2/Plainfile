import { addTaskNote } from './capture';
import { bestLinkTarget } from './fixes';
import type { LinkLine, TaskItem, VaultIndex } from './index';
import type { Note } from './parse';
import { listProjects, projectOfNote, projectRef } from './projects';
import { findProject } from './quickline';
import { REC_RE } from './recur';
import { ConflictError, type VaultStorage } from './storage';
import { setTaskDone, StaleError, type ChangeResult } from './writeback';

/**
 * A task that is a note, tied to the line it came from.
 *
 * The line in the source note is `- [ ] [[Task note]]`: a checkbox whose only text is a link. The task note's `status:` is the
 * task's state and the line's checkbox mirrors it, so they are closed together from either side. The tie is the link itself: nothing
 * is stored that the files do not already say. A task note may also say `source: "[[Note]]"`, which is where it began.
 */

const BOX = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s*)(.*)$/;

/** Edit one line of a note, guarded by the file's modified time and by the line still being what the index saw. */
async function editRawLine(
  storage: VaultStorage,
  index: VaultIndex,
  path: string,
  lineNo: number,
  expected: string,
  compute: (body: string) => string | null,
): Promise<ChangeResult> {
  const stat = await storage.stat(path);
  const lines = (await storage.read(path)).split('\n');
  const line = lines[lineNo - 1];
  if (line === undefined) throw new StaleError(path, lineNo);
  const cr = line.endsWith('\r');
  const body = cr ? line.slice(0, -1) : line;
  if (body !== expected) throw new StaleError(path, lineNo);
  const next = compute(body);
  if (next === null || next === body) return { path, line: lineNo, before: body, after: body, written: false };
  lines[lineNo - 1] = cr ? `${next}\r` : next;
  await storage.write(path, lines.join('\n'), stat.mtime);
  await index.refreshFile(path);
  return { path, line: lineNo, before: body, after: next, written: true };
}

/** The nearest heading above a line, for saying where a task sits in its note. */
export function headingAbove(note: Note, line: number): string | undefined {
  let hit: string | undefined;
  for (const h of note.headings) if (h.line < line) hit = h.text;
  return hit;
}

export interface TaskOrigin {
  /** The note the task came from. */
  path: string;
  title: string;
  /** The checkbox line that links to it, if there still is one. */
  line?: number;
  heading?: string;
}

/**
 * Where a task note came from, for the "From" line on its page: the note with a checkbox line that links to it, else the note its
 * `source:` names. Nothing if it is a stand-alone task.
 */
export function taskOrigin(index: VaultIndex, taskPath: string): TaskOrigin | undefined {
  const linked = index.linkedLines(taskPath)[0];
  if (linked) {
    const n = index.notes.get(linked.path);
    if (n) return { path: n.path, title: n.title, line: linked.line, heading: headingAbove(n, linked.line) };
  }
  const note = index.notes.get(taskPath);
  const hit = note?.links.find((l) => l.kind === 'wiki' && /^source:/.test(note.text.split('\n')[l.line - 1] ?? ''));
  const dest = note && hit ? index.resolveLink(note, hit).path : undefined;
  const from = dest ? index.notes.get(dest) : undefined;
  return from ? { path: from.path, title: from.title } : undefined;
}

/** The checkbox lines beside a task note: its siblings in the same note, for reading the task in its place. */
export function siblingLinks(index: VaultIndex, taskPath: string): LinkLine[] {
  const first = index.linkedLines(taskPath)[0];
  return first ? index.linkLines().filter((l) => l.path === first.path && l.taskPath !== taskPath) : [];
}

export interface MadeTaskNote {
  /** The new task note. */
  note: ChangeResult;
  /** The line in the source note, now a link. */
  line: ChangeResult;
  path: string;
  taskId: string;
}

/**
 * Make an inline task its own note and leave a link in its place: `- [ ] Call Dana due:2026-11-25 @dana` becomes `- [ ] [[Call Dana]]`,
 * and `tasks/Call Dana.md` (in the project's `tasks/` folder when the note is in a project) carries the date, people, tags and status.
 * Only that one line of the source note changes. If that write cannot be made, the new note is taken away again.
 */
export async function makeTaskNote(storage: VaultStorage, index: VaultIndex, id: string, today: string): Promise<MadeTaskNote> {
  const task = index.getTask(id);
  if (!task) throw new Error('That task is no longer there. Check for changes and try again.');
  if (task.kind !== 'inline') throw new Error('That task is already a note of its own.');
  const note = index.notes.get(task.path);
  const t = note?.tasks.find((x) => x.line === task.line);
  if (!note || !t) throw new StaleError(task.path, task.line);
  if (!BOX.test(t.raw)) throw new StaleError(task.path, task.line);

  const done = t.state === 'x';
  const repeat = REC_RE.exec(t.raw);
  const made = await addTaskNote(storage, index, {
    title: t.title,
    due: t.due,
    start: t.start,
    priority: t.priority,
    repeat: repeat ? `${repeat[2] ?? ''}${repeat[3]}${repeat[4]}` : undefined,
    created: t.created ?? today,
    tags: t.tags,
    people: t.who,
    // A project named on the line with +name wins over the project of the note the line is in.
    project: namedProject(index, t.projects) ?? projectOfNote(index, note),
    source: `[[${bestLinkTarget(index, note.path, note.path)}]]`,
    status: done ? 'done' : (t.status ?? 'todo'),
    completed: done ? (t.completed ?? today) : undefined,
  });
  try {
    const target = bestLinkTarget(index, note.path, made.path);
    const line = await editRawLine(storage, index, note.path, t.line, t.raw, (body) => {
      const m = BOX.exec(body);
      return m ? `${m[1]}${m[2]}${m[3]}[[${target}]]` : null;
    });
    return { note: made, line, path: made.path, taskId: made.taskId };
  } catch (e) {
    // The source note moved on while this ran. Leave nothing behind: the new note was made a moment ago and nothing links to it.
    try {
      await storage.remove(made.path, (await storage.stat(made.path)).mtime);
      await index.scan();
    } catch {
      /* a leftover task note is harmless, and still a valid task */
    }
    throw e;
  }
}

/** The project a line names with `+name`, as the folder and name a task note is filed under. */
function namedProject(index: VaultIndex, names: string[]): { name: string; dir: string } | undefined {
  for (const n of names) {
    const p = findProject(listProjects(index), n);
    if (p) return projectRef(p);
  }
  return undefined;
}

/** One checkbox line and its task note disagreeing about whether the task is done. */
export interface LinkDrift {
  link: LinkLine;
  task: TaskItem;
  /** Which side was changed most recently, so that side is the one to follow. A tie follows the task note. */
  follow: 'line' | 'note';
}

/** The link lines whose checkbox does not match the task note's state. Writes nothing. */
export function linkDrift(index: VaultIndex): LinkDrift[] {
  const links = index.linkLines();
  if (!links.length) return [];
  const byPath = new Map<string, TaskItem>();
  for (const t of index.tasks()) if (t.kind === 'file') byPath.set(t.path, t);
  const out: LinkDrift[] = [];
  for (const link of links) {
    const task = byPath.get(link.taskPath);
    if (!task || task.done === link.done) continue;
    const lineAt = index.notes.get(link.path)?.mtime ?? 0;
    const noteAt = index.notes.get(link.taskPath)?.mtime ?? 0;
    out.push({ link, task, follow: lineAt > noteAt ? 'line' : 'note' });
  }
  return out;
}

export interface LinkSync {
  /** What was written, in order: the file that was brought into line with the other. */
  changes: ChangeResult[];
  /** Pairs that could not be brought together this time (a file changed under us). They are tried again next time. */
  skipped: number;
}

/**
 * Bring each checkbox line and its task note into agreement. Whichever was changed most recently is followed, so ticking either one
 * closes both; a tie follows the task note. A repeating task note that is finished stays open with its next date, and its line follows.
 * Every write is guarded, and a pair that cannot be written is left and tried again later. Nothing is ever forced.
 */
export async function syncTaskLinks(
  storage: VaultStorage,
  index: VaultIndex,
  opts: { completedOn?: string; skipPaths?: ReadonlySet<string> } = {},
): Promise<LinkSync> {
  const changes: ChangeResult[] = [];
  const failed = new Set<string>();
  // Which side to follow is decided for every pair before anything is written: writing one line changes the modified time of the
  // whole note, which would make a second line in the same note look newer than the task. A repeating task takes a second round.
  for (let round = 0; round < 3; round++) {
    const batch = linkDrift(index).filter((d) => !failed.has(`${d.link.path}:${d.link.line}`));
    if (!batch.length) break;
    for (const d of batch) {
      const key = `${d.link.path}:${d.link.line}`;
      // A note open in the editor is left alone when the change would be written into it: the next save would clash.
      if (d.follow === 'note' && opts.skipPaths?.has(d.link.path)) continue;
      try {
        if (d.follow === 'line') {
          const task = index.getTask(d.task.id);
          if (!task) continue;
          const r = await setTaskDone(storage, index, task.id, d.link.done, { completedOn: opts.completedOn });
          if (r.written) changes.push(r);
        } else {
          const line = index.linkLines().find((l) => l.path === d.link.path && l.line === d.link.line);
          if (!line) continue;
          const want = d.task.done ? 'x' : ' ';
          const r = await editRawLine(storage, index, line.path, line.line, line.raw, (body) => {
            const m = BOX.exec(body);
            return m ? `${m[1]}${want}${m[3]}${m[4]}` : null;
          });
          if (r.written) changes.push(r);
        }
      } catch (e) {
        if (e instanceof ConflictError || e instanceof StaleError) failed.add(key);
        else throw e;
      }
    }
  }
  return { changes, skipped: failed.size };
}
