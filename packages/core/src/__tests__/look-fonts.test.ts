// @vitest-environment happy-dom
import { afterAll, describe, expect, it } from 'vitest';
import { THEME_SENTINEL } from '@fluvy/tokens/config';
import { addFonts, FACES_ADDED } from '../fonts.js';
import { startLook } from '../look/start.js';

/*
 * Inter is registered by the look once Fluvy is in use on the page, never before: a page on another theme asks for
 * no face of ours, and the moment Home Assistant applies the Fluvy theme (its sentinel inline on <html>) every face is
 * registered, once. The upright Latin face is fetched then; the others are the page's to fetch when it draws a letter
 * in their range and style (italic text, a Cyrillic letter), the browser reading both. The Latin italic joins the page
 * with the upright face: alone in it, the browser would draw upright text in it.
 */

/** The faces the page asked for, as `FontFace` stood in: their family and source, their load answered at once. */
const asked: string[] = [];
const fetched: string[] = [];
const added: FakeFace[] = [];
/** What the page's faces were told as ours were added (`FACES_ADDED`, for what measures text). */
const said: string[] = [];
class FakeFace {
  constructor(
    family: string,
    readonly source: string,
    readonly descriptors: { readonly style: string; readonly unicodeRange: string },
  ) {
    asked.push(`${family}: ${source}`);
  }
  load(): Promise<FakeFace> {
    fetched.push(this.source);
    return Promise.resolve(this);
  }
}

/** A unicode-range covers a code point. */
const covers = (range: string, code: number): boolean =>
  range.split(',').some((part) => {
    const [from = '', to = from] = part.trim().replace('U+', '').split('-');
    return code >= parseInt(from, 16) && code <= parseInt(to, 16);
  });

/** The style mutation observed, the faces loaded and added. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('the look registers Inter', () => {
  Object.assign(window, { FontFace: FakeFace });
  Object.defineProperty(document, 'fonts', {
    value: {
      add: (face: FakeFace) => added.push(face),
      dispatchEvent: (event: Event) => said.push(event.type),
    },
    configurable: true,
  });
  const look = startLook();
  afterAll(() => look?.stop());

  it('asks for no face on a page where Fluvy is not in use', async () => {
    expect(look).toBeDefined();
    await settle();
    expect(asked).toEqual([]);
  });

  it('registers every face once Home Assistant applies the theme, and never twice', async () => {
    document.documentElement.style.setProperty(THEME_SENTINEL, '1');
    await settle();
    expect(asked).toEqual([
      expect.stringMatching(/^Inter: url\(.*\/inter-variable\.woff2\) format\("woff2"\)$/),
      expect.stringMatching(/^Inter: url\(.*\/inter-italic-variable\.woff2\) format\("woff2"\)$/),
      expect.stringMatching(/^Inter: url\(.*\/inter-cyrillic-variable\.woff2\) format\("woff2"\)$/),
      expect.stringMatching(
        /^Inter: url\(.*\/inter-italic-cyrillic-variable\.woff2\) format\("woff2"\)$/,
      ),
    ]);
    expect(added).toHaveLength(4);
    // the Cyrillic faces are the page's at once; the upright Latin face joins once loaded, its italic with it, and they
    // say so as they are added (the italic is the page's own to load)
    expect(added.map((face) => face.descriptors.style)).toEqual([
      'normal',
      'italic',
      'normal',
      'italic',
    ]);
    expect(added.slice(2).map((face) => face.source)).toEqual([
      expect.stringMatching(/\/inter-variable\.woff2/),
      expect.stringMatching(/\/inter-italic-variable\.woff2/),
    ]);
    expect(said).toEqual([FACES_ADDED]);
    // the theme applied again (dark mode): nothing more is asked for
    document.documentElement.style.setProperty('--primary-color', '#856529');
    await settle();
    expect(asked).toHaveLength(4);
  });

  it('fetches the upright Latin face, and leaves italic text and Cyrillic letters to the page that draws them', () => {
    expect(fetched).toEqual([expect.stringMatching(/\/inter-variable\.woff2/)]);
    // each letter in one file's range: Ж, ё and № in the Cyrillic one, A, ł, ° and → in the Latin one
    const range = (file: string): string =>
      added.find((face) => face.source.includes(`/${file}`))!.descriptors.unicodeRange;
    const latin = range('inter-variable.woff2');
    const cyrillic = range('inter-cyrillic-variable.woff2');
    for (const code of [0x416, 0x451, 0x2116])
      expect([covers(latin, code), covers(cyrillic, code)]).toEqual([false, true]);
    for (const code of [0x41, 0x142, 0xb0, 0x2192])
      expect([covers(latin, code), covers(cyrillic, code)]).toEqual([true, false]);
  });
});

describe('the upright Latin face cannot be fetched', () => {
  it('leaves Latin text to the page’s own fonts: its italic never joins alone, to stand in for upright text', async () => {
    const joined: string[] = [];
    class Offline {
      constructor(
        _family: string,
        readonly source: string,
      ) {}
      load(): Promise<Offline> {
        return this.source.includes('/inter-variable.woff2')
          ? Promise.reject(new Error('offline'))
          : Promise.resolve(this);
      }
    }
    const page = {
      defaultView: { FontFace: Offline },
      fonts: { add: (face: Offline) => joined.push(face.source), dispatchEvent: () => true },
    } as unknown as Document;
    addFonts(page);
    await settle();
    expect(joined).toEqual([
      expect.stringMatching(/\/inter-cyrillic-variable\.woff2/),
      expect.stringMatching(/\/inter-italic-cyrillic-variable\.woff2/),
    ]);
  });
});
