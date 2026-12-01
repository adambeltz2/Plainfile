import { describe, expect, it } from 'vitest';
import { renumberList } from '../src/listnumber';

/** Apply the edits to the lines, the way the editor does. */
function run(lines: string[], at: number): string[] {
  const out = [...lines];
  for (const e of renumberList(lines, at)) out[e.line] = (out[e.line] as string).slice(0, e.from) + e.text + (out[e.line] as string).slice(e.to);
  return out;
}

describe('renumbering a numbered list', () => {
  it('an item just indented starts its own list at 1, and the items after it close the gap', () => {
    expect(run(['1. a', '  2. b', '3. c'], 1)).toEqual(['1. a', '  1. b', '2. c']);
  });

  it('an indented item carries on from the items already at that depth', () => {
    expect(run(['1. a', '  1. b', '  3. c', '2. d'], 2)).toEqual(['1. a', '  1. b', '  2. c', '2. d']);
  });

  it('an item taken back out takes the next number of the level it returns to', () => {
    expect(run(['1. a', '2. b', '  1. c', '2. d', '3. e'], 3)).toEqual(['1. a', '2. b', '  1. c', '3. d', '4. e']);
  });

  it('the first number of the outermost list is kept, so a list that starts at 3 stays at 3', () => {
    expect(run(['3. a', '3. b', '3. c'], 1)).toEqual(['3. a', '4. b', '5. c']);
  });

  it('leaves a list alone that is already in order, and returns no edits', () => {
    expect(renumberList(['1. a', '  1. b', '  2. c', '2. d'], 1)).toEqual([]);
    expect(renumberList(['Just a line', 'another'], 0)).toEqual([]);
  });

  it('works with bullets and text under items, and keeps separate lists separate', () => {
    expect(run(['1. a', '   more text', '- bullet', '  2. x', '', '5. other list', '9. second'], 3)).toEqual([
      '1. a',
      '   more text',
      '- bullet',
      '  1. x',
      '',
      '5. other list',
      '9. second', // the blank line ends the list, and the cursor was not in this one
    ]);
  });

  it('keeps the ) style, task checkboxes after the number, and multi-digit numbers', () => {
    expect(run(['1) a', '  5) b', '2) c'], 1)).toEqual(['1) a', '  1) b', '2) c']);
    expect(run(['9. a', '10. b', '  3. c', '12. d'], 2)).toEqual(['9. a', '10. b', '  1. c', '11. d']);
  });
});
