/**
 * The cards' editors are fetched the first time a card is edited, never by a dashboard (1.29): each card keeps its
 * editor in a module of its own (`Card.editor()`), which lands in an editor's chunk (the fields every editor is built
 * of, the forms of the cards every page carries, the rows editor, the fields the forms and the families share, a
 * family's forms such as `weather-forms`, the Expander's, a dashboard sidebar's in the panel), and no other chunk of
 * the build imports one of those statically: a family's chunk, which every page showing one of its cards fetches,
 * carries no editor. The build's part is read from what it shipped (`pnpm build`): the chunks its manifest lists and
 * what each imports.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chunkOf } from '../groups.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\\/g, '/');
const CARDS = join(ROOT, 'packages', 'cards', 'src').replace(/\\/g, '/');
const BUILT = join(ROOT, 'custom_components', 'fluvy', 'frontend');
const MANIFEST = join(BUILT, 'manifest.json');

/** The editors' chunks. */
const EDITORS = /^(fields|forms|editor|shared-fields|[\w-]+-editor|[\w-]+-forms)$/;

/** A chunk's name, before its eight-character hash (`chunks/weather-forms-AbCd1234.js` → `weather-forms`). */
const nameOf = (file: string): string =>
  file.replace(/^chunks\//, '').replace(/-[\w-]{8}\.js$/, '');

/** The chunks a built file imports statically (`from"./…"` inside a chunk), by name. */
const statics = (file: string): string[] =>
  [...readFileSync(join(BUILT, file), 'utf8').matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)].map(
    (found) => nameOf(found[1] as string),
  );

describe('the cards’ editors', () => {
  it('each land in an editor’s chunk', () => {
    const editors = readdirSync(CARDS, { recursive: true, encoding: 'utf8' })
      .map((path) => path.replace(/\\/g, '/'))
      .filter((path) => path.endsWith('-editor.ts') && !path.startsWith('panel/'));
    expect(editors.length).toBeGreaterThan(70);
    expect(
      editors
        .filter((path) => !EDITORS.test(chunkOf(`${CARDS}/${path}`)))
        .map((path) => `${path} (${chunkOf(`${CARDS}/${path}`)})`),
    ).toEqual([]);
  });

  it.skipIf(!existsSync(MANIFEST))('are imported by no chunk of the build but an editor’s', () => {
    const { files } = JSON.parse(readFileSync(MANIFEST, 'utf8')) as {
      files: Readonly<Record<string, unknown>>;
    };
    const chunks = Object.keys(files).filter((file) => /^chunks\/.+\.js$/.test(file));
    expect(chunks.map(nameOf)).toEqual(expect.arrayContaining(['fields', 'forms', 'energy-forms']));
    expect(
      chunks
        .filter((file) => !EDITORS.test(nameOf(file)))
        .flatMap((file) =>
          statics(file)
            .filter((name) => EDITORS.test(name))
            .map((name) => `${nameOf(file)} imports ${name}`),
        ),
    ).toEqual([]);
  });
});
