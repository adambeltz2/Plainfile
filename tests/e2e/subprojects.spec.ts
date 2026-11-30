import { expect, test } from '@playwright/test';
import { listFiles, nav, openVault, readFile } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const proj = (title: string, active = true): string => `---\ntitle: ${title}\ntype: project\nactive: ${active}\n---\n- [ ] ${title} task\n`;

async function openSite(page: import('@playwright/test').Page, files: Record<string, string>): Promise<string> {
  const dir = await openVault(page, { 'projects/site/index.md': proj('Site'), ...files });
  await nav(page, 'Projects').click();
  await page.locator('.pcard', { hasText: 'Site' }).first().locator('.pbtn').click();
  await expect(page.locator('.hubwrap')).toBeVisible();
  return dir;
}

test.describe('sub-projects', () => {
  test('+ Sub-project files a project folder inside the parent, and the parent lists it', async ({ page }) => {
    const dir = await openSite(page, {});
    await page.getByRole('button', { name: '+ Sub-project' }).first().click();
    await page.locator('#tpl-title').fill('Media Plan');
    await page.getByRole('button', { name: 'Create file' }).click();
    await expect.poll(() => listFiles(page, dir)).toContain('projects/site/media-plan/index.md');
    expect(await readFile(page, dir, 'projects/site/media-plan/index.md')).toContain('type: project');
    await nav(page, 'Projects').click();
    await page.locator('.pcard', { hasText: 'Site' }).first().locator('.pbtn').click();
    await expect(page.locator('.hub-subs')).toContainText('Media Plan');
  });

  test('a sub-project opens with a link back, is indented in the list, and Close out waits for its sub-projects', async ({ page }) => {
    const dir = await openSite(page, { 'projects/site/media/index.md': proj('Media') });
    await expect(page.locator('.hub-subs li')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Close out', exact: true }).first()).toBeDisabled();
    await expect(page.locator('.hub-subs')).toContainText('Close out the open sub-project before closing this project');
    await page.locator('.hub-subs').getByRole('button', { name: 'Media' }).click();
    await expect(page.locator('.hubwrap .meta')).toContainText('Part of Site');
    await expect(page.locator('.fpane .opt.ind', { hasText: 'Media' })).toHaveCount(1); // indented under its parent in the Project list
    // Close the sub-project: no folder move is offered, and then the parent can be closed.
    await page.getByRole('button', { name: 'Close out', exact: true }).first().click();
    await expect(page.locator('.notice', { hasText: 'Close out “Media”?' })).toBeVisible();
    await expect(page.locator('#close-move')).toHaveCount(0);
    await page.getByRole('button', { name: 'Close out', exact: true }).last().click();
    await expect(page.locator('.notice', { hasText: 'Archived.' })).toBeVisible();
    expect(await listFiles(page, dir)).toContain('projects/site/media/index.md'); // closing a sub-project does not move its folder
    await page.locator('.hubwrap .meta').getByRole('button', { name: 'Site' }).click();
    await expect(page.getByRole('button', { name: 'Close out', exact: true }).first()).toBeEnabled();
  });

  test('tasks in a sub-project count in the parent, and the Projects list shows only the parent as numbered', async ({ page }) => {
    await openVault(page, { 'projects/site/index.md': proj('Site'), 'projects/site/media/index.md': proj('Media') });
    await nav(page, 'Projects').click();
    await expect(page.locator('.pcard')).toHaveCount(2);
    await expect(page.locator('.pcard').first().locator('.chips')).toContainText('2 open tasks');
    await expect(page.locator('.pcard').nth(1).locator('.pnum')).toHaveText('↳');
    // The two kinds say what they are.
    await expect(page.locator('.pcard').first().locator('.chips')).toContainText('1 sub-project');
    await expect(page.locator('.pcard').nth(1).locator('.chips')).toContainText('Sub-project of Site');
  });

  test('Home lists a project and, indented under it, its sub-projects', async ({ page }) => {
    await openVault(
      page,
      {
        'projects/alpha/index.md': proj('Alpha'),
        'projects/alpha/media/index.md': proj('Media'),
        'projects/zed/index.md': proj('Zed'),
      },
      true,
      'home',
    );
    const rows = page.locator('.home-proj');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('Alpha');
    await expect(rows.nth(0)).not.toHaveClass(/sub/);
    await expect(rows.nth(1)).toContainText('↳ Media');
    await expect(rows.nth(1)).toHaveClass(/sub/);
    await expect(rows.nth(2)).toContainText('Zed');
    await rows.nth(1).click();
    await expect(page.locator('.hubwrap h2.title')).toHaveText('Media');
  });

  test('+ New > Project can sit inside an existing project: pick the parent and the sub-project is filed in its folder', async ({ page }) => {
    const dir = await openVault(page, { 'projects/site/index.md': proj('Site'), 'projects/site/media/index.md': proj('Media'), 'plain.md': '# Plain\n' });
    await page.getByRole('button', { name: '+ New', exact: true }).click();
    await page
      .locator('.modal')
      .getByRole('button', { name: /^Project/ })
      .click();
    await page.locator('#tpl-title').fill('Brand kit');
    await expect(page.locator('#tpl-path')).toHaveText('projects/brand-kit/index.md');
    // Only a folder project that is not itself a sub-project can be a parent.
    await expect(page.locator('#tpl-parent option')).toHaveText(['Nothing: a project of its own', 'Site']);
    await page.locator('#tpl-parent').selectOption({ label: 'Site' });
    await expect(page.locator('.modal h2')).toHaveText('New sub-project');
    await expect(page.locator('#tpl-title')).toHaveValue('Brand kit'); // what you typed stays
    await expect(page.locator('#tpl-path')).toHaveText('projects/site/brand-kit/index.md');
    await page.getByRole('button', { name: 'Create file' }).click();
    await expect(page.locator('.cm-content')).toBeVisible();
    const text = await readFile(page, dir, 'projects/site/brand-kit/index.md');
    expect(text).toContain('title: Brand kit');
    expect(text).toContain('type: project');
    await nav(page, 'Projects').click();
    await expect(page.locator('.pcard', { hasText: 'Brand kit' }).locator('.pnum')).toHaveText('↳');
  });

  test('with nothing picked, + New > Project still makes a project of its own, and with no projects there is nothing to pick', async ({ page }) => {
    const dir = await openVault(page, { 'plain.md': '# Plain\n' });
    await page.getByRole('button', { name: '+ New', exact: true }).click();
    await page
      .locator('.modal')
      .getByRole('button', { name: /^Project/ })
      .click();
    await expect(page.locator('#tpl-parent')).toHaveCount(0);
    await page.locator('#tpl-title').fill('Solo');
    await page.getByRole('button', { name: 'Create file' }).click();
    await expect(page.locator('.cm-content')).toBeVisible();
    expect(await readFile(page, dir, 'projects/solo/index.md')).toContain('type: project');
  });

  test('Not a project takes a folder-only sub-project out of the list, writes one type: note line, and returns to the parent', async ({ page }) => {
    const dir = await openVault(page, {
      'projects/home-lab/index.md': proj('Home Lab'),
      'projects/home-lab/docs/index.md': '---\ntitle: Docs\n---\nWiki home\n',
      'projects/home-lab/proper/index.md': proj('Proper'),
    });
    await nav(page, 'Projects').click();
    await expect(page.locator('.pcard')).toHaveCount(3);
    await page.locator('.pcard', { hasText: 'Docs' }).locator('.pbtn').click();
    // A sub-project with its own project frontmatter has nothing to opt out of.
    await expect(page.getByRole('button', { name: 'Not a project' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Not a project' }).first().click();
    // The page is no longer a project, so it goes back to the project it sat in.
    await expect(page.locator('.hubwrap h2.title')).toHaveText('Home Lab');
    await nav(page, 'Projects').click();
    await expect(page.locator('.pcard')).toHaveCount(2);
    await expect(page.locator('.pcard', { hasText: 'Docs' })).toHaveCount(0);
    expect(await readFile(page, dir, 'projects/home-lab/docs/index.md')).toBe('---\ntitle: Docs\ntype: note\n---\nWiki home\n');
    await page.locator('.pcard', { hasText: 'Proper' }).locator('.pbtn').click();
    await expect(page.getByRole('button', { name: 'Not a project' })).toHaveCount(0);
  });

  test('a folder with an index.md inside a project is listed as its sub-project even without type: project', async ({ page }) => {
    await openVault(page, {
      'projects/home-lab/index.md': proj('Home Lab'),
      'projects/home-lab/minecraft-server/index.md': '---\ntitle: Minecraft Server\n---\n- [ ] Open the port\n',
      'projects/home-lab/jellyfin/index.md': '# Jellyfin Media Server\n',
    });
    await nav(page, 'Projects').click();
    await expect(page.locator('.pcard')).toHaveCount(3);
    await expect(page.locator('.pcard', { hasText: 'Minecraft Server' }).locator('.pnum')).toHaveText('↳');
    await expect(page.locator('.pcard', { hasText: 'Jellyfin Media Server' }).locator('.pnum')).toHaveText('↳');
  });
});

test.describe('the next action', () => {
  const FILES = {
    'projects/site/index.md': '---\ntitle: Site\ntype: project\nactive: true\n---\n- [ ] Write the copy due:2026-12-20\n- [ ] (A) Pick a host due:2026-12-30\n',
    'projects/quiet/index.md': '---\ntitle: Quiet\ntype: project\nactive: true\n---\n- [x] Nothing left\n',
  };

  test('shows on a project card, on Home, and under the project name, where it opens the task', async ({ page }) => {
    await openVault(page, FILES, true, 'home');
    await expect(page.locator('.home-proj', { hasText: 'Site' })).toContainText('Next: Pick a host'); // priority A beats the earlier date
    await expect(page.locator('.home-proj', { hasText: 'Quiet' })).not.toContainText('Next:');
    await nav(page, 'Projects').click();
    await expect(page.locator('.pcard', { hasText: 'Site' }).locator('.pnext')).toContainText('Pick a host');
    await expect(page.locator('.pcard', { hasText: 'Quiet' }).locator('.pnext')).toHaveCount(0);
    await page.locator('.pcard', { hasText: 'Site' }).locator('.pbtn').click();
    const next = page.locator('.hub-nextaction');
    await expect(next).toContainText('Next: Pick a host');
    await next.getByRole('button', { name: 'Pick a host' }).click();
    await expect(page.locator('.cm-content')).toContainText('Pick a host');
  });
});
