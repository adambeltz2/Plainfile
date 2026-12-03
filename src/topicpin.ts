/**
 * Pin a line to a topic: add one ordinary markdown list line under the topic's Decisions heading (the heading is added at the end if the
 * note has none). Everything else in the file is left exactly as it was, including its line endings. Pinning the same line twice does nothing.
 */

const strip = (l: string): string => (l.endsWith('\r') ? l.slice(0, -1) : l);

/** The text of a pinned line: the words, then a link back to where they came from. */
export function pinnedLine(text: string, from: string): string {
  return `- ${text.trim()} ([[${from}]])`;
}

/** The whole note with `line` added under `heading`. Returns the text unchanged if that exact line is already there. */
export function pinToTopic(text: string, line: string, heading = 'Decisions'): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split('\n');
  if (lines.some((l) => strip(l).trim() === line.trim())) return text;
  // Where the body starts: after the frontmatter, so a `# Decisions` in a value is never taken for the heading.
  let body = 0;
  if (strip(lines[0] ?? '') === '---') {
    for (let i = 1; i < lines.length; i++) {
      const t = strip(lines[i] ?? '');
      if (t === '---' || t === '...') {
        body = i + 1;
        break;
      }
    }
  }
  const want = heading.trim().toLowerCase();
  let at = -1;
  let level = 0;
  for (let i = body; i < lines.length; i++) {
    const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(strip(lines[i] ?? ''));
    if (m && (m[2] ?? '').trim().toLowerCase() === want) {
      at = i;
      level = (m[1] ?? '').length;
      break;
    }
  }
  if (at < 0) {
    const out = text.replace(/(\r?\n)*$/, '');
    return `${out}${eol}${eol}## ${heading}${eol}${line}${eol}`;
  }
  // The section runs to the next heading of the same or a higher level; the line goes after the last thing written in it.
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) {
    const m = /^(#{1,6})\s/.exec(strip(lines[i] ?? ''));
    if (m && (m[1] ?? '').length <= level) {
      end = i;
      break;
    }
  }
  let last = at;
  for (let i = at + 1; i < end; i++) if (strip(lines[i] ?? '').trim()) last = i;
  const cr = eol === '\r\n' ? '\r' : '';
  lines.splice(last + 1, 0, `${line}${cr}`);
  return lines.join('\n');
}
