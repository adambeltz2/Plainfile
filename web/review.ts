import { fmtDate } from '../src/dates';
import { fileItem, finish, reschedule, slipped, triage, undated, waitingOn, weekAhead, type TriageItem } from '../src/home';
import { listProjects } from '../src/projects';
import { setTaskDone } from '../src/writeback';
import { addDays } from '../src/query';
import { notice as homeNotice } from './home';
import { projectRef, errorMessage, render, rescan, state, today, writeFailure } from './store';
import { esc } from './util';

/**
 * The weekly review: four short steps that clear the loose ends and plan the week. Each step changes ordinary
 * fields in ordinary notes through the same guarded edits as everywhere else, so skipping any of it breaks
 * nothing. Nothing is stored about the review itself.
 */
const STEPS = ['Triage', 'Overdue', 'Waiting on', 'Plan the week'] as const;

export const review = {
  step: 0,
  /** What the current session has changed, shown at the end. */
  changes: 0,
  error: '',
  /** The project and tags typed for each item awaiting filing. */
  draft: new Map<string, { project: string; tags: string }>(),
  /** What was dealt with in each step this session, so a row can say what happened and offer Undo. */
  handled: [] as Handled[],
};

interface Handled {
  step: number;
  id: string;
  title: string;
  what: string;
  /** To undo: put the date back (`null` for none), or untick the task. */
  undo: { due: string | null } | { done: true };
}

export function startReview(): void {
  Object.assign(review, { step: 0, changes: 0, error: '', draft: new Map(), handled: [] });
}

const draftFor = (path: string): { project: string; tags: string } => review.draft.get(path) ?? { project: '', tags: '' };

function stepBar(): string {
  return `<nav class="tabs" role="tablist" aria-label="Review steps">${STEPS.map((s, i) => `<button role="tab" class="tab${review.step === i ? ' on' : ''}" data-rv-step="${i}" aria-selected="${review.step === i}">${i + 1}. ${s}</button>`).join('')}</nav>`;
}

function triageHtml(): string {
  const idx = state.index;
  if (!idx) return '';
  const items = triage(idx, today());
  const projects = listProjects(idx);
  if (!items.length) return ask('Everything is filed', 'Nothing to do here.');
  return (
    ask(
      `${items.length} item${items.length === 1 ? ' needs' : 's need'} filing`,
      'Give each one a project and tags, or leave it. Filing changes only those two fields in the note.',
    ) +
    items
      .map((it: TriageItem) => {
        const d = draftFor(it.path);
        return (
          `<div class="rv-card"><div class="rv-t"><button class="link" data-open="${esc(it.path)}">${esc(it.title)}</button> <span class="chip quiet">${it.kind === 'task' ? 'task' : 'note'}</span>${it.created ? ` <span class="muted small">${esc(fmtDate(it.created))}</span>` : ''}</div>` +
          `<div class="rv-ctl"><select class="inp" data-rv-project="${esc(it.path)}" aria-label="Project for ${esc(it.title)}"><option value="">No project</option>${projects.map((p) => `<option value="${esc(projectRef(p).name)}"${d.project === projectRef(p).name ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select>` +
          `<input class="inp" data-rv-tags="${esc(it.path)}" data-suggest="tags" autocomplete="off" placeholder="#tags" aria-label="Tags for ${esc(it.title)}" value="${esc(d.tags)}"><button class="btn small primary" data-rv-file="${esc(it.path)}">File</button></div></div>`
        );
      })
      .join('')
  );
}

const quickDates = (): [string, string][] => [
  ['Tomorrow', addDays(today(), 1)],
  ['Next week', addDays(today(), 7)],
];

/** The big line that says what this step wants, with a count of what is left. */
const ask = (headline: string, sub: string): string => `<p class="rv-ask">${headline}</p><p class="rv-sub muted">${sub}</p>`;

/** Rows already dealt with in this step: one quiet line each, with Undo. */
function handledRows(step: number): string {
  return review.handled
    .filter((h) => h.step === step)
    .map((h) => `<div class="rv-done"><span>${esc(h.title)} <b>${esc(h.what)}</b></span><button class="link" data-rv-undo="${esc(h.id)}">Undo</button></div>`)
    .join('');
}

const countOf = (step: number): number => review.handled.filter((h) => h.step === step).length;

/** "Move to" choices for a task: Tomorrow, Next week, or any date. */
const moveTo = (id: string, label: string): string =>
  `<div class="rv-move"><b>${label}</b>${quickDates()
    .map(([l, d]) => `<button class="btn small" data-rv-due="${esc(id)}|${d}">${l}</button>`)
    .join('')}<label class="rv-pick"><input class="inp" type="date" data-rv-date="${esc(id)}" aria-label="Pick a date"></label></div>`;

function slippedHtml(): string {
  const idx = state.index;
  if (!idx) return '';
  const late = slipped(idx, today());
  const handled = countOf(1);
  const head = late.length
    ? ask(
        `${late.length} task${late.length === 1 ? ' is' : 's are'} overdue`,
        handled ? `${handled} of ${handled + late.length} handled. Pick a new day for each, or mark it done.` : 'Pick a new day for each, or mark it done.',
      )
    : ask('All caught up', 'Nothing overdue is left.');
  return (
    head +
    handledRows(1) +
    late
      .map(
        (t) =>
          `<div class="rv-card"><div class="rv-t"><button class="link" data-open="${esc(t.item.path)}" data-line="${t.item.line}">${esc(t.item.title)}</button> <span class="chip late">was due ${esc(t.due ? fmtDate(t.due) : '')}</span></div>${moveTo(t.item.id, 'Move to')}<div class="rv-quiet"><button class="link" data-rv-done="${esc(t.item.id)}">Done</button><button class="link" data-rv-due="${esc(t.item.id)}|">No date</button></div></div>`,
      )
      .join('')
  );
}

function waitingHtml(): string {
  const idx = state.index;
  if (!idx) return '';
  const w = waitingOn(idx, today());
  const handled = countOf(2);
  if (!w.length && !handled) return ask('Not waiting on anything', 'Nothing to chase.');
  const head = w.length
    ? ask(`Waiting on ${w.length} thing${w.length === 1 ? '' : 's'}`, 'Still waiting? Leave it, or set a day to check again. Arrived? Mark it done.')
    : ask('All caught up', 'Nothing left to chase.');
  return (
    head +
    handledRows(2) +
    w
      .map(
        ({ task: t, days }) =>
          `<div class="rv-card"><div class="rv-t"><button class="link" data-open="${esc(t.item.path)}" data-line="${t.item.line}">${esc(t.item.title)}</button>${t.people.length ? ` <span class="chip mono">@${esc(t.people[0] ?? '')}</span>` : ''}${days !== undefined ? ` <span class="muted small">${days} day${days === 1 ? '' : 's'} so far</span>` : ''}</div>${moveTo(t.item.id, 'Check again')}<div class="rv-quiet"><button class="link" data-rv-done="${esc(t.item.id)}">Arrived</button></div></div>`,
      )
      .join('')
  );
}

function planHtml(): string {
  const idx = state.index;
  if (!idx) return '';
  const week = weekAhead(idx, today());
  const free = undated(idx);
  const days = week.map((d) => `<option value="${d.date}">${esc(fmtDate(d.date))}</option>`).join('');
  return (
    ask('Plan the week', 'Busy days are marked. Give the tasks you want to do this week a day; leave the rest.') +
    `<div class="rv-week">${week
      .map(
        (d) =>
          `<div class="rv-day${d.open > 4 ? ' heavy' : ''}"><b>${esc(fmtDate(d.date))}</b> <span class="n">${d.open}</span>${d.open > 4 ? ' <span class="chip late">heavy</span>' : ''}<ul class="plain small">${d.tasks
            .slice(0, 4)
            .map((t) => `<li>${esc(t.item.title)}</li>`)
            .join('')}${d.tasks.length > 4 ? `<li class="muted">+${d.tasks.length - 4} more</li>` : ''}</ul></div>`,
      )
      .join('')}</div>` +
    `<h3 class="grp">Tasks with no date <span>${free.length}</span></h3>` +
    (free.length
      ? `<div class="rv-cards">${free
          .slice(0, 25)
          .map(
            (t) =>
              `<div class="rv-card"><div class="rv-t"><button class="link" data-open="${esc(t.item.path)}" data-line="${t.item.line}">${esc(t.item.title)}</button></div><div class="rv-ctl"><select class="inp" data-rv-plan="${esc(t.item.id)}" aria-label="Day for ${esc(t.item.title)}"><option value="">Pick a day…</option>${days}</select></div></div>`,
          )
          .join('')}${free.length > 25 ? `<p class="muted small">and ${free.length - 25} more</p>` : ''}</div>`
      : '<div class="empty">Every open task has a date.</div>')
  );
}

export function html(): string {
  const body = [triageHtml, slippedHtml, waitingHtml, planHtml][review.step]?.() ?? '';
  const last = review.step === STEPS.length - 1;
  const next = STEPS[review.step + 1];
  return (
    `<div class="frame" style="grid-template-columns:minmax(0,1fr)"><section class="main review"><h2 class="title">Weekly review</h2><p class="meta">Step ${review.step + 1} of ${STEPS.length}. Each change is made in your own notes, and you can stop at any point.</p>${stepBar()}` +
    (review.error ? `<div class="notice err small">${esc(review.error)}</div>` : '') +
    `<div class="rv-body">${body}</div>` +
    `<div class="row-gap"><button class="btn" data-rv-prev${review.step === 0 ? ' disabled' : ''}>Back</button>${last ? '<button class="btn primary" data-rv-finish>Finish</button>' : `<button class="btn primary" data-rv-next>Next: ${esc(next ?? '')}</button>`}<span class="muted small" id="rv-count">${review.changes ? `${review.changes} change${review.changes === 1 ? '' : 's'} made` : ''}</span></div></section></div>`
  );
}

async function run(fn: () => Promise<unknown>, handled?: Omit<Handled, 'step'>): Promise<void> {
  review.error = '';
  try {
    await fn();
    review.changes++;
    if (handled) review.handled = [...review.handled.filter((h) => h.id !== handled.id), { ...handled, step: review.step }];
  } catch (e) {
    const friendly = writeFailure(e);
    if (friendly) await rescan();
    review.error = friendly ?? `Could not save that change. ${errorMessage(e)}`;
  }
  render();
}

export async function click(target: HTMLElement): Promise<boolean> {
  const { storage, index } = state;
  const get = (attr: string): string | undefined => (target.closest(`[${attr}]`) as HTMLElement | null)?.getAttribute(attr) ?? undefined;
  const step = get('data-rv-step');
  if (step !== undefined) {
    review.step = Number(step);
    render();
    return true;
  }
  if (target.closest('[data-rv-next]')) {
    review.step = Math.min(STEPS.length - 1, review.step + 1);
    render();
    return true;
  }
  if (target.closest('[data-rv-prev]')) {
    review.step = Math.max(0, review.step - 1);
    render();
    return true;
  }
  if (target.closest('[data-rv-finish]')) {
    homeNotice.text = `Weekly review done. ${review.changes} change${review.changes === 1 ? '' : 's'} made.`;
    state.screen = 'home';
    render();
    return true;
  }
  if (!storage || !index) return false;
  const file = get('data-rv-file');
  if (file) {
    const d = draftFor(file);
    await run(() => fileItem(storage, index, file, { project: d.project || undefined, tags: d.tags.split(/[\s,]+/).filter(Boolean) }));
    review.draft.delete(file);
    return true;
  }
  const due = get('data-rv-due');
  if (due !== undefined) {
    const [id, date] = due.split('|');
    const task = index.getTask(id ?? '');
    if (task) {
      const was = task.due ?? null;
      const label = quickDates().find(([, d]) => d === date)?.[0];
      await run(() => reschedule(storage, index, task, date || null), {
        id: task.id,
        title: task.title,
        what: date ? (label ? `moved to ${label}` : `moved to ${fmtDate(date)}`) : 'date removed',
        undo: { due: was },
      });
    }
    return true;
  }
  const done = get('data-rv-done');
  if (done) {
    const task = index.getTask(done);
    if (task)
      await run(() => finish(storage, index, task, today()), {
        id: task.id,
        title: task.title,
        what: review.step === 2 ? 'arrived' : 'marked done',
        undo: { done: true },
      });
    return true;
  }
  const undo = get('data-rv-undo');
  if (undo) {
    const h = review.handled.find((x) => x.id === undo);
    const task = index.getTask(undo);
    if (h && task) {
      await run(() => ('due' in h.undo ? reschedule(storage, index, task, h.undo.due) : setTaskDone(storage, index, undo, false)));
      review.handled = review.handled.filter((x) => x.id !== undo);
      render();
    }
    return true;
  }
  return false;
}

export function input(e: Event): boolean {
  const t = e.target as HTMLInputElement;
  const tags = t.dataset.rvTags;
  if (tags) {
    review.draft.set(tags, { ...draftFor(tags), tags: t.value });
    return true;
  }
  return false;
}

export function change(e: Event): boolean {
  const t = e.target as HTMLSelectElement;
  const proj = t.dataset.rvProject;
  if (proj) {
    review.draft.set(proj, { ...draftFor(proj), project: t.value });
    return true;
  }
  const date = t.dataset.rvDate;
  if (date && t.value) {
    const { storage, index } = state;
    const task = index?.getTask(date);
    if (storage && index && task)
      void run(() => reschedule(storage, index, task, t.value), {
        id: task.id,
        title: task.title,
        what: `moved to ${fmtDate(t.value)}`,
        undo: { due: task.due ?? null },
      });
    return true;
  }
  const plan = t.dataset.rvPlan;
  if (plan && t.value) {
    const { storage, index } = state;
    const task = index?.getTask(plan);
    if (storage && index && task) void run(() => reschedule(storage, index, task, t.value));
    return true;
  }
  return false;
}
