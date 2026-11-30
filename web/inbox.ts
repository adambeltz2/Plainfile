import { fmtDate } from '../src/dates';
import { deleteNote, listTrash, planDelete, restoreNote } from '../src/delete';
import { daysSince, fileItem, reschedule } from '../src/home';
import { deferItem, inboxItems, keepNote, INBOX_KEEP_FOLDER } from '../src/inbox';
import { listProjects } from '../src/projects';
import { addDays } from '../src/query';
import { projectRef, errorMessage, render, rescan, state, today, writeFailure } from './store';
import { logHtml } from './tasks';
import { quickBar } from './today';
import { esc } from './util';

/**
 * The Inbox: what you captured and have not decided about yet. Each card offers a few plain choices (file it, plan it,
 * put it off, keep it as a note, throw it away), and each choice is the same guarded edit made anywhere else. Nothing
 * is stored about the Inbox itself: it is simply the notes and tasks that have no decision on them.
 */
export const inbox = {
  error: '',
  /** What was just done, in a few words, and (for a discard) how to take it back. */
  said: '' as string,
  undo: undefined as { title: string; trashPath: string } | undefined,
  /** The project and tags typed for each card, kept while the list redraws. */
  draft: new Map<string, { project: string; tags: string }>(),
};

const draftFor = (path: string): { project: string; tags: string } => inbox.draft.get(path) ?? { project: '', tags: '' };
const stamp = (): string => new Date().toISOString().slice(0, 19).replace(/:/g, '-');

/** How many items are waiting, for the tab's badge. */
export function inboxCount(): number {
  return state.index ? inboxItems(state.index, today()).length : 0;
}

const when = (created: string | undefined): string => {
  const d = daysSince(created, today());
  return d === undefined ? '' : d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

export function html(): string {
  const idx = state.index;
  if (!idx) return '';
  const items = inboxItems(idx, today());
  const projects = listProjects(idx);
  const qb = quickBar('inbox-quick');
  const head =
    '<h2 class="title">Inbox</h2>' +
    `<p class="meta">${items.length ? `${items.length} thing${items.length === 1 ? '' : 's'} to decide about. Each choice changes only that note.` : 'Everything you captured has been decided about.'}</p>` +
    qb.form +
    qb.below;
  const msg =
    (inbox.error ? `<div class="notice err small">${esc(inbox.error)}</div>` : '') +
    (inbox.said
      ? `<div class="notice small" role="status">${esc(inbox.said)}${inbox.undo ? ' <button class="btn small" data-inbox-undo>Undo</button>' : ''}</div>`
      : '') +
    logHtml();
  const quick = (attr: string, id: string): string =>
    [
      ['Today', today()],
      ['Tomorrow', addDays(today(), 1)],
      ['Next week', addDays(today(), 7)],
    ]
      .map(([l, d]) => `<button class="btn small" ${attr}="${esc(id)}|${d}">${l}</button>`)
      .join('');
  const cards = items
    .map((it) => {
      const d = draftFor(it.path);
      const age = when(it.created);
      const key = esc(it.path);
      const plan =
        it.kind === 'task' && it.id
          ? `<div class="rv-move"><b>Do it</b>${quick('data-inbox-due', it.id)}<label class="rv-pick"><input class="inp" type="date" data-inbox-date="${esc(it.id)}" aria-label="Pick a date for ${esc(it.title)}"></label></div>`
          : '';
      return (
        `<div class="rv-card" data-inbox-card="${key}"><div class="rv-t"><button class="link" data-open="${key}">${esc(it.title)}</button> <span class="chip quiet">${it.kind === 'task' ? 'task' : 'note'}</span>${age ? ` <span class="muted small">${esc(age)}</span>` : ''}</div>` +
        `<div class="rv-ctl"><select class="inp" data-inbox-project="${key}" aria-label="Project for ${esc(it.title)}"><option value="">No project</option>${projects
          .map((p) => `<option value="${esc(projectRef(p).name)}"${d.project === projectRef(p).name ? ' selected' : ''}>${esc(p.title)}</option>`)
          .join('')}</select>` +
        `<input class="inp" data-inbox-tags="${key}" data-suggest="tags" autocomplete="off" placeholder="#tags" aria-label="Tags for ${esc(it.title)}" value="${esc(d.tags)}"><button class="btn small primary" data-inbox-file="${key}">File</button></div>` +
        plan +
        `<div class="rv-move"><b>Not now</b>${[
          ['Tomorrow', addDays(today(), 1)],
          ['Next week', addDays(today(), 7)],
        ]
          .map(([l, dd]) => `<button class="btn small" data-inbox-later="${key}|${dd}">${l}</button>`)
          .join('')}</div>` +
        `<div class="rv-ctl">${it.kind === 'note' ? `<button class="btn small" data-inbox-keep="${key}" title="Move it to ${INBOX_KEEP_FOLDER}/ as an ordinary note">Keep as a note</button>` : ''}<button class="btn small" data-inbox-discard="${key}" title="Move it to the trash. You can undo.">Discard</button></div></div>`
      );
    })
    .join('');
  return `<div class="frame" style="grid-template-columns:minmax(0,1fr)"><section class="main inbox">${head}${msg}${items.length ? `<div class="rv-cards">${cards}</div>` : '<div class="empty">The Inbox is clear. A quick note, or a task with no project, shows up here until you decide what it is.</div>'}</section></div>`;
}

async function run(fn: () => Promise<unknown>, said: string): Promise<void> {
  inbox.error = '';
  inbox.said = '';
  inbox.undo = undefined;
  try {
    await fn();
    inbox.said = said;
  } catch (e) {
    const friendly = writeFailure(e);
    if (friendly) await rescan();
    inbox.error = friendly ?? `Could not save that change. ${errorMessage(e)}`;
  }
  render();
}

export async function click(target: HTMLElement): Promise<boolean> {
  const { storage, index } = state;
  const get = (attr: string): string | undefined => (target.closest(`[${attr}]`) as HTMLElement | null)?.getAttribute(attr) ?? undefined;
  if (!storage || !index) return false;
  const file = get('data-inbox-file');
  if (file) {
    const d = draftFor(file);
    const title = index.notes.get(file)?.title ?? file;
    const tags = d.tags.split(/[\s,]+/).filter(Boolean);
    if (!d.project && !tags.length) {
      inbox.error = 'Pick a project or type a tag first, or choose another button.';
      render();
      return true;
    }
    await run(
      async () => {
        state.log = await fileItem(storage, index, file, { project: d.project || undefined, tags });
      },
      `Filed “${title}”${d.project ? ` in ${listProjects(index).find((p) => projectRef(p).name === d.project)?.title ?? d.project}` : ''}.`,
    );
    inbox.draft.delete(file);
    return true;
  }
  const due = get('data-inbox-due');
  if (due !== undefined) {
    const [id, day] = due.split('|');
    const task = index.getTask(id ?? '');
    if (task)
      await run(
        async () => {
          state.log = await reschedule(storage, index, task, day || null);
        },
        `“${task.title}” is due ${day === today() ? 'today' : fmtDate(day as string)}.`,
      );
    return true;
  }
  const later = get('data-inbox-later');
  if (later !== undefined) {
    const [path, day] = later.split('|');
    const title = index.notes.get(path ?? '')?.title ?? path ?? '';
    await run(
      async () => {
        state.log = await deferItem(storage, index, path as string, day as string);
      },
      `“${title}” will come back to the Inbox on ${fmtDate(day as string)}.`,
    );
    return true;
  }
  const keep = get('data-inbox-keep');
  if (keep) {
    const title = index.notes.get(keep)?.title ?? keep;
    await run(async () => {
      state.log = undefined;
      const r = await keepNote(storage, index, keep);
      inbox.said = `Kept “${title}” as a note in ${r.to}.`;
    }, '');
    if (!inbox.error && !inbox.said) inbox.said = `Kept “${title}” as a note.`;
    return true;
  }
  const discard = get('data-inbox-discard');
  if (discard) {
    const title = index.notes.get(discard)?.title ?? discard;
    inbox.error = '';
    try {
      const plan = planDelete(index, discard, stamp());
      const r = await deleteNote(storage, index, plan, { trash: true });
      state.log = undefined;
      inbox.said = `Moved “${title}” to the trash.`;
      inbox.undo = r.trashedTo ? { title, trashPath: r.trashedTo } : undefined;
    } catch (e) {
      const friendly = writeFailure(e);
      if (friendly) await rescan();
      inbox.said = '';
      inbox.error = friendly ?? `Could not discard that. ${errorMessage(e)}`;
    }
    render();
    return true;
  }
  if (target.closest('[data-inbox-undo]')) {
    const u = inbox.undo;
    if (u) {
      try {
        const item = (await listTrash(storage)).find((i) => i.trashPath === u.trashPath);
        if (item) await restoreNote(storage, index, item);
        inbox.said = `Put “${u.title}” back.`;
        inbox.undo = undefined;
      } catch (e) {
        inbox.error = `Could not put it back. ${errorMessage(e)}`;
      }
      render();
    }
    return true;
  }
  return false;
}

export function input(e: Event): boolean {
  const t = e.target as HTMLInputElement;
  const tags = t.dataset.inboxTags;
  if (tags) {
    inbox.draft.set(tags, { ...draftFor(tags), tags: t.value });
    return true;
  }
  return false;
}

export function change(e: Event): boolean {
  const t = e.target as HTMLSelectElement;
  const proj = t.dataset.inboxProject;
  if (proj) {
    inbox.draft.set(proj, { ...draftFor(proj), project: t.value });
    return true;
  }
  const date = t.dataset.inboxDate;
  if (date && t.value) {
    const { storage, index } = state;
    const task = index?.getTask(date);
    if (storage && index && task)
      void run(
        async () => {
          state.log = await reschedule(storage, index, task, t.value);
        },
        `“${task.title}” is due ${fmtDate(t.value)}.`,
      );
    return true;
  }
  return false;
}

/** Start with a clean slate each time the Inbox is opened. */
export function startInbox(): void {
  Object.assign(inbox, { error: '', said: '', undo: undefined });
}
