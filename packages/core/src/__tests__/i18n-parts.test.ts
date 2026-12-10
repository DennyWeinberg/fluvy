import { afterEach, describe, expect, it, vi } from 'vitest';

/*
 * A language in its two parts, as the bundle cuts it (`packages/bundle/languages.mjs`): what a dashboard draws, and
 * the words only the settings panel, the card editors and the pages of ours draw, fetched the first time one of them
 * opens (`pagesWords`). The language here is Spanish, its chunk a stand-in that counts its second part's fetches.
 */

const CATALOGUE = '../i18n/locales/es.json';

/** The words module afresh (its catalogues are the page's), with Spanish in two parts; `fails`: the second never comes. */
async function setup(fails = false) {
  vi.resetModules();
  const fetched = { pages: 0 };
  vi.doMock(CATALOGUE, () => ({
    default: { common: { on: 'Encendido' } },
    pages: () => {
      fetched.pages++;
      return fails
        ? Promise.reject(new Error('offline'))
        : Promise.resolve({ default: { editor: { size: 'Tamaño' } } });
    },
  }));
  const words = await import('../i18n/index.js');
  const told = { count: 0 };
  words.onWords(() => told.count++);
  const said = (key: 'common.on' | 'editor.size'): string => words.wordsIn('es')(key);
  return { words, fetched, told, said };
}

afterEach(() => {
  vi.doUnmock(CATALOGUE);
  vi.restoreAllMocks();
});

describe('a language in two parts', () => {
  it('brings a dashboard what it draws, and the pages’ words once a page of ours asks for them, once', async () => {
    const { words, fetched, told, said } = await setup();
    expect(words.languageOf({ language: 'es' })).toBe('es');
    await words.ensureLanguage('es');
    expect(words.languageReady('es')).toBe(true);
    expect(said('common.on')).toBe('Encendido');
    expect(said('editor.size')).not.toBe('Tamaño');
    expect(fetched.pages).toBe(0);

    await words.pagesWords();
    expect(said('editor.size')).toBe('Tamaño');
    expect(said('common.on')).toBe('Encendido');
    // the dashboard's words were said as they came, the pages' as they came
    expect([fetched.pages, told.count]).toEqual([1, 2]);

    await words.pagesWords();
    expect([fetched.pages, told.count]).toEqual([1, 2]);
  });

  it('brings a language spoken after a page of ours opened whole, and says so once', async () => {
    const { words, fetched, told, said } = await setup();
    await words.pagesWords();
    words.languageOf({ language: 'es' });
    expect(words.languageReady('es')).toBe(false);
    await words.ensureLanguage('es');
    expect([said('common.on'), said('editor.size')]).toEqual(['Encendido', 'Tamaño']);
    expect([fetched.pages, told.count]).toEqual([1, 1]);
  });

  it('keeps a dashboard’s words where the pages’ do not come, and asks for them again', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { words, fetched, told, said } = await setup(true);
    words.languageOf({ language: 'es' });
    await words.pagesWords();
    expect(words.languageReady('es')).toBe(false);
    expect([fetched.pages, told.count]).toEqual([1, 1]);
    expect(warned).toHaveBeenCalledOnce();

    // the next ask tries again, the dashboard's words said all along
    await words.pagesWords();
    expect([fetched.pages, told.count]).toEqual([2, 1]);
    expect(said('common.on')).toBe('Encendido');
  });
});
