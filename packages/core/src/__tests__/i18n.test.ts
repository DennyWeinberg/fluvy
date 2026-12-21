import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addEnglish,
  ensureLanguage,
  languageOf,
  languageReady,
  localize,
  onWords,
  plural,
  preloadLanguages,
  setLanguageOverride,
  strings,
  wordsIn,
  type CountKey,
  type MessageKey,
} from '../i18n/index.js';
import historyPart from '../i18n/locales/en/history.json';
import {
  LANGUAGE_CODES,
  LANGUAGES,
  isCardLanguage,
  offeredLanguages,
  resolveLanguage,
  speaks,
} from '../i18n/languages.js';

describe('the language registry', () => {
  it('names every language it describes', () => {
    for (const code of LANGUAGE_CODES) expect(LANGUAGES[code].code).toBe(code);
    expect(new Set(LANGUAGE_CODES).size).toBe(LANGUAGE_CODES.length);
  });

  it('resolves what Home Assistant reports to a language Fluvy has', () => {
    expect(resolveLanguage('es-ES')).toBe('es');
    expect(resolveLanguage('pt-BR')).toBe('pt-BR');
    expect(resolveLanguage('pt_BR')).toBe('pt-BR');
    // Home Assistant's `pt` is Portugal's Portuguese; Angola's and Mozambique's follow Portugal's norm
    expect(resolveLanguage('pt')).toBe('pt-PT');
    expect(resolveLanguage('pt-PT')).toBe('pt-PT');
    expect(resolveLanguage('pt-AO')).toBe('pt-PT');
    expect(resolveLanguage('en-GB')).toBe('en');
    expect(resolveLanguage('pl')).toBe('pl');
    expect(resolveLanguage('pl-PL')).toBe('pl');
    expect(resolveLanguage('ru')).toBe('ru');
    expect(resolveLanguage('ru-RU')).toBe('ru');
    expect(resolveLanguage('ru_RU')).toBe('ru');
    expect(resolveLanguage('uk')).toBe('uk');
    expect(resolveLanguage('uk-UA')).toBe('uk');
    expect(resolveLanguage('uk_UA')).toBe('uk');
    expect(resolveLanguage('bg')).toBe('bg');
    expect(resolveLanguage('bg-BG')).toBe('bg');
    expect(resolveLanguage('bg_BG')).toBe('bg');
    expect(resolveLanguage('sv')).toBe('sv');
    expect(resolveLanguage('sv-SE')).toBe('sv');
    expect(resolveLanguage('sv_FI')).toBe('sv');
    expect(resolveLanguage('fi')).toBe('en');
    expect(resolveLanguage(undefined)).toBe('en');
    expect(speaks('de-CH')).toBe(true);
    expect(speaks('ru-RU')).toBe(true);
    expect(speaks('uk-UA')).toBe(true);
    expect(speaks('bg-BG')).toBe(true);
    expect(speaks('sv-SE')).toBe(true);
    expect(speaks('fi')).toBe(false);
    expect(isCardLanguage('auto')).toBe(true);
    expect(isCardLanguage('fr')).toBe(true);
    expect(isCardLanguage('sv')).toBe(true);
    expect(isCardLanguage('fi')).toBe(false);
  });

  it('gives each Chinese script to a tag written in it, never the other by the base language they share', () => {
    // Home Assistant's own code, the bare language and the regions that write Simplified
    for (const tag of ['zh-Hans', 'zh-hans', 'zh', 'zh-CN', 'zh_CN', 'zh-SG', 'zh-Hans-CN']) {
      expect(resolveLanguage(tag), tag).toBe('zh-Hans');
      expect(speaks(tag), tag).toBe(true);
    }
    // Traditional, said or by its region (Taiwan, Hong Kong, Macau): Home Assistant's code and a browser's
    for (const tag of [
      'zh-Hant',
      'zh-hant',
      'zh-TW',
      'zh-HK',
      'zh-MO',
      'zh-Hant-TW',
      'zh_TW',
      'zh-Hant-HK',
    ]) {
      expect(resolveLanguage(tag), tag).toBe('zh-Hant');
      expect(speaks(tag), tag).toBe(true);
    }
    expect(isCardLanguage('zh-Hant')).toBe(true);
  });

  it('offers the two Englishes first, the United Kingdom’s then the United States’, then the rest by their own names', () => {
    const offered = offeredLanguages();
    expect(offered.slice(0, 2).map((l) => [l.code, l.name])).toEqual([
      ['en', 'English (United Kingdom)'],
      ['en-US', 'English (United States)'],
    ]);
    expect(offered).toHaveLength(LANGUAGE_CODES.length);
    const names = offered.slice(2).map((l) => l.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('reads American English where Home Assistant speaks its English in a house in the United States, and English everywhere else', () => {
    // Home Assistant's `en` is American: a house in the US, its territories or the Philippines reads it so
    for (const country of ['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM', 'PH'])
      expect(resolveLanguage('en', country), country).toBe('en-US');
    // its English (GB), its English anywhere else or nowhere said, and any other language, as they were
    expect(resolveLanguage('en-GB', 'US')).toBe('en');
    for (const country of ['GB', 'IE', 'AU', 'CA', 'IN', 'NZ', null, undefined])
      expect(resolveLanguage('en', country), String(country)).toBe('en');
    expect(resolveLanguage('es', 'US')).toBe('es');
    expect(resolveLanguage('en-AU')).toBe('en');
    // the code it is kept under, as Fluvy remembers it
    expect(resolveLanguage('en-US')).toBe('en-US');
    expect(resolveLanguage('en_us')).toBe('en-US');
    expect(resolveLanguage('en-US-u-hc-h12')).toBe('en-US');
    expect(resolveLanguage('en_GB', 'US')).toBe('en');
    expect(isCardLanguage('en-US')).toBe(true);
    expect(LANGUAGES['en-US']).toMatchObject({ over: 'en', dayParts: LANGUAGES.en.dayParts });
  });

  it('keeps every greeting band in the day, in order', () => {
    for (const { dayParts } of Object.values(LANGUAGES)) {
      const bands = [dayParts.morning, dayParts.afternoon, dayParts.evening, dayParts.night].filter(
        (h): h is number => h !== undefined,
      );
      expect(bands).toEqual([...bands].sort((a, b) => a - b));
      for (const hour of bands) expect(hour).toBeGreaterThanOrEqual(0);
      for (const hour of bands) expect(hour).toBeLessThanOrEqual(24);
    }
  });
});

describe('the catalogue', () => {
  it('has nothing empty in English, in any of its parts', () => {
    const parts = join(dirname(fileURLToPath(import.meta.url)), '..', 'i18n', 'locales', 'en');
    for (const file of readdirSync(parts)) {
      const part = JSON.parse(readFileSync(join(parts, file), 'utf8')) as Record<
        string,
        Record<string, string>
      >;
      for (const [namespace, table] of Object.entries(part))
        for (const [key, value] of Object.entries(table))
          expect(value, `${file} ${namespace}.${key}`).not.toBe('');
    }
  });
});

describe('the words', () => {
  beforeAll(async () => {
    await preloadLanguages();
  });

  it('are looked up by the language Home Assistant speaks, resolved, with English behind them', () => {
    setLanguageOverride(undefined);
    expect(localize({ language: 'es-ES' }, 'common.on')).toBe('Encendido');
    expect(localize({ language: 'fi' }, 'common.on')).toBe('On');
    expect(localize(undefined, 'person.count', { home: 2, total: 3 })).toBe('2 of 3 home');
    expect(languageOf({ language: 'pt' })).toBe('pt-PT');
  });

  it('follow the house’s country, remembered from a whole hass for a page that hands over its language alone', () => {
    const house = (country: string | null) =>
      ({ language: 'en', config: { country } }) as unknown as Parameters<typeof languageOf>[0];
    try {
      expect(languageOf(house('US'))).toBe('en-US');
      expect(localize({ language: 'en' }, 'light.color')).toBe('Color');
      expect(languageOf(house('GB'))).toBe('en');
      expect(localize({ language: 'en' }, 'light.color')).toBe('Colour');
    } finally {
      languageOf(house(null));
    }
  });

  it('say American English’s own texts, and English’s where it says the same', () => {
    expect(localize({ language: 'en-US' }, 'light.color')).toBe('Color');
    expect(localize({ language: 'en-US' }, 'vehicle.trunk' as MessageKey)).toBe('Trunk');
    expect(localize({ language: 'en-US' }, 'common.on')).toBe('On');
    // a count it says in its own words, and one it leaves to English in a namespace it holds
    expect(
      [1, 2].map((n) => plural({ language: 'en-US' }, 'lights.no_colour', n, { names: 'Desk' })),
    ).toEqual(['Desk takes no color', 'Desk take no color']);
    expect(
      [1, 3].map((n) => plural({ language: 'en-US' }, 'history-bars.last_days', n, { count: n })),
    ).toEqual(['Yesterday', 'Last 3 days']);
  });

  it('follow the person’s choice over Home Assistant’s', () => {
    setLanguageOverride('es');
    expect(localize({ language: 'en' }, 'common.off')).toBe('Apagado');
    expect(languageOf({ language: 'en' })).toBe('es');
    setLanguageOverride(undefined);
    expect(localize({ language: 'en' }, 'common.off')).toBe('Off');
  });

  it('give a card its own namespace, and a page the shared page words after its own', () => {
    const cover = strings('cover');
    expect(cover({ language: 'es' }, 'favourites')).toBe('Favoritos');
    expect(cover({ language: 'xx' }, 'favourites')).toBe('Favourites');
    const history = strings('history', 'page');
    expect(history({ language: 'en' }, 'today')).toBe('Today');
    expect(history({ language: 'es' }, 'title')).toBe('Historial');
  });

  it('take a family’s English when its chunk registers it, behind every language', () => {
    const key = 'family-test.hello' as MessageKey;
    expect(localize({ language: 'en' }, key)).toBe('hello');
    addEnglish({ 'family-test': { hello: 'Hello' } });
    expect(localize({ language: 'en' }, key)).toBe('Hello');
    expect(localize({ language: 'es' }, key)).toBe('Hello');
  });

  it('never throw on a key the catalogue lacks', () => {
    const s = strings('cover');
    expect(s({ language: 'en' }, 'no_such_key' as never)).toBe('no_such_key');
  });

  it('pick a plural form when the catalogue has one, else fill the base with n', () => {
    expect(plural({ language: 'en' }, 'history.sources_count', 3)).toBe('3 sources');
    expect(plural({ language: 'es' }, 'page.days', 5)).toBe('5 días');
    expect(plural({ language: 'en' }, 'common.events', 3, { count: 3 })).toBe('3 events');
  });

  it('take a count’s form from English where a catalogue holds its namespace and not the count: one day is "Yesterday", never "Last 1 days"', () => {
    // Spanish holds the History page's words, not a count English has just been given
    const history = historyPart.history;
    addEnglish({
      history: { ...history, count_test_one: 'Yesterday', count_test: 'Last {n} days' },
    });
    const said = (n: number) => plural({ language: 'es' }, 'history.count_test' as CountKey, n);
    try {
      expect([said(1), said(2)]).toEqual(['Yesterday', 'Last 2 days']);
    } finally {
      addEnglish({ history });
    }
  });

  it('count what is out of reach in its own plural: one, then two', () => {
    const away = (language: string, n: number) =>
      plural({ language }, 'room.unavailable', n, { count: n });
    expect([away('en', 1), away('en', 2)]).toEqual(['1 unavailable', '2 unavailable']);
    expect([away('es', 1), away('es', 2)]).toEqual(['1 no disponible', '2 no disponibles']);
    expect([away('fr', 1), away('fr', 2)]).toEqual(['1 indisponible', '2 indisponibles']);
    expect([away('it', 1), away('it', 2)]).toEqual(['1 non disponibile', '2 non disponibili']);
    expect([away('pt-BR', 1), away('pt-BR', 2)]).toEqual(['1 indisponível', '2 indisponíveis']);
    // the two Portugueses count none apart: Brazil's says it in the singular, Portugal's in the plural
    expect([away('pt-BR', 0), away('pt-PT', 0)]).toEqual(['0 indisponível', '0 indisponíveis']);
  });

  it('say one more as one, then two: "+1 autre", never "+1 autres"', () => {
    const said = (language: string, key: CountKey) =>
      [1, 2].map((n) => plural({ language }, key, n, { count: n }));
    expect(said('fr', 'calendar.more')).toEqual(['+1 autre', '+2 autres']);
    expect(said('it', 'calendar.more')).toEqual(['+1 altro', '+2 altri']);
    expect(said('de', 'calendar.more')).toEqual(['+1 weiterer', '+2 weitere']);
    expect(said('es', 'calendar.earlier')).toEqual(['1 anterior', '2 anteriores']);
    expect(said('fr', 'history.more')).toEqual(['+1 autre', '+2 autres']);
    expect(said('it', 'history.more')).toEqual(['+1 altro', '+2 altri']);
    expect(said('en', 'history.more')).toEqual(['+1 more', '+2 more']);
  });

  it('count in Slovak with its own word for two to four: 1 zariadenie, 3 zariadenia, 5 zariadení', () => {
    const said = (key: CountKey) =>
      [1, 3, 5].map((n) => plural({ language: 'sk' }, key, n, { count: n }));
    expect(said('alerts.devices')).toEqual(['1 zariadenie', '3 zariadenia', '5 zariadení']);
    expect(said('common.devices')).toEqual(['1 zariadenie', '3 zariadenia', '5 zariadení']);
    // a count said only of two or more: its few, then its other
    expect([3, 5].map((n) => plural({ language: 'sk' }, 'page.days', n))).toEqual([
      '3 dni',
      '5 dní',
    ]);
  });

  it('count in Russian in its three forms of a whole number, its one said of 21 too: 1, 3, 5, 11, 21 устройств…', () => {
    const said = (key: CountKey) =>
      [1, 3, 5, 11, 21].map((n) => plural({ language: 'ru' }, key, n, { count: n }));
    expect(said('common.devices')).toEqual([
      '1 устройство',
      '3 устройства',
      '5 устройств',
      '11 устройств',
      '21 устройство',
    ]);
    // a count said only of two or more: its few, its many, and its one again at 21
    expect([3, 5, 21].map((n) => plural({ language: 'ru' }, 'page.days', n))).toEqual([
      '3 дня',
      '5 дней',
      '21 день',
    ]);
  });

  it('count in Ukrainian in its three forms of a whole number, its one said of 21 too: 1, 3, 5, 11, 21 пристроїв…', () => {
    const said = (key: CountKey) =>
      [1, 3, 5, 11, 21].map((n) => plural({ language: 'uk' }, key, n, { count: n }));
    expect(said('common.devices')).toEqual([
      '1 пристрій',
      '3 пристрої',
      '5 пристроїв',
      '11 пристроїв',
      '21 пристрій',
    ]);
    // a count said only of two or more: its few, its many, and its one again at 21
    expect([3, 5, 21].map((n) => plural({ language: 'uk' }, 'page.days', n))).toEqual([
      '3 дні',
      '5 днів',
      '21 день',
    ]);
  });

  it('count in Bulgarian in its two forms, its one said of 1 alone and a masculine noun in its count form: 1 сензор, 2 сензора, 21 сензора', () => {
    const said = (key: CountKey) =>
      [1, 2, 5, 21].map((n) => plural({ language: 'bg' }, key, n, { count: n }));
    expect(said('common.devices')).toEqual([
      '1 устройство',
      '2 устройства',
      '5 устройства',
      '21 устройства',
    ]);
    expect(said('openings.sensors')).toEqual(['1 сензор', '2 сензора', '5 сензора', '21 сензора']);
  });

  it('can be read in a fixed language whatever the person chose', () => {
    setLanguageOverride('es');
    expect(wordsIn('en')('common.on')).toBe('On');
    setLanguageOverride(undefined);
  });

  it('arrive once and say so', async () => {
    let told = 0;
    const off = onWords(() => told++);
    await ensureLanguage('es');
    expect(languageReady('es')).toBe(true);
    off();
    expect(told).toBe(0); // already here: nothing was fetched, nobody was told
  });
});
