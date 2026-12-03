import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the editor bundle', () => {
  it('swaps the HTML, CSS and JavaScript parsers (which Markdown support imports but tendfile never uses) for a plain-text stand-in', () => {
    expect(readFileSync('scripts/build.mjs', 'utf8')).toContain("'@codemirror/lang-html': join(root, 'web/stubs/lang-html.ts')");
    const stub = readFileSync('web/stubs/lang-html.ts', 'utf8');
    // What @codemirror/lang-markdown imports from it.
    expect(stub).toContain('export function html(');
    expect(stub).toContain('export function htmlCompletionSource(');
  });

  it('keeps every chunk of a build under 450 KB (the editor was over 550 KB before the stand-in)', () => {
    if (!existsSync('dist')) return; // only checked where a build exists, such as CI after `npm run build`
    const sizes = readdirSync('dist')
      .filter((f) => /\.js$/.test(f) && f !== 'sw.js')
      .map((f) => [f, statSync(`dist/${f}`).size] as const);
    for (const [f, n] of sizes) expect(n, f).toBeLessThan(450_000);
  });
});
