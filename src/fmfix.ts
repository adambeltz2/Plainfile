/**
 * A slip that makes a note's frontmatter unreadable as YAML: no space after a colon, as in `series:Weekly sync`. YAML needs
 * `series: Weekly sync`. These helpers find such lines so the app can read the note the way it was meant and offer the one-character fix.
 * Only lines at the left edge that look like `key:value` are touched, and only when the frontmatter fails to parse otherwise.
 */
const SLIP = /^([A-Za-z_][\w-]*):(?=\S)(.*)$/;

/** The lines (as indexes into `lines`) that are missing the space after the colon. */
export function colonSlips(lines: string[]): number[] {
  const out: number[] = [];
  lines.forEach((l, i) => {
    if (SLIP.test(l)) out.push(i);
  });
  return out;
}

/** The same lines with the space added where it was missing, and which lines (indexes) were changed. */
export function withColonSpaces(lines: string[]): { lines: string[]; fixed: number[] } {
  const fixed: number[] = [];
  const next = lines.map((l, i) => {
    const m = SLIP.exec(l);
    if (!m) return l;
    fixed.push(i);
    return `${m[1]}: ${m[2]}`;
  });
  return { lines: next, fixed };
}

/**
 * The whole note with the missing spaces added inside its frontmatter. Everything else, including line endings, is untouched.
 * Returns the text unchanged if there is no frontmatter or nothing to add.
 */
export function addMissingColonSpaces(text: string): string {
  const parts = text.split('\n');
  const strip = (s: string): string => s.replace(/\r$/, '');
  if (strip(parts[0] ?? '') !== '---') return text;
  let end = -1;
  for (let i = 1; i < parts.length; i++) {
    const t = strip(parts[i] ?? '');
    if (t === '---' || t === '...') {
      end = i;
      break;
    }
  }
  if (end < 0) return text;
  for (let i = 1; i < end; i++) {
    const raw = parts[i] ?? '';
    const cr = raw.endsWith('\r') ? '\r' : '';
    const m = SLIP.exec(strip(raw));
    if (m) parts[i] = `${m[1]}: ${m[2]}${cr}`;
  }
  return parts.join('\n');
}
