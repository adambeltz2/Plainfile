import { fmtDate } from '../src/dates';
import { listTopics, QUIET_DAYS, topicDetail, type Topic } from '../src/meetings';
import { render, state, today } from './store';
import { openTemplate } from './newmenu';
import { openTaskRow, row, toggleTask } from './tasks';
import { esc } from './util';

/**
 * Topics: the notes you keep up to date about a subject, with when a meeting last discussed each one and what is still open. It is a
 * view over your files (the links in meeting notes, their dates, and open tasks), so there is nothing to maintain.
 */
export const topicsState = { sort: 'quiet' as 'quiet' | 'recent' | 'name', path: '' };

const label = (d: string): string => fmtDate(d);

/** "Last discussed" as a chip: dashed when nobody has discussed it for more than two weeks. */
function lastChip(t: Topic): string {
  if (!t.last || t.quietDays === undefined) return '<span class="chip quiet">not yet</span>';
  const quiet = t.quietDays > QUIET_DAYS;
  return `<span class="chip${quiet ? ' dashed' : ''}"${quiet ? ` title="Not discussed for ${t.quietDays} days"` : ''}>${esc(label(t.last))}${quiet ? ` · ${t.quietDays} days` : ''}</span>`;
}

function sorted(topics: Topic[]): Topic[] {
  const never = (t: Topic): number => (t.quietDays === undefined ? Number.MAX_SAFE_INTEGER : t.quietDays);
  const by = {
    quiet: (a: Topic, b: Topic) => never(b) - never(a),
    recent: (a: Topic, b: Topic) => never(a) - never(b),
    name: (a: Topic, b: Topic) => a.title.localeCompare(b.title),
  }[topicsState.sort];
  return [...topics].sort((a, b) => by(a, b) || a.title.localeCompare(b.title));
}

function detail(path: string): string {
  const idx = state.index;
  const d = idx ? topicDetail(idx, path, today()) : undefined;
  if (!d) return '';
  return (
    `<div class="notice topic-detail" aria-label="${esc(d.topic.title)}"><div class="row-gap" style="margin:0"><b>${esc(d.topic.title)}</b><span class="mono small muted">${esc(d.topic.path)}</span>` +
    `<button class="btn small primary" data-open="${esc(d.topic.path)}">Open the note</button><button class="btn small" data-topics-close>Close</button></div>` +
    '<h3 style="margin:12px 0 4px">Discussed in</h3>' +
    (d.meetings.length
      ? `<ul class="plain small">${d.meetings.map((m) => `<li><button class="link" data-open="${esc(m.path)}">${esc(m.date ? `${m.date} ` : '')}${esc(m.title)}</button></li>`).join('')}</ul>`
      : '<p class="muted small" style="margin:0">No meeting has discussed it yet. Link it from a meeting note: <code>[[' +
        esc(d.topic.title) +
        ']]</code>.</p>') +
    '<h3 style="margin:12px 0 4px">Open actions</h3>' +
    (d.actions.length
      ? `<ul class="tasks">${d.actions.map((t) => row(t)).join('')}</ul><p class="muted small" style="margin:4px 0 0">Tasks on a line that links the topic, indented under a list item that does, or written in the topic note.</p>`
      : '<p class="muted small" style="margin:0">Nothing open.</p>') +
    '</div>'
  );
}

export function html(): string {
  const idx = state.index;
  if (!idx) return '';
  const topics = listTopics(idx, today());
  const head = `<h2 class="title">Topics</h2><p class="meta">${topics.length} topic${topics.length === 1 ? '' : 's'}: notes of <code>type: topic</code> or in a <code>topics/</code> folder. Worked out from the links in your meeting notes.</p>`;
  if (!topics.length)
    return `<div class="frame" style="grid-template-columns:minmax(0,1fr)"><section class="main topics">${head}<div class="empty">No topics yet. A topic is a note you keep up to date about a subject, such as <code>topics/Hiring plan.md</code> with <code>type: topic</code>. <button class="btn small primary" data-topics-new>+ Topic</button> Then link it from a meeting note with <code>[[Hiring plan]]</code>.</div></section></div>`;
  const sort = (id: typeof topicsState.sort, text: string): string =>
    `<button class="btn small" data-topics-sort="${id}" aria-pressed="${topicsState.sort === id}">${text}</button>`;
  const rows = sorted(topics)
    .map(
      (t) =>
        `<tr><td><button class="link" data-open="${esc(t.path)}"><b>${esc(t.title)}</b></button></td><td>${lastChip(t)}</td>` +
        `<td><button class="link" data-topic="${esc(t.path)}" aria-expanded="${topicsState.path === t.path}" title="See the meetings and open actions">${t.meetings} meeting${t.meetings === 1 ? '' : 's'}</button></td>` +
        `<td>${t.open || '–'}</td><td class="small muted">${esc(t.series.join(', ') || '–')}</td></tr>`,
    )
    .join('');
  return (
    `<div class="frame" style="grid-template-columns:minmax(0,1fr)"><section class="main topics">${head}` +
    `<div class="row-gap" style="margin:8px 0"><span class="small muted">Sort</span>${sort('quiet', 'Longest quiet first')}${sort('recent', 'Most recent')}${sort('name', 'Name')}<button class="btn small primary" data-topics-new>+ Topic</button></div>` +
    '<div class="table-wrap"><table class="portfolio topics-t"><thead><tr><th>Topic</th><th>Last discussed</th><th>Meetings</th><th>Open actions</th><th>Series</th></tr></thead>' +
    `<tbody>${rows}</tbody></table></div>` +
    `<p class="muted small">A dashed date means no meeting has discussed the topic for more than ${QUIET_DAYS} days. Open a meeting note and choose Next meeting… to put quiet topics on its agenda.</p>` +
    (topicsState.path ? detail(topicsState.path) : '') +
    '</section></div>'
  );
}

export function openList(): void {
  topicsState.path = '';
}

export async function click(target: HTMLElement): Promise<boolean> {
  const pick = target.closest<HTMLElement>('[data-topic]')?.dataset.topic;
  if (pick) {
    topicsState.path = topicsState.path === pick ? '' : pick;
    render();
    return true;
  }
  if (target.closest('[data-topics-close]')) {
    topicsState.path = '';
    render();
    return true;
  }
  const sort = target.closest<HTMLElement>('[data-topics-sort]')?.dataset.topicsSort as typeof topicsState.sort | undefined;
  if (sort) {
    topicsState.sort = sort;
    render();
    return true;
  }
  if (target.closest('[data-topics-new]')) {
    openTemplate('Topic');
    return true;
  }
  const tg = target.closest<HTMLElement>('[data-toggle]')?.dataset.toggle;
  if (tg) {
    await toggleTask(tg);
    return true;
  }
  return openTaskRow(target);
}
