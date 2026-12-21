import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_DEFAULTS,
  CHART_DEFAULTS,
  DEVICE_SHEET_KINDS,
  FIELD_STYLES,
  HOUSE_DEFAULTS,
  isPaletteRef,
  MAX_SAVED_SERIES,
  MAX_SAVED_PALETTES,
  parseCards,
  parseHouse,
  parseIcons,
  parsePalette,
  parsePersonal,
  parseRooms,
  parseSavedPalettes,
  parseSheetKinds,
  parseSliderSettings,
  parseWall,
  PERSONAL_DEFAULTS,
  resolveSettings,
  SettingsStore,
  SETTINGS_VERSION,
  SHEET_KINDS,
  SLIDER_DEFAULTS,
  pageScope,
  WALL_DEFAULTS,
  wearsLook,
  type SettingsHass,
} from '../settings/index.js';
import { CHROME_DEFAULTS, TABS_DEFAULTS } from '../look/tabs.js';

describe('parsing stored settings', () => {
  it('falls back to the defaults for anything missing, broken or unknown', () => {
    expect(parseHouse(undefined)).toEqual(HOUSE_DEFAULTS);
    expect(parseHouse('nonsense')).toEqual(HOUSE_DEFAULTS);
    expect(
      parseHouse({
        palette: 'tartan',
        shape: 'blob',
        scope: 'moon',
        dashboards: 'x',
        frame: 1,
        icons: 'yes',
        activity: 'no',
        tabs: 'pills',
      }),
    ).toEqual(HOUSE_DEFAULTS);
    // tabs read field by field: an unknown style or content takes the default, the rest is kept
    expect(parseHouse({ tabs: { style: 'tartan', content: 'both', title: 'no' } }).tabs).toEqual({
      style: 'fluvy',
      content: 'both',
      title: true,
    });
    expect(parsePersonal({ language: 'fi', motion: 'fast', haptics: 'yes' })).toEqual(
      PERSONAL_DEFAULTS,
    );
  });

  it('keeps English (United States) as a language of its own, and English as the United Kingdom’s', () => {
    // one more allowed value, no new version: a code a Fluvy does not know is Automatic to it, as `fi` is here
    expect(parsePersonal({ language: 'en-US' }).language).toBe('en-US');
    expect(parsePersonal({ language: 'en' }).language).toBe('en');
    expect(parsePersonal({ language: 'en-GB' }).language).toBe('en');
    expect(parsePersonal({ language: 'en_GB' }).language).toBe('en');
    expect(parsePersonal({ language: 'en_us' }).language).toBe('en-US');
    expect(parsePersonal({ language: 'en-US-u-hc-h12' }).language).toBe('en-US');
    expect(parsePersonal({ language: 'en-unknown' }).language).toBe('auto');
  });

  it('keeps what is well formed', () => {
    expect(
      parseHouse({
        palette: 'volt',
        shape: 'round',
        pills: 'crisp',
        scope: 'everywhere',
        dashboards: ['fluvy-home', 3],
        frame: false,
        icons: { sidebar: false, settings: true },
        activity: false,
        activityWho: true,
        history: false,
        details: false,
        tabs: { style: 'pills', content: 'icons', title: false },
        chrome: {
          logo: true,
          dividers: false,
          header: 'page',
          actions: 'menu',
          // a url path once, nothing a selector could not hold
          separators: ['fluvy-home', 'fluvy-home', 'history', 'a b', '#x', 3],
        },
        lightTint: 'always',
        lightColors: true,
        stateTint: 'on',
        stateTintStyle: 'edge',
        statuses: { warning: '#DC630B', danger: 'red' },
        cards: {
          opacity: 60,
          blur: false,
          unavailable: 'quiet',
          border: false,
          stretch: false,
          restIcon: 'neutral',
          native: false,
        },
        sheets: 'home-assistant',
        // a kind once, in their order, nothing that is not one: a device's among the days, never among the dials
        sheetsHistory: ['fan', 'light', 'vehicle', 'fan', 'switch', 3],
        sheetsDial: ['media', 'cover', 'cover', 'lock', null],
        sheetsDevices: ['vehicle', 'lock', 'vehicle', 'light', 'mower', 3],
        sheetsMembers: true,
        // an area's id once, nothing that is not one
        rooms: { sort: 'name', order: ['kitchen', 'kitchen', 3, '', 'hall'] },
        levelIcons: true,
        exactColors: true,
        seeThroughDialogs: true,
        fields: 'outline',
        extra: true,
        // a list of days as an 11 stores it: what it names, the devices' among them
        version: 11,
      }),
    ).toEqual({
      version: SETTINGS_VERSION,
      palette: 'volt',
      shape: 'round',
      pills: 'crisp',
      tabs: { style: 'pills', content: 'icons', title: false },
      chrome: {
        logo: true,
        dividers: false,
        header: 'page',
        actions: 'menu',
        separators: ['fluvy-home', 'history'],
      },
      scope: 'everywhere',
      dashboards: ['fluvy-home'],
      frame: false,
      icons: { sidebar: false, settings: true },
      activity: false,
      activityWho: true,
      history: false,
      details: false,
      palettes: [],
      wall: WALL_DEFAULTS,
      lightTint: 'always',
      lightColors: true,
      stateTint: 'on',
      stateTintStyle: 'edge',
      statuses: { warning: '#dc630b' },
      charts: CHART_DEFAULTS,
      chartSets: [],
      cards: {
        opacity: 60,
        blur: false,
        unavailable: 'quiet',
        border: false,
        stretch: false,
        restIcon: 'neutral',
        native: false,
      },
      sliders: SLIDER_DEFAULTS,
      background: BACKGROUND_DEFAULTS,
      sheets: 'home-assistant',
      sheetsHistory: ['light', 'fan', 'vehicle'],
      sheetsDial: ['cover', 'media'],
      sheetsDevices: ['lock', 'vehicle'],
      sheetsMembers: true,
      rooms: { sort: 'name', order: ['kitchen', 'hall'] },
      levelIcons: true,
      exactColors: true,
      seeThroughDialogs: true,
      fields: 'outline',
    });
  });

  it('draws Home Assistant’s fields soft until the house chooses another face, which reaches everyone', () => {
    // a 1.27 house stored none: its fields are one box with no line, where Home Assistant 2026.11.3 drew two and a line
    expect(HOUSE_DEFAULTS.fields).toBe('soft');
    expect(parseHouse({ version: 11, palette: 'volt' }).fields).toBe('soft');
    // each face the panel offers is kept as stored, Home Assistant's own among them
    expect(FIELD_STYLES).toEqual(['soft', 'outline', 'filled', 'ha']);
    for (const face of FIELD_STYLES) expect(parseHouse({ fields: face }).fields).toBe(face);
    // anything else is the default, never a face no sheet draws
    for (const value of ['Outline', 'material', '', 3, null, { face: 'ha' }, 'toString'])
      expect(parseHouse({ fields: value }).fields).toBe('soft');
    // the house's choice, whoever looks: a person has no face of their own
    const house = parseHouse({ fields: 'ha' });
    expect(resolveSettings(house, PERSONAL_DEFAULTS).fields).toBe('ha');
    expect(
      resolveSettings(house, parsePersonal({ palette: 'volt', fields: 'outline' })).fields,
    ).toBe('ha');
  });

  it('reads the house’s order of its rooms: each list’s own until the house chooses one (1.21, #189: nothing changes on upgrade)', () => {
    // a 1.20 house stored none: every list by room sorts as it did, read in this version
    const upgraded = parseHouse({ version: 5, palette: 'volt' });
    expect(upgraded.rooms).toEqual({ sort: 'auto', order: [] });
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(HOUSE_DEFAULTS.rooms).toEqual({ sort: 'auto', order: [] });
    expect(parseRooms({ sort: 'home_assistant' })).toEqual({ sort: 'home_assistant', order: [] });
    expect(parseRooms({ order: ['living'] })).toEqual({ sort: 'auto', order: ['living'] });
    // a sort it does not know, a list that is none, or nothing at all: the default
    for (const broken of [{ sort: 'size', order: 'kitchen' }, 'name', null, ['kitchen'], 3])
      expect(parseRooms(broken)).toEqual({ sort: 'auto', order: [] });
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ rooms: { sort: 'name' } }), PERSONAL_DEFAULTS).rooms,
    ).toEqual({ sort: 'name', order: [] });
  });

  it('reads whose details a card opens: Fluvy’s own sheets until the house keeps Home Assistant’s dialog (1.20, #162)', () => {
    // a 1.19 house stored none: Fluvy's sheets from version 5 on, said on upgrade
    const upgraded = parseHouse({ version: 4, palette: 'volt' });
    expect(upgraded.sheets).toBe('fluvy');
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(HOUSE_DEFAULTS.sheets).toBe('fluvy');
    expect(parseHouse({ sheets: 'home-assistant' }).sheets).toBe('home-assistant');
    // a word it does not know, another case, or not a word: the default
    for (const broken of ['ha', 'Fluvy', true, null, 1])
      expect(parseHouse({ sheets: broken }).sheets).toBe('fluvy');
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ sheets: 'home-assistant' }), PERSONAL_DEFAULTS).sheets,
    ).toBe('home-assistant');
  });

  it('reads the house’s slider settings: the ruler until the house chooses a style (1.18, #144: nothing changes on upgrade)', () => {
    // a 1.17 house stored none: every slider the ruler, as before, read in this version (a field with its default)
    const upgraded = parseHouse({ version: 3, palette: 'volt' });
    expect(upgraded.sliders).toEqual({ style: 'ruler', words: 'ends', reading: 'needle' });
    expect(HOUSE_DEFAULTS.sliders).toEqual(SLIDER_DEFAULTS);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(parseSliderSettings({ style: 'bar', words: 'none' })).toEqual({
      style: 'bar',
      words: 'none',
      reading: 'needle',
    });
    expect(parseSliderSettings({ style: 'liquid' })).toEqual({
      style: 'liquid',
      words: 'ends',
      reading: 'needle',
    });
    expect(parseSliderSettings({ style: 'fill' }).style).toBe('fill');
    // a word it does not know, another case, a card's own `house`, or not a word: the default
    for (const broken of ['knob', 'Bar', 'house', true, null, 1])
      expect(parseSliderSettings({ style: broken, words: broken })).toEqual(SLIDER_DEFAULTS);
    expect(parseSliderSettings('bar')).toEqual(SLIDER_DEFAULTS);
    expect(
      resolveSettings(parseHouse({ sliders: { style: 'liquid' } }), PERSONAL_DEFAULTS).sliders,
    ).toEqual({ style: 'liquid', words: 'ends', reading: 'needle' });
  });

  it('reads how the house draws a reading: its needle where a 10 stored none (1.27, #271: nothing changes on upgrade)', () => {
    // a 1.26 house stored its sliders without it: every reading its needle, as before
    const upgraded = parseHouse({ version: 10, palette: 'volt', sliders: { style: 'bar' } });
    expect(upgraded.sliders).toEqual({ style: 'bar', words: 'ends', reading: 'needle' });
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.sliders.reading).toBe('needle');
    // only the bar is the bar; anything else, the needle
    expect(parseSliderSettings({ reading: 'bar' }).reading).toBe('bar');
    for (const broken of ['Bar', 'house', 'ruler', true, null, 1])
      expect(parseSliderSettings({ reading: broken }).reading).toBe('needle');
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ sliders: { reading: 'bar' } }), PERSONAL_DEFAULTS).sliders,
    ).toEqual({ style: 'ruler', words: 'ends', reading: 'bar' });
  });

  it('reads whether a person’s sliders wait for a hold: off until they say so (1.19, #166: nothing changes on upgrade)', () => {
    // a 1.18 person stored none: every slider moves at the press, as before; what is read is this version
    const upgraded = parsePersonal({ version: 3, language: 'es', haptics: false });
    expect(upgraded).toMatchObject({
      version: SETTINGS_VERSION,
      language: 'es',
      holdToSlide: false,
    });
    expect(PERSONAL_DEFAULTS.holdToSlide).toBe(false);
    expect(parsePersonal({ holdToSlide: true }).holdToSlide).toBe(true);
    for (const broken of ['yes', 1, null])
      expect(parsePersonal({ holdToSlide: broken }).holdToSlide).toBe(false);
    expect(resolveSettings(HOUSE_DEFAULTS, parsePersonal({ holdToSlide: true })).holdToSlide).toBe(
      true,
    );
  });

  it('reads the unit a person reads temperatures in: the house’s until they choose (1.28, #316: nothing changes on upgrade)', () => {
    // a 1.27 person stored none: every temperature in the house's unit, as before
    expect(parsePersonal({ version: 11, language: 'es' }).temperatureUnit).toBe('house');
    expect(PERSONAL_DEFAULTS.temperatureUnit).toBe('house');
    expect(parsePersonal({ temperatureUnit: 'F' }).temperatureUnit).toBe('F');
    expect(parsePersonal({ temperatureUnit: 'C' }).temperatureUnit).toBe('C');
    for (const broken of ['f', '°F', 'kelvin', 1, null])
      expect(parsePersonal({ temperatureUnit: broken }).temperatureUnit).toBe('house');
    // the person's own, whatever the house's look
    expect(
      resolveSettings(HOUSE_DEFAULTS, parsePersonal({ temperatureUnit: 'F' })).temperatureUnit,
    ).toBe('F');
  });

  it('reads the house’s status colours, each broken one as the palette’s (1.9: nothing changes on upgrade)', () => {
    expect(parseHouse({}).statuses).toEqual({});
    expect(HOUSE_DEFAULTS.statuses).toEqual({});
    expect(
      parseHouse({
        statuses: { notice: '#1C7ED6', success: 'green', warning: '#dc630b', info: '#000000' },
      }).statuses,
    ).toEqual({ warning: '#dc630b', notice: '#1c7ed6' });
    for (const broken of ['orange', 7, null, ['#dc630b']])
      expect(parseHouse({ statuses: broken }).statuses).toEqual({});
    // the house's, over a person's own palette too
    const own = parsePersonal({ palette: 'volt' });
    expect(resolveSettings(parseHouse({ statuses: { warning: '#dc630b' } }), own).statuses).toEqual(
      {
        warning: '#dc630b',
      },
    );
  });

  it('reads the lights’ defaults, each broken one as off (1.9: nothing changes on upgrade)', () => {
    expect(parseHouse({}).lightTint).toBe('off');
    expect(parseHouse({}).lightColors).toBe(false);
    const broken = parseHouse({ lightTint: 'bright', lightColors: 'yes' });
    expect([broken.lightTint, broken.lightColors]).toEqual(['off', false]);
    expect(resolveSettings(parseHouse({ lightTint: 'on' }), PERSONAL_DEFAULTS).lightTint).toBe(
      'on',
    );
  });

  it('reads the devices’ state colour: never, as a wash, where a 6 stored none (1.22, #196: nothing changes on upgrade)', () => {
    // a 1.21 house stored none: every device card draws its state in its circle and its badge alone, as before
    const upgraded = parseHouse({ version: 6, palette: 'volt' });
    expect([upgraded.stateTint, upgraded.stateTintStyle]).toEqual(['off', 'wash']);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect([HOUSE_DEFAULTS.stateTint, HOUSE_DEFAULTS.stateTintStyle]).toEqual(['off', 'wash']);
    // a word it does not know: never, as a wash
    const broken = parseHouse({ stateTint: 'state', stateTintStyle: 'glow' });
    expect([broken.stateTint, broken.stateTintStyle]).toEqual(['off', 'wash']);
    // the house's, whoever looks
    const chosen = resolveSettings(
      parseHouse({ stateTint: 'always', stateTintStyle: 'control' }),
      PERSONAL_DEFAULTS,
    );
    expect([chosen.stateTint, chosen.stateTintStyle]).toEqual(['always', 'control']);
  });

  it('reads whether Fluvy’s icons show their level: off where a 7 stored none (1.23, #226: nothing changes on upgrade)', () => {
    // a 1.22 house stored none: every icon its kind's one glyph, as before
    const upgraded = parseHouse({ version: 7, palette: 'volt' });
    expect(upgraded.levelIcons).toBe(false);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(HOUSE_DEFAULTS.levelIcons).toBe(false);
    // only a true turns them on
    for (const broken of ['true', 1, null, {}])
      expect(parseHouse({ levelIcons: broken }).levelIcons).toBe(false);
    // the house's, whoever looks
    expect(resolveSettings(parseHouse({ levelIcons: true }), PERSONAL_DEFAULTS).levelIcons).toBe(
      true,
    );
  });

  it('reads whether the Activity view shows who did it: off where an 8 stored none (1.25: nothing changes on upgrade)', () => {
    // a 1.24 house stored none: every entry with its cause alone, as before
    const upgraded = parseHouse({ version: 8, palette: 'volt', activity: true });
    expect(upgraded.activityWho).toBe(false);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.activityWho).toBe(false);
    // only a true turns it on
    for (const broken of ['true', 1, null, {}])
      expect(parseHouse({ activityWho: broken }).activityWho).toBe(false);
    // the house's, whoever reads the page
    expect(resolveSettings(parseHouse({ activityWho: true }), PERSONAL_DEFAULTS).activityWho).toBe(
      true,
    );
  });

  it('reads whether the cards wear their colours as named: off where an 8 stored none (1.25, #250: nothing changes on upgrade)', () => {
    // a 1.24 house stored none: every colour a card names in the palette's tone of it, as before
    const upgraded = parseHouse({ version: 8, palette: 'volt' });
    expect(upgraded.exactColors).toBe(false);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.exactColors).toBe(false);
    // only a true turns them on
    for (const broken of ['true', 1, null, {}])
      expect(parseHouse({ exactColors: broken }).exactColors).toBe(false);
    // the house's, whoever looks
    expect(resolveSettings(parseHouse({ exactColors: true }), PERSONAL_DEFAULTS).exactColors).toBe(
      true,
    );
  });

  it('reads which kinds’ sheets show their last 24 hours: every kind where an 8 stored none (1.25, #243: nothing changes on upgrade)', () => {
    // a 1.24 house stored none: every sheet shows its day, as before
    const upgraded = parseHouse({ version: 8, palette: 'volt' });
    expect(upgraded.sheetsHistory).toEqual([...SHEET_KINDS, ...DEVICE_SHEET_KINDS]);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.sheetsHistory).toEqual([...SHEET_KINDS, ...DEVICE_SHEET_KINDS]);
    // none chosen is none; anything but a list is every kind
    expect(parseSheetKinds([])).toEqual([]);
    for (const broken of ['light', null, { light: true }, 3])
      expect(parseSheetKinds(broken)).toEqual(SHEET_KINDS);
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ version: 11, sheetsHistory: ['climate'] }), PERSONAL_DEFAULTS)
        .sheetsHistory,
    ).toEqual(['climate']);
  });

  it('reads which kinds’ sheets keep their dial: every kind where a 9 stored none (1.26, #258: nothing changes on upgrade)', () => {
    // a 1.25 house stored none: every sheet is built round its dial, as before
    const upgraded = parseHouse({ version: 9, palette: 'volt', sheetsHistory: ['light'] });
    expect(upgraded.sheetsDial).toEqual(['light', 'climate', 'cover', 'media', 'fan']);
    expect(upgraded.sheetsHistory).toEqual(['light', ...DEVICE_SHEET_KINDS]);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.sheetsDial).toEqual(SHEET_KINDS);
    // none chosen is none, every sheet a ruler; anything but a list is every kind
    expect(parseHouse({ sheetsDial: [] }).sheetsDial).toEqual([]);
    for (const broken of ['cover', null, { cover: false }, 0])
      expect(parseHouse({ sheetsDial: broken }).sheetsDial).toEqual(SHEET_KINDS);
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ sheetsDial: ['light', 'fan'] }), PERSONAL_DEFAULTS).sheetsDial,
    ).toEqual(['light', 'fan']);
  });

  it('reads whether the dialogs are see-through: off where a 10 stored none (1.27, #289: nothing changes on upgrade)', () => {
    // a 1.26 house stored none: every dialog and sheet solid, as before
    const upgraded = parseHouse({ version: 10, palette: 'volt', cards: { opacity: 60 } });
    expect(upgraded.seeThroughDialogs).toBe(false);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.seeThroughDialogs).toBe(false);
    // only a true turns it on
    for (const broken of ['true', 1, null, {}])
      expect(parseHouse({ seeThroughDialogs: broken }).seeThroughDialogs).toBe(false);
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ seeThroughDialogs: true }), PERSONAL_DEFAULTS).seeThroughDialogs,
    ).toBe(true);
  });

  it('reads whether a light group’s sheet lists its lights: off where a 10 stored none (1.27, #280: nothing changes on upgrade)', () => {
    // a 1.26 house stored none: a group's sheet its own controls alone, as before
    const upgraded = parseHouse({ version: 10, palette: 'volt' });
    expect(upgraded.sheetsMembers).toBe(false);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.sheetsMembers).toBe(false);
    // only a true lists them
    for (const broken of ['true', 1, null, {}])
      expect(parseHouse({ sheetsMembers: broken }).sheetsMembers).toBe(false);
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ sheetsMembers: true }), PERSONAL_DEFAULTS).sheetsMembers,
    ).toBe(true);
  });

  it('reads which kinds of device open a sheet: none where a 10 stored none, its lists of days as they were (1.27, #289: nothing changes on upgrade)', () => {
    // a 1.26 house stored none: every device's details Home Assistant's dialog, as before
    const upgraded = parseHouse({
      version: 10,
      palette: 'volt',
      sheetsHistory: ['light', 'fan'],
      sheetsDial: ['cover'],
    });
    expect(upgraded.sheetsDevices).toEqual([]);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(HOUSE_DEFAULTS.sheetsDevices).toEqual([]);
    // the lists a 10 stored read as they did, its kinds alone: the devices' days are on beside them, as where it
    // stored none
    expect(upgraded.sheetsHistory).toEqual(['light', 'fan', ...DEVICE_SHEET_KINDS]);
    expect(upgraded.sheetsDial).toEqual(['cover']);
    // an 11's list of days is what it names, a device's left out off
    expect(parseHouse({ version: 11, sheetsHistory: ['light', 'lock'] }).sheetsHistory).toEqual([
      'light',
      'lock',
    ]);
    expect(parseHouse({ version: 11, sheetsHistory: [] }).sheetsHistory).toEqual([]);
    // the kinds of device it knows, each once, in their order; anything but a list is none
    expect(parseHouse({ sheetsDevices: [...DEVICE_SHEET_KINDS].reverse() }).sheetsDevices).toEqual(
      DEVICE_SHEET_KINDS,
    );
    for (const broken of ['lock', null, { lock: true }, 1])
      expect(parseHouse({ sheetsDevices: broken }).sheetsDevices).toEqual([]);
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ sheetsDevices: ['printer'] }), PERSONAL_DEFAULTS).sheetsDevices,
    ).toEqual(['printer']);
  });

  it('reads the cards’ surface, each broken field as solid and blurred (1.15: nothing changes on upgrade)', () => {
    // a 1.14 house stored none: every card solid, as before, read in this version (a field with its default)
    const upgraded = parseHouse({ version: 3, palette: 'volt' });
    expect(upgraded.cards).toEqual({
      opacity: 100,
      blur: true,
      unavailable: 'dashed',
      border: true,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
    expect(HOUSE_DEFAULTS.cards).toEqual({
      opacity: 100,
      blur: true,
      unavailable: 'dashed',
      border: true,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(parseCards({ opacity: 80, blur: false })).toEqual({
      opacity: 80,
      blur: false,
      unavailable: 'dashed',
      border: true,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
    expect(parseCards({ opacity: 0 }).opacity).toBe(0);
    // off its 5 % steps, out of 0 to 100, or not a number: solid; a blur that is not a switch: on
    for (const opacity of [82, -5, 105, '80', null, Number.NaN])
      expect(parseCards({ opacity, blur: 'no' })).toEqual({
        opacity: 100,
        blur: true,
        unavailable: 'dashed',
        border: true,
        stretch: false,
        restIcon: 'accent',
        native: false,
      });
    expect(
      resolveSettings(parseHouse({ cards: { opacity: 50 } }), PERSONAL_DEFAULTS).cards,
    ).toEqual({
      opacity: 50,
      blur: true,
      unavailable: 'dashed',
      border: true,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
  });

  it('reads how a card out of reach looks: dashed until the house says quiet (1.16, #126: nothing changes on upgrade)', () => {
    // a 1.15 house stored its surface without it: dashed, as before, read in this version
    const upgraded = parseHouse({ version: 3, cards: { opacity: 80, blur: true } });
    expect(upgraded.cards.unavailable).toBe('dashed');
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(parseCards({ unavailable: 'quiet' }).unavailable).toBe('quiet');
    expect(parseCards({ unavailable: 'dashed' }).unavailable).toBe('dashed');
    // a word it does not know, another case, or not a word: dashed
    for (const unavailable of ['normal', 'Quiet', true, null, 1])
      expect(parseCards({ unavailable }).unavailable).toBe('dashed');
    expect(
      resolveSettings(parseHouse({ cards: { unavailable: 'quiet' } }), PERSONAL_DEFAULTS).cards,
    ).toEqual({
      opacity: 100,
      blur: true,
      unavailable: 'quiet',
      border: true,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
  });

  it('reads whether every card draws its border: drawn until the house says not (1.19, #171: nothing changes on upgrade)', () => {
    // a 1.18 house stored its surface without it: every border drawn, as before, read in this version
    const upgraded = parseHouse({
      version: 3,
      cards: { opacity: 80, blur: true, unavailable: 'quiet' },
    });
    expect(upgraded.cards).toEqual({
      opacity: 80,
      blur: true,
      unavailable: 'quiet',
      border: true,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
    expect(HOUSE_DEFAULTS.cards.border).toBe(true);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(parseCards({ border: false }).border).toBe(false);
    expect(parseCards({ border: true }).border).toBe(true);
    // not a switch: drawn
    for (const border of ['false', 0, null, 'none'])
      expect(parseCards({ border }).border).toBe(true);
    expect(
      resolveSettings(parseHouse({ cards: { border: false } }), PERSONAL_DEFAULTS).cards,
    ).toEqual({
      opacity: 100,
      blur: true,
      unavailable: 'dashed',
      border: false,
      stretch: false,
      restIcon: 'accent',
      native: false,
    });
  });

  it('reads whether the cards are as tall as their row: off where a 10 stored none (1.27, #276: nothing changes on upgrade)', () => {
    // a 1.26 house stored its surface without it: every card as tall as it is, as before, read in this version
    const upgraded = parseHouse({
      version: 10,
      cards: { opacity: 80, blur: true, unavailable: 'quiet', border: false },
    });
    expect(upgraded.cards.stretch).toBe(false);
    expect(HOUSE_DEFAULTS.cards.stretch).toBe(false);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(SETTINGS_VERSION).toBe(11);
    expect(parseCards({ stretch: true }).stretch).toBe(true);
    // only a true turns it on
    for (const stretch of ['true', 1, null, {}])
      expect(parseCards({ stretch }).stretch).toBe(false);
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ cards: { stretch: true } }), PERSONAL_DEFAULTS).cards.stretch,
    ).toBe(true);
  });

  it('reads a tile’s icon at rest: the accent until the house says grey (1.28, #321: nothing changes on upgrade)', () => {
    // a 1.27 house stored its surface without it: every icon at rest in the accent, as before, read in this version
    const upgraded = parseHouse({
      version: 11,
      cards: { opacity: 80, blur: true, unavailable: 'quiet', border: false, stretch: true },
    });
    expect(upgraded.cards.restIcon).toBe('accent');
    expect(HOUSE_DEFAULTS.cards.restIcon).toBe('accent');
    // a field inside the cards' surface: no new version
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(parseCards({ restIcon: 'neutral' }).restIcon).toBe('neutral');
    expect(parseCards({ restIcon: 'accent' }).restIcon).toBe('accent');
    // a word it does not know, another case, or not a word: the accent
    for (const restIcon of ['grey', 'Neutral', true, null, 1])
      expect(parseCards({ restIcon }).restIcon).toBe('accent');
    // the house's, whoever looks
    expect(
      resolveSettings(parseHouse({ cards: { restIcon: 'neutral' } }), PERSONAL_DEFAULTS).cards
        .restIcon,
    ).toBe('neutral');
  });

  it('reads whether Home Assistant’s cards wear the house’s surface: off where an 11 stored none (1.28, #333: nothing changes on upgrade)', () => {
    // a 1.27 house stored its surface without it: Home Assistant's cards as the look draws them, as before
    const upgraded = parseHouse({
      version: 11,
      cards: { opacity: 80, blur: true, unavailable: 'quiet', border: false, stretch: true },
    });
    expect(upgraded.cards.native).toBe(false);
    expect(HOUSE_DEFAULTS.cards.native).toBe(false);
    // a field inside the cards' surface moves no version
    expect(SETTINGS_VERSION).toBe(11);
    expect(parseCards({ native: true }).native).toBe(true);
    for (const native of ['true', 1, null, {}]) expect(parseCards({ native }).native).toBe(false);
    expect(
      resolveSettings(parseHouse({ cards: { native: true } }), PERSONAL_DEFAULTS).cards.native,
    ).toBe(true);
  });

  it('reads our icons place by place: a 1.18 house’s one switch is both places, so nothing changes on upgrade (1.19)', () => {
    // a 1.18 house stored one boolean for the sidebar and Settings together: each place takes it
    expect(parseHouse({ version: 3, icons: false }).icons).toEqual({
      sidebar: false,
      settings: false,
    });
    expect(parseHouse({ version: 3, icons: true }).icons).toEqual({
      sidebar: true,
      settings: true,
    });
    // none stored: ours in both, as before
    expect(parseHouse({ version: 3, palette: 'volt' }).icons).toEqual({
      sidebar: true,
      settings: true,
    });
    expect(HOUSE_DEFAULTS.icons).toEqual({ sidebar: true, settings: true });
    // each place its own, one left out or broken ours
    expect(parseIcons({ sidebar: true, settings: false })).toEqual({
      sidebar: true,
      settings: false,
    });
    expect(parseIcons({ sidebar: false })).toEqual({ sidebar: false, settings: true });
    for (const broken of ['off', 0, null, [false], { sidebar: 'off', settings: 1 }])
      expect(parseIcons(broken)).toEqual({ sidebar: true, settings: true });
    expect(
      resolveSettings(parseHouse({ icons: { settings: false } }), PERSONAL_DEFAULTS).icons,
    ).toEqual({ sidebar: true, settings: false });
  });

  it('reads the house’s chart settings: a 1.10 house (version 2, none stored) draws every chart classic, as before', () => {
    // the migration is the parse: a field a 2 never stored is its factory value
    const upgraded = parseHouse({ version: 2, palette: 'volt', statuses: { warning: '#dc630b' } });
    expect(upgraded.charts).toEqual(CHART_DEFAULTS);
    expect(upgraded.chartSets).toEqual([]);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(CHART_DEFAULTS).toMatchObject({
      style: 'classic',
      gauge: 'ticks',
      line: 'regular',
      glow: { offset: 5, opacity: 0.35 },
      fill: 18,
      grid: 'hairline',
      endpoint: 'knob',
      caps: 'both',
      now: 'knob',
      wave: 'mid',
      bubble: 'dark',
      series: 'palette',
      animate: true,
      // 1.18: the last 12 hours where a card names none (24 before), the points as each card draws them calmly
      window: 12,
      points: 'auto',
    });
    expect(resolveSettings(upgraded, PERSONAL_DEFAULTS).charts).toEqual(CHART_DEFAULTS);
  });

  it('reads the chart settings field by field, each unknown word as its default', () => {
    const charts = parseHouse({
      charts: {
        style: 'soft',
        gauge: 'arc',
        line: 'heavy',
        glow: { offset: 7, opacity: 0.3 },
        fill: 24,
        grid: 'dotted',
        endpoint: 'ring-label',
        caps: 'top',
        now: 'line',
        wave: 'high',
        knob: 'flat',
        bubble: 'tone',
        series: 'my set',
        animate: 'no',
      },
    }).charts;
    expect(charts).toEqual({
      ...CHART_DEFAULTS,
      style: 'soft',
      glow: { offset: 7, opacity: 0.35 },
      fill: 24,
      caps: 'top',
      now: 'line',
      wave: 'high',
      bubble: 'tone',
    });
    expect(parseHouse({ charts: 'soft' }).charts).toEqual(CHART_DEFAULTS);
    expect(parseHouse({ charts: { gauge: 'ruler', series: 'set-1' } }).charts).toMatchObject({
      gauge: 'ruler',
      series: 'set-1',
    });
  });

  it('reads how much of the past every chart shows and how far apart its points stand: the windows and steps it offers, else the default (1.18)', () => {
    const read = (charts: unknown) => parseHouse({ charts }).charts;
    expect(read({ window: 48, points: '15m' })).toMatchObject({ window: 48, points: '15m' });
    expect(read({ window: 168, points: '1h' })).toMatchObject({ window: 168, points: '1h' });
    // a window or a step it does not offer is the default: a card's own `hours` is where any other lives
    expect(read({ window: 6, points: '10m' })).toMatchObject({ window: 12, points: 'auto' });
    expect(read({ window: '24', points: 30 })).toMatchObject({ window: 12, points: 'auto' });
  });

  it('keeps the well-formed saved series sets: six colours each, the first of each id, twelve at most', () => {
    const six = ['#1D4ED8', '#b45309', '#15803d', '#b91c1c', '#7e22ce', '#0f766e'];
    const sets = parseHouse({
      chartSets: [
        { id: 'warm', name: ' Warm ', colours: six },
        { id: 'warm', name: 'Again', colours: six },
        { id: 'five', name: 'Five', colours: six.slice(0, 5) },
        { id: 'named', name: '', colours: six },
        ...Array.from({ length: 20 }, (_u, i) => ({ id: `s${i}`, name: `S${i}`, colours: six })),
      ],
    }).chartSets;
    expect(sets[0]).toEqual({ id: 'warm', name: 'Warm', colours: six.map((c) => c.toLowerCase()) });
    expect(sets.map((set) => set.id).slice(0, 3)).toEqual(['warm', 's0', 's1']);
    expect(sets.length).toBe(MAX_SAVED_SERIES);
    expect(parseHouse({ chartSets: 'none' }).chartSets).toEqual([]);
  });

  it('reads a set’s colours as the palette’s by name or hexes of its own, anything else the palette’s in its place (1.11)', () => {
    const [set] = parseHouse({
      chartSets: [
        {
          id: 'mixed',
          name: 'Mixed',
          colours: ['graph-12', 'accent', '#B45309', 'red', 'graph-13', null],
        },
      ],
    }).chartSets;
    // a palette's colour by its name follows the palette; Home Assistant's red, a series past twelve and nothing are
    // the palette's own series colour in that place
    expect(set?.colours).toEqual([
      'graph-12',
      'accent',
      '#b45309',
      'graph-4',
      'graph-5',
      'graph-6',
    ]);
    for (const ref of [
      'accent',
      'graph-1',
      'graph-12',
      'ok',
      'warning',
      'danger',
      'notice',
      'light',
    ])
      expect(isPaletteRef(ref), ref).toBe(true);
    for (const ref of ['solar', 'grid', 'battery', 'water', 'gas', 'home'])
      expect(isPaletteRef(ref), ref).toBe(true);
    for (const word of ['graph-0', 'graph-13', 'house', 'Accent', 'primary', 'red', '#b45309'])
      expect(isPaletteRef(word), word).toBe(false);
  });

  it('reads the wall settings field by field, each broken one as its default', () => {
    expect(parseWall(undefined)).toEqual(WALL_DEFAULTS);
    expect(
      parseWall({
        dashboards: ['fluvy-wall', 7],
        after: 5,
        clock: false,
        dim: true,
        wakeEntity: 'binary_sensor.hall_motion',
        theme: 'hours',
        from: '23:30',
        to: '06:15',
        nightDim: 40,
        background: 'wall',
        exit: 'hold',
        subview: 'header',
      }),
    ).toEqual({
      dashboards: ['fluvy-wall'],
      after: 5,
      clock: false,
      dim: true,
      wakeEntity: 'binary_sensor.hall_motion',
      theme: 'hours',
      from: '23:30',
      to: '06:15',
      nightDim: 40,
      background: 'wall',
      exit: 'hold',
      subview: 'header',
    });
    expect(
      parseWall({
        after: 7,
        wakeEntity: 'light.hall',
        theme: 'night',
        from: '25:00',
        to: '7:00',
        nightDim: 50,
        background: 'photo',
        exit: 'door',
        subview: 'tabs',
      }),
    ).toEqual(WALL_DEFAULTS);
    // a wall saved before the way out could be chosen has the button
    expect(parseWall({ after: 5 }).exit).toBe('button');
    // no way back from a subview (#222); a wall that never chose keeps the button
    expect(parseWall({ subview: 'none' }).subview).toBe('none');
    expect(parseWall({ after: 5 }).subview).toBe('button');
    // the dashboard's background let through (1.19, #155); plain until asked, as before
    expect(parseWall({ background: 'dashboard' }).background).toBe('dashboard');
    expect(parseWall({ after: 5 }).background).toBe('plain');
  });

  it('keeps the well-formed saved palettes, the first of each name, twelve at most', () => {
    const file = (name: string) => ({
      fluvy_palette: 1,
      name,
      title: name,
      palette: { character: 'soft', base: 'warm', accent: '#4f7a4a' },
    });
    expect(parseSavedPalettes(undefined)).toEqual([]);
    const kept = parseSavedPalettes([file('moss'), { name: 'broken' }, file('moss'), file('plum')]);
    expect(kept.map((entry) => entry.name)).toEqual(['moss', 'plum']);
    const many = parseSavedPalettes(Array.from({ length: 14 }, (_, i) => file(`p${i}`)));
    expect(many).toHaveLength(MAX_SAVED_PALETTES);
  });

  it('accepts a custom palette only whole, and drops what its character does not use', () => {
    expect(
      parsePalette({ character: 'vivid', base: 'cool', accent: '#FF4A1A', fill: 'solid' }),
    ).toEqual({
      character: 'vivid',
      base: 'cool',
      accent: '#ff4a1a',
      fill: 'solid',
    });
    expect(
      parsePalette({
        character: 'soft',
        base: 'warm',
        accent: '#123456',
        fill: 'solid',
        highlight: '#e2ff3d',
      }),
    ).toEqual({ character: 'soft', base: 'warm', accent: '#123456' });
    expect(parsePalette({ character: 'vivid', base: 'cool', accent: 'red' })).toBeUndefined();
    expect(parsePalette({ character: 'loud', base: 'cool', accent: '#ff0000' })).toBeUndefined();
  });
});

describe('resolving the two layers', () => {
  it("takes the house's look unless the person chose their own, as a whole", () => {
    const house = parseHouse({
      palette: 'volt',
      shape: 'round',
      pills: 'soft',
      scope: 'everywhere',
    });
    expect(resolveSettings(house, PERSONAL_DEFAULTS).look).toEqual({
      palette: 'volt',
      shape: 'round',
      pills: 'soft',
      tabs: TABS_DEFAULTS,
      chrome: CHROME_DEFAULTS,
    });
    const own = resolveSettings(house, parsePersonal({ palette: 'blaze' }));
    expect(own.look).toEqual({
      palette: 'blaze',
      shape: 'round',
      pills: 'soft',
      tabs: TABS_DEFAULTS,
      chrome: CHROME_DEFAULTS,
    });
    // a person's tabs count only with their own look, as their shape and pills do
    const tabs = { style: 'hidden', content: 'names', title: true } as const;
    expect(resolveSettings(house, parsePersonal({ tabs })).look.tabs).toEqual(TABS_DEFAULTS);
    expect(resolveSettings(house, parsePersonal({ palette: 'blaze', tabs })).look.tabs).toEqual(
      tabs,
    );
    expect(
      resolveSettings(house, parsePersonal({ palette: 'blaze', pills: 'crisp' })).look.pills,
    ).toBe('crisp');
    expect(own.personalLook).toBe(true);
    expect(
      resolveSettings(house, parsePersonal({ palette: 'blaze', shape: 'crisp' })).look.shape,
    ).toBe('crisp');
  });

  it('keeps everywhere only while Home Assistant wears the Fluvy theme', () => {
    expect(pageScope('everywhere', 'Fluvy')).toBe('everywhere');
    // the same held to one mode (#174)
    expect(pageScope('everywhere', 'Fluvy Light')).toBe('everywhere');
    expect(pageScope('everywhere', 'Fluvy Dark')).toBe('everywhere');
    // another theme in the profile (Home Assistant's own, or any other): its pages are its, Fluvy's dashboards stay
    expect(pageScope('everywhere', 'default')).toBe('dashboards');
    expect(pageScope('everywhere', 'Minimalist')).toBe('dashboards');
    expect(pageScope('everywhere', 'Fluvy Linen')).toBe('dashboards');
    // before Home Assistant says (the first paint) the setting holds
    expect(pageScope('everywhere', undefined)).toBe('everywhere');
    expect(pageScope('dashboards', 'Fluvy')).toBe('dashboards');
  });

  it('puts the look on the chosen dashboards, or every fluvy one when none is chosen', () => {
    expect(wearsLook({ dashboards: [] }, 'fluvy-home')).toBe(true);
    expect(wearsLook({ dashboards: [] }, 'dashboard-garden')).toBe(false);
    expect(wearsLook({ dashboards: ['dashboard-garden'] }, 'dashboard-garden')).toBe(true);
    expect(wearsLook({ dashboards: ['dashboard-garden'] }, 'fluvy-home')).toBe(false);
    expect(wearsLook({ dashboards: [] }, undefined)).toBe(false);
  });
});

describe('the settings store', () => {
  function fakeHass() {
    const listeners = new Map<string, (message: { value: unknown }) => void>();
    const sent: { type: string; key?: unknown; value?: unknown }[] = [];
    const hass = {
      connection: {
        subscribeMessage: <T>(callback: (message: T) => void, message: { type: string }) => {
          listeners.set(message.type, callback as (message: { value: unknown }) => void);
          return Promise.resolve(() => listeners.delete(message.type));
        },
      },
      callWS: <T>(message: { type: string; key?: unknown; value?: unknown }) => {
        sent.push(message);
        return Promise.resolve(undefined as T);
      },
    } as unknown as SettingsHass;
    return { hass, listeners, sent };
  }

  it('hands over the resolved settings on each answer and change, and caches them', () => {
    const { hass, listeners } = fakeHass();
    const stored = new Map<string, string>();
    const storage = {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    } as Storage;
    const store = new SettingsStore(() => hass, storage);
    const seen: string[] = [];
    store.start((settings) => seen.push(`${String(settings.look.palette)}/${settings.scope}`));
    listeners.get('frontend/subscribe_system_data')?.({
      value: { palette: 'volt', scope: 'everywhere' },
    });
    listeners.get('frontend/subscribe_user_data')?.({ value: null });
    listeners.get('frontend/subscribe_user_data')?.({ value: { palette: 'noir' } });
    expect(seen).toEqual(['volt/everywhere', 'volt/everywhere', 'noir/everywhere']);
    expect(JSON.parse(stored.get('fluvy:settings') ?? '{}').house.palette).toBe('volt');
  });

  it("writes the house's settings whole and parsed, and a person's without the fields they cleared", async () => {
    const { hass, listeners, sent } = fakeHass();
    const store = new SettingsStore(() => hass, undefined);
    store.start(() => undefined);
    await store.saveHouse({ palette: 'blaze', shape: 'round' });
    expect(sent[0]).toEqual({
      type: 'frontend/set_system_data',
      key: 'fluvy',
      value: { ...HOUSE_DEFAULTS, palette: 'blaze', shape: 'round' },
    });
    listeners.get('frontend/subscribe_user_data')?.({ value: { palette: 'volt', language: 'es' } });
    await store.savePersonal({ palette: undefined });
    expect(sent[1]).toEqual({
      type: 'frontend/set_user_data',
      key: 'fluvy',
      value: { ...PERSONAL_DEFAULTS, language: 'es' },
    });
  });

  it('writes a 1.18 house’s one icons switch back as both places, and each place on its own after (1.19)', async () => {
    const { hass, listeners, sent } = fakeHass();
    const store = new SettingsStore(() => hass, undefined);
    store.start(() => undefined);
    listeners.get('frontend/subscribe_system_data')?.({
      value: { version: 3, palette: 'volt', icons: false },
    });
    expect(store.effective.icons).toEqual({ sidebar: false, settings: false });
    await store.saveHouse({ shape: 'round' });
    expect(sent[0]?.value).toEqual({
      ...HOUSE_DEFAULTS,
      palette: 'volt',
      shape: 'round',
      icons: { sidebar: false, settings: false },
    });
    listeners.get('frontend/subscribe_system_data')?.({ value: sent[0]?.value });
    await store.saveHouse({ icons: { sidebar: true, settings: false } });
    expect(sent[1]?.value).toMatchObject({
      version: SETTINGS_VERSION,
      shape: 'round',
      icons: { sidebar: true, settings: false },
    });
  });

  it('reads whether the details dialog’s history is ours: on where a 4 stored none, the theme’s promise (1.20, #162)', () => {
    // a 1.19 house stored none: our chart in Home Assistant's details dialog, read in this version
    const upgraded = parseHouse({ version: 4, palette: 'volt' });
    expect(upgraded.details).toBe(true);
    expect(upgraded.version).toBe(SETTINGS_VERSION);
    expect(HOUSE_DEFAULTS.details).toBe(true);
    // the house keeps Home Assistant's block; anything that is not a switch is the default
    expect(parseHouse({ details: false }).details).toBe(false);
    for (const broken of ['off', 0, null, {}])
      expect(parseHouse({ details: broken }).details).toBe(true);
    expect(resolveSettings(parseHouse({ details: false }), PERSONAL_DEFAULTS).details).toBe(false);
  });

  it('keeps a field of a newer version through a save, and parses what it knows', async () => {
    const { hass, listeners, sent } = fakeHass();
    const store = new SettingsStore(() => hass, undefined);
    store.start(() => undefined);
    listeners.get('frontend/subscribe_system_data')?.({
      value: { version: 3, palette: 'volt', garden: { beds: ['herbs'] }, wall: { after: 5 } },
    });
    await store.saveHouse({ shape: 'round' });
    expect(sent[0]?.value).toEqual({
      ...HOUSE_DEFAULTS,
      palette: 'volt',
      shape: 'round',
      wall: { ...WALL_DEFAULTS, after: 5 },
      garden: { beds: ['herbs'] },
    });
  });
});
