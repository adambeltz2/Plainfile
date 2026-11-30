import { fmtDate } from '../src/dates';
import { applyFilters, type Filters, type HubTask } from '../src/hub';
import { addDays, notStarted } from '../src/query';
import { justDone, today } from './store';
import { esc } from './util';

export const COLS: [string, string][] = [
  ['todo', 'To do'],
  ['doing', 'Doing'],
  ['waiting', 'Waiting'],
  ['done', 'Done'],
];

/** The board: a column per status, a card per task. The Done column ignores the date view, so it is never empty because of it. */
export function boardHtml(all: HubTask[], filters: Filters): string {
  const f = { ...filters, hideDone: false };
  const open = applyFilters(all, f, justDone, today());
  // The Done column ignores the date view (Overdue, Today, Upcoming, No date): a finished task is not due any more, so a date view would empty it.
  const finished = applyFilters(all, { ...f, due: undefined }, justDone, today()).filter((t) => t.status === 'done');
  const vis = [...open.filter((t) => t.status !== 'done'), ...finished];
  // Columns that hold cards share the room; an empty one stays slim, so three cards do not sit in a narrow strip.
  const sizes = COLS.map(([key]) => (vis.some((t) => t.status === key) ? '1fr' : '0.45fr'));
  return (
    `<div class="hub-cols" style="--cols:${sizes.map((x) => `minmax(0,${x})`).join(' ')}">` +
    COLS.map(([key, label], ci) => {
      const cards = vis
        .filter((t) => t.status === key)
        .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.item.title.localeCompare(b.item.title));
      return (
        `<div class="hub-col" data-col="${key}"><h3>${label} <span class="n">${cards.length}</span></h3>` +
        cards
          .slice(0, 60)
          .map((t) => {
            const file = t.item.kind === 'file';
            const prev = COLS[ci - 1]?.[0];
            const next = COLS[ci + 1]?.[0];
            return (
              `<div class="hub-card" data-card-open="${esc(t.item.path)}" data-line="${t.item.line}"><div class="t">${esc(t.item.title)}</div><div class="chips">${t.due ? `<span class="chip${t.due < today() && t.status !== 'done' && !notStarted(t.item, today()) ? ' late' : ''}">${esc(fmtDate(t.due))}</span>` : ''}${t.people.map((p) => `<span class="chip mono">@${esc(p)}</span>`).join('')}${t.phase ? `<span class="chip quiet">${esc(t.phase)}</span>` : ''}</div>` +
              `<div class="hub-move">${prev ? `<button class="btn small" data-hub-move="${esc(t.item.id)}|${prev}" aria-label="Move to ${prev}">←</button>` : ''}<button class="btn small" data-open="${esc(t.item.path)}" data-line="${t.item.line}">Open</button>${next ? `<button class="btn small" data-hub-move="${esc(t.item.id)}|${next}" aria-label="Move to ${next}">→</button>` : ''}${!file ? `<button class="cb" data-toggle="${esc(t.item.id)}" aria-pressed="${t.status === 'done'}" aria-label="${t.status === 'done' ? 'Mark not done' : 'Mark done'}: ${esc(t.item.title)}">${t.status === 'done' ? '✓' : ''}</button>` : ''}</div></div>`
            );
          })
          .join('') +
        (cards.length === 0 ? '<p class="muted small">Nothing here.</p>' : '') +
        '</div>'
      );
    }).join('') +
    '</div>'
  );
}

/** Monday of the week a date falls in. */
function monday(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return addDays(iso, -((d.getUTCDay() + 6) % 7));
}

/** The timeline: eight weeks across, a row per phase. */
export function timelineHtml(all: HubTask[], filters: Filters): string {
  const vis = applyFilters(all, filters, justDone, today());
  const t0 = monday(today());
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(t0, i * 7));
  // A task that has not started yet sits no earlier than its start date, so it is never in the Overdue column.
  const when = (t: HubTask): string | undefined => (t.due && notStarted(t.item, today()) && t.item.start && t.due < t.item.start ? t.item.start : t.due);
  const bucket = (t: HubTask): number => {
    const d = when(t);
    return !d ? 9 : d < t0 ? 0 : d >= addDays(t0, 56) ? 10 : 1 + Math.floor((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${t0}T00:00:00Z`)) / (7 * 86400000));
  };
  const phases = [...new Set(vis.map((t) => t.phase ?? ''))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
  const heads = ['Overdue', ...weeks.map((w) => fmtDate(w).replace(/^\w+ /, '')), 'No date', 'Later'];
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  let h = `<div class="hub-tl" style="grid-template-columns:7rem repeat(${heads.length}, minmax(5.5rem, 1fr))"><div class="h"></div>${heads.map((x) => `<div class="h">${esc(x)}</div>`).join('')}`;
  for (const p of phases) {
    h += `<div class="rowh">${esc(p || 'No phase')}</div>`;
    for (const b of order) {
      const cell = vis.filter((t) => (t.phase ?? '') === p && bucket(t) === b).sort((a, c) => (a.due ?? '').localeCompare(c.due ?? ''));
      h += `<div class="cell${b === 0 && cell.length ? ' late' : ''}">${cell
        .slice(0, 4)
        .map(
          (t) =>
            `<button class="tlitem${t.status === 'done' ? ' done' : ''}" data-open="${esc(t.item.path)}" data-line="${t.item.line}" title="${esc(t.item.title)}${t.due ? ` · ${esc(fmtDate(t.due))}` : ''}">${esc(t.item.title)}</button>`,
        )
        .join('')}${cell.length > 4 ? `<span class="muted small">+${cell.length - 4} more</span>` : ''}</div>`;
    }
  }
  return `${h}</div>${phases.length ? '' : '<div class="empty">No tasks match.</div>'}`;
}
