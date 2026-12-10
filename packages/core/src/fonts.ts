/**
 * Inter is part of the design (the 400/600 contrast, tabular numerals, optical size). A theme cannot
 * carry `@font-face`, so the bundle registers the faces itself, from where its entry says they are: once
 * in a page, when Fluvy is in use on it (the look says so — the theme on, Settings included, the look covering
 * the app, a wall, a dashboard that wears the look — or a card, a page or the panel of ours connects; a page on
 * another theme fetches none), and in every same-origin panel frame the shell reaches (HACS), whose document
 * has fonts of its own.
 */

/** Inter's Cyrillic (Russian's letters, Ukrainian's, Belarusian's, Serbian's, Bulgarian's, and №): a file of its own. */
const CYRILLIC = 'U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116';
/** Every other letter and symbol, in the Latin file: the two ranges share no character, whichever face came first. */
const LATIN = 'U+0000-03FF, U+0460-048F, U+0492-04AF, U+04B2-2115, U+2117-10FFFF';

/**
 * The faces by the characters they draw: each range's upright file and its italic one, and whether the upright one is
 * fetched as Fluvy comes into use (the Latin one, which nearly every letter on a page is drawn in). Every other face is
 * fetched once the page lays out a letter in its range and its style (the browser fetches a face by both): an italic
 * one only where a page draws italic text (Home Assistant does, here and there; Fluvy's own text never is), a Cyrillic
 * one only where it draws a Cyrillic letter, so a page in any other language never asks for it.
 */
const FACES: ReadonlyArray<
  readonly [range: string, upright: string, italic: string, fetchedFirst: boolean]
> = [
  [LATIN, 'inter-variable.woff2', 'inter-italic-variable.woff2', true],
  [CYRILLIC, 'inter-cyrillic-variable.woff2', 'inter-italic-cyrillic-variable.woff2', false],
];

/** A host page that ships Inter itself (the playground, a test) opts out with `__FLUVY_FONTS__ = false`. */
const optedOut = (): boolean =>
  (globalThis as { __FLUVY_FONTS__?: boolean }).__FLUVY_FONTS__ === false;

let folders: readonly string[] | undefined;
let names: Readonly<Record<string, string>> = {};

/**
 * Where the font files are, as the build's entry says: the folders each file is asked of, in order (the next where one
 * does not answer), and each file's name in them (the build names a face by its content). This module is bundled into
 * a chunk one folder down, so its own URL would miss them.
 */
export function setFontFiles(
  where: readonly string[],
  named: Readonly<Record<string, string>>,
): void {
  folders = where;
  names = named;
}

/**
 * Said on a document's `fonts` when one of our faces is added to it: a face loaded first and added after fires no
 * `loadingdone`, and what measures text (`FontsSettled`) listens for this beside it. Reading the set itself to find out
 * (its `size`) recomputes the page's styles.
 */
export const FACES_ADDED = 'fluvy-faces-added';

/** Registers the Inter faces in `target` (the page, or a frame's document); the files come from the browser's cache after the first. */
export function addFonts(target: Document): void {
  const Face = (target.defaultView as (Window & typeof globalThis) | null)?.FontFace;
  if (!Face || optedOut()) return;
  // Resolved at run time against wherever the bundle was loaded from; kept out of a
  // `new URL('…', import.meta.url)` literal so the bundler does not try to inline the font files.
  const here: string = import.meta.url;
  const where = folders ?? [new URL('fonts/', here).href];
  const face = (
    file: string,
    style: string,
    unicodeRange: string,
    from: readonly string[],
  ): FontFace =>
    new Face(
      'Inter',
      from
        .map((folder) => `url(${new URL(names[file] ?? file, folder).href}) format("woff2")`)
        .join(', '),
      { style, weight: '100 900', display: 'swap', unicodeRange },
    );
  for (const [range, uprightFile, italicFile, fetchedFirst] of FACES) {
    // a face on demand is the page's to fetch once a letter it draws is laid out: the page's fonts then say
    // `loadingdone` themselves, where a face loaded first and added after must be said (`FACES_ADDED`)
    if (!fetchedFirst) {
      target.fonts.add(face(uprightFile, 'normal', range, where));
      target.fonts.add(face(italicFile, 'italic', range, where));
      continue;
    }
    // loaded first, it is asked of one folder at a time: WebKit's `load()` waits on a source that failed rather than go
    // on to the next
    const load = (from: readonly string[]): Promise<readonly [FontFace, readonly string[]]> =>
      face(uprightFile, 'normal', range, from.slice(0, 1))
        .load()
        .then(
          (loaded) => [loaded, from] as const,
          (error: unknown) => (from.length > 1 ? load(from.slice(1)) : Promise.reject(error)),
        );
    // its italic joins the page with it, from the folder that answered, never before it: alone in the page's fonts, the
    // browser would draw upright text in it as well (a family's one face stands in for every style) and fetch it to do so
    load(where)
      .then(([loaded, from]) => {
        target.fonts.add(loaded);
        target.fonts.add(face(italicFile, 'italic', range, from));
        target.fonts.dispatchEvent(new Event(FACES_ADDED));
      })
      .catch(() => {
        /* Roboto remains: the stack has a real fallback */
      });
  }
}

let requested = false;

/** Registers Inter in this page, once. */
export function ensureFonts(): void {
  if (requested || typeof document === 'undefined') return;
  requested = true;
  addFonts(document);
}
