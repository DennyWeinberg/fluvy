/**
 * What 1.29 gave the People card (#351: its compact row, everyone in a short row of faces across the card) is a chunk
 * of its own: it is fetched by the first card asked for it, and what every page loads keeps only the card, its height
 * and the switch to it — which reaches the chunk by a dynamic import alone, or the bundler would fold it back into core.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chunkOf } from '../groups.mjs';

const PACKAGES = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/');
const at = (path: string): string => join(PACKAGES, path).replace(/\\/g, '/');

/** A module's static imports, a type's aside (the build erases those). */
const statics = (path: string): string[] =>
  [...readFileSync(at(path), 'utf8').matchAll(/^import (?!type\b)[^;]*?from '([^']+)';/gms)].map(
    (found) => found[1] as string,
  );

describe('the People card’s compact row', () => {
  it('is a chunk of its own, the card itself what every page loads', () => {
    expect(chunkOf(at('cards/src/people/compact.ts'))).toBe('people-compact');
    expect(chunkOf(at('cards/src/people/people-card.ts'))).toBe('core');
    expect(chunkOf(at('cards/src/people/people-editor.ts'))).toBe('forms');
  });

  it('is reached from the card by a dynamic import alone, and brings nothing but what core has', () => {
    expect(readFileSync(at('cards/src/people/people-card.ts'), 'utf8')).toContain(
      "import('./compact.js')",
    );
    expect(
      statics('cards/src/people/people-card.ts').filter((from) => /\/compact\.js$/.test(from)),
    ).toEqual([]);
    // what the faces are drawn with is core's, and the minute's ticker of a row that says how long the shared chunk's,
    // which the bundle fetches as it starts: the chunk is the row alone
    for (const from of statics('cards/src/people/compact.ts'))
      expect(
        from.startsWith('.')
          ? chunkOf(at(join('cards/src/people', from).replace(/\.js$/, '.ts')))
          : 'core',
        from,
      ).toBe(from === '../shared/ticker.js' ? 'shared' : 'core');
  });
});
