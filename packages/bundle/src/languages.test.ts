/**
 * Every language but English comes in two parts (`languages.mjs`): what a dashboard draws (`lang-<code>`), and the
 * words only the settings panel, the card editors and the pages of ours draw (`lang-<code>-pages`), fetched the first
 * time one of them opens (`pagesWords`). The cut is by namespace, held here to the code the bundle reaches
 * (`modules.ts`): a namespace a card or a dashboard says is never in the pages' part, or a Spanish dashboard would say
 * it in English; and a namespace only the pages say always is, or a dashboard would fetch words it never draws.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chunkOf } from '../groups.mjs';
import { cutCatalogue, cutModule, PAGES_WORDS } from '../languages.mjs';
import {
  ENGLISH,
  PACKAGES,
  readJson,
  ROOT,
  scan,
  slash,
  type Module,
  type Tables,
} from './modules.js';

const LOCALES = join(ENGLISH, '..');
const name = (id: string): string => slash(relative(ROOT, id));

/**
 * The chunks whose words are drawn only where the pages' part was asked for: the settings panel's and what it opens,
 * the Activity and History pages, a card's editor and the forms and fields it is made of, and what each card is
 * (`about`: the card picker's search, in a dashboard's edit mode). A chunk an editor of its own makes (`*-editor`) is
 * one too.
 */
const PAGES_CHUNKS: ReadonlySet<string> = new Set([
  'about',
  'activity',
  'customise',
  'editor',
  'expander-editor',
  'fields',
  'forms',
  'history',
  'panel',
  'sidebar-editor',
]);

/**
 * Modules of a dashboard's code whose pages' words are their editor's alone: a card's form (`getConfigForm`, its lists)
 * beside the card, said only in the editor that `getConfigElement` opens with those words. A module leaves the list
 * when its editor moves out (the test below says so).
 */
const EDITORS_BESIDE_THEIR_CARDS: ReadonlySet<string> = new Set([
  'packages/cards/src/alerts/form.ts',
  'packages/cards/src/chart/chart-card.ts',
  'packages/cards/src/chart/config.ts',
  // the Chart section every chart card's editor shows, with the engine
  'packages/cards/src/chart/engine/fields.ts',
  'packages/cards/src/energy-devices/energy-devices-card.ts',
  'packages/cards/src/grid/grid-card.ts',
  'packages/cards/src/items/items-card.ts',
  'packages/cards/src/printer/printer-card.ts',
  'packages/cards/src/production/production-card.ts',
  'packages/cards/src/weather/weather-card.ts',
  'packages/cards/src/web/web-card.ts',
]);

/** Code whose words are drawn only where the pages' part was asked for. */
const pagesCode = (id: string): boolean => {
  const chunk = chunkOf(slash(id));
  return PAGES_CHUNKS.has(chunk) || chunk.endsWith('-editor') || /(^|[/-])editor\.ts$/.test(id);
};

const ENGLISH_TABLES: Tables = Object.assign(
  {},
  ...readdirSync(ENGLISH).map((file) => readJson<Tables>(join(ENGLISH, file))),
);
const MODULES = scan(ENGLISH_TABLES);
const PAGES: ReadonlySet<string> = new Set(PAGES_WORDS);
const CATALOGUES = readdirSync(LOCALES)
  .filter((file) => file.endsWith('.json'))
  .map((file) => ({ code: basename(file, '.json'), file: join(LOCALES, file) }));

/**
 * What is wrong with the cut: a namespace of the pages' part a dashboard's code says (but for an editor beside its
 * card), and one only the pages' code says left in a dashboard's part.
 */
function miscut(
  modules: readonly Module[],
  pages: ReadonlySet<string>,
  beside: ReadonlySet<string> = EDITORS_BESIDE_THEIR_CARDS,
): string[] {
  const problems: string[] = [];
  const sayers = new Map<string, Module[]>();
  for (const module of modules)
    for (const namespace of module.says)
      sayers.set(namespace, [...(sayers.get(namespace) ?? []), module]);
  for (const [namespace, said] of [...sayers].sort(([a], [b]) => a.localeCompare(b))) {
    const onDashboards = said.filter(({ id }) => !pagesCode(id));
    if (pages.has(namespace))
      for (const { id } of onDashboards.filter(({ id }) => !beside.has(name(id))))
        problems.push(
          `${name(id)} (${chunkOf(slash(id))}) says ${namespace}, which only the pages' part carries`,
        );
    else if (!onDashboards.length)
      problems.push(
        `${namespace} is said only by the pages' code: name it in languages.mjs' PAGES_WORDS`,
      );
  }
  return problems;
}

describe('a language’s two parts', () => {
  it('cut where a dashboard’s code says no word of the pages’ part, and the pages’ code says the rest', () => {
    expect(miscut(MODULES, PAGES)).toEqual([]);
  });

  it('name namespaces English has, and a module beside its card while it says them', () => {
    for (const namespace of PAGES_WORDS)
      expect(ENGLISH_TABLES, namespace).toHaveProperty([namespace]);
    for (const path of EDITORS_BESIDE_THEIR_CARDS) {
      const module = MODULES.find(({ id }) => name(id) === path);
      expect(module, `${path}: the bundle no longer reaches it`).toBeDefined();
      expect(
        [...(module?.says ?? [])].some((namespace) => PAGES.has(namespace)),
        `${path} says no word of the pages' part now: take it off the list`,
      ).toBe(true);
      expect(PAGES_CHUNKS.has(chunkOf(slash(module?.id ?? ''))), path).toBe(false);
    }
  });

  it('is reported where a dashboard would say a word in English, or fetch one it never draws', () => {
    const at = (path: string, says: readonly string[]): Module => ({
      id: join(PACKAGES, path),
      imports: [],
      says: new Set(says),
    });
    expect(
      miscut(
        [
          at('cards/src/panel/panel.ts', ['panel', 'common']),
          at('cards/src/tile/tile-card.ts', ['tile', 'common']),
          at('cards/src/tile/tile-editor.ts', ['editor', 'tile', 'tone']),
          // a card with its form beside it, and one saying an editor's word on a dashboard
          at('cards/src/web/web-card.ts', ['web', 'editor']),
          at('cards/src/wall/back.ts', ['wall', 'editor']),
        ],
        new Set(['panel', 'editor']),
        new Set(['packages/cards/src/web/web-card.ts']),
      ),
    ).toEqual([
      "packages/cards/src/wall/back.ts (wall) says editor, which only the pages' part carries",
      "tone is said only by the pages' code: name it in languages.mjs' PAGES_WORDS",
    ]);
  });

  it('hold every namespace of a catalogue once, the pages’ in the second', () => {
    for (const { code, file } of CATALOGUES) {
      const catalogue = readJson<Tables>(file);
      const { dashboard, pages } = cutCatalogue(catalogue);
      expect(Object.keys(pages).sort(), code).toEqual(
        Object.keys(catalogue)
          .filter((namespace) => PAGES.has(namespace))
          .sort(),
      );
      expect({ ...dashboard, ...pages }, code).toEqual(catalogue);
      for (const namespace of Object.keys(dashboard)) expect(PAGES.has(namespace)).toBe(false);
    }
  });

  it('come as the bundle’s modules: the dashboard’s with the way to the rest, each in its chunk', () => {
    const file = join(LOCALES, 'es.json');
    const source = readFileSync(file, 'utf8');
    const { dashboard, pages } = cutCatalogue(JSON.parse(source) as Tables);
    const id = slash(file);
    expect(cutModule(id, source)).toBe(
      `export default ${JSON.stringify(dashboard)};\nexport const pages = () => import("./es.json?pages");\n`,
    );
    expect(cutModule(`${id}?pages`, source)).toBe(`export default ${JSON.stringify(pages)};\n`);
    expect(cutModule(slash(join(ENGLISH, 'panel.json')), '{}')).toBeNull();
    expect(chunkOf(id)).toBe('lang-es');
    expect(chunkOf(`${id}?pages`)).toBe('lang-es-pages');
    expect(chunkOf(slash(join(LOCALES, 'zh-Hant.json?pages')))).toBe('lang-zh-Hant-pages');
  });
});
