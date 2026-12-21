// @vitest-environment happy-dom
import {
  runAction,
  setDetailsSheets,
  setLightDefaults,
  writeDevice,
  type HassEntity,
  type HomeAssistant,
  type SheetButtonConfig,
  type Sheets,
} from '@fluvy/core';
import { render } from 'lit';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { detailsSheets, openEntityDetails } from '../details-family.js';
import type { TextRuler } from '../shared/fit.js';
import { buttonsRow, sheetButtons } from './buttons.js';
import { openDetails } from './open.js';
import type { DetailsSheet } from './sheet.js';

/*
 * Fluvy's own details sheets (#162): who opens them (the kinds with a sheet, the house's choice, an action's own),
 * each kind's sheet and what its dial, its keys and its rows call, what an entity's features leave out, a sheet out
 * of reach, and the dialog itself: its focus, its ways out, the round to Home Assistant's own details and the day's
 * way to History. And the sheets without their dial (#258): who says so (an action, the card, the house), what each
 * kind's ruler calls, and a cover's sheet reading its cover as the Cover card that opened it does. And a light group's
 * sheet listing its lamps (#280): each one's row, its switch, its colour, and its own sheet with the way back. And the
 * buttons of one's own under a sheet's controls and a player's Browse (#299): what a config writes of them, their row,
 * and what a tap on each runs.
 */

const STAMP = '2026-11-13T19:00:00+00:00';
const entity = (
  entity_id: string,
  state: string,
  attributes: Record<string, unknown>,
): HassEntity => ({
  entity_id,
  state,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
});

type House = HomeAssistant & { callService: Mock; callWS: Mock };

const house = (...states: HassEntity[]): House =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' } },
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    entities: {},
    devices: {},
    areas: {},
    callService: vi.fn(async () => undefined),
    callWS: vi.fn(async () => ({})),
  }) as unknown as House;

const FLOOR = entity('light.floor', 'on', {
  friendly_name: 'Floor lamp',
  supported_color_modes: ['hs', 'color_temp'],
  color_mode: 'hs',
  brightness: 184,
  rgb_color: [255, 166, 87],
  hs_color: [28, 66],
  min_color_temp_kelvin: 2000,
  max_color_temp_kelvin: 6500,
  effect_list: ['None', 'Candle', 'Fireplace'],
  effect: 'None',
  supported_features: 4,
});
const FAIRY = entity('light.fairy', 'on', {
  friendly_name: 'Fairy lights',
  supported_color_modes: ['onoff'],
});
const THERMOSTAT = entity('climate.living', 'heat', {
  friendly_name: 'Thermostat',
  temperature: 21.5,
  current_temperature: 20.8,
  current_humidity: 46,
  min_temp: 15,
  max_temp: 30,
  target_temp_step: 0.5,
  hvac_modes: ['off', 'heat', 'cool'],
  hvac_action: 'heating',
  preset_modes: ['eco', 'comfort'],
  preset_mode: 'comfort',
  fan_modes: ['auto', 'low'],
  fan_mode: 'auto',
  swing_modes: ['off', 'vertical'],
  swing_mode: 'off',
  swing_horizontal_modes: ['off', 'on'],
  swing_horizontal_mode: 'off',
});
const RANGE = entity('climate.study', 'heat_cool', {
  friendly_name: 'Study',
  supported_features: 2,
  hvac_modes: ['off', 'heat_cool'],
  min_temp: 15,
  max_temp: 30,
  target_temp_step: 0.5,
  target_temp_low: 20,
  target_temp_high: 24,
  hvac_action: 'idle',
});
const TANK = entity('water_heater.tank', 'eco', {
  friendly_name: 'Water heater',
  operation_list: ['off', 'eco', 'performance'],
  temperature: 52,
  min_temp: 40,
  max_temp: 65,
});
const HUMIDIFIER = entity('humidifier.nursery', 'on', {
  friendly_name: 'Humidifier',
  available_modes: ['normal', 'sleep'],
  mode: 'sleep',
  humidity: 50,
});
const BLIND = entity('cover.blind', 'open', {
  friendly_name: 'Blind',
  current_position: 65,
  current_tilt_position: 40,
  supported_features: 1 | 2 | 4 | 8 | 16 | 32 | 128,
});
const GARAGE = entity('cover.garage', 'closed', {
  friendly_name: 'Garage door',
  supported_features: 1 | 2,
});
const VALVE = entity('valve.garden', 'closed', {
  friendly_name: 'Garden water',
  current_position: 0,
  supported_features: 1 | 2 | 4 | 8,
});
const SPEAKER = entity('media_player.kitchen', 'playing', {
  friendly_name: 'Kitchen speaker',
  media_title: 'Weightless',
  media_artist: 'Marconi Union',
  entity_picture: 'https://ha.example/art.jpg',
  volume_level: 0.32,
  is_volume_muted: false,
  source_list: ['Spotify', 'Radio'],
  source: 'Spotify',
  sound_mode_list: ['Music', 'Night'],
  sound_mode: 'Music',
  supported_features: 1 | 4 | 8 | 16 | 32 | 128 | 256 | 2048 | 16384 | 65536,
});
const RADIO = entity('media_player.radio', 'idle', {
  friendly_name: 'Radio',
  supported_features: 16384,
});
const CEILING_FAN = entity('fan.ceiling', 'on', {
  friendly_name: 'Ceiling fan',
  percentage: 66.66,
  percentage_step: 33.33,
  oscillating: true,
  direction: 'forward',
  preset_modes: ['auto', 'sleep'],
  preset_mode: null,
  supported_features: 1 | 2 | 4 | 8,
});
const EXTRACTOR = entity('fan.extractor', 'off', {
  friendly_name: 'Extractor',
  supported_features: 0,
});

type Sheet = DetailsSheet & { updateComplete: Promise<boolean> };

/** A kind's sheet docked (no dialog) on a house. */
async function docked(tag: string, state: HassEntity, hass: House = house(state)): Promise<Sheet> {
  const sheet = document.createElement(tag) as Sheet;
  sheet.setConfig({ type: `custom:${tag}`, entity: state.entity_id, _docked: true });
  sheet.hass = hass;
  document.body.append(sheet);
  await sheet.updateComplete;
  return sheet;
}

const root = (sheet: Sheet): ShadowRoot => sheet.shadowRoot!;
const one = <T extends Element = HTMLElement>(sheet: Sheet, selector: string): T =>
  root(sheet).querySelector<T>(selector)!;
const text = (sheet: Sheet, selector: string): string =>
  one(sheet, selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const keyIds = (sheet: Sheet): string[] =>
  [...root(sheet).querySelectorAll<HTMLElement>('.dt-keys .fv-action')].map(
    (key) => key.dataset['key'] ?? '',
  );
const rowTitles = (sheet: Sheet): string[] =>
  [...root(sheet).querySelectorAll('.dt-rows .fv-row__title')].map(
    (title) => title.textContent?.trim() ?? '',
  );
/** The dial as its sheet set it. */
const dial = (sheet: Sheet): HTMLElement & Record<string, unknown> =>
  one(sheet, 'fluvy-dial') as HTMLElement & Record<string, unknown>;
const turn = (sheet: Sheet, detail: Record<string, number>, type = 'fluvy-change'): void => {
  dial(sheet).dispatchEvent(new CustomEvent(type, { detail }));
};
const press = (sheet: Sheet, key: string): void =>
  one<HTMLButtonElement>(sheet, `.dt-keys [data-key="${key}"]`).click();
/** A step key pressed from the keyboard: a click with no pointer behind it. */
const step = (sheet: Sheet, key: string): void => {
  one(sheet, `.dt-keys [data-key="${key}"]`).dispatchEvent(new MouseEvent('click', { detail: 0 }));
};
/** A row's dropdown choosing an option, by the row's name. */
const choose = (sheet: Sheet, title: string, value: string): void => {
  const row = [...root(sheet).querySelectorAll('.dt-rows .fv-row')].find(
    (candidate) => candidate.querySelector('.fv-row__title')?.textContent?.trim() === title,
  )!;
  row
    .querySelector('fluvy-select')!
    .dispatchEvent(new CustomEvent('fluvy-change', { detail: { value } }));
};
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** The services called, each with its data and the entity it went to. */
const calls = (hass: House): unknown[][] =>
  hass.callService.mock.calls.map(([domain, service, data, target]) => [
    `${domain}.${service}`,
    data,
    (target as { entity_id?: string } | undefined)?.entity_id,
  ]);

afterEach(() => {
  document.body.replaceChildren();
  setDetailsSheets(undefined);
});

describe('who opens the details', () => {
  const node = document.createElement('div');
  const hass = house();
  // a sheet taken is fetched and opened a moment later: it lands before the page is cleared for the next test
  afterEach(() => wait(30));
  const takes = (id: string, houseSays: Sheets | undefined, own?: Sheets): boolean => {
    document.body.replaceChildren();
    return detailsSheets(() => houseSays)(node, hass, id, own ? { details: own } : {});
  };

  it('takes the kinds with a sheet where the house asks for Fluvy’s, and no other entity', () => {
    for (const id of [
      'light.desk',
      'climate.living',
      'water_heater.tank',
      'humidifier.nursery',
      'cover.blind',
      'valve.garden',
      'media_player.tv',
      'fan.ceiling',
    ])
      expect([id, takes(id, 'fluvy')]).toEqual([id, true]);
    for (const id of ['sensor.outside', 'switch.plug', 'lock.front', 'vacuum.robot', 'lights.x'])
      expect([id, takes(id, 'fluvy')]).toEqual([id, false]);
  });

  it('leaves every entity to Home Assistant where the house keeps its dialog, or nobody says', () => {
    expect(takes('light.desk', 'home-assistant')).toBe(false);
    expect(takes('light.desk', undefined)).toBe(false);
  });

  it('follows the action’s own say over the house’s, either way', () => {
    expect(takes('light.desk', 'home-assistant', 'fluvy')).toBe(true);
    expect(takes('light.desk', 'fluvy', 'home-assistant')).toBe(false);
    // a word it does not know asks for neither: Home Assistant's
    expect(takes('light.desk', 'fluvy', 'ha' as Sheets)).toBe(false);
    // and no action brings a sheet to a kind that has none
    expect(takes('sensor.outside', 'home-assistant', 'fluvy')).toBe(false);
  });

  it('opens the sheet from a card’s more-info, and Home Assistant’s dialog for the rest', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    const card = document.createElement('div');
    document.body.append(card);
    const asked: string[] = [];
    card.addEventListener('hass-more-info', (event) =>
      asked.push((event as CustomEvent<{ entityId: string }>).detail.entityId),
    );
    const home = house(FLOOR);
    await runAction(card, home, undefined, 'light.floor');
    await runAction(card, home, { action: 'more-info' }, 'sensor.outside');
    await runAction(card, home, { action: 'more-info', details: 'home-assistant' }, 'light.floor');
    await vi.waitFor(() =>
      expect(document.body.querySelector('fluvy-details-light')).not.toBeNull(),
    );
    expect(asked).toEqual(['sensor.outside', 'light.floor']);
  });

  it('opens a card of one’s own’s details as a Fluvy card does (`__fluvy.openDetails`, #219)', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    const asked: string[] = [];
    const heard = (event: Event): void =>
      void asked.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
    // Home Assistant's root holds the house: a sheet for a light, its dialog for a sensor, from the root
    const app = Object.assign(document.createElement('home-assistant'), { hass: house(FLOOR) });
    document.body.append(app);
    app.addEventListener('hass-more-info', heard);
    openEntityDetails('light.floor');
    openEntityDetails('sensor.outside');
    await vi.waitFor(() =>
      expect(document.body.querySelector('fluvy-details-light')).not.toBeNull(),
    );
    expect(asked).toEqual(['sensor.outside']);
    // from a card of one's own, the dialog asked of it; nothing for an id that is no entity's, nor with no house
    const theirs = document.createElement('div');
    document.body.append(theirs);
    theirs.addEventListener('hass-more-info', heard);
    openEntityDetails('lock.front', { from: theirs });
    openEntityDetails('not an id', { from: theirs });
    openEntityDetails(42, null);
    expect(asked).toEqual(['sensor.outside', 'lock.front']);
    app.remove();
    const alone = Object.assign(document.createElement('div'), { hass: house() });
    document.body.append(alone);
    alone.addEventListener('hass-more-info', heard);
    openEntityDetails('switch.plug', { from: alone });
    openEntityDetails('switch.plug');
    expect(asked.at(-1)).toBe('switch.plug');
    expect(asked.filter((id) => id === 'switch.plug')).toHaveLength(1);
  });

  it('shows the last 24 hours where the house does for the kind, an action’s own say first, and asks no recorder without them (#243)', async () => {
    // the house shows them for its lights and thermostats alone
    setDetailsSheets(
      detailsSheets(
        () => 'fluvy',
        () => ['light', 'climate'],
      ),
    );
    const card = document.createElement('div');
    document.body.append(card);
    /** The sheet a more-info opened: whether it draws its day, and whether the recorder was asked for one. */
    const opened = async (
      state: HassEntity,
      action: Record<string, unknown> = {},
    ): Promise<{ day: boolean; asked: boolean }> => {
      const home = house(state);
      await runAction(card, home, { action: 'more-info', ...action }, state.entity_id);
      const sheet = await vi.waitFor(() => {
        const found = [...document.body.children].find((el) =>
          el.localName.startsWith('fluvy-details-'),
        ) as Sheet | undefined;
        expect(found?.shadowRoot?.querySelector('.fv-sheet')).toBeTruthy();
        return found!;
      });
      await sheet.updateComplete;
      const day = Boolean(sheet.shadowRoot!.querySelector('.dt-day'));
      const asked = home.callWS.mock.calls.some(
        ([message]) => (message as { type?: string }).type === 'history/history_during_period',
      );
      sheet.remove();
      return { day, asked };
    };
    expect(await opened(FLOOR)).toEqual({ day: true, asked: true });
    expect(await opened(TANK)).toEqual({ day: true, asked: true });
    // a player and a fan: none, and nothing asked of the recorder
    expect(await opened(SPEAKER)).toEqual({ day: false, asked: false });
    expect(await opened(CEILING_FAN)).toEqual({ day: false, asked: false });
    // an action's own say, either way
    expect(await opened(SPEAKER, { history: true })).toEqual({ day: true, asked: true });
    expect(await opened(FLOOR, { history: false })).toEqual({ day: false, asked: false });
    // a card of one's own says it too (`__fluvy.openDetails`)
    const app = Object.assign(document.createElement('home-assistant'), { hass: house(FLOOR) });
    document.body.append(app);
    openEntityDetails('light.floor', { history: false });
    const sheet = await vi.waitFor(() => {
      const found = document.body.querySelector<Sheet>('fluvy-details-light');
      expect(found?.shadowRoot?.querySelector('.fv-sheet')).toBeTruthy();
      return found!;
    });
    expect(sheet.shadowRoot!.querySelector('.dt-day')).toBeNull();
  });

  it('shows every kind’s last 24 hours where nobody says otherwise, as before 1.25', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    const card = document.createElement('div');
    document.body.append(card);
    await runAction(card, house(SPEAKER), { action: 'more-info' }, 'media_player.kitchen');
    const sheet = await vi.waitFor(() => {
      const found = document.body.querySelector<Sheet>('fluvy-details-media');
      expect(found?.shadowRoot?.querySelector('.fv-sheet')).toBeTruthy();
      return found!;
    });
    expect(sheet.shadowRoot!.querySelector('.dt-day')).not.toBeNull();
  });

  it('keeps the dial as an action says, else as the kind’s own card does of its own entity, else where the house does (#258)', async () => {
    // the house keeps the dial for its lights and its thermostats alone
    setDetailsSheets(
      detailsSheets(
        () => 'fluvy',
        undefined,
        () => ['light', 'climate'],
      ),
    );
    /** Whether the sheet a card of `config` opened by `action` is built round its dial. */
    const dialled = async (
      state: HassEntity,
      config: Record<string, unknown> = {},
      action: Record<string, unknown> = {},
    ): Promise<boolean> => {
      const home = house(state);
      const card = Object.assign(document.createElement('div'), { rawHass: home, config });
      document.body.replaceChildren(card);
      await runAction(card, home, { action: 'more-info', ...action }, state.entity_id);
      const sheet = await vi.waitFor(() => {
        const found = [...document.body.children].find((el) =>
          el.localName.startsWith('fluvy-details-'),
        ) as Sheet | undefined;
        expect(found?.shadowRoot?.querySelector('.fv-sheet')).toBeTruthy();
        return found!;
      });
      await sheet.updateComplete;
      const root = sheet.shadowRoot!;
      // one or the other, never both
      expect(root.querySelectorAll('fluvy-dial, .cv-across').length).toBeGreaterThan(0);
      expect(Boolean(root.querySelector('fluvy-dial'))).toBe(!root.querySelector('.cv-across'));
      return Boolean(root.querySelector('fluvy-dial'));
    };
    const cover = { type: 'custom:fluvy-cover-card', entity: 'cover.blind' };
    const light = { type: 'custom:fluvy-light-card', entity: 'light.floor' };
    const table: readonly [
      who: string,
      state: HassEntity,
      card: Record<string, unknown>,
      action: Record<string, unknown>,
      dial: boolean,
    ][] = [
      // the house
      ['the house keeps a light’s', FLOOR, {}, {}, true],
      ['the house keeps a thermostat’s, a water heater’s too', TANK, {}, {}, true],
      ['the house leaves a cover’s, a valve’s too', VALVE, {}, {}, false],
      ['the house leaves a player’s', SPEAKER, {}, {}, false],
      ['a card that says nothing is the house’s', BLIND, cover, {}, false],
      // the card, of its own entity
      ['the Cover card keeps its cover’s', BLIND, { ...cover, sheet_dial: true }, {}, true],
      ['the Light card leaves its light’s', FLOOR, { ...light, sheet_dial: false }, {}, false],
      // another kind's card, a card of another entity and a word that is no yes or no say nothing
      [
        'a tile is no Cover card',
        BLIND,
        { type: 'custom:fluvy-tile-card', entity: 'cover.blind', sheet_dial: true },
        {},
        false,
      ],
      [
        'a card of another cover',
        BLIND,
        { ...cover, entity: 'cover.other', sheet_dial: true },
        {},
        false,
      ],
      ['a word of its own', FLOOR, { ...light, sheet_dial: 'no' }, {}, true],
      // the action, before both
      ['an action keeps it', BLIND, {}, { dial: true }, true],
      ['an action leaves it', FLOOR, {}, { dial: false }, false],
      [
        'an action over its card, kept',
        BLIND,
        { ...cover, sheet_dial: false },
        { dial: true },
        true,
      ],
      [
        'an action over its card, left',
        FLOOR,
        { ...light, sheet_dial: true },
        { dial: false },
        false,
      ],
    ];
    for (const [who, state, card, action, dial] of table)
      expect([who, await dialled(state, card, action)]).toEqual([who, dial]);
    // a card of one's own says it too (`__fluvy.openDetails`)
    document.body.replaceChildren(
      Object.assign(document.createElement('home-assistant'), { hass: house(FLOOR) }),
    );
    openEntityDetails('light.floor', { dial: false });
    const sheet = await vi.waitFor(() => {
      const found = document.body.querySelector<Sheet>('fluvy-details-light');
      expect(found?.shadowRoot?.querySelector('.fv-sheet')).toBeTruthy();
      return found!;
    });
    expect(sheet.shadowRoot!.querySelector('fluvy-dial')).toBeNull();
    expect(sheet.shadowRoot!.querySelector('.cv-across fluvy-ruler')).not.toBeNull();
  });

  it('keeps every kind’s dial where nobody says otherwise, as before 1.26', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    for (const state of [FLOOR, THERMOSTAT, BLIND, SPEAKER, CEILING_FAN]) {
      const home = house(state);
      const card = document.createElement('div');
      document.body.replaceChildren(card);
      await runAction(card, home, { action: 'more-info' }, state.entity_id);
      const sheet = await vi.waitFor(() => {
        const found = [...document.body.children].find((el) =>
          el.localName.startsWith('fluvy-details-'),
        ) as Sheet | undefined;
        expect(found?.shadowRoot?.querySelector('.fv-sheet')).toBeTruthy();
        return found!;
      });
      expect([state.entity_id, Boolean(sheet.shadowRoot!.querySelector('fluvy-dial'))]).toEqual([
        state.entity_id,
        true,
      ]);
      expect(sheet.shadowRoot!.querySelector('.cv-across')).toBeNull();
    }
  });

  it('never answers a more-info it was not handed: Home Assistant’s own cards keep the dialog', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    const theirs = document.createElement('div');
    document.body.append(theirs);
    theirs.dispatchEvent(
      new CustomEvent('hass-more-info', {
        detail: { entityId: 'light.floor' },
        bubbles: true,
        composed: true,
      }),
    );
    await wait(20);
    expect(document.body.querySelector('fluvy-details-light')).toBeNull();
  });
});

describe('a light’s sheet', () => {
  it('heads with the lamp’s name over its state and level, and sets the brightness on the dial', async () => {
    const hass = house(FLOOR);
    const sheet = await docked('fluvy-details-light', FLOOR, hass);
    expect(text(sheet, '.fv-sheet__title')).toBe('Floor lamp');
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('On · 72 %');
    expect([dial(sheet)['value'], dial(sheet)['min'], dial(sheet)['max']]).toEqual([72, 0, 100]);
    turn(sheet, { value: 40 });
    expect(calls(hass)).toEqual([['light.turn_on', { brightness_pct: 40 }, 'light.floor']]);
    // down to nothing is off
    turn(sheet, { value: 0 });
    expect(calls(hass).at(-1)).toEqual(['light.turn_off', {}, 'light.floor']);
  });

  it('switches with its key, and steps from what is on screen, a burst of steps one call', async () => {
    const hass = house(FLOOR);
    const sheet = await docked('fluvy-details-light', FLOOR, hass);
    expect(keyIds(sheet)).toEqual(['down', 'power', 'up']);
    expect(one(sheet, '[data-key="power"]').getAttribute('aria-pressed')).toBe('true');
    press(sheet, 'power');
    expect(calls(hass)).toEqual([['light.turn_off', {}, 'light.floor']]);
    hass.callService.mockClear();
    // each step counts from what is on screen
    for (const key of ['up', 'up', 'down']) {
      step(sheet, key);
      await sheet.updateComplete;
    }
    expect(dial(sheet)['value']).toBe(73);
    expect(calls(hass)).toEqual([]);
    await wait(700);
    expect(calls(hass)).toEqual([['light.turn_on', { brightness_pct: 73 }, 'light.floor']]);
  });

  it('draws the light card’s colours and its effect, each calling the light', async () => {
    const hass = house(FLOOR);
    const sheet = await docked('fluvy-details-light', FLOOR, hass);
    const swatches = [...root(sheet).querySelectorAll<HTMLButtonElement>('button.lc-swatch')];
    expect(swatches).toHaveLength(6);
    // the six hold one line: laid across it, never grouped at its start (#304)
    expect(root(sheet).querySelector('.lc-swatches')?.classList).toContain('lc-swatches--across');
    swatches[2]!.click();
    expect(calls(hass)).toEqual([['light.turn_on', { rgb_color: [244, 67, 54] }, 'light.floor']]);
    swatches[0]!.click();
    expect(calls(hass).at(-1)?.[1]).toHaveProperty('color_temp_kelvin');
    expect(rowTitles(sheet)).toEqual(['Effect']);
    choose(sheet, 'Effect', 'Candle');
    expect(calls(hass).at(-1)).toEqual(['light.turn_on', { effect: 'Candle' }, 'light.floor']);
  });

  it('is a ring and a switch for a light that only switches, with no effect it does not have', async () => {
    const hass = house(FAIRY);
    const sheet = await docked('fluvy-details-light', FAIRY, hass);
    expect(keyIds(sheet)).toEqual(['power']);
    expect([dial(sheet)['gauge'], dial(sheet)['fill'], dial(sheet)['text']]).toEqual([
      true,
      1,
      'On',
    ]);
    expect(root(sheet).querySelector('.lc-swatches')).toBeNull();
    expect(rowTitles(sheet)).toEqual([]);
    // an effect list without the feature draws no row
    const plain = await docked('fluvy-details-light', {
      ...FLOOR,
      attributes: { ...FLOOR.attributes, supported_features: 0 },
    });
    expect(rowTitles(plain)).toEqual([]);
  });
});

describe('a thermostat’s sheet', () => {
  it('sets a climate’s target on the dial, its mode on a chip and its options in their rows', async () => {
    const hass = house(THERMOSTAT);
    const sheet = await docked('fluvy-details-climate', THERMOSTAT, hass);
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Heating · 46 % RH');
    expect([
      dial(sheet)['value'],
      dial(sheet)['min'],
      dial(sheet)['max'],
      dial(sheet)['step'],
    ]).toEqual([21.5, 15, 30, 0.5]);
    turn(sheet, { value: 22 });
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { temperature: 22 }, 'climate.living'],
    ]);
    const chips = [...root(sheet).querySelectorAll<HTMLButtonElement>('.fv-chips .fv-chip')];
    expect(chips.map((chip) => chip.textContent?.trim())).toEqual(['Off', 'Heat', 'Cool']);
    chips[2]!.click();
    expect(calls(hass).at(-1)).toEqual([
      'climate.set_hvac_mode',
      { hvac_mode: 'cool' },
      'climate.living',
    ]);
    expect(rowTitles(sheet)).toEqual(['Preset', 'Fan', 'Swing', 'Horizontal swing']);
    choose(sheet, 'Preset', 'eco');
    choose(sheet, 'Fan', 'low');
    choose(sheet, 'Swing', 'vertical');
    choose(sheet, 'Horizontal swing', 'on');
    expect(calls(hass).slice(-4)).toEqual([
      ['climate.set_preset_mode', { preset_mode: 'eco' }, 'climate.living'],
      ['climate.set_fan_mode', { fan_mode: 'low' }, 'climate.living'],
      ['climate.set_swing_mode', { swing_mode: 'vertical' }, 'climate.living'],
      ['climate.set_swing_horizontal_mode', { swing_horizontal_mode: 'on' }, 'climate.living'],
    ]);
  });

  it('steps the target from its keys on the step’s grid, a burst of steps one call', async () => {
    const hass = house(THERMOSTAT);
    const sheet = await docked('fluvy-details-climate', THERMOSTAT, hass);
    expect(keyIds(sheet)).toEqual(['down', 'up']);
    step(sheet, 'up');
    step(sheet, 'up');
    await sheet.updateComplete;
    // shown at once, sent once the taps stop
    expect(dial(sheet)['value']).toBe(22.5);
    expect(calls(hass)).toEqual([]);
    await wait(700);
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { temperature: 22.5 }, 'climate.living'],
    ]);
  });

  it('sets a range’s two ends, its keys stepping the end the dial moved last', async () => {
    const hass = house(RANGE);
    const sheet = await docked('fluvy-details-climate', RANGE, hass);
    expect([dial(sheet)['low'], dial(sheet)['high']]).toEqual([20, 24]);
    turn(sheet, { low: 20, high: 25 });
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { target_temp_low: 20, target_temp_high: 25 }, 'climate.study'],
    ]);
    hass.callService.mockClear();
    step(sheet, 'down');
    await wait(700);
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { target_temp_low: 20, target_temp_high: 23.5 }, 'climate.study'],
    ]);
    // no presets, fan speeds or swing: no rows
    expect(rowTitles(sheet)).toEqual([]);
  });

  it.each([
    [undefined, undefined, 3],
    [['off', 'sleep'], undefined, 2],
    [['off', 'normal', 'sleep'], ['sleep', 'unsupported'], 1],
  ] as const)(
    'uses the thermostat modes %j unless the action asks for %j',
    async (modes, override, count) => {
      const hass = house(HUMIDIFIER);
      const from = Object.assign(document.createElement('div'), {
        rawHass: hass,
        config: { type: 'custom:fluvy-thermostat-card', entity: HUMIDIFIER.entity_id, modes },
      });
      document.body.append(from);
      openDetails(
        from,
        hass,
        HUMIDIFIER.entity_id,
        false,
        true,
        false,
        [],
        override ? { modes: override } : {},
      );
      const sheet = document.querySelector('fluvy-details-climate') as Sheet;
      await sheet.updateComplete;
      expect(root(sheet).querySelectorAll('.fv-chips .fv-chip')).toHaveLength(count);
    },
  );

  it('reads a water heater and a humidifier as the thermostat card does', async () => {
    const tank = house(TANK);
    const heater = await docked('fluvy-details-climate', TANK, tank);
    turn(heater, { value: 55 });
    [...root(heater).querySelectorAll<HTMLButtonElement>('.fv-chips .fv-chip')][2]!.click();
    expect(calls(tank)).toEqual([
      ['water_heater.set_temperature', { temperature: 55 }, 'water_heater.tank'],
      ['water_heater.set_operation_mode', { operation_mode: 'performance' }, 'water_heater.tank'],
    ]);
    const nursery = house(HUMIDIFIER);
    const humidifier = await docked('fluvy-details-climate', HUMIDIFIER, nursery);
    turn(humidifier, { value: 55 });
    [...root(humidifier).querySelectorAll<HTMLButtonElement>('.fv-chips .fv-chip')][0]!.click();
    expect(calls(nursery)).toEqual([
      ['humidifier.set_humidity', { humidity: 55 }, 'humidifier.nursery'],
      ['humidifier.turn_off', {}, 'humidifier.nursery'],
    ]);
  });
});

describe('a thermostat’s sheet says what the card that opened it asked (#185)', () => {
  /** A radiator valve idle: its position, its battery near its end and its window sensor on its device. */
  const TRV = entity('climate.bedroom', 'heat', {
    friendly_name: 'Bedroom TRV',
    temperature: 18,
    current_temperature: 18.4,
    current_humidity: 46,
    hvac_modes: ['off', 'heat'],
    hvac_action: 'idle',
  });
  const WINDOW = entity('binary_sensor.bedroom_window', 'off', { device_class: 'window' });
  const home = (window = WINDOW): House => {
    const hass = house(
      TRV,
      window,
      entity('sensor.bedroom_position', '0', { unit_of_measurement: '%' }),
      entity('sensor.bedroom_battery', '8', { device_class: 'battery', unit_of_measurement: '%' }),
    );
    return {
      ...hass,
      entities: Object.fromEntries(
        Object.keys(hass.states).map((entity_id) => [entity_id, { entity_id, device_id: 'valve' }]),
      ),
    } as unknown as House;
  };
  const EVERYTHING = { show_valve: true, show_window: true, show_battery: true };
  /** The sheet as a card of `config` opens it. */
  async function openedBy(config: Record<string, unknown>, hass = home()): Promise<Sheet> {
    const from = Object.assign(document.createElement('div'), { rawHass: hass, config });
    document.body.append(from);
    openDetails(from, hass, TRV.entity_id);
    const sheet = [...document.body.children].find(
      (child) => child.localName === 'fluvy-details-climate',
    ) as Sheet;
    await sheet.updateComplete;
    return sheet;
  }
  const status = (sheet: Sheet): string => text(sheet, '.fv-sheet__head .fv-card__sub');
  /** The readings' rows: each title, its value and the ink it wears. */
  const readings = (sheet: Sheet): string[][] =>
    [...root(sheet).querySelectorAll('.dt-rows .fv-row')].map((row) => {
      const value = row.querySelector('.fv-row__value');
      return [
        row.querySelector('.fv-row__title')?.textContent?.trim() ?? '',
        value?.textContent?.trim() ?? '',
        /fv-row__value--(\w+)/.exec(value?.className ?? '')?.[1] ?? '',
      ];
    });

  it('asked nothing, is the sheet it was', async () => {
    const sheet = await openedBy({ type: 'custom:fluvy-thermostat-card', entity: TRV.entity_id });
    expect([status(sheet), readings(sheet)]).toEqual(['Idle · 46 % RH', []]);
  });

  it('says the valve’s opening beside the word, and a row for each reading a Thermostat card asked for', async () => {
    const sheet = await openedBy({
      type: 'custom:fluvy-thermostat-card',
      entity: TRV.entity_id,
      ...EVERYTHING,
    });
    expect(status(sheet)).toBe('Idle · 0 % · 46 % RH');
    expect(readings(sheet)).toEqual([
      ['Valve', '0 %', ''],
      ['Window', 'Closed', 'quiet'],
      ['Battery', '8 %', 'warning'],
    ]);
  });

  it('says a window open as the card does, its row in the warning ink', async () => {
    const sheet = await openedBy(
      { type: 'custom:fluvy-thermostat-card', entity: TRV.entity_id, show_window: true },
      home({ ...WINDOW, state: 'on' }),
    );
    expect(status(sheet)).toBe('Window open · 46 % RH');
    expect(readings(sheet)).toEqual([['Window', 'Open', 'warning']]);
  });

  it('reads the window as a tile that says its action does: its own word, else its group’s', async () => {
    const open = home({ ...WINDOW, state: 'on' });
    const group = (tile: Record<string, unknown>, more: Record<string, unknown> = {}) => ({
      type: 'custom:fluvy-tiles-card',
      tiles: [{ entity: TRV.entity_id, ...tile }],
      ...more,
    });
    let sheet = await openedBy(group({ show_action: true }), open);
    expect([status(sheet), readings(sheet)]).toEqual([
      'Window open · 46 % RH',
      [['Window', 'Open', 'warning']],
    ]);
    document.body.replaceChildren();
    sheet = await openedBy(group({}, { show_action: true }), open);
    expect(status(sheet)).toBe('Window open · 46 % RH');
    document.body.replaceChildren();
    sheet = await openedBy(group({ show_action: false }, { show_action: true }), open);
    expect([status(sheet), readings(sheet)]).toEqual(['Idle · 46 % RH', []]);
  });

  it('says a window that cannot be read in Home Assistant’s word, quiet, never closed (#354)', async () => {
    const sheet = await openedBy(
      { type: 'custom:fluvy-thermostat-card', entity: TRV.entity_id, show_window: true },
      home({ ...WINDOW, state: 'unavailable' }),
    );
    expect(status(sheet)).toBe('Window unknown · 46 % RH');
    expect(readings(sheet)).toEqual([['Window', 'Unavailable', 'quiet']]);
  });

  it('reads the window a Thermostats card’s thermostat names, or asks for, as the card does (#354)', async () => {
    const hass = home();
    const kitchen = entity('binary_sensor.kitchen_door', 'on', { device_class: 'door' });
    const named = { ...hass, states: { ...hass.states, [kitchen.entity_id]: kitchen } } as House;
    const group = (item: Record<string, unknown>, more: Record<string, unknown> = {}) => ({
      type: 'custom:fluvy-thermostats-card',
      thermostats: [{ entity: TRV.entity_id, ...item }],
      ...more,
    });
    let sheet = await openedBy(group({ window_entities: [kitchen.entity_id] }), named);
    expect([status(sheet), readings(sheet)]).toEqual([
      'Door open · 46 % RH',
      [['Door', 'Open', 'warning']],
    ]);
    document.body.replaceChildren();
    sheet = await openedBy(group({}, { show_window: true }), hass);
    expect(readings(sheet)).toEqual([['Window', 'Closed', 'quiet']]);
    // what it says by default, the sheet as it was
    document.body.replaceChildren();
    sheet = await openedBy(group({}), hass);
    expect(readings(sheet)).toEqual([]);
  });

  it('draws again as a sensor it found changes', async () => {
    const hass = home();
    const sheet = await openedBy(
      { type: 'custom:fluvy-thermostat-card', entity: TRV.entity_id, show_window: true },
      hass,
    );
    expect(status(sheet)).toBe('Idle · 46 % RH');
    sheet.hass = {
      ...hass,
      states: { ...hass.states, [WINDOW.entity_id]: { ...WINDOW, state: 'on' } },
    } as HomeAssistant;
    await sheet.updateComplete;
    expect(status(sheet)).toBe('Window open · 46 % RH');
  });

  it('opened by no card, says what its own config asks, whatever a card that opened it before asked', async () => {
    const open = home({ ...WINDOW, state: 'on' });
    const sheet = document.createElement('fluvy-details-climate') as Sheet;
    sheet.setConfig({
      type: 'custom:fluvy-details-climate',
      entity: TRV.entity_id,
      show_window: true,
    });
    sheet.hass = open;
    document.body.append(sheet);
    // a card that asks nothing has its sheet say nothing more
    const from = Object.assign(document.createElement('div'), {
      rawHass: open,
      config: { type: 'custom:fluvy-thermostat-card', entity: TRV.entity_id },
    });
    sheet.open(undefined, from);
    await sheet.updateComplete;
    expect([status(sheet), readings(sheet)]).toEqual(['Idle · 46 % RH', []]);
    sheet.close();
    await wait(240);
    sheet.open();
    await sheet.updateComplete;
    expect([status(sheet), readings(sheet)]).toEqual([
      'Window open · 46 % RH',
      [['Window', 'Open', 'warning']],
    ]);
  });
});

describe('a cover’s sheet', () => {
  it('sends the cover where the dial says, and runs its commands and its tilt', async () => {
    const hass = house(BLIND);
    const sheet = await docked('fluvy-details-cover', BLIND, hass);
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Open · 65 %');
    expect(dial(sheet)['value']).toBe(65);
    turn(sheet, { value: 30 });
    expect(keyIds(sheet)).toEqual(['open', 'stop', 'close']);
    press(sheet, 'open');
    press(sheet, 'stop');
    press(sheet, 'close');
    one(sheet, 'fluvy-ruler').dispatchEvent(
      new CustomEvent('fluvy-change', { detail: { value: 20 } }),
    );
    expect(calls(hass)).toEqual([
      ['cover.set_cover_position', { position: 30 }, 'cover.blind'],
      ['cover.open_cover', {}, 'cover.blind'],
      ['cover.stop_cover', {}, 'cover.blind'],
      ['cover.close_cover', {}, 'cover.blind'],
      ['cover.set_cover_tilt_position', { tilt_position: 20 }, 'cover.blind'],
    ]);
  });

  it('draws only what the cover takes: a garage door its ring and two commands, no tilt', async () => {
    const hass = house(GARAGE);
    const sheet = await docked('fluvy-details-cover', GARAGE, hass);
    expect(keyIds(sheet)).toEqual(['open', 'close']);
    expect([dial(sheet)['gauge'], dial(sheet)['fill'], dial(sheet)['text']]).toEqual([
      true,
      0,
      'Closed',
    ]);
    // closed, it has nowhere to close to
    expect(one<HTMLButtonElement>(sheet, '[data-key="close"]').disabled).toBe(true);
    expect(root(sheet).querySelector('fluvy-ruler')).toBeNull();
    // a tilt that only opens and closes is two steps on a row
    const slats = await docked('fluvy-details-cover', {
      ...BLIND,
      attributes: { ...BLIND.attributes, supported_features: 1 | 2 | 16 | 32 },
    });
    expect(rowTitles(slats)).toEqual(['Tilt']);
    expect(root(slats).querySelectorAll('.dt-rows .fv-stepper__half')).toHaveLength(2);
  });

  it('calls a valve by its own services', async () => {
    const hass = house(VALVE);
    const sheet = await docked('fluvy-details-cover', VALVE, hass);
    turn(sheet, { value: 50 });
    press(sheet, 'open');
    expect(calls(hass)).toEqual([
      ['valve.set_valve_position', { position: 50 }, 'valve.garden'],
      ['valve.open_valve', {}, 'valve.garden'],
    ]);
  });
});

describe('a player’s sheet', () => {
  it('heads with the artwork and what plays, and sets the volume on the dial', async () => {
    const hass = house(SPEAKER);
    const sheet = await docked('fluvy-details-media', SPEAKER, hass);
    expect(one<HTMLImageElement>(sheet, '.dt-pic img').getAttribute('src')).toBe(
      'https://ha.example/art.jpg',
    );
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Weightless · Marconi Union');
    expect(dial(sheet)['value']).toBe(32);
    turn(sheet, { value: 40 });
    expect(calls(hass)).toEqual([
      ['media_player.volume_set', { volume_level: 0.4 }, 'media_player.kitchen'],
    ]);
  });

  it('runs its keys and chooses its source and its sound mode', async () => {
    const hass = house(SPEAKER);
    const sheet = await docked('fluvy-details-media', SPEAKER, hass);
    expect(keyIds(sheet)).toEqual(['power', 'previous', 'play', 'next', 'volume']);
    for (const key of ['previous', 'play', 'next', 'volume', 'power']) press(sheet, key);
    expect(rowTitles(sheet)).toEqual(['Source', 'Sound mode']);
    choose(sheet, 'Source', 'Radio');
    choose(sheet, 'Sound mode', 'Night');
    expect(calls(hass)).toEqual([
      ['media_player.media_previous_track', {}, 'media_player.kitchen'],
      ['media_player.media_play_pause', {}, 'media_player.kitchen'],
      ['media_player.media_next_track', {}, 'media_player.kitchen'],
      ['media_player.volume_mute', { is_volume_muted: true }, 'media_player.kitchen'],
      ['media_player.turn_off', {}, 'media_player.kitchen'],
      ['media_player.select_source', { source: 'Radio' }, 'media_player.kitchen'],
      ['media_player.select_sound_mode', { sound_mode: 'Night' }, 'media_player.kitchen'],
    ]);
  });

  it('draws only what the player takes: one that only plays is its ring and its play key', async () => {
    const sheet = await docked('fluvy-details-media', RADIO);
    expect(keyIds(sheet)).toEqual(['play']);
    expect([dial(sheet)['gauge'], dial(sheet)['text']]).toEqual([true, 'Idle']);
    expect(rowTitles(sheet)).toEqual([]);
    expect(root(sheet).querySelector('.dt-pic')).toBeNull();
  });
});

describe('a fan’s sheet', () => {
  it('sets the speed on the dial in the fan’s own speeds, and steps a speed at a time', async () => {
    const hass = house(CEILING_FAN);
    const sheet = await docked('fluvy-details-fan', CEILING_FAN, hass);
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('On · 67 %');
    expect(dial(sheet)['step']).toBeCloseTo(100 / 3);
    turn(sheet, { value: 33.33 });
    expect(calls(hass)).toEqual([['fan.set_percentage', { percentage: 33 }, 'fan.ceiling']]);
    hass.callService.mockClear();
    step(sheet, 'plus');
    await wait(700);
    expect(calls(hass)).toEqual([['fan.set_percentage', { percentage: 66 }, 'fan.ceiling']]);
  });

  it('switches with its key, and runs its oscillation, its direction and its preset', async () => {
    const hass = house(CEILING_FAN);
    const sheet = await docked('fluvy-details-fan', CEILING_FAN, hass);
    expect(keyIds(sheet)).toEqual(['minus', 'power', 'plus']);
    press(sheet, 'power');
    expect(rowTitles(sheet)).toEqual(['Oscillate', 'Direction', 'Preset']);
    one(sheet, '.dt-rows .fv-hit').click();
    one(sheet, '.dt-rows .fv-row--tap').click();
    choose(sheet, 'Preset', 'sleep');
    expect(calls(hass)).toEqual([
      ['fan.turn_off', {}, 'fan.ceiling'],
      ['fan.oscillate', { oscillating: false }, 'fan.ceiling'],
      ['fan.set_direction', { direction: 'reverse' }, 'fan.ceiling'],
      ['fan.set_preset_mode', { preset_mode: 'sleep' }, 'fan.ceiling'],
    ]);
  });

  it('is a ring and a switch for a fan that only switches', async () => {
    const hass = house(EXTRACTOR);
    const sheet = await docked('fluvy-details-fan', EXTRACTOR, hass);
    expect(keyIds(sheet)).toEqual(['power']);
    expect([dial(sheet)['gauge'], dial(sheet)['fill'], dial(sheet)['text']]).toEqual([
      true,
      0,
      'Off',
    ]);
    expect(rowTitles(sheet)).toEqual([]);
    press(sheet, 'power');
    expect(calls(hass)).toEqual([['fan.turn_on', {}, 'fan.extractor']]);
  });
});

describe('a sheet on a ruler, in its dial’s place (#258)', () => {
  /** A kind's sheet docked without its dial, with what its config says besides. */
  async function ruled(
    tag: string,
    state: HassEntity,
    hass: House = house(state),
    more: Record<string, unknown> = {},
  ): Promise<Sheet> {
    const sheet = document.createElement(tag) as Sheet;
    sheet.setConfig({
      type: `custom:${tag}`,
      entity: state.entity_id,
      _docked: true,
      show_dial: false,
      ...more,
    });
    sheet.hass = hass;
    document.body.append(sheet);
    await sheet.updateComplete;
    return sheet;
  }
  type Ruler = HTMLElement & Record<string, unknown>;
  /** The rulers across the sheet, as it set them (a range has two). */
  const rulers = (sheet: Sheet): Ruler[] => [
    ...root(sheet).querySelectorAll<Ruler>('.cv-across fluvy-ruler'),
  ];
  const slide = (sheet: Sheet, value: number, type = 'fluvy-change', at = 0): void => {
    rulers(sheet)[at]!.dispatchEvent(new CustomEvent(type, { detail: { value } }));
  };
  /** What a row says: its label, then its figure, its unit and the word after them. */
  const says = (sheet: Sheet, at = 0): string[] => {
    const readout = root(sheet).querySelectorAll('.cv-across > .fv-readout')[at]!;
    return [
      readout.querySelector('.fv-readout__label')?.textContent?.trim() ?? '',
      ...[...readout.querySelectorAll('.fv-readout__value > span')].map(
        (part) => part.textContent?.trim() ?? '',
      ),
    ];
  };
  /** The words over a row's ruler. */
  const over = (sheet: Sheet, at = 0): string[] =>
    [
      ...root(sheet).querySelectorAll('.cv-across')[at]!.querySelectorAll('.fv-ruler-labels span'),
    ].map((word) => word.textContent?.trim() ?? '');

  it('draws no dial: the figure beside a ruler in the house’s style, the keys and the rest as they were', async () => {
    const sheet = await ruled('fluvy-details-light', FLOOR);
    expect(root(sheet).querySelector('fluvy-dial, .dt-hero')).toBeNull();
    expect(says(sheet)).toEqual(['Brightness', '72', '%']);
    expect(over(sheet)).toEqual(['0 %', '100 %']);
    const [ruler] = rulers(sheet);
    expect([ruler!['value'], ruler!['min'], ruler!['max'], ruler!['step']]).toEqual([
      72, 0, 100, 1,
    ]);
    expect([ruler!['look'], ruler!['label']]).toEqual(['ruler', 'Floor lamp · Brightness']);
    // its keys as the row across draws them, its colours and its effect under them
    expect(one(sheet, '.fv-sheet').classList.contains('cv-card--across')).toBe(true);
    expect(keyIds(sheet)).toEqual(['down', 'power', 'up']);
    expect(root(sheet).querySelectorAll('button.lc-swatch')).toHaveLength(6);
    expect(rowTitles(sheet)).toEqual(['Effect']);
    // and the dial's sheet wears none of it
    const dialled = await docked('fluvy-details-light', FLOOR);
    expect(one(dialled, '.fv-sheet').classList.contains('cv-card--across')).toBe(false);
    expect(root(dialled).querySelector('.cv-across')).toBeNull();
  });

  it('sets a light’s brightness, the figure following the finger and a lamp that is off waking under it', async () => {
    const hass = house(FLOOR);
    const sheet = await ruled('fluvy-details-light', FLOOR, hass);
    slide(sheet, 31, 'fluvy-input');
    await sheet.updateComplete;
    expect(says(sheet)).toEqual(['Brightness', '31', '%']);
    expect(calls(hass)).toEqual([]);
    slide(sheet, 40);
    expect(calls(hass)).toEqual([['light.turn_on', { brightness_pct: 40 }, 'light.floor']]);
    // down to nothing is off
    slide(sheet, 0);
    expect(calls(hass).at(-1)).toEqual(['light.turn_off', {}, 'light.floor']);
    // a lamp that is off says so, its ruler at rest; a finger on it reads the level, and taken away, the word again
    const off = entity('light.reading', 'off', {
      friendly_name: 'Reading lamp',
      supported_color_modes: ['brightness'],
    });
    const resting = await ruled('fluvy-details-light', off);
    expect(says(resting)).toEqual(['Brightness', 'Off']);
    expect([rulers(resting)[0]!['inactive'], rulers(resting)[0]!['wake']]).toEqual([true, true]);
    slide(resting, 55, 'fluvy-input');
    await resting.updateComplete;
    expect(says(resting)).toEqual(['Brightness', '55', '%']);
    rulers(resting)[0]!.dispatchEvent(new CustomEvent('fluvy-cancel'));
    await resting.updateComplete;
    expect(says(resting)).toEqual(['Brightness', 'Off']);
  });

  it('sets a cover’s position, its ends in words, and a valve’s by its own service', async () => {
    const hass = house(BLIND);
    const sheet = await ruled('fluvy-details-cover', BLIND, hass);
    expect(says(sheet)).toEqual(['Position', '65', '%']);
    expect(over(sheet)).toEqual(['Closed', 'Open']);
    expect(rulers(sheet)[0]!['value']).toBe(65);
    slide(sheet, 30);
    expect(calls(hass)).toEqual([['cover.set_cover_position', { position: 30 }, 'cover.blind']]);
    // the tilt keeps its own ruler under the keys
    expect(root(sheet).querySelectorAll('fluvy-ruler')).toHaveLength(2);
    const water = house(VALVE);
    const valve = await ruled('fluvy-details-cover', VALVE, water);
    slide(valve, 50);
    expect(calls(water)).toEqual([['valve.set_valve_position', { position: 50 }, 'valve.garden']]);
  });

  it('sets a fan’s speed on its own stops, each named over the ruler', async () => {
    const hass = house(CEILING_FAN);
    const sheet = await ruled('fluvy-details-fan', CEILING_FAN, hass);
    expect(says(sheet)).toEqual(['Speed', '67', '%']);
    expect(over(sheet)).toEqual(['Off', 'Low', 'Mid', 'High']);
    expect(rulers(sheet)[0]!['step']).toBeCloseTo(33.33, 1);
    slide(sheet, 33.33);
    expect(calls(hass)).toEqual([['fan.set_percentage', { percentage: 33 }, 'fan.ceiling']]);
  });

  it('sets a player’s volume, and says Muted after its figure while it is', async () => {
    const hass = house(SPEAKER);
    const sheet = await ruled('fluvy-details-media', SPEAKER, hass);
    expect(says(sheet)).toEqual(['Volume', '32', '%']);
    slide(sheet, 50);
    expect(calls(hass)).toEqual([
      ['media_player.volume_set', { volume_level: 0.5 }, 'media_player.kitchen'],
    ]);
    const muted = await ruled('fluvy-details-media', {
      ...SPEAKER,
      attributes: { ...SPEAKER.attributes, is_volume_muted: true },
    });
    expect(says(muted)).toEqual(['Volume', '32', '%', 'Muted']);
  });

  it('sets a thermostat’s target, what it measures said over the ruler where it reads', async () => {
    const hass = house(THERMOSTAT);
    const sheet = await ruled('fluvy-details-climate', THERMOSTAT, hass);
    expect(says(sheet)).toEqual(['Target', '21.5', '°C']);
    expect(over(sheet)).toEqual(['15°', 'Now 20.8°', '30°']);
    const [ruler] = rulers(sheet);
    expect([ruler!['value'], ruler!['min'], ruler!['max'], ruler!['step']]).toEqual([
      21.5, 15, 30, 0.5,
    ]);
    slide(sheet, 22);
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { temperature: 22 }, 'climate.living'],
    ]);
    // the figure keeps what was set until the thermostat says it
    await sheet.updateComplete;
    expect(says(sheet)).toEqual(['Target', '22.0', '°C']);
    // off, it says so, its ruler at rest
    const off = await ruled('fluvy-details-climate', {
      ...THERMOSTAT,
      state: 'off',
      attributes: { ...THERMOSTAT.attributes, hvac_action: 'off' },
    });
    expect(says(off)).toEqual(['Target', 'Off']);
    expect([rulers(off)[0]!['inactive'], rulers(off)[0]!['disabled']]).toEqual([true, true]);
    // a water heater and a humidifier by their own services
    const tank = house(TANK);
    slide(await ruled('fluvy-details-climate', TANK, tank), 55);
    expect(calls(tank)).toEqual([
      ['water_heater.set_temperature', { temperature: 55 }, 'water_heater.tank'],
    ]);
    const air = house(HUMIDIFIER);
    const humidifier = await ruled('fluvy-details-climate', HUMIDIFIER, air);
    expect(says(humidifier)).toEqual(['Target', '50', '%']);
    slide(humidifier, 45);
    expect(calls(air)).toEqual([
      ['humidifier.set_humidity', { humidity: 45 }, 'humidifier.nursery'],
    ]);
  });

  it('sets a range on two rulers, each figure a button that gives the keys to its end', async () => {
    const hass = house(RANGE);
    const sheet = await ruled('fluvy-details-climate', RANGE, hass);
    expect([says(sheet, 0), says(sheet, 1)]).toEqual([
      ['Low', '20.0', '°C'],
      ['High', '24.0', '°C'],
    ]);
    const ends = (): (string | null)[] =>
      [...root(sheet).querySelectorAll('.dt-end')].map((end) => end.getAttribute('aria-pressed'));
    // the keys step the low end until another is chosen
    expect(ends()).toEqual(['true', 'false']);
    slide(sheet, 19, 'fluvy-change', 0);
    slide(sheet, 26, 'fluvy-change', 1);
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { target_temp_low: 19, target_temp_high: 24 }, 'climate.study'],
      ['climate.set_temperature', { target_temp_low: 19, target_temp_high: 26 }, 'climate.study'],
    ]);
    // the end its ruler moved last is the keys', and a tap on a figure gives them to its end
    await sheet.updateComplete;
    expect(ends()).toEqual(['false', 'true']);
    one<HTMLButtonElement>(sheet, '.dt-end').click();
    await sheet.updateComplete;
    expect(ends()).toEqual(['true', 'false']);
    hass.callService.mockClear();
    step(sheet, 'up');
    await wait(700);
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { target_temp_low: 19.5, target_temp_high: 26 }, 'climate.study'],
    ]);
    // a low end pushed past the high one takes it along, as on the Thermostat card
    hass.callService.mockClear();
    slide(sheet, 28, 'fluvy-change', 0);
    expect(calls(hass)).toEqual([
      ['climate.set_temperature', { target_temp_low: 28, target_temp_high: 28 }, 'climate.study'],
    ]);
  });

  it('is its keys alone for an entity with nothing to set, and its rows', async () => {
    for (const [tag, state, ids] of [
      ['fluvy-details-cover', GARAGE, ['open', 'close']],
      ['fluvy-details-light', FAIRY, ['power']],
      ['fluvy-details-fan', EXTRACTOR, ['power']],
      ['fluvy-details-media', RADIO, ['play']],
    ] as const) {
      const sheet = await ruled(tag, state);
      expect([tag, root(sheet).querySelector('fluvy-dial, fluvy-ruler, .cv-across')]).toEqual([
        tag,
        null,
      ]);
      expect([tag, keyIds(sheet)]).toEqual([tag, ids]);
    }
  });

  it('out of reach, keeps its row: a dash for its figure, its ruler still and at rest, nothing called', async () => {
    const gone = entity('cover.awning', 'unavailable', {
      friendly_name: 'Awning',
      supported_features: 1 | 2 | 4 | 8,
    });
    const hass = house(gone);
    const sheet = await ruled('fluvy-details-cover', gone, hass);
    expect(says(sheet)).toEqual(['Position', '—']);
    expect(over(sheet)).toEqual(['Closed', 'Open']);
    expect([rulers(sheet)[0]!['disabled'], rulers(sheet)[0]!['inactive']]).toEqual([true, true]);
    for (const key of root(sheet).querySelectorAll<HTMLButtonElement>('.dt-keys .fv-action'))
      expect(key.disabled).toBe(true);
    expect(calls(hass)).toEqual([]);
  });

  it('says the figures its fine scale reads at its ends while it is up, its words again after', async () => {
    const sheet = await ruled('fluvy-details-cover', BLIND);
    const window = (fine: boolean): void => {
      rulers(sheet)[0]!.dispatchEvent(
        new CustomEvent('fluvy-window', { detail: { min: 60, max: 70, fine, marks: [] } }),
      );
    };
    window(true);
    await sheet.updateComplete;
    expect(over(sheet)).toEqual(['60 %', '70 %']);
    window(false);
    await sheet.updateComplete;
    expect(over(sheet)).toEqual(['Closed', 'Open']);
  });
});

describe('a cover’s sheet reads its cover as the Cover card that opened it does (#258)', () => {
  /** A shutter that reports 100 % where it is closed: at 20 it is nearly open. */
  const SHUTTER = entity('cover.shutter', 'open', {
    friendly_name: 'Roller shutter',
    current_position: 20,
    current_tilt_position: 40,
    supported_features: 1 | 2 | 4 | 8 | 16 | 32 | 128,
  });
  /** The sheet as a card of `config` opens it for the shutter. */
  async function openedBy(
    config: Record<string, unknown>,
    hass: House = house(SHUTTER),
    dial = true,
  ): Promise<Sheet> {
    const from = Object.assign(document.createElement('div'), {
      rawHass: hass,
      config: { type: 'custom:fluvy-cover-card', entity: SHUTTER.entity_id, ...config },
    });
    document.body.append(from);
    openDetails(from, hass, SHUTTER.entity_id, false, dial);
    const sheet = [...document.body.children].find(
      (child) => child.localName === 'fluvy-details-cover',
    ) as Sheet;
    await sheet.updateComplete;
    return sheet;
  }
  const status = (sheet: Sheet): string => text(sheet, '.fv-sheet__head .fv-card__sub');
  const tilt = (sheet: Sheet): HTMLElement & Record<string, unknown> =>
    one(sheet, 'fluvy-ruler:not(.cv-across fluvy-ruler)') as HTMLElement & Record<string, unknown>;
  const chips = (sheet: Sheet): [string, boolean][] =>
    [...root(sheet).querySelectorAll<HTMLElement>('.fv-chip')].map((chip) => [
      chip.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      chip.classList.contains('is-active'),
    ]);

  it('asked nothing, reads Home Assistant’s own figures, as it did', async () => {
    const hass = house(SHUTTER);
    const sheet = await openedBy({}, hass);
    expect([status(sheet), dial(sheet)['value'], tilt(sheet)['value']]).toEqual([
      'Open · 20 %',
      20,
      40,
    ]);
    turn(sheet, { value: 30 });
    expect(calls(hass)).toEqual([['cover.set_cover_position', { position: 30 }, 'cover.shutter']]);
  });

  it('turns a position reported round the other way round, and sends it back as the cover takes it', async () => {
    const hass = house(SHUTTER);
    const sheet = await openedBy({ invert_position: true }, hass);
    // the card says 80 %: so does its sheet, on its head and on its dial
    expect([status(sheet), dial(sheet)['value']]).toEqual(['Open · 80 %', 80]);
    turn(sheet, { value: 30 });
    expect(calls(hass)).toEqual([['cover.set_cover_position', { position: 70 }, 'cover.shutter']]);
    // both commands stay live at an end the sheet cannot know, and hold no end while the cover travels
    const shut = house({ ...SHUTTER, attributes: { ...SHUTTER.attributes, current_position: 0 } });
    const end = await openedBy({ invert_position: true }, shut);
    for (const key of ['open', 'close'])
      expect([key, one<HTMLButtonElement>(end, `[data-key="${key}"]`).disabled]).toEqual([
        key,
        false,
      ]);
    press(end, 'close');
    await end.updateComplete;
    expect(dial(end)['value']).toBe(100);
  });

  it('counts as the blind comes down where the card does, on its head and on its dial', async () => {
    const hass = house(SHUTTER);
    const sheet = await openedBy({ direction: 'down' }, hass);
    expect([status(sheet), dial(sheet)['value']]).toEqual(['Open · 80 %', 80]);
    turn(sheet, { value: 10 });
    expect(calls(hass)).toEqual([['cover.set_cover_position', { position: 90 }, 'cover.shutter']]);
    // turned round and counted down at once: the cover's own number again, said as the card says it
    const both = await openedBy({ direction: 'down', invert_position: true });
    expect([status(both), dial(both)['value']]).toEqual(['Open · 20 %', 20]);
  });

  it('turns the tilt round and reads it in degrees where the card does', async () => {
    const hass = house(SHUTTER);
    const sheet = await openedBy({ invert_tilt: true, tilt_angle: 90 }, hass);
    expect([tilt(sheet)['value'], tilt(sheet)['unit']]).toEqual([60, '°']);
    expect((tilt(sheet)['format'] as (value: number) => string)(60)).toBe('54');
    expect(
      [...tilt(sheet).nextElementSibling!.querySelectorAll('span')].map((word) =>
        word.textContent?.trim(),
      ),
    ).toEqual(['0°', '45°', '90°']);
    tilt(sheet).dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 20 } }));
    expect(calls(hass)).toEqual([
      ['cover.set_cover_tilt_position', { tilt_position: 80 }, 'cover.shutter'],
    ]);
  });

  it('reads nothing from a tile, nor from a Cover card of another cover', async () => {
    const hass = house(SHUTTER);
    for (const config of [
      { type: 'custom:fluvy-tile-card', entity: SHUTTER.entity_id, invert_position: true },
      { type: 'custom:fluvy-cover-card', entity: 'cover.other', invert_position: true },
    ]) {
      document.body.replaceChildren();
      const from = Object.assign(document.createElement('div'), { rawHass: hass, config });
      document.body.append(from);
      openDetails(from, hass, SHUTTER.entity_id);
      const sheet = document.body.querySelector<Sheet>('fluvy-details-cover')!;
      await sheet.updateComplete;
      expect([config.type, dial(sheet)['value']]).toEqual([config.type, 20]);
    }
  });

  it('on a ruler, is the card across: lit from the open end and "down" after its figure, the ends in the card’s words', async () => {
    const hass = house(SHUTTER);
    const sheet = await openedBy(
      { direction: 'down', open_label: 'Raised', closed_label: 'Lowered' },
      hass,
      false,
    );
    const ruler = one(sheet, '.cv-across fluvy-ruler') as HTMLElement & Record<string, unknown>;
    expect([ruler['value'], ruler['origin']]).toEqual([20, 100]);
    expect(
      [...root(sheet).querySelectorAll('.cv-across .fv-readout__value > span')].map((part) =>
        part.textContent?.trim(),
      ),
    ).toEqual(['80', '%', 'down']);
    expect(
      [...root(sheet).querySelectorAll('.cv-across .fv-ruler-labels span')].map((word) =>
        word.textContent?.trim(),
      ),
    ).toEqual(['Lowered', 'Raised']);
    ruler.dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 35 } }));
    expect(calls(hass)).toEqual([['cover.set_cover_position', { position: 35 }, 'cover.shutter']]);
  });

  it('on a ruler, draws the card’s favourites as chips, the one it stands at lit, each sending the cover there', async () => {
    const hass = house(SHUTTER);
    const favorites = [
      { name: 'Morning', position: 80 },
      { name: 'Night', position: 0 },
      { name: 'Shade', tilt: 30 },
    ];
    const sheet = await openedBy({ invert_position: true, favorites }, hass, false);
    expect(text(sheet, '.fv-label:last-of-type')).toBe('Favourites');
    expect(chips(sheet)).toEqual([
      ['Morning · 80 %', true],
      ['Night · closed', false],
      ['Shade · tilt 30 %', false],
    ]);
    const tap = (at: number): void =>
      root(sheet).querySelectorAll<HTMLElement>('.fv-chip')[at]!.click();
    tap(1);
    tap(2);
    expect(calls(hass)).toEqual([
      ['cover.set_cover_position', { position: 100 }, 'cover.shutter'],
      ['cover.set_cover_tilt_position', { tilt_position: 30 }, 'cover.shutter'],
    ]);
    // none where the card hides them, and never under the dial
    const hidden = await openedBy({ favorites, show_favorites: false }, house(SHUTTER), false);
    expect(chips(hidden)).toEqual([]);
    const dialled = await openedBy({ favorites });
    expect(chips(dialled)).toEqual([]);
  });

  it('opened by no card, reads what its own config says', async () => {
    const sheet = document.createElement('fluvy-details-cover') as Sheet;
    sheet.setConfig({
      type: 'custom:fluvy-details-cover',
      entity: SHUTTER.entity_id,
      _docked: true,
      invert_position: true,
    });
    sheet.hass = house(SHUTTER);
    document.body.append(sheet);
    await sheet.updateComplete;
    expect([status(sheet), dial(sheet)['value']]).toEqual(['Open · 80 %', 80]);
  });
});

describe('a sheet out of reach', () => {
  const gone = (state: HassEntity): HassEntity => ({ ...state, state: 'unavailable' });
  const anatomy = (sheet: Sheet): unknown => ({
    keys: keyIds(sheet),
    rows: rowTitles(sheet),
    chips: root(sheet).querySelectorAll('.fv-chip').length,
    rulers: root(sheet).querySelectorAll('fluvy-ruler').length,
    day: root(sheet).querySelectorAll('.dt-day').length,
  });

  it.each([
    ['fluvy-details-light', FLOOR],
    ['fluvy-details-climate', THERMOSTAT],
    ['fluvy-details-cover', BLIND],
    ['fluvy-details-media', SPEAKER],
    ['fluvy-details-fan', CEILING_FAN],
  ])('%s keeps its anatomy, every control still', async (tag, state) => {
    const live = await docked(tag, state);
    const hass = house(gone(state));
    const sheet = await docked(tag, gone(state), hass);
    expect(anatomy(sheet)).toEqual(anatomy(live));
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Unavailable');
    expect(one(sheet, '.dt-body').classList.contains('is-unavailable')).toBe(true);
    expect([dial(sheet)['disabled'], dial(sheet)['text']]).toEqual([true, '—']);
    for (const key of root(sheet).querySelectorAll<HTMLButtonElement>('.dt-keys .fv-action'))
      expect(key.disabled).toBe(true);
    // its head still answers: Home Assistant's own details, and the way out
    for (const round of root(sheet).querySelectorAll<HTMLButtonElement>('.dt-rounds .fv-round'))
      expect(round.disabled).toBe(false);
    expect(calls(hass)).toEqual([]);
  });
});

describe('the sheet as a dialog', () => {
  /** A card as the opener sees one: an element with Home Assistant's `hass`, a button in its own root. */
  function card(hass: House): HTMLElement & { rawHass: HomeAssistant; button: HTMLButtonElement } {
    const element = document.createElement('div') as unknown as HTMLElement & {
      rawHass: HomeAssistant;
      button: HTMLButtonElement;
    };
    element.rawHass = hass;
    element.button = document.createElement('button');
    element.attachShadow({ mode: 'open' }).append(element.button);
    document.body.append(element);
    return element;
  }
  async function opened(state: HassEntity, hass: House = house(state)) {
    const from = card(hass);
    from.button.focus();
    openDetails(from, hass, state.entity_id);
    const sheet = [...document.body.children].find((child) =>
      child.localName.startsWith('fluvy-details-'),
    ) as Sheet;
    await sheet.updateComplete;
    await wait(40);
    return { from, sheet, hass };
  }
  const gone = (): boolean =>
    ![...document.body.children].some((child) => child.localName.startsWith('fluvy-details-'));

  it('opens on the page’s body as a modal dialog named by its entity, the focus on Close', async () => {
    const { sheet } = await opened(FLOOR);
    expect(sheet.parentElement).toBe(document.body);
    const dialog = one<HTMLDialogElement>(sheet, 'dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('dt-title');
    expect(text(sheet, '#dt-title')).toBe('Floor lamp');
    expect(root(sheet).activeElement?.classList.contains('dt-close')).toBe(true);
  });

  it('opens across a phone’s screen where this device asks for it (#304), at its own width where it does not', async () => {
    try {
      writeDevice({ sheets: 'full' });
      const full = await opened(FLOOR);
      expect(full.sheet.hasAttribute('full-width')).toBe(true);
      document.body.replaceChildren();
      writeDevice({ sheets: 'standard' });
      const standard = await opened(FLOOR);
      expect(standard.sheet.hasAttribute('full-width')).toBe(false);
    } finally {
      writeDevice({ sheets: 'standard' });
    }
  });

  it('reads at the size of the card that opened it, a dialog only where the screen holds 600 of that size', async () => {
    const asked: string[] = [];
    const matchMedia = window.matchMedia;
    window.matchMedia = (query: string) => {
      asked.push(query);
      return matchMedia.call(window, query);
    };
    try {
      // a card drawn at 100 % (an edit mode, a panel: whatever size the device reads its views at)
      const plain = await opened(FLOOR);
      expect(plain.sheet.style.getPropertyValue('--fv-zoom')).toBe('1');
      expect(asked.at(-1)).toBe('(min-width: 600px) and (min-height: 600px)');
      // a card of a view this device reads at 125 %: 288 of its own pixels drawn 360 wide
      const hass = house(FLOOR);
      const from = card(hass);
      Object.defineProperty(from, 'offsetWidth', { value: 288 });
      from.getBoundingClientRect = () => ({ width: 359.9 }) as DOMRect;
      from.button.focus();
      openDetails(from, hass, FLOOR.entity_id);
      const sheet = [...document.body.children].find((child) =>
        child.localName.startsWith('fluvy-details-'),
      ) as Sheet;
      await sheet.updateComplete;
      expect(sheet.style.getPropertyValue('--fv-zoom')).toBe('1.25');
      expect(asked.at(-1)).toBe('(min-width: 750px) and (min-height: 750px)');
      // every kind of sheet takes that size, the thermostat's too (it reads what its card asks as it opens)
      const warm = house(THERMOSTAT);
      const dial = card(warm);
      Object.defineProperty(dial, 'offsetWidth', { value: 288 });
      dial.getBoundingClientRect = () => ({ width: 359.9 }) as DOMRect;
      dial.button.focus();
      openDetails(dial, warm, THERMOSTAT.entity_id);
      const climate = [...document.body.children].find(
        (child) => child.localName === 'fluvy-details-climate',
      ) as Sheet;
      await climate.updateComplete;
      expect(climate.style.getPropertyValue('--fv-zoom')).toBe('1.25');
    } finally {
      window.matchMedia = matchMedia;
    }
  });

  it('reads at the size its card is drawn at, never at a transform passing over it as it is tapped', async () => {
    const hass = house(FLOOR);
    const from = card(hass);
    // a card of a view this device reads at 125 %, its box pressed to 98 % of it as the finger lands
    Object.defineProperty(from, 'offsetWidth', { value: 288 });
    Object.defineProperty(from, 'currentCSSZoom', { value: 1.25 });
    from.getBoundingClientRect = () => ({ width: 288 * 1.25 * 0.98 }) as DOMRect;
    from.button.focus();
    openDetails(from, hass, FLOOR.entity_id);
    const sheet = [...document.body.children].find((child) =>
      child.localName.startsWith('fluvy-details-'),
    ) as Sheet;
    await sheet.updateComplete;
    expect(sheet.style.getPropertyValue('--fv-zoom')).toBe('1.25');
  });

  it('closes on Close, on Escape and on its scrim, and gives the focus back to what was tapped', async () => {
    const first = await opened(FLOOR);
    one<HTMLButtonElement>(first.sheet, '.dt-close').click();
    await wait(260);
    expect(gone()).toBe(true);
    expect(first.from.shadowRoot!.activeElement).toBe(first.from.button);

    const second = await opened(FLOOR);
    const cancel = new Event('cancel', { cancelable: true });
    one(second.sheet, 'dialog').dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    await wait(260);
    expect(gone()).toBe(true);

    const third = await opened(FLOOR);
    // a tap inside the sheet is the sheet's; the scrim's own closes, once the opening tap is past
    one(third.sheet, '.fv-sheet').click();
    await wait(400);
    expect(gone()).toBe(false);
    one(third.sheet, 'dialog').click();
    await wait(260);
    expect(gone()).toBe(true);
  });

  it('opens one sheet at a time', async () => {
    await opened(FLOOR);
    await opened(CEILING_FAN, house(FLOOR, CEILING_FAN));
    expect(
      [...document.body.children]
        .map((child) => child.localName)
        .filter((name) => name.startsWith('fluvy-details-')),
    ).toEqual(['fluvy-details-fan']);
  });

  it('follows Home Assistant through the card that opened it', async () => {
    const { from, sheet } = await opened(FLOOR);
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('On · 72 %');
    from.rawHass = house({ ...FLOOR, state: 'off' });
    await wait(60);
    await sheet.updateComplete;
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Off');
  });

  it('steps aside for Home Assistant’s own details, asked from the card that opened it', async () => {
    const { from, sheet } = await opened(FLOOR);
    const asked: string[] = [];
    from.addEventListener('hass-more-info', (event) =>
      asked.push((event as CustomEvent<{ entityId: string }>).detail.entityId),
    );
    one<HTMLButtonElement>(sheet, '.dt-more').click();
    expect(asked).toEqual(['light.floor']);
    expect(gone()).toBe(true);
  });

  it('goes to Fluvy’s History for the entity’s last day, with the way back, and closes', async () => {
    const { sheet } = await opened(FLOOR);
    const pushed = vi.spyOn(history, 'pushState').mockImplementation(() => undefined);
    one<HTMLButtonElement>(sheet, '.dt-day .fv-tile__tap').click();
    const path = String(pushed.mock.calls[0]?.[2]);
    pushed.mockRestore();
    expect(path).toMatch(/^\/history\?entity_id=light\.floor&start_date=[^&]+&back=1$/);
    expect(gone()).toBe(true);
  });

  it('goes with the page it was opened on', async () => {
    await opened(FLOOR);
    window.dispatchEvent(new Event('location-changed'));
    expect(gone()).toBe(true);
  });

  it('asks the recorder once for the entity’s day: its states alone, or with what a thermostat measures', async () => {
    const light = await opened(FLOOR);
    expect(light.hass.callWS.mock.calls.map(([message]) => message)).toEqual([
      expect.objectContaining({
        type: 'history/history_during_period',
        entity_ids: ['light.floor'],
        minimal_response: true,
        no_attributes: true,
      }),
    ]);
    const climate = await opened(THERMOSTAT);
    expect(climate.hass.callWS.mock.calls.map(([message]) => message)).toEqual([
      expect.objectContaining({
        entity_ids: ['climate.living'],
        minimal_response: false,
        no_attributes: false,
      }),
    ]);
  });
});

describe('a light group’s sheet lists its lights (#280)', () => {
  const lamp = (id: string, name: string, value: string, more: Record<string, unknown> = {}) =>
    entity(id, value, { friendly_name: name, supported_color_modes: ['hs'], ...more });
  const SOFA = lamp('light.sofa', 'Sofa lamp', 'on', {
    color_mode: 'hs',
    brightness: 204,
    hs_color: [214, 52],
    rgb_color: [122, 170, 255],
  });
  const SHELF = lamp('light.shelf', 'Bookshelf strip', 'off');
  const READING = lamp('light.reading', 'Reading lamp', 'unavailable', {
    supported_color_modes: ['onoff'],
  });
  const GROUP = lamp('light.downstairs', 'Downstairs', 'on', {
    entity_id: ['light.sofa', 'light.shelf', 'light.reading'],
    color_mode: 'hs',
    brightness: 204,
    hs_color: [214, 52],
    rgb_color: [122, 170, 255],
  });
  const HOME = (): House => house(GROUP, SOFA, SHELF, READING);
  afterEach(() => setLightDefaults({ tint: 'off', colors: false }));

  /** The lamps' rows: each one's name and line, and whether its switch is on and can move. */
  const lamps = (sheet: Sheet) =>
    [...root(sheet).querySelectorAll('.dt-rows .fv-row')].map((row) => [
      row.querySelector('.fv-row__title')?.textContent?.trim(),
      row.querySelector('.fv-row__sub')?.textContent?.trim(),
      row.querySelector('.fv-switch')?.getAttribute('aria-checked'),
      row.querySelector('.fv-switch')?.getAttribute('aria-disabled') === 'true',
    ]);

  it('lists each lamp under the group’s controls where asked, with its state, its level and its switch; none where not, nor for a lamp', async () => {
    const asked = document.createElement('fluvy-details-light') as Sheet;
    asked.setConfig({
      type: 'custom:fluvy-details-light',
      entity: 'light.downstairs',
      show_members: true,
      _docked: true,
    });
    asked.hass = HOME();
    document.body.append(asked);
    await asked.updateComplete;
    expect(text(asked, '.fv-label:last-of-type')).toBe('Lights');
    expect(lamps(asked)).toEqual([
      ['Sofa lamp', 'On · 80 %', 'true', false],
      ['Bookshelf strip', 'Off', 'false', false],
      ['Reading lamp', 'Unavailable', 'false', true],
    ]);
    // as before: the group's controls alone, unless asked; a lamp that is no group lists nothing
    expect(lamps(await docked('fluvy-details-light', GROUP, HOME()))).toEqual([]);
    const single = document.createElement('fluvy-details-light') as Sheet;
    single.setConfig({
      type: 'custom:fluvy-details-light',
      entity: 'light.sofa',
      show_members: true,
      _docked: true,
    });
    single.hass = HOME();
    document.body.append(single);
    await single.updateComplete;
    expect(lamps(single)).toEqual([]);
  });

  it('switches a lamp alone, and wears each lamp’s colour where the house shows lights’ colours', async () => {
    const hass = HOME();
    const sheet = document.createElement('fluvy-details-light') as Sheet;
    sheet.setConfig({
      type: 'custom:fluvy-details-light',
      entity: 'light.downstairs',
      show_members: true,
      _docked: true,
    });
    sheet.hass = hass;
    document.body.append(sheet);
    await sheet.updateComplete;
    const rows = () => [...root(sheet).querySelectorAll<HTMLElement>('.dt-rows .fv-row')];
    // the light's tone by default; each lamp's colour where the house shows them, one that is off none
    expect(rows()[0]!.dataset['accent']).toBeUndefined();
    setLightDefaults({ tint: 'off', colors: true });
    await sheet.updateComplete;
    expect(rows()[0]!.dataset['accent']).toBeTruthy();
    expect(rows()[1]!.dataset['accent']).toBeUndefined();
    rows()[1]!.querySelector<HTMLElement>('.fv-switch')!.click();
    rows()[0]!.querySelector<HTMLElement>('.fv-switch')!.click();
    expect(calls(hass)).toEqual([
      ['light.turn_on', {}, 'light.shelf'],
      ['light.turn_off', {}, 'light.sofa'],
    ]);
  });

  it('opens a lamp’s own sheet from its row, with the way back to the group’s', async () => {
    const hass = HOME();
    const from = Object.assign(document.createElement('div'), { rawHass: hass });
    document.body.append(from);
    const scenes: SheetButtonConfig = {
      name: 'Scenes',
      tap_action: { action: 'navigate', navigation_path: '/scenes' },
    };
    openDetails(from, hass, 'light.downstairs', true, true, true, [], { buttons: [scenes] });
    const shown = () =>
      [...document.body.children].filter((child) =>
        child.localName.startsWith('fluvy-details-'),
      ) as Sheet[];
    let [sheet] = shown();
    await sheet!.updateComplete;
    root(sheet!).querySelector<HTMLElement>('.dt-rows .fv-row')!.click();
    [sheet] = shown();
    await sheet!.updateComplete;
    // one sheet at a time: the lamp's, its circle the way back; the group's buttons stay the group's (#299)
    expect(shown()).toHaveLength(1);
    expect(text(sheet!, '#dt-title')).toBe('Sofa lamp');
    expect(root(sheet!).querySelector('.dt-buttons')).toBeNull();
    const back = one<HTMLButtonElement>(sheet!, '.dt-back');
    expect(back.getAttribute('aria-label')).toBe('Back · Downstairs');
    back.click();
    [sheet] = shown();
    await sheet!.updateComplete;
    expect(text(sheet!, '#dt-title')).toBe('Downstairs');
    expect(lamps(sheet!)).toHaveLength(3);
    expect(root(sheet!).querySelector('.dt-back')).toBeNull();
    expect(text(sheet!, '.dt-buttons')).toBe('Scenes');
  });
});

describe('buttons of one’s own under a sheet’s controls (#299)', () => {
  const SPOTIFY: SheetButtonConfig = {
    name: 'Browse Spotify',
    icon: 'mdi:spotify',
    tap_action: {
      action: 'navigate',
      navigation_path: '/media-browser/media_player.kitchen/spotify',
    },
  };
  const RADIO: SheetButtonConfig = {
    name: 'Radio',
    icon: 'mdi:radio',
    tap_action: {
      action: 'perform-action',
      perform_action: 'media_player.select_source',
      data: { source: 'Radio' },
      target: { entity_id: 'media_player.kitchen' },
    },
  };
  const CEILING = entity('light.ceiling', 'on', {
    friendly_name: 'Ceiling',
    supported_color_modes: ['onoff'],
  });
  /** The speaker, and one that browses what it plays (`supported_features` BROWSE_MEDIA). */
  const BROWSING = entity('media_player.kitchen', 'playing', {
    ...SPEAKER.attributes,
    supported_features: (SPEAKER.attributes['supported_features'] as number) | 131072,
  });

  /** A kind's sheet docked, with what its config says besides. */
  async function sheetWith(
    tag: string,
    state: HassEntity,
    more: Record<string, unknown>,
    hass: House = house(state),
  ): Promise<Sheet> {
    const sheet = document.createElement(tag) as Sheet;
    sheet.setConfig({ type: `custom:${tag}`, entity: state.entity_id, _docked: true, ...more });
    sheet.hass = hass;
    document.body.append(sheet);
    await sheet.updateComplete;
    return sheet;
  }
  /** The row's keys: each one's words, whether it draws its glyph, whether it is still. */
  const keysOf = (sheet: Sheet) =>
    [...root(sheet).querySelectorAll<HTMLButtonElement>('.dt-buttons .dt-button')].map((key) => [
      key.textContent?.trim(),
      Boolean(key.querySelector('svg, .fv-haicon')),
      key.disabled,
    ]);
  const button = (sheet: Sheet, words: string): HTMLButtonElement =>
    [...root(sheet).querySelectorAll<HTMLButtonElement>('.dt-buttons .dt-button')].find(
      (key) => key.textContent?.trim() === words,
    )!;
  /** The sheets on the page's body. */
  const shown = (): Sheet[] =>
    [...document.body.children].filter((child) =>
      child.localName.startsWith('fluvy-details-'),
    ) as Sheet[];
  /** A sheet opened for a card on the page, as a tap opens it, with what the action asks besides. */
  async function opened(
    state: HassEntity,
    asked: Record<string, unknown>,
    hass: House = house(state),
  ): Promise<{ from: HTMLElement; sheet: Sheet; hass: House }> {
    const from = Object.assign(document.createElement('div'), { rawHass: hass });
    document.body.append(from);
    openDetails(from, hass, state.entity_id, true, true, false, [], asked);
    const sheet = shown()[0]!;
    await sheet.updateComplete;
    return { from, sheet, hass };
  }

  it('reads each button a config lists that says an action: its name, else what its action names, its icon, and a tap that opens no sheet with buttons of its own', () => {
    for (const raw of [undefined, null, 'Spotify', { name: 'Spotify' }, 42])
      expect(sheetButtons(raw)).toEqual([]);
    expect(
      sheetButtons([
        null,
        'scene.evening',
        7,
        {},
        { name: 'No action' },
        { name: 'No kind', tap_action: { navigation_path: '/lovelace' } },
        SPOTIFY,
      ]),
    ).toEqual([{ name: 'Browse Spotify', icon: 'mdi:spotify', action: SPOTIFY.tap_action }]);
    expect(
      sheetButtons([
        { icon: 7, tap_action: { action: 'perform-action', perform_action: 'scene.turn_on' } },
        { name: [{ type: 'text', text: 'Evening' }], tap_action: { action: 'toggle' } },
        {
          name: 'Office',
          tap_action: { action: 'more-info', entity: 'light.office', buttons: [SPOTIFY] },
        },
      ]),
    ).toEqual([
      {
        name: 'scene.turn_on',
        icon: undefined,
        action: { action: 'perform-action', perform_action: 'scene.turn_on' },
      },
      { name: 'Evening', icon: undefined, action: { action: 'toggle' } },
      { name: 'Office', icon: undefined, action: { action: 'more-info', entity: 'light.office' } },
    ]);
  });

  it('goes to the app’s own pages and opens web pages alone: never a script, nor another site in the app’s place', () => {
    const go = (navigation_path: unknown): number =>
      sheetButtons([{ name: 'Go', tap_action: { action: 'navigate', navigation_path } }]).length;
    const visit = (url_path: unknown): number =>
      sheetButtons([{ name: 'Open', tap_action: { action: 'url', url_path } }]).length;
    expect(
      [
        '/lovelace/scenes',
        '/media-browser/media_player.kitchen',
        '#kitchen',
        'javascript:alert(1)',
        '//elsewhere.example/page',
        'https://elsewhere.example/',
        '/\\elsewhere.example',
        7,
      ].map(go),
    ).toEqual([1, 1, 1, 0, 0, 0, 0, 0]);
    expect(
      [
        'https://example.com/',
        'http://example.com/radio',
        '/local/page.html',
        'javascript:alert(1)',
        'data:text/html,hello',
        undefined,
      ].map(visit),
    ).toEqual([1, 1, 1, 0, 0, 0]);
  });

  it('lays the row out across the column: every key whole on one line, the rows as even as they come and filled, the glyphs given to the words together', () => {
    /** Words 7 a letter: "Browse Spotify" 99, "Radio" 36. */
    const ruler = { width: (_cls: string, text: string) => text.length * 7 + 1 } as TextRuler;
    const key = (word: string) => ({ glyph: 'grid', word, press: () => undefined });
    const laid = (width: number, ...words: string[]) => {
      const box = document.createElement('div');
      render(buttonsRow(ruler, width, words.map(key)), box);
      const row = box.querySelector<HTMLElement>('.dt-buttons')!;
      return {
        tracks: row.style.gridTemplateColumns,
        gap: row.style.gap,
        spans: [...row.querySelectorAll<HTMLElement>('.dt-button')].map(
          (cell) => cell.style.gridColumn || '1',
        ),
        glyphs: row.querySelectorAll('svg').length,
      };
    };
    // two side by side at a phone's 328: 156 each, 16 between
    expect(laid(328, 'Browse media', 'Browse Spotify')).toEqual({
      tracks: 'repeat(2, minmax(0, 1fr))',
      gap: '16px',
      spans: ['1', '1'],
      glyphs: 2,
    });
    // three that one row does not hold: two, and the third across the whole column
    expect(laid(328, 'Browse media', 'Browse Spotify', 'Radio')).toEqual({
      tracks: 'repeat(2, minmax(0, 1fr))',
      gap: '16px',
      spans: ['1', '1', 'span 2'],
      glyphs: 3,
    });
    // five short ones: three and two, every row full
    expect(laid(328, 'Radio', 'Music', 'News', 'Jazz', 'Talk').spans).toEqual(
      ['2', '2', '2', '3', '3'].map((span) => `span ${span}`),
    );
    // a column too narrow for a word beside its glyph: one a row, the words alone
    expect(laid(120, 'Browse media', 'Radio')).toMatchObject({ spans: ['1', '1'], glyphs: 0 });
    expect(laid(120, 'Radio', 'Jazz')).toMatchObject({
      tracks: 'repeat(1, minmax(0, 1fr))',
      glyphs: 2,
    });
    // none, no row
    const box = document.createElement('div');
    render(buttonsRow(ruler, 328, []), box);
    expect(box.querySelector('.dt-buttons')).toBeNull();
  });

  it('stands under the controls of a sheet of every kind, over its day, each button where its action can run; none where none is listed', async () => {
    const scenes = {
      name: 'Scenes',
      icon: 'mdi:palette',
      tap_action: { action: 'navigate', navigation_path: '/scenes' },
    };
    const lamp = await sheetWith('fluvy-details-light', FLOOR, {
      buttons: [
        scenes,
        // nothing to run: a service it does not name, a page it does not name
        { name: 'Nothing', tap_action: { action: 'perform-action' } },
        { name: 'Nowhere', tap_action: { action: 'navigate' } },
      ],
    });
    expect(keysOf(lamp)).toEqual([['Scenes', true, false]]);
    const row = one(lamp, '.dt-buttons');
    expect([
      row.previousElementSibling?.classList.contains('dt-body'),
      row.nextElementSibling?.classList.contains('dt-day'),
    ]).toEqual([true, true]);
    for (const [tag, state] of [
      ['fluvy-details-climate', THERMOSTAT],
      ['fluvy-details-cover', BLIND],
      ['fluvy-details-fan', CEILING_FAN],
    ] as const)
      expect(keysOf(await sheetWith(tag, state, { buttons: [scenes] }))).toEqual([
        ['Scenes', true, false],
      ]);
    // on a ruler, the same row
    expect(
      keysOf(
        await sheetWith('fluvy-details-light', FLOOR, { show_dial: false, buttons: [scenes] }),
      ),
    ).toEqual([['Scenes', true, false]]);
    expect(
      root(await docked('fluvy-details-light', FLOOR)).querySelector('.dt-buttons'),
    ).toBeNull();
  });

  it('offers a player’s media browser first where the action asks and the player browses; still while it is out of reach, the person’s alive', async () => {
    expect(
      keysOf(
        await sheetWith('fluvy-details-media', BROWSING, { browse: true, buttons: [SPOTIFY] }),
      ),
    ).toEqual([
      ['Browse media', true, false],
      ['Browse Spotify', true, false],
    ]);
    // a player that cannot browse, and one whose action does not ask: none
    expect(keysOf(await sheetWith('fluvy-details-media', SPEAKER, { browse: true }))).toEqual([]);
    expect(
      keysOf(await sheetWith('fluvy-details-media', BROWSING, { buttons: [SPOTIFY] })),
    ).toEqual([['Browse Spotify', true, false]]);
    const gone = entity('media_player.kitchen', 'unavailable', {
      friendly_name: 'Kitchen speaker',
      supported_features: 131072,
    });
    expect(
      keysOf(await sheetWith('fluvy-details-media', gone, { browse: true, buttons: [SPOTIFY] })),
    ).toEqual([
      ['Browse media', true, true],
      ['Browse Spotify', true, false],
    ]);
  });

  it('runs a button’s action once as a card’s tap does: a call, the sheet staying; a page to go to, the sheet closed first', async () => {
    const { sheet, hass } = await opened(BROWSING, { browse: true, buttons: [SPOTIFY, RADIO] });
    button(sheet, 'Radio').click();
    expect(calls(hass)).toEqual([
      ['media_player.select_source', { source: 'Radio' }, 'media_player.kitchen'],
    ]);
    expect(shown()).toEqual([sheet]);
    const went: Array<[string, boolean]> = [];
    const pushed = vi
      .spyOn(history, 'pushState')
      .mockImplementation(
        (_state, _unused, path) => void went.push([String(path), shown().length === 0]),
      );
    button(sheet, 'Browse Spotify').click();
    pushed.mockRestore();
    expect(went).toEqual([['/media-browser/media_player.kitchen/spotify', true]]);
    // Browse: Home Assistant's media browser for the player
    const again = await opened(BROWSING, { browse: true });
    const pushedAgain = vi.spyOn(history, 'pushState').mockImplementation(() => undefined);
    button(again.sheet, 'Browse media').click();
    const path = pushedAgain.mock.calls[0]?.[2];
    pushedAgain.mockRestore();
    expect([path, shown().length]).toEqual(['/media-browser/media_player.kitchen', 0]);
  });

  it('asks first through the card that opened it where the action asks, the sheet staying, and calls nothing itself', async () => {
    const { from, sheet, hass } = await opened(BROWSING, {
      buttons: [{ ...RADIO, tap_action: { ...RADIO.tap_action, confirmation: true } }],
    });
    const heard: unknown[] = [];
    from.addEventListener('hass-action', (event) => heard.push((event as CustomEvent).detail));
    button(sheet, 'Radio').click();
    expect(heard).toEqual([
      {
        config: {
          entity: 'media_player.kitchen',
          tap_action: { ...RADIO.tap_action, confirmation: true },
        },
        action: 'tap',
      },
    ]);
    expect(calls(hass)).toEqual([]);
    expect(shown()).toEqual([sheet]);
  });

  it('opens an entity’s own sheet in this one’s place, its circle the way back to this one with its buttons; Home Assistant’s dialog for one with none, the sheet stepping aside', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    const hass = house(FLOOR, CEILING);
    const { from, sheet } = await opened(
      FLOOR,
      {
        buttons: [
          { name: 'Ceiling', tap_action: { action: 'more-info', entity: 'light.ceiling' } },
          { name: 'Outside', tap_action: { action: 'more-info', entity: 'sensor.outside' } },
        ],
      },
      hass,
    );
    button(sheet, 'Ceiling').click();
    const ceiling = await vi.waitFor(() => {
      const [now] = shown();
      expect(now?.config?.entity).toBe('light.ceiling');
      return now!;
    });
    await ceiling.updateComplete;
    expect(shown()).toHaveLength(1);
    expect(root(ceiling).querySelector('.dt-buttons')).toBeNull();
    one<HTMLButtonElement>(ceiling, '.dt-back').click();
    const [floor] = shown();
    await floor!.updateComplete;
    expect(text(floor!, '#dt-title')).toBe('Floor lamp');
    const asked: string[] = [];
    from.addEventListener('hass-more-info', (event) =>
      asked.push((event as CustomEvent<{ entityId: string }>).detail.entityId),
    );
    button(floor!, 'Outside').click();
    expect(asked).toEqual(['sensor.outside']);
    expect(shown()).toEqual([]);
  });

  it('comes with the action that opens the sheet, and with a card of one’s own’s `openDetails`', async () => {
    setDetailsSheets(detailsSheets(() => 'fluvy'));
    const card = document.createElement('div');
    document.body.append(card);
    await runAction(
      card,
      house(BROWSING),
      { action: 'more-info', browse: true, buttons: [SPOTIFY] },
      'media_player.kitchen',
    );
    const sheet = await vi.waitFor(() => {
      expect(shown()).toHaveLength(1);
      return shown()[0]!;
    });
    expect([sheet.config?.browse, sheet.config?.buttons]).toEqual([true, [SPOTIFY]]);
    // asked for nothing, the sheet's config is what it was
    await runAction(card, house(BROWSING), { action: 'more-info' }, 'media_player.kitchen');
    await vi.waitFor(() => expect(shown()[0]).not.toBe(sheet));
    expect(Object.keys(shown()[0]!.config ?? {})).toEqual(['type', 'entity']);
    const app = Object.assign(document.createElement('home-assistant'), { hass: house(FLOOR) });
    document.body.append(app);
    openEntityDetails('light.floor', { buttons: [RADIO], browse: 'yes' });
    await vi.waitFor(() => expect(shown()[0]?.config?.entity).toBe('light.floor'));
    expect([shown()[0]!.config?.buttons, shown()[0]!.config?.browse]).toEqual([[RADIO], undefined]);
  });
});
