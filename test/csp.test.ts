import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('web/index.html', 'utf8');
const csp = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)?.[1] ?? '';
const directive = (name: string): string[] =>
  (
    csp
      .split(';')
      .map((d) => d.trim())
      .find((d) => d.startsWith(`${name} `)) ?? ''
  )
    .split(/\s+/)
    .slice(1);

describe('the Content Security Policy', () => {
  it('is on the page, before any script', () => {
    expect(csp).not.toBe('');
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script'));
  });

  it('runs scripts from this site only: no inline script, no eval, nothing from elsewhere', () => {
    expect(directive('script-src')).toEqual(["'self'"]);
    expect(csp).not.toContain('unsafe-eval');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/); // every script tag has a src
    expect(directive('object-src')).toEqual(["'none'"]);
    expect(directive('base-uri')).toEqual(["'self'"]);
  });

  it('lets the app connect only to its own site and the services it signs in to', () => {
    const allowed = directive('connect-src');
    expect(allowed[0]).toBe("'self'");
    // Every web address the sign-in and storage code talks to is allowed, so a new service cannot be forgotten here.
    const hosts = new Set<string>();
    for (const f of ['src/dropbox-auth.ts', 'src/dropbox-storage.ts', 'src/onedrive-auth.ts', 'src/onedrive-storage.ts'])
      for (const m of readFileSync(f, 'utf8').matchAll(/['"`](https:\/\/[a-z0-9.-]+)/gi)) hosts.add(m[1] as string);
    // The Dropbox sign-in page is only ever navigated to (a link the browser follows), never fetched, so connect-src does not apply to it.
    const navigatedOnly = new Set(['https://www.dropbox.com']);
    expect(hosts.size).toBeGreaterThan(3);
    for (const h of hosts) if (!navigatedOnly.has(h)) expect(allowed, h).toContain(h);
    expect(allowed).not.toContain('https://www.dropbox.com');
    expect(allowed.every((a) => a === "'self'" || a.startsWith('https://'))).toBe(true);
  });

  it('keeps the theme script as a file the service worker keeps for offline', () => {
    expect(html).toContain('<script src="theme.js"></script>');
    expect(readFileSync('web/sw.js', 'utf8')).toContain("'./theme.js'");
    expect(readFileSync('scripts/build.mjs', 'utf8')).toContain("'theme.js'");
  });
});
