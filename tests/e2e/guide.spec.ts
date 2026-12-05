import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openVault, nav, expectNoSidewaysScroll } from './helpers';

const version = JSON.parse(readFileSync('package.json', 'utf8')).version as string;

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('footer', () => {
  test('has no version label (the version is on the What is new link and at the top of its page), with links that open in a new tab', async ({ page }) => {
    await expect(page.locator('.foot')).not.toContainText('tendfile v');
    await expect(page.locator('.foot').getByRole('link', { name: 'What is new' })).toHaveAttribute('title', `tendfile v${version}`);
    await page.getByRole('button', { name: 'Try the sample vault' }).click();
    await expect(page.locator('.foot')).not.toContainText('tendfile v');
    await expect(page.locator('.foot').getByRole('link', { name: 'What is new' })).toHaveAttribute('title', `tendfile v${version}`);
    for (const a of await page.locator('.foot a').all()) {
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', /noopener/);
    }
    await expect(page.locator('.foot').getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', /tendfile/);
  });
});

test.describe('cheat sheet', () => {
  test('explains meetings and topics, and a task line made its own note, with examples you can copy', async ({ page }) => {
    await page.getByRole('button', { name: 'Try the sample vault' }).click();
    await nav(page, 'Cheat sheet').click();
    await page.locator('.toc').getByRole('button', { name: 'Meetings and topics' }).click();
    const sec = page.locator('#sec-meetings');
    await expect(sec).toContainText('One note per meeting');
    await expect(sec).toContainText('Next meeting…');
    await expect(sec).toContainText('The Topics screen');
    await expect(sec).toContainText('Connecting meetings you already have');
    await expect(page.locator('#ex-meeting')).toContainText('previous: "[[2026-11-30 Leadership meeting]]"');
    await expect(page.locator('#ex-topic')).toContainText('type: topic');
    await expect(page.locator('#ex-tasklink')).toContainText('- [ ] [[Draft the JD]]');
    await expect(page.locator('#sec-tasks')).toContainText('A task line can become a note of its own');
    await expect(page.locator('#sec-keys')).toContainText('previous');
    await expect(page.locator('#sec-tasks')).toContainText('+project');
    await expect(page.locator('#ex-plus')).toContainText('+transformhj');
  });

  test('opens from the ? button (the footer has no second link to it), with copyable examples', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Try the sample vault' }).click();
    await nav(page, 'Cheat sheet').click();
    await expect(page.getByRole('heading', { name: 'Cheat sheet' })).toBeVisible();
    await expect(page.locator('#ex-tags')).toContainText('tags: [launch, meeting]');
    await expect(page.locator('#ex-task')).toContainText('- [ ] Send logo files @dana #launch due:2026-11-23 created:2026-11-21');
    await page.locator('[data-copy="task"]').click();
    await expect(page.locator('[data-copy="task"]')).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '- [ ] Send logo files @dana #launch due:2026-11-23 created:2026-11-21\n- [x] Share staging link',
    );
    await expect(page.locator('.foot').getByRole('link', { name: 'Cheat sheet' })).toHaveCount(0);
  });

  test('the section buttons jump to that section', async ({ page }) => {
    await page.getByRole('button', { name: 'Try the sample vault' }).click();
    await nav(page, 'Cheat sheet').click();
    await page.locator('.toc').getByRole('button', { name: 'Quick keys' }).click();
    await expect(page.locator('#sec-shortcuts')).toContainText('Ctrl/Cmd + Shift + M');
    await page.locator('.toc').getByRole('button', { name: 'Templates' }).click();
    await expect(page.locator('#sec-templates')).toBeInViewport();
  });

  test('shows your own tags as a cloud and the frontmatter keys your notes use', async ({ page }) => {
    await page.getByRole('button', { name: 'Try the sample vault' }).click();
    await nav(page, 'Cheat sheet').click();
    await expect(page.locator('.cloud-tag', { hasText: '#launch' })).toBeVisible();
    const row = page.locator('#sec-vault tr', { has: page.locator('td', { hasText: /^status$/ }) });
    await expect(row).toContainText('todo');
    await expect(row).toContainText('yes');
    await page.locator('.cloud-tag', { hasText: '#launch' }).click();
    await expect(page.locator('#search-q')).toHaveValue('tag:launch');
    await expect(page.locator('#search-results .res').first()).toBeVisible();
  });

  test('says so when there are no tags or frontmatter, and fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openVault(page, { 'a.md': 'plain note' });
    await nav(page, 'Cheat sheet').click(); // on a phone it is under More
    await expect(page.locator('#sec-vault')).toContainText('No tags yet');
    await expect(page.locator('#sec-vault')).toContainText('None of your notes have frontmatter yet');
    await expectNoSidewaysScroll(page);
  });
});

test.describe('install button', () => {
  test('appears when the browser offers to install, asks once, and goes away', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.foot').getByRole('button', { name: 'Install' })).toHaveCount(0);
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
      e.prompt = async () => {
        (window as unknown as { __prompted: number }).__prompted = ((window as unknown as { __prompted?: number }).__prompted ?? 0) + 1;
      };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(e);
    });
    const btn = page.locator('.foot').getByRole('button', { name: 'Install' });
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(btn).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __prompted: number }).__prompted)).toBe(1);
  });
});
