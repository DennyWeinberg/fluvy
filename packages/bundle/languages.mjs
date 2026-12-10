/*
 * Every language but English in two parts (1.29): what a dashboard draws (`lang-<code>`), fetched the first time the
 * language is spoken, and the words only the pages draw (`lang-<code>-pages`) — the settings panel, the card editors,
 * the pages of ours — fetched the first time one of them opens (`pagesWords()` in `@fluvy/core`). A translator keeps one
 * catalogue a language (`packages/core/src/i18n/locales/<code>.json`), and `pnpm i18n` reads it whole; the build cuts
 * it here, by namespace. English is in parts of its own already, each with its family's chunk, and is never cut.
 */
import { readFileSync } from 'node:fs';

/**
 * The namespaces only the pages draw, which make a language's second part: the settings panel's, Customise's and a
 * dashboard's sidebar's in it, the Activity and History pages', the card editors' (the fields every editor shares,
 * the tones they offer, the room's, the Vacuum card's and the Stack card's, which says none of its own on a
 * dashboard), and what each card is (the line the card picker's search reads and Customise's list says).
 * `src/languages.test.ts` holds the cut to the code: a namespace a dashboard says is never here, and one only the
 * pages say always is.
 */
export const PAGES_WORDS = [
  'activity',
  'cards-about',
  'customise',
  'editor',
  'history',
  'panel',
  'room-editor',
  'sidebar-editor',
  'stack',
  'tone',
  'vacuum-editor',
];

/**
 * A language's catalogue in its two parts, each namespace whole in one of them: what a dashboard draws, and what only
 * the pages do.
 * @param {Readonly<Record<string, unknown>>} catalogue
 */
export function cutCatalogue(catalogue) {
  /** @type {Record<string, unknown>} */
  const dashboard = {};
  /** @type {Record<string, unknown>} */
  const pages = {};
  for (const [namespace, table] of Object.entries(catalogue))
    (PAGES_WORDS.includes(namespace) ? pages : dashboard)[namespace] = table;
  return { dashboard, pages };
}

/** A language's catalogue as a module names it (`…/locales/es.json`), and its pages' part (`…/locales/es.json?pages`). */
const CATALOGUE = /\/packages\/core\/src\/i18n\/locales\/([\w-]+)\.json(\?pages)?$/;

/**
 * A catalogue's module, cut: its dashboard's part with the way to the rest (`pages`, which the groups put in a chunk
 * of its own), or that rest; null for any other module.
 * @param {string} id the module, as the bundler names it
 * @param {string} source the catalogue's file
 */
export function cutModule(id, source) {
  const [, code, pages] = CATALOGUE.exec(id) ?? [];
  if (!code) return null;
  const parts = cutCatalogue(JSON.parse(source));
  return pages
    ? `export default ${JSON.stringify(parts.pages)};\n`
    : `export default ${JSON.stringify(parts.dashboard)};\nexport const pages = () => import(${JSON.stringify(`./${code}.json?pages`)});\n`;
}

/**
 * The cut as a plugin of the build: a language's catalogue (`import('./locales/es.json')`, `i18n/index.ts`) is its
 * dashboard's part. Vite reads the file as JSON first; this writes the module in its place from the file itself.
 * @returns {import('vite').Plugin}
 */
export function languageParts() {
  return {
    name: 'fluvy-language-parts',
    transform(_, id) {
      if (!CATALOGUE.test(id)) return null;
      const file = id.replace(/\?pages$/, '');
      this.addWatchFile(file);
      return { code: cutModule(id, readFileSync(file, 'utf8')), map: null };
    },
  };
}
