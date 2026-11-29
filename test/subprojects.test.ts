import { describe, expect, it } from 'vitest';
import { hubTasks } from '../src/hub';
import { VaultIndex } from '../src/index';
import { MemoryStorage } from '../src/memory-storage';
import { listProjects, openSubProjects, projectNotes, projectDashboard, setNotProject, setProjectActive, subProjects } from '../src/projects';
import { renderTemplate, BUILT_IN } from '../src/templates';

const proj = (title: string, extra = '', body = ''): string => `---\ntitle: ${title}\ntype: project\nactive: true\n${extra}---\n${body}`;
const FILES: Record<string, string> = {
  'projects/site/index.md': proj('Site', 'sortOrder: 1\n', '- [ ] Site task\n'),
  'projects/site/media/index.md': proj('Media', '', '- [ ] Media task\n'),
  'projects/site/media/assets/index.md': proj('Assets', '', '- [ ] Asset task\n'),
  'projects/site/launch/index.md': proj('Launch', '', '- [ ] Launch task\n'),
  'projects/other/index.md': proj('Other', 'sortOrder: 2\n', '- [ ] Other task\n'),
  'meetings/Review.md': '---\ntitle: Review\nproject: media\n---\n- [ ] Review task\n',
};

async function setup(files = FILES) {
  const storage = new MemoryStorage(files);
  const index = new VaultIndex(storage);
  await index.scan();
  return { storage, index };
}

describe('listProjects is worked out once per change, and stays right after one', () => {
  it('hands out copies, so a caller cannot change what the next call sees', async () => {
    const { index } = await setup();
    const first = listProjects(index);
    first[0]!.title = 'Changed';
    first[0]!.openTasks = 99;
    expect(listProjects(index)[0]!.title).toBe('Site');
    expect(listProjects(index)[0]!.openTasks).not.toBe(99);
  });
  it('sees a new note that names a project, a new sub-project, and a note that stops naming one', async () => {
    const { storage, index } = await setup();
    const open = (title: string): number => listProjects(index).find((p) => p.title === title)!.openTasks;
    const before = open('Other');
    storage.external('meetings/Sync.md', '---\ntitle: Sync\nproject: other\n---\n- [ ] Sync task\n');
    await index.scan();
    expect(open('Other')).toBe(before + 1);
    storage.external('meetings/Sync.md', '---\ntitle: Sync\nproject: site\n---\n- [ ] Sync task\n');
    await index.scan();
    expect(open('Other')).toBe(before);
    storage.external('projects/other/deep/index.md', proj('Deep', '', '- [ ] Deep task\n'));
    await index.scan();
    expect(listProjects(index).find((p) => p.title === 'Deep')?.parent).toBe('projects/other/index.md');
  });
});

describe('the project list agrees with what each project page covers', () => {
  it('counts the same open tasks and follow-ups as the notes a project covers', async () => {
    const files: Record<string, string> = {
      ...FILES,
      'projects/site/notes/a.md': '# A\n- [ ] A task\n- [x] done one\n#followup call back\n',
      'meetings/Two.md': '---\ntitle: Two\nproject: [site, other]\n---\n- [ ] Two task\n',
      'inbox/Loose.md': '---\nproject: Launch\n---\n- [ ] Loose task\n',
      'projects/old.md': '---\ntitle: Old\nactive: false\n---\n- [ ] Old task\n',
      'meetings/Old Sync.md': '---\nproject: old\n---\n- [ ] Old sync task\n',
    };
    const { index } = await setup(files);
    for (const p of listProjects(index)) {
      const notes = projectNotes(index, p.path);
      const open = notes.reduce((c, x) => c + x.tasks.filter((t) => t.state === ' ').length + (x.fileTask && !x.fileTask.done ? 1 : 0), 0);
      const follow = notes.reduce((c, x) => c + x.followups.length, 0);
      expect({ title: p.title, open: p.openTasks, follow: p.followups }).toEqual({ title: p.title, open, follow });
    }
    const open = (t: string): number => listProjects(index).find((p) => p.title === t)!.openTasks;
    expect(open('Old')).toBe(2); // its own line and the meeting that names it, though it has no folder
    expect(open('Site')).toBeGreaterThanOrEqual(8); // the folder, its sub-projects, and the meetings that name it
  });
});

describe('sub-projects', () => {
  it('lists a project folder inside another as its sub-project, one level deep, right after its parent', async () => {
    const { index } = await setup();
    const list = listProjects(index);
    expect(list.map((p) => p.title)).toEqual(['Site', 'Assets', 'Launch', 'Media', 'Other']);
    const parentOf = Object.fromEntries(list.map((p) => [p.title, p.parent]));
    expect(parentOf).toEqual({
      Site: undefined,
      Launch: 'projects/site/index.md',
      Media: 'projects/site/index.md',
      Assets: 'projects/site/index.md',
      Other: undefined,
    });
  });
  it('numbers only the top-level projects', async () => {
    const { index } = await setup();
    expect(Object.fromEntries(listProjects(index).map((p) => [p.title, p.number]))).toEqual({
      Site: 1,
      Launch: undefined,
      Media: undefined,
      Assets: undefined,
      Other: 2,
    });
  });
  it('counts a sub-project’s notes and tasks in its parent as well, including notes elsewhere that name it', async () => {
    const { index } = await setup();
    const site = projectDashboard(index, 'projects/site/index.md', '2026-11-24');
    expect(site?.open.map((t) => t.title).sort()).toEqual(['Asset task', 'Launch task', 'Media task', 'Review task', 'Site task']);
    const media = projectDashboard(index, 'projects/site/media/index.md', '2026-11-24');
    expect(media?.open.map((t) => t.title).sort()).toEqual(['Asset task', 'Media task', 'Review task']);
    expect(projectDashboard(index, 'projects/other/index.md', '2026-11-24')?.open.map((t) => t.title)).toEqual(['Other task']);
  });
  it('does not repeat a task under both projects when tasks are grouped by project', async () => {
    const { index } = await setup();
    const tasks = hubTasks(index, '*');
    const media = tasks.find((t) => t.item.title === 'Media task');
    expect(media?.projects).toEqual(['Media']);
    expect(tasks.find((t) => t.item.title === 'Asset task')?.projects).toEqual(['Assets']);
    expect(tasks.find((t) => t.item.title === 'Review task')?.projects).toEqual(['Media']);
  });
  it('lists the sub-projects and which are still open', async () => {
    const { index } = await setup();
    expect(subProjects(index, 'projects/site/index.md')).toHaveLength(3);
    expect(openSubProjects(index, 'projects/site/index.md').map((p) => p.title)).toEqual(['Assets', 'Launch', 'Media']);
    expect(subProjects(index, 'projects/other/index.md')).toEqual([]);
  });
});

describe('closing a project with sub-projects', () => {
  it('is refused while a sub-project is open, and changes nothing', async () => {
    const { storage, index } = await setup();
    const before = await storage.read('projects/site/index.md');
    await expect(setProjectActive(storage, index, 'projects/site/index.md', false, '2026-11-24')).rejects.toThrow(
      /Close out its sub-projects first: Assets, Launch, Media/,
    );
    expect(await storage.read('projects/site/index.md')).toBe(before);
  });
  it('is allowed once every sub-project is closed, and a sub-project can be closed on its own', async () => {
    const { storage, index } = await setup();
    for (const p of ['projects/site/launch/index.md', 'projects/site/media/index.md', 'projects/site/media/assets/index.md']) {
      expect((await setProjectActive(storage, index, p, false, '2026-11-24')).written).toBe(true);
    }
    expect(openSubProjects(index, 'projects/site/index.md')).toEqual([]);
    expect((await setProjectActive(storage, index, 'projects/site/index.md', false, '2026-11-24')).written).toBe(true);
  });
  it('lets a project without sub-projects close as before, and reopening a parent is never blocked', async () => {
    const { storage, index } = await setup();
    expect((await setProjectActive(storage, index, 'projects/other/index.md', false, '2026-11-24')).written).toBe(true);
    expect((await setProjectActive(storage, index, 'projects/other/index.md', true, '2026-11-24')).written).toBe(true);
  });
});

describe('the Sub-project template', () => {
  it('files a project folder inside the parent’s folder, with no project number', () => {
    const t = BUILT_IN.find((x) => x.name === 'Sub-project');
    expect(t).toBeDefined();
    const r = renderTemplate(t!, { projectDir: 'projects/site', title: 'Media Plan', goal: '' }, '2026-11-24');
    expect(r.path).toBe('projects/site/media-plan/index.md');
    expect(r.content).toContain('type: project');
    expect(r.content).not.toContain('sortOrder');
  });
});

describe('a folder with an index.md inside a project is a sub-project, even without project frontmatter', () => {
  const FILES2: Record<string, string> = {
    'projects/home-lab/index.md': '---\ntitle: Home Lab\ntype: project\nactive: true\n---\n',
    'projects/home-lab/minecraft-server/index.md': '---\ntitle: Minecraft Server\n---\n- [ ] Open the port\n',
    'projects/home-lab/jellyfin/index.md': '# Jellyfin Media Server\n- [ ] Add a library\n',
    'projects/home-lab/jellyfin/notes/index.md': '# Jellyfin notes\n',
    'projects/home-lab/loose.md': '# Loose note\n',
    'elsewhere/thing/index.md': '# Not under a project\n- [ ] Plain task\n',
  };

  it('lists them under the project, one level deep, in order, and not an index.md elsewhere', async () => {
    const { index } = await setup(FILES2);
    const list = listProjects(index);
    expect(list.map((p) => [p.title, p.parent ? 'sub' : 'top'])).toEqual([
      ['Home Lab', 'top'],
      ['Jellyfin Media Server', 'sub'],
      ['Jellyfin notes', 'sub'],
      ['Minecraft Server', 'sub'],
    ]);
    expect(list.find((p) => p.title === 'Jellyfin notes')?.parent).toBe('projects/home-lab/index.md');
    expect(subProjects(index, 'projects/home-lab/index.md').map((p) => p.title)).toEqual(['Jellyfin Media Server', 'Jellyfin notes', 'Minecraft Server']);
  });

  it('counts their tasks in the parent, and only the top-level project is numbered', async () => {
    const { index } = await setup(FILES2);
    const list = listProjects(index);
    expect(list.find((p) => p.title === 'Home Lab')).toMatchObject({ number: 1, openTasks: 2 });
    expect(list.find((p) => p.title === 'Minecraft Server')).toMatchObject({ openTasks: 1, active: true });
    expect(list.find((p) => p.title === 'Minecraft Server')?.number).toBeUndefined();
  });

  it('does not make a plain index.md a project when no project holds its folder', async () => {
    const { index } = await setup({ 'elsewhere/thing/index.md': '# Not under a project\n' });
    expect(listProjects(index)).toEqual([]);
  });

  it('follows an edit: a folder stops being a sub-project when its project is no longer one', async () => {
    const { storage, index } = await setup(FILES2);
    storage.external('projects/home-lab/index.md', '---\ntitle: Home Lab\n---\n');
    await index.scan();
    expect(listProjects(index)).toEqual([]);
  });
});

describe('opting a folder out of the sub-project list', () => {
  const FILES3: Record<string, string> = {
    'projects/home-lab/index.md': '---\ntitle: Home Lab\ntype: project\nactive: true\n---\n',
    'projects/home-lab/docs/index.md': '---\ntitle: Docs\ntype: wiki\n---\n',
    'projects/home-lab/notes/index.md': '---\ntitle: Notes\nproject: false\n---\n',
    'projects/home-lab/media/index.md': '---\ntitle: Media\ntags: [a]\n---\nBody line\n',
    'projects/home-lab/bare/index.md': '# Bare\n',
  };
  const titles = async (files: Record<string, string>) => {
    const { index } = await setup(files);
    return listProjects(index).map((p) => p.title);
  };

  it('leaves out an index that says it is something else (type: other than project, or project: false)', async () => {
    expect(await titles(FILES3)).toEqual(['Home Lab', 'Bare', 'Media']);
  });

  it('marks only folder-only sub-projects as implicit, so only they can be taken out', async () => {
    const { index } = await setup(FILES3);
    const by = (t: string) => listProjects(index).find((p) => p.title === t);
    expect(by('Home Lab')?.implicit).toBeUndefined();
    expect(by('Media')?.implicit).toBe(true);
  });

  it('Not a project adds one type: note line and leaves every other byte alone', async () => {
    const { storage, index } = await setup(FILES3);
    const r = await setNotProject(storage, index, 'projects/home-lab/media/index.md');
    expect(await storage.read('projects/home-lab/media/index.md')).toBe('---\ntitle: Media\ntags: [a]\ntype: note\n---\nBody line\n');
    expect(r).toMatchObject({ written: true, after: 'type: note' });
    expect(listProjects(index).map((p) => p.title)).toEqual(['Home Lab', 'Bare']);
  });

  it('works on a note with no frontmatter, and refuses a note that is a project by its own frontmatter', async () => {
    const { storage, index } = await setup(FILES3);
    await setNotProject(storage, index, 'projects/home-lab/bare/index.md');
    expect(await storage.read('projects/home-lab/bare/index.md')).toBe('---\ntype: note\n---\n# Bare\n');
    await expect(setNotProject(storage, index, 'projects/home-lab/index.md')).rejects.toThrow(/marked as a project/);
  });
});
