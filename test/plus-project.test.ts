import { describe, expect, it } from 'vitest';
import { hubTasks, portfolio } from '../src/hub';
import { VaultIndex } from '../src/index';
import { MemoryStorage } from '../src/memory-storage';
import { parseNote } from '../src/parse';
import { ALL_PROJECTS, nextActions, projectContents, projectDashboard } from '../src/projects';
import { makeTaskNote } from '../src/tasklink';

const TODAY = '2026-12-01';
const meta = { mtime: 1, size: 1 };
const task = (rest: string) => parseNote('a.md', `- [ ] ${rest}\n`, meta).tasks[0]!;

describe('reading +project on a task line', () => {
  it('reads +name as the project, keeps it out of the title, and ignores +3d, rec:+1w and C++', () => {
    const t = task('Draft the JD +transformhj @sam #hiring due:2026-12-04');
    expect(t.projects).toEqual(['transformhj']);
    expect(t.title).toBe('Draft the JD');
    expect(t.who).toEqual(['@sam']);
    expect(task('Plan +Website +site').projects).toEqual(['website', 'site']);
    expect(task('Water plants rec:+1w').projects).toEqual([]);
    expect(task('Remind me +3d').projects).toEqual([]);
    expect(task('Learn C++ basics').projects).toEqual([]);
    expect(task('Add 1+1 to the sheet').projects).toEqual([]);
  });
});

const FILES: Record<string, string> = {
  'projects/transformhj/index.md': '---\ntitle: transformhj\ntype: project\nactive: true\n---\n# transformhj\n',
  'projects/other/index.md': '---\ntitle: Other thing\ntype: project\nactive: true\n---\n# Other\n- [ ] Inside other\n',
  'meetings/2026-12-01 PMO.md':
    '---\ntitle: PMO\ntype: meeting\ndate: 2026-12-01\nproject: other\n---\n- [ ] Create a diagram +transformhj @adam-beltz due:2026-12-05\n- [ ] Ordinary line in the meeting\n- [ ] Names nothing real +nosuchproject\n',
  'notes/loose.md': '- [ ] Loose task +transformhj\n- [x] Finished one +transformhj\n',
};
const load = async () => {
  const index = new VaultIndex(new MemoryStorage(FILES));
  await index.scan();
  return index;
};

describe('a task that names a project belongs to it', () => {
  it("is in that project's task list although its note is elsewhere, and still in its note's project too", async () => {
    const index = await load();
    const titles = (p: string) =>
      hubTasks(index, p)
        .map((t) => t.item.title)
        .sort();
    expect(titles('projects/transformhj/index.md')).toEqual(['Create a diagram', 'Finished one', 'Loose task']);
    expect(titles('projects/other/index.md')).toEqual(['Create a diagram', 'Inside other', 'Names nothing real', 'Ordinary line in the meeting']);
  });

  it('counts in the project page, its contents, its next action and the portfolio', async () => {
    const index = await load();
    const path = 'projects/transformhj/index.md';
    const dash = projectDashboard(index, path, TODAY)!;
    expect(dash.total).toBe(3);
    expect(dash.done).toBe(1);
    expect(dash.open.map((t) => t.title).sort()).toEqual(['Create a diagram', 'Loose task']);
    expect(
      projectContents(index, path)
        .tasks.map((t) => t.title)
        .sort(),
    ).toEqual(['Create a diagram', 'Loose task']);
    expect(nextActions(index, TODAY).get(path)?.title).toBe('Create a diagram'); // dated, so before the undated one
    const row = portfolio(index, TODAY).find((r) => r.project.title === 'transformhj')!;
    expect(row).toMatchObject({ total: 3, done: 1, open: 2 });
  });

  it('shows the project in the all-tasks list, so the task is not in the Inbox view', async () => {
    const index = await load();
    const all = hubTasks(index, ALL_PROJECTS);
    expect(all.find((t) => t.item.title === 'Loose task')?.projects).toEqual(['transformhj']);
    expect(all.find((t) => t.item.title === 'Create a diagram')?.projects?.sort()).toEqual(['Other thing', 'transformhj']);
    expect(all.find((t) => t.item.title === 'Names nothing real')?.projects).toEqual(['Other thing']); // an unknown +name does nothing
  });

  it('is not counted twice when it names the project its own note is already in', async () => {
    const index = new VaultIndex(new MemoryStorage({ ...FILES, 'projects/transformhj/n.md': '- [ ] Same project +transformhj\n' }));
    await index.scan();
    expect(hubTasks(index, 'projects/transformhj/index.md').filter((t) => t.item.title === 'Same project')).toHaveLength(1);
  });

  it('a project named on the line is where "Make this its own task note" files the new note', async () => {
    const store = new MemoryStorage(FILES);
    const index = new VaultIndex(store);
    await index.scan();
    const r = await makeTaskNote(store, index, 'meetings/2026-12-01 PMO.md:7', TODAY);
    expect(r.path).toBe('projects/transformhj/tasks/Create a diagram.md');
    expect(await store.read(r.path)).toContain('project: transformhj');
    expect(await store.read('meetings/2026-12-01 PMO.md')).toContain('- [ ] [[Create a diagram]]');
  });
});
