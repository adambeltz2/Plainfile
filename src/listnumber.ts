/**
 * Numbered lists keep their numbers in order as you nest them. Indent an item and it starts a list of its own at 1 (or carries on from the
 * items already at that depth); take it back out and it takes the next number of the level it returns to. The items after it close the gap.
 * Only the digits change, and only in the list around the line being edited.
 */
export interface NumberEdit {
  /** Index into the lines given. */
  line: number;
  /** The columns the old number occupies. */
  from: number;
  to: number;
  text: string;
}

const ITEM = /^(\s*)(?:([-*+])|(\d+)([.)]))(\s)/;
const width = (indent: string): number => indent.replace(/\t/g, '    ').length;

/** Whether a line belongs to the list around it: an item (bullet, number or task) or text indented under one. */
function inList(line: string): boolean {
  return line.trim() !== '' && (ITEM.test(line) || /^\s+\S/.test(line));
}

/** The number changes that put the numbered list around line `at` in order. Empty if it already is, or there is no list there. */
export function renumberList(lines: string[], at: number): NumberEdit[] {
  if (!inList(lines[at] ?? '')) return [];
  let start = at;
  while (start > 0 && inList(lines[start - 1] ?? '')) start--;
  let end = at;
  while (end + 1 < lines.length && inList(lines[end + 1] ?? '')) end++;
  const levels: { indent: number; next: number }[] = [];
  const edits: NumberEdit[] = [];
  for (let i = start; i <= end; i++) {
    const text = lines[i] ?? '';
    const m = ITEM.exec(text);
    if (!m) continue; // text under an item says nothing about numbering
    const indent = width(m[1] ?? '');
    while (levels.length && (levels[levels.length - 1] as { indent: number }).indent > indent) levels.pop();
    if (m[3] === undefined) continue; // a bullet closes the deeper levels but is not numbered
    let level = levels[levels.length - 1];
    if (!level || level.indent < indent) {
      // The first numbered item at a depth: the outermost list keeps the number it was written with, a nested one starts at 1.
      level = { indent, next: levels.length || indent > 0 ? 1 : Number(m[3]) };
      levels.push(level);
    }
    const want = level.next++;
    if (want !== Number(m[3])) edits.push({ line: i, from: (m[1] ?? '').length, to: (m[1] ?? '').length + (m[3] ?? '').length, text: String(want) });
  }
  return edits;
}
