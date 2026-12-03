import { expect, test } from '@playwright/test';
import { localDate, nav, noteItem, openVault, readFile, readFileOrEmpty } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/');
});

const meeting = (title: string, date: string, body: string): string => `---\ntitle: ${title}\ntype: meeting\ndate: ${date}\ntags: [meeting]\n---\n${body}`;
const TOPIC_PATH = 'topics/Zaelab UAT.md';
const topicText = (tags: string): string => `---\ntitle: Zaelab UAT\ntype: topic\n${tags}---\n## Where we are\nScripts drafted.\n`;
const FILES = (tags: string): Record<string, string> => ({
  [TOPIC_PATH]: topicText(tags),
  'meetings/2026-11-30 UAT prep.md': meeting(
    '2026.11.30 UAT prep',
    '2026-11-30',
    '## Agenda\n- [[Zaelab UAT]]\n  - Agreed to review one ticket at a time\n\n## Action items\n- [ ] Review THB-388 #zaelab-uat @adam due:2026-12-01\n',
  ),
  'meetings/2026-12-02 BI Team.md': meeting(
    '2026.12.02 BI Team',
    '2026-12-02',
    '## Notes\nStyle guide arrives Thursday #zaelab-uat\n  - then reviews can start\n',
  ),
  'meetings/Later.md': meeting('Later meeting', localDate(10), '- [[Zaelab UAT]]\n  - planned for later\n'),
  'journal/2026-12-02.md': '---\ntitle: 2026-12-02\ntype: journal\ndate: 2026-12-02\n---\n- [ ] Chase the style guide #zaelab-uat due:2026-12-04\n',
  'notes/Release checklist.md': '# Release checklist\nSee [[Zaelab UAT]] before shipping.\n',
});

async function openTopic(page: import('@playwright/test').Page, tags: string) {
  const dir = await openVault(page, FILES(tags));
  await nav(page, 'Notes').click();
  await (await noteItem(page, /^Zaelab UAT$/)).first().click();
  await expect(page.locator('.cm-content')).toContainText('Scripts drafted.');
  return dir;
}

test('a topic opens on a Context tab that collects its open tasks and the meetings that discussed it, and writes nothing', async ({ page }) => {
  const dir = await openTopic(page, 'tags: [zaelab-uat]\n');
  const tab = page.getByRole('tab', { name: /^Context/ });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  const side = page.locator('#note-side');
  await expect(side).toContainText('Nothing here is saved in this file');
  await expect(side).toContainText('#zaelab-uat');
  // Open actions: the tagged task in a meeting and the tagged task in a journal day.
  await expect(side.locator('h2', { hasText: 'Open actions' })).toContainText('2');
  await expect(side).toContainText('Review THB-388');
  await expect(side).toContainText('Chase the style guide');
  // Discussed in: newest first, with what was written under the link or the tag. A meeting still ahead is not counted.
  await expect(side.locator('h2', { hasText: 'Discussed in' })).toContainText('2');
  const mentions = side.locator('.tmention');
  await expect(mentions).toHaveCount(2);
  await expect(mentions.first()).toContainText('2026.12.02 BI Team');
  await expect(mentions.first()).toContainText('Style guide arrives Thursday');
  await expect(mentions.first()).toContainText('then reviews can start');
  await expect(mentions.nth(1)).toContainText('Agreed to review one ticket at a time');
  await expect(side.locator('.tmention', { hasText: 'Later meeting' })).toHaveCount(0); // it is listed below as a note that links here, but it has not discussed anything yet
  await expect(side.locator('h2', { hasText: 'Also mentioned in' })).toBeVisible();
  await expect(side).toContainText('Release checklist');
  // Nothing was written into the topic file.
  expect(await readFile(page, dir, TOPIC_PATH)).toBe(topicText('tags: [zaelab-uat]\n'));
});

test('a topic that claims no tag offers to claim one, and claiming it adds one line and pulls in the tagged tasks', async ({ page }) => {
  const dir = await openTopic(page, '');
  const side = page.locator('#note-side');
  await expect(side.locator('h2', { hasText: 'Open actions' })).toContainText('0');
  await expect(side).toContainText('To collect tagged tasks and lines too');
  await page.getByRole('button', { name: 'Claim #zaelab-uat' }).click();
  await expect.poll(() => readFileOrEmpty(page, dir, TOPIC_PATH)).toBe(topicText('tags: [zaelab-uat]\n'));
  await expect(side.locator('h2', { hasText: 'Open actions' })).toContainText('2');
  await expect(side).toContainText('Chase the style guide');
  await expect(side.getByRole('button', { name: /^Claim/ })).toHaveCount(0);
});

test('a note that is not a topic has no Context tab, and choosing another tab on a topic is respected', async ({ page }) => {
  await openTopic(page, 'tags: [zaelab-uat]\n');
  await page.getByRole('tab', { name: /^Properties/ }).click();
  await expect(page.locator('#note-side .props')).toBeVisible();
  await (await noteItem(page, /^Release checklist$/)).first().click();
  await expect(page.getByRole('tab', { name: /^Context/ })).toHaveCount(0);
  await expect(page.locator('#note-side .props, #note-side .notice').first()).toBeVisible();
});

test('a task in the Context list opens its note, and the Topics screen counts what the tag collected', async ({ page }) => {
  await openTopic(page, 'tags: [zaelab-uat]\n');
  await page.locator('#note-side').getByRole('button', { name: 'Chase the style guide' }).click();
  await expect(page.locator('.cm-content')).toContainText('Chase the style guide');
  await nav(page, 'Topics').click();
  const row = page.locator('.topics-t tbody tr', { hasText: 'Zaelab UAT' });
  await expect(row).toContainText('2'); // two meetings and two open actions
});
