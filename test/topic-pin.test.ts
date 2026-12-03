import { describe, expect, it } from 'vitest';
import { VaultIndex } from '../src/index';
import { MemoryStorage } from '../src/memory-storage';
import { HEALTH_QUIET_DAYS, createTopicForTag, titleForTag, topicHealth } from '../src/meetings';
import { pinnedLine, pinToTopic } from '../src/topicpin';

const TOPIC =
  '---\ntitle: Zaelab UAT\ntype: topic\ntags: [zaelab-uat]\n---\n## Where we are\nScripts drafted.\n\n## Decisions\n- Earlier decision\n\n## Notes\nmore\n';
const LINE = pinnedLine('Review one ticket at a time', '2026-11-30 UAT prep');

describe('pinning a line to a topic', () => {
  it('writes a plain list line with a link back', () => {
    expect(LINE).toBe('- Review one ticket at a time ([[2026-11-30 UAT prep]])');
  });

  it('adds the line after the last thing under Decisions, and changes nothing else', () => {
    const out = pinToTopic(TOPIC, LINE);
    expect(out).toBe(TOPIC.replace('- Earlier decision\n', `- Earlier decision\n${LINE}\n`));
  });

  it('puts it directly under an empty Decisions heading', () => {
    const t = '---\ntype: topic\n---\n## Decisions\n\n## Notes\nx\n';
    expect(pinToTopic(t, LINE)).toBe(`---\ntype: topic\n---\n## Decisions\n${LINE}\n\n## Notes\nx\n`);
  });

  it('adds a Decisions heading at the end when there is none', () => {
    expect(pinToTopic('---\ntype: topic\n---\nText.\n', LINE)).toBe(`---\ntype: topic\n---\nText.\n\n## Decisions\n${LINE}\n`);
    expect(pinToTopic('Text without a trailing newline', LINE)).toBe(`Text without a trailing newline\n\n## Decisions\n${LINE}\n`);
  });

  it('does nothing the second time, so a line is never pinned twice', () => {
    const once = pinToTopic(TOPIC, LINE);
    expect(pinToTopic(once, LINE)).toBe(once);
  });

  it('keeps Windows line endings, and ignores a heading-like value in the frontmatter', () => {
    const crlf = TOPIC.replace(/\n/g, '\r\n');
    const out = pinToTopic(crlf, LINE);
    expect(out).toBe(crlf.replace('- Earlier decision\r\n', `- Earlier decision\r\n${LINE}\r\n`));
    expect(pinToTopic('---\ntitle: "# Decisions"\n---\nbody\n', LINE)).toContain('\n\n## Decisions\n');
  });

  it('uses a matching heading of any level, and stops at the next heading of the same or higher level', () => {
    const t = '# Topic\n### Decisions\n- a\n#### Detail\n- deeper\n### Next\nz\n';
    expect(pinToTopic(t, LINE)).toBe('# Topic\n### Decisions\n- a\n#### Detail\n- deeper\n' + LINE + '\n### Next\nz\n');
  });
});

const meeting = (title: string, date: string, body: string) => `---\ntitle: ${title}\ntype: meeting\ndate: ${date}\n---\n${body}`;
async function setup(files: Record<string, string>) {
  const store = new MemoryStorage(files);
  const index = new VaultIndex(store);
  await index.scan();
  return { store, index };
}

describe('topic checks for Vault health', () => {
  const TODAY = '2026-12-03';
  it('finds a tag used in two or more meetings that no topic claims, and leaves out claimed and general ones', async () => {
    const { index } = await setup({
      'topics/Zaelab UAT.md': '---\ntitle: Zaelab UAT\ntype: topic\ntags: [zaelab-uat]\n---\n',
      'meetings/a.md': meeting('A', '2026-11-30', '- [ ] x #vendor-x\n- y #zaelab-uat\n- z #followup\n- w #meeting\n'),
      'meetings/b.md': meeting('B', '2026-12-01', 'line #vendor-x again #once\n'),
      'meetings/c.md': meeting('C', '2026-12-02', '- #vendor-x third\n'),
    });
    const h = topicHealth(index, TODAY);
    expect(h.strayTags).toEqual([{ tag: 'vendor-x', lines: 3, meetings: 3 }]);
  });

  it('does not flag a tag that matches a topic by name, or one used in a single meeting', async () => {
    const { index } = await setup({
      'topics/Vendor X.md': '---\ntitle: Vendor X\ntype: topic\n---\n',
      'meetings/a.md': meeting('A', '2026-11-30', '#vendor-x one\n#solo\n'),
      'meetings/b.md': meeting('B', '2026-12-01', '#vendor-x two\n'),
    });
    expect(topicHealth(index, TODAY).strayTags).toEqual([]);
  });

  it('lists a topic with open actions that has been quiet for over a month, and not one with nothing open or one discussed lately', async () => {
    const { index } = await setup({
      'topics/Old.md': '---\ntitle: Old\ntype: topic\n---\n- [ ] still open\n',
      'topics/Tidy.md': '---\ntitle: Tidy\ntype: topic\n---\ntext\n',
      'topics/Fresh.md': '---\ntitle: Fresh\ntype: topic\n---\n- [ ] open\n',
      'meetings/sept.md': meeting('O', '2026-09-01', '- [[Old]]\n- [[Tidy]]\n'),
      'meetings/dec.md': meeting('F', '2026-12-01', '- [[Fresh]]\n'),
    });
    const q = topicHealth(index, TODAY).quietTopics;
    expect(q.map((x) => x.title)).toEqual(['Old']);
    expect(q[0]!.days).toBeGreaterThan(HEALTH_QUIET_DAYS);
    expect(q[0]!.open).toBe(1);
  });

  it('makes a topic that claims the tag, with a readable title, and never overwrites a note', async () => {
    expect(titleForTag('zaelab-uat')).toBe('Zaelab Uat');
    const { store, index } = await setup({ 'topics/Zaelab Uat.md': 'mine' });
    const path = await createTopicForTag(store, index, 'zaelab-uat', TODAY);
    expect(path).toBe('topics/Zaelab Uat 2.md');
    expect(await store.read('topics/Zaelab Uat.md')).toBe('mine');
    const text = await store.read(path);
    expect(text).toContain('type: topic');
    expect(text).toContain('tags: [zaelab-uat]');
    expect(text).toContain('## Decisions');
  });
});

describe('the topic checks are kept until something changes', () => {
  it('reuse the answer while nothing changed, and see a new meeting at once', async () => {
    const { store, index } = await setup({
      'meetings/a.md': meeting('A', '2026-11-30', '#vendor-x one\n'),
      'meetings/b.md': meeting('B', '2026-12-01', '#vendor-x two\n'),
    });
    const a = topicHealth(index, '2026-12-03');
    expect(topicHealth(index, '2026-12-03')).toBe(a);
    expect(a.strayTags.map((s) => s.tag)).toEqual(['vendor-x']);
    await store.create('meetings/c.md', meeting('C', '2026-12-02', '#other-tag a\n'));
    await store.create('meetings/d.md', meeting('D', '2026-12-02', '#other-tag b\n'));
    await index.scan();
    const b = topicHealth(index, '2026-12-03');
    expect(b).not.toBe(a);
    expect(b.strayTags.map((s) => s.tag).sort()).toEqual(['other-tag', 'vendor-x']);
  });
});
