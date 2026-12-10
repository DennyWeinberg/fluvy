/**
 * Inter's files in the build are named by their content (`scripts/fonts.mjs`): the integration serves them under a URL
 * no update changes, cached for good, so a name must change exactly when its file does. Every face core asks for is
 * one the build ships, and every name the build gives is one the integration serves.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { builtName, builtNames, FONT_FILES } from '../scripts/fonts.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

describe('the fonts the build ships', () => {
  const names = builtNames();

  it('are the faces core asks for, every one', () => {
    const asked = readFileSync(join(ROOT, 'packages', 'core', 'src', 'fonts.ts'), 'utf8').match(
      /'[\w-]+\.woff2'/g,
    );
    expect(asked?.map((file) => file.slice(1, -1)).sort()).toEqual(Object.keys(names).sort());
  });

  it('are named by their content: the same bytes the same name, a byte changed another', () => {
    for (const [file, name] of Object.entries(names)) {
      const data = readFileSync(join(FONT_FILES, file));
      expect(name).toMatch(new RegExp(`^${file.replace('.woff2', '')}-[0-9a-f]{8}\\.woff2$`));
      expect(builtName(file, Buffer.from(data))).toBe(name);
      const changed = Buffer.from(data);
      changed.writeUInt8(changed.readUInt8(0) ^ 1, 0);
      expect(builtName(file, changed)).not.toBe(name);
    }
  });

  it('are named as the integration serves them (`FONT_FILE` in frontend.py)', () => {
    const python = readFileSync(join(ROOT, 'custom_components', 'fluvy', 'frontend.py'), 'utf8');
    const pattern = /^FONT_FILE = re\.compile\(r"(.+)"\)$/m.exec(python)?.[1];
    const served = new RegExp(`^${pattern?.replace('(?P<', '(?<')}$`);
    for (const name of Object.values(names)) expect(name).toMatch(served);
  });
});
