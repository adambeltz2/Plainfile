/**
 * A stand-in for `@codemirror/lang-html`, used only when the app is bundled (see `alias` in `scripts/build.mjs`).
 *
 * The Markdown language support imports the real one so it can colour HTML tags inside a note, and that pulls in the HTML, CSS and
 * JavaScript parsers (about 140 KB). tendfile draws notes with its own styling and never colours HTML, so the editor does not need them.
 * This gives Markdown what it asks for, a language that treats everything as plain text, and no HTML tag suggestions.
 */
import { LanguageSupport, StreamLanguage } from '@codemirror/language';

export function html(_config?: unknown): LanguageSupport {
  return new LanguageSupport(
    StreamLanguage.define({
      token(stream) {
        stream.skipToEnd();
        return null;
      },
    }),
  );
}

export function htmlCompletionSource(): null {
  return null;
}
