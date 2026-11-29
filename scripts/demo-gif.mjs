// Records the README demo (docs/demo.gif): a short walk through the app on the sample vault.
// Run: npm run build && npm run serve (in another shell), then: node scripts/demo-gif.mjs
// Needs ffmpeg on the PATH (build tooling only, nothing ships). Output: docs/demo.gif
import { execFileSync } from 'node:child_process';
import { mkdtempSync, renameSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT = 'docs/demo.gif';
const W = 900;
const H = 580;
const OUT_W = 780; // the GIF is a little smaller than the recording, which keeps the file light
const dir = mkdtempSync(join(tmpdir(), 'tendfile-demo-'));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: 'light', recordVideo: { dir, size: { width: W, height: H } } });
const page = await ctx.newPage();

// A black ring that follows the pointer, so a viewer can see where the clicks happen (black and white, like the app).
await page.addInitScript(() => {
  const ring = document.createElement('div');
  ring.style.cssText =
    'position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border:2px solid #000;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 1px #fff;pointer-events:none;z-index:2147483647;transition:transform .12s;';
  const put = () => document.documentElement.appendChild(ring);
  document.addEventListener('DOMContentLoaded', put);
  document.addEventListener('mousemove', (e) => (ring.style.left = `${e.clientX}px`) && (ring.style.top = `${e.clientY}px`), true);
  document.addEventListener('mousedown', () => (ring.style.transform = 'scale(.6)'), true);
  document.addEventListener('mouseup', () => (ring.style.transform = 'scale(1)'), true);
});

const pause = (ms) => page.waitForTimeout(ms);
async function go(locator) {
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
  await pause(250);
}
async function click(locator) {
  await go(locator);
  await locator.click();
  await pause(700);
}
const nav = async (name) => {
  const top = page.locator('.nav').getByRole('button', { name: new RegExp(`^${name}( |$)`) });
  if (await top.count()) return click(top);
  if (name === 'Calendar' || name === 'Search') return click(page.locator('header.bar').getByRole('button', { name }));
  await click(page.locator('.hdr-menu-wrap > button'));
  return click(page.locator('.hdr-menu').getByRole('menuitem', { name }));
};

await page.goto(BASE);
await pause(600);
await click(page.getByRole('button', { name: 'Try the sample vault' }));
await page.locator('.wrap').waitFor();
await pause(1400); // Home

// Tasks: add one with the quick line, then tick another.
await nav('Tasks');
await pause(900);
const quick = page.locator('#quick-text');
await click(quick);
await quick.pressSequentially('Send logos +website-relaunch @dana #launch due:friday', { delay: 45 });
await pause(1200); // the live preview
await quick.press('Enter');
await pause(1800);
await click(page.locator('li.task .cb').first()); // tick: shows the exact line that changed
await pause(1800);

// A project, and its board.
await nav('Projects');
await click(page.locator('.pcard .pbtn').first());
await page.locator('.hubwrap').waitFor();
await pause(1200);
await click(page.getByRole('tab', { name: 'Board' }));
await pause(1600);

// A note in the live editor.
await nav('Notes');
await pause(800);
await click(page.locator('.note-item', { hasText: 'Kickoff' }).first());
await page.locator('.cm-content').waitFor();
await pause(1200);
await click(page.locator('.cm-content'));
await page.keyboard.press('Control+End');
await page.keyboard.type('\n- [ ] Book the launch call @dana due:monday', { delay: 40 });
await pause(1500);

// Search, then Calendar.
await nav('Search');
await pause(900);
await nav('Calendar');
await pause(1800);

await ctx.close(); // finishes the video
await browser.close();

const video = readdirSync(dir).find((f) => f.endsWith('.webm'));
if (!video) throw new Error('No video was recorded.');
const src = join(dir, 'demo.webm');
renameSync(join(dir, video), src);
// One palette for the whole clip keeps the GIF small and the greys clean.
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  src,
  '-vf',
  `fps=8,scale=${OUT_W}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
  '-loop',
  '0',
  OUT,
]);
rmSync(dir, { recursive: true, force: true });
console.log(`Wrote ${OUT}`);
