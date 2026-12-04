import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/app.css', import.meta.url), 'utf8');
// Everything before the first rule that is not a :root or the dark-mode media block is the token section.
const tokenEnd = css.indexOf('* { box-sizing');
const tokens = css.slice(0, tokenEnd);
const rules = css.slice(tokenEnd);

describe('design tokens', () => {
  it('defines the palette once, with a charcoal dark set', () => {
    expect(tokens).toMatch(/--bg: #ffffff;/);
    expect(tokens.match(/--bg: #161616;/g)?.length).toBe(2); // system dark and forced dark
    expect(tokens).not.toMatch(/--bg: #000000/);
  });

  it('keeps raw colours out of the rules: they use the tokens', () => {
    // Allowed outside the tokens: the white and black used to invert an image or draw on a fixed surface.
    const raw = rules.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) ?? [];
    expect(raw).toEqual([]);
  });

  it('uses the shadow and scrim tokens, not their values', () => {
    expect(rules).not.toMatch(/0 6px 18px/);
    expect(rules).not.toMatch(/background: rgba/);
  });

  it('adds no hue: every colour in the tokens is a grey', () => {
    for (const m of tokens.matchAll(/#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})\b/g)) {
      expect(m[1], m[0]).toBe(m[2]);
      expect(m[2], m[0]).toBe(m[3]);
    }
  });
});
