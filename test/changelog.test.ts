import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { changelogByVersion, changelogVersions, isNewerVersion } from '../src/changelog';

describe('changelogByVersion', () => {
  it('lists versions without dates and drops the introduction', () => {
    const out = changelogByVersion('# Changelog\n\nIntro text.\n\n## [0.2.0] - 2026-11-22\n\n### Added\n- B\n\n## [0.1.0] - 2026-11-01\n- A\n');
    expect(out).toBe('## 0.2.0\n\n### Added\n- B\n\n## 0.1.0\n- A\n');
  });
  it('leaves no date in the real change log', () => {
    const out = changelogByVersion(readFileSync('CHANGELOG.md', 'utf8'));
    expect(out).not.toMatch(/^## .*\d{4}-\d{2}-\d{2}/m);
    expect(out.startsWith('## ')).toBe(true);
  });
  it('has an entry for the version being shipped', () => {
    const v = JSON.parse(readFileSync('package.json', 'utf8')).version as string;
    expect(changelogByVersion(readFileSync('CHANGELOG.md', 'utf8'))).toContain(`## ${v}\n`);
  });
});

import { changelogSection } from '../src/changelog';
describe('changelogSection', () => {
  it('returns one version, trimmed, and nothing for an unknown one', () => {
    const md = '# C\n\n## [0.2.0] - 2026-11-22\n\n### Added\n- B\n\n## [0.1.0] - 2026-11-01\n- A\n';
    expect(changelogSection(md, '0.2.0')).toBe('### Added\n- B');
    expect(changelogSection(md, '0.1.0')).toBe('- A');
    expect(changelogSection(md, '9.9.9')).toBe('');
  });
  it('exists for the version being shipped, with dates kept', () => {
    const v = JSON.parse(readFileSync('package.json', 'utf8')).version as string;
    expect(changelogSection(readFileSync('CHANGELOG.md', 'utf8'), v).length).toBeGreaterThan(10);
  });
});

describe('versions', () => {
  it('package.json says the version of the newest change log entry, so a release is never labelled with an old number', () => {
    const md = readFileSync('CHANGELOG.md', 'utf8');
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
    expect(changelogVersions(md)[0]).toBe(pkg.version);
  });

  it('lists the versions in the file newest first, and compares them as numbers', () => {
    const md = '# C\n\n## [2.10.0] - 2026-01-02\n\n## [2.9.1]\n\n## [2.9.0] - x\n';
    expect(changelogVersions(md)).toEqual(['2.10.0', '2.9.1', '2.9.0']);
    expect(isNewerVersion('2.10.0', '2.9.1')).toBe(true);
    expect(isNewerVersion('2.9.0', '2.9.0')).toBe(false);
    expect(isNewerVersion('2.9.1', '2.10.0')).toBe(false);
  });

  it('every change log entry is in order, newest first, with no version repeated', () => {
    const v = changelogVersions(readFileSync('CHANGELOG.md', 'utf8'));
    for (let i = 1; i < v.length; i++) expect(isNewerVersion(v[i - 1] as string, v[i] as string), `${v[i - 1]} before ${v[i]}`).toBe(true);
  });
});
