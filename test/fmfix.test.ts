import { describe, expect, it } from 'vitest';
import { addMissingColonSpaces, colonSlips, withColonSpaces } from '../src/fmfix';
import { parseNote } from '../src/parse';

const META = { mtime: 0, size: 0 };
const SLIPPED = '---\ntitle: Weekly\ntype: meeting\npeople: []\nseries:HJ-SI-PMO-Weekly\ntags: [meeting]\n---\n\nBody\n';

describe('a missing space after a colon in the frontmatter', () => {
  it('is read the way it was meant, and the note says which line to fix', () => {
    const n = parseNote('m.md', SLIPPED, META);
    expect(n.frontmatter.series).toBe('HJ-SI-PMO-Weekly');
    expect(n.frontmatter.type).toBe('meeting');
    expect(n.frontmatterError).toContain('line 5');
    expect(n.frontmatterError).toContain('series:HJ-SI-PMO-Weekly');
    expect(n.frontmatterError).toContain('series: HJ-SI-PMO-Weekly');
    expect(n.frontmatterFixLines).toEqual([5]);
  });

  it('is only used when the frontmatter would not parse otherwise', () => {
    const fine = '---\ntitle: A\nurl: http://example.com/x\nnote: "a:b"\n---\nx\n';
    const n = parseNote('a.md', fine, META);
    expect(n.frontmatterError).toBeUndefined();
    expect(n.frontmatterFixLines).toBeUndefined();
    expect(n.frontmatter.url).toBe('http://example.com/x');
  });

  it('leaves other errors alone', () => {
    const bad = '---\ntitle: A\n  bad: [unclosed\n---\nx\n';
    const n = parseNote('a.md', bad, META);
    expect(n.frontmatterError).toBeTruthy();
    expect(n.frontmatterFixLines).toBeUndefined();
  });

  it('finds and fixes only left-edge key:value lines', () => {
    expect(colonSlips(['a: 1', 'b:2', '  c:3', 'd:', 'e: x'])).toEqual([1]);
    const r = withColonSpaces(['a: 1', 'b:2', 'url:http://x']);
    expect(r.lines).toEqual(['a: 1', 'b: 2', 'url: http://x']);
    expect(r.fixed).toEqual([1, 2]);
  });

  it('is written back with only the spaces added, keeping line endings', () => {
    const fixed = addMissingColonSpaces(SLIPPED);
    expect(fixed).toBe(SLIPPED.replace('series:HJ', 'series: HJ'));
    const crlf = SLIPPED.replace(/\n/g, '\r\n');
    expect(addMissingColonSpaces(crlf)).toBe(crlf.replace('series:HJ', 'series: HJ'));
    // Body text that looks like key:value is not touched.
    const body = '---\ntitle: A\n---\nnote:keep this\n';
    expect(addMissingColonSpaces(body)).toBe(body);
    expect(addMissingColonSpaces('no frontmatter\nkey:value\n')).toBe('no frontmatter\nkey:value\n');
  });

  it('makes a repaired note parse with no error', () => {
    const n = parseNote('m.md', addMissingColonSpaces(SLIPPED), META);
    expect(n.frontmatterError).toBeUndefined();
    expect(n.frontmatter.series).toBe('HJ-SI-PMO-Weekly');
  });
});
