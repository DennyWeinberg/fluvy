// @vitest-environment happy-dom
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  areaContents,
  areaEntities,
  LANGUAGE_CODES,
  plural,
  preloadLanguages,
  type HomeAssistant,
} from '@fluvy/core';
import { loadDoing } from '../climate-family.js';
import { cardsDefined } from '../index.js';
import {
  cardForm,
  drawEditor,
  type FormStub,
  listTitles,
  shownFields,
  shownNames,
} from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import { ROW } from '../shared/heights.js';
import {
  FluvyRoomCard,
  loadQuickActions,
  roomHeight,
  type RoomCardConfig,
  type RoomHolds,
  type RoomReadout,
} from './room-card.js';
import * as roomEditor from './room-editor.js';
import { heldRows } from './rows.js';

// every card defined and what the index fetched as it started landed before this file's page goes
afterAll(() => cardsDefined());

/*
 * #39: a room finds what is in it. The reporter's four areas, each one temperature and one humidity sensor and nothing
 * else: two plain, one whose sensors are diagnostic and named by the area, one whose sensors are hidden; and the
 * shapes around them — a thermostat alone, a dead sensor first, entries the registry has and the house has no state
 * for, a sensor whose state comes after the first draw.
 */

type Seed = readonly [id: string, state: string, attributes?: Record<string, unknown>];
const STAMP = '2026-10-17T19:00:00+00:00';
const states = (seeds: readonly Seed[]) =>
  Object.fromEntries(
    seeds.map(([entity_id, state, attributes]) => [
      entity_id,
      { entity_id, state, attributes: attributes ?? {}, last_changed: STAMP, last_updated: STAMP },
    ]),
  );
const temperature = (id: string, value: string): Seed => [
  id,
  value,
  { device_class: 'temperature', unit_of_measurement: '°C' },
];
const humidity = (id: string, value: string): Seed => [
  id,
  value,
  { device_class: 'humidity', unit_of_measurement: '%' },
];

const SEEDS: readonly Seed[] = [
  temperature('sensor.garten_t', '16.4'),
  humidity('sensor.garten_h', '92'),
  temperature('sensor.kuche_t', '21.4'),
  humidity('sensor.kuche_h', '48'),
  temperature('sensor.wohnzimmer_t', '20.5'),
  humidity('sensor.wohnzimmer_h', '45'),
  ['climate.buero', 'heat', { current_temperature: 20.5, current_humidity: 44, temperature: 21 }],
  temperature('sensor.flur_a', 'unavailable'),
  temperature('sensor.flur_b', '19.8'),
  ['light.keller', 'off', {}],
];

/** Registry entries: the area each is in, and how dashboards treat it. */
const ENTRIES: Record<string, Record<string, unknown>> = {
  'sensor.garten_t': { area_id: 'garten' },
  'sensor.garten_h': { area_id: 'garten' },
  'sensor.kuche_t': { area_id: 'kuche', entity_category: 'diagnostic' },
  'sensor.kuche_h': { area_id: 'kuche', entity_category: 'diagnostic' },
  'sensor.wohnzimmer_t': { area_id: 'wohnzimmer', hidden: true },
  'sensor.wohnzimmer_h': { area_id: 'wohnzimmer', hidden: true },
  'climate.buero': { area_id: 'buero' },
  'sensor.flur_a': { area_id: 'flur' },
  'sensor.flur_b': { area_id: 'flur' },
  // entries the house has no state for: neither shown nor counted
  'sensor.speicher_t': { area_id: 'speicher' },
  'sensor.speicher_h': { area_id: 'speicher', hidden: true },
  // a sensor that comes late
  'sensor.spaet_t': { area_id: 'spaet' },
  'light.keller': { area_id: 'keller' },
};

const area = (area_id: string, name: string, more: Record<string, unknown> = {}) => ({
  area_id,
  name,
  picture: null,
  icon: null,
  ...more,
});

const registries = {
  entities: Object.fromEntries(
    Object.entries(ENTRIES).map(([entity_id, entry]) => [entity_id, { entity_id, ...entry }]),
  ),
  devices: {},
  areas: {
    garten: area('garten', 'Garten'),
    kuche: area('kuche', 'Küche', {
      temperature_entity_id: 'sensor.kuche_t',
      humidity_entity_id: 'sensor.kuche_h',
    }),
    wohnzimmer: area('wohnzimmer', 'Wohnzimmer'),
    buero: area('buero', 'Büro'),
    flur: area('flur', 'Flur'),
    speicher: area('speicher', 'Speicher'),
    spaet: area('spaet', 'Später'),
    leer: area('leer', 'Leer'),
    keller: area('keller', 'Keller'),
  },
};

const house = (seeds: readonly Seed[] = SEEDS, admin = true): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    states: states(seeds),
    ...registries,
    user: { id: 'u1', name: 'Marta', is_admin: admin },
    config: { unit_system: { temperature: '°C', length: 'km' } },
    themes: { darkMode: false, themes: {} },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => path,
  }) as unknown as HomeAssistant;

type RoomElement = HTMLElement & {
  setConfig(config: RoomCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

/** The reporter's card: the photo variant, tiles under it, no count. */
const REPORTER = { variant: 'photo', controls: 'tiles', show_count: false } as const;

async function room(
  config: Partial<RoomCardConfig> & { area: string },
  hass: HomeAssistant = house(),
): Promise<RoomElement> {
  const card = document.createElement('fluvy-room-card') as RoomElement;
  card.setConfig({ type: 'custom:fluvy-room-card', ...config });
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

/** What the house says of a room, as `house-heights.ts` says it: what it holds, and the rows it draws of it (#319). */
function holding(
  hass: HomeAssistant,
  config: RoomCardConfig,
  more: Omit<RoomHolds, 'found' | 'rows'>,
): RoomHolds {
  const found = areaContents(hass, config.area, config);
  return { found, rows: heldRows(hass, config, found.devices).length, ...more };
}

const root = (card: RoomElement): ShadowRoot => card.shadowRoot!;
const readouts = (card: RoomElement): string[] =>
  [...root(card).querySelectorAll('.am-area__stats .fv-readout__value')].map((el) =>
    (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );
const hint = (card: RoomElement): string | undefined =>
  root(card).querySelector('.fv-empty-state__hint')?.textContent?.trim();

describe('a room finds what is in it (#39)', () => {
  afterEach(() => document.body.replaceChildren());

  it('reads a plain room: its photo and its two readings', async () => {
    const card = await room({ area: 'garten', ...REPORTER });
    expect(root(card).querySelector('.rm-hero')).not.toBeNull();
    expect(readouts(card)).toEqual(['16.4°C', '92%']);
    expect(root(card).querySelector('.fv-empty-state')).toBeNull();
  });

  it('reads the sensors the area names, even diagnostic ones', async () => {
    const card = await room({ area: 'kuche', ...REPORTER });
    expect(readouts(card)).toEqual(['21.4°C', '48%']);
  });

  it('keeps a room whose sensors are hidden as a room: its photo, then why it is empty', async () => {
    const card = await room({ area: 'wohnzimmer', ...REPORTER });
    expect(root(card).querySelector('.rm-hero')).not.toBeNull();
    expect(root(card).querySelector('.fv-empty-state__text')?.textContent?.trim()).toBe(
      'Nothing in this room yet',
    );
    expect(hint(card)).toBe(
      '2 hidden or diagnostic entities · choose its sensors in the area’s settings',
    );
  });

  it('tells only an administrator why', async () => {
    const card = await room({ area: 'wohnzimmer', ...REPORTER }, house(SEEDS, false));
    expect(root(card).querySelector('.fv-empty-state')).not.toBeNull();
    expect(hint(card)).toBeUndefined();
  });

  it('never counts what the registry has and the house has no state for', async () => {
    const card = await room({ area: 'speicher', ...REPORTER });
    expect(root(card).querySelector('.fv-empty-state')).not.toBeNull();
    expect(hint(card)).toBeUndefined();
    const bare = await room({ area: 'leer' });
    expect(hint(bare)).toBeUndefined();
  });

  it('draws the readings its config names, in a room that shows nothing', async () => {
    const card = await room({
      area: 'wohnzimmer',
      ...REPORTER,
      temperature_entity: 'sensor.garten_t',
    });
    expect(readouts(card)).toEqual(['16.4°C']);
    expect(root(card).querySelector('.fv-empty-state')).toBeNull();
  });

  it('draws the tiles asked for in an empty room, only where its controls are tiles', async () => {
    const tiles = [{ entity: 'light.keller' }];
    const asked = await room({ area: 'leer', controls: 'tiles', tiles });
    expect(root(asked).querySelectorAll('.rm-controls .fv-tile').length).toBe(1);
    expect(root(asked).querySelector('.fv-empty-state')).toBeNull();
    const rows = await room({ area: 'leer', tiles });
    expect(root(rows).querySelector('.rm-controls')).toBeNull();
    expect(root(rows).querySelector('.fv-empty-state')).not.toBeNull();
  });

  it('declares the tiles it draws: an empty list of them is its controls, as no list is', async () => {
    const hass = house();
    const holds = (area: string) =>
      holding(hass, { type: 'x', area }, { picture: false, admin: true });
    for (const area of ['keller', 'leer'])
      for (const variant of ['photo', 'tile'] as const) {
        const config = { type: 'x', area, variant, controls: 'tiles' } as const;
        const says = `${area} ${variant}`;
        expect(roomHeight({ ...config, tiles: [] }, holds(area)), says).toBe(
          roomHeight(config, holds(area)),
        );
        expect(roomHeight({ ...config, tiles: [] }), says).toBe(roomHeight(config));
      }
    // the cellar's one light, a tile under its head (20 + 44 + 16 + 84 + 20); the empty room's panel
    expect(
      roomHeight(
        { type: 'x', area: 'keller', variant: 'tile', controls: 'tiles', tiles: [] },
        holds('keller'),
      ),
    ).toBe(184);
    const cellar = await room({ area: 'keller', variant: 'tile', controls: 'tiles', tiles: [] });
    expect(root(cellar).querySelectorAll('.rm-controls .fv-tile').length).toBe(1);
    const empty = await room({ area: 'leer', variant: 'tile', controls: 'tiles', tiles: [] });
    expect(root(empty).querySelector('.fv-empty-state')).not.toBeNull();
  });

  it('reads a thermostat-only room from the thermostat', async () => {
    const card = await room({ area: 'buero', ...REPORTER });
    expect(readouts(card)).toEqual(['20.5°C', '44%']);
    const tile = await room({ area: 'buero', variant: 'tile', show_count: false });
    expect(root(tile).querySelector('.fv-card__sub')?.textContent?.trim()).toBe('20.5°');
  });

  it('counts what is on as its rows do: a heating thermostat is on in the readout, the line and the rows alike', async () => {
    // the readout once counted the lights, switches, covers and fans that were on over everything it showed ("Devices
    // on 0 of 1") above the rows' "All devices · 1 of 1 on"
    const card = await room({ area: 'buero', variant: 'photo' });
    expect(readouts(card)).toEqual(['20.5°C', '44%', '1of 1']);
    const all = [...root(card).querySelectorAll('.am-rows .fv-row')].at(-1)!;
    expect(all.querySelector('.fv-row__sub')?.textContent?.trim()).toBe('1 of 1 on');
    const tile = await room({ area: 'buero', variant: 'tile' });
    expect(root(tile).querySelector('.fv-card__sub')?.textContent?.trim()).toBe(
      '1 of 1 on · 20.5°',
    );
    // nothing on is nothing on, in both
    const off = await room({ area: 'keller', variant: 'photo' });
    expect(readouts(off)).toEqual(['0of 1']);
    expect(
      [...root(off).querySelectorAll('.am-rows .fv-row__sub')].map((el) => el.textContent?.trim()),
    ).toEqual(['1 device', '1 device']);
  });

  it('reads the sensor that works when the first one is dead', async () => {
    const card = await room({ area: 'flur', ...REPORTER });
    expect(readouts(card)).toEqual(['19.8°C']);
  });

  it('carries the climate in the line of a row and a tile', async () => {
    const row = await room({ area: 'kuche', variant: 'row' });
    expect(root(row).querySelector('.fv-tile__state')?.textContent?.trim()).toBe('21.4°');
    const tile = await room({ area: 'kuche', variant: 'tile' });
    expect(root(tile).querySelector('.fv-card__sub')?.textContent?.trim()).toBe('21.4°');
    expect(root(tile).querySelector('.fv-empty-state')).toBeNull();
  });

  it('hides its arrows where asked, a tap still opening the room (#151)', async () => {
    const went: string[] = [];
    const listen = (): void => void went.push(window.location.pathname);
    window.addEventListener('location-changed', listen);
    try {
      const path = '/fluvy-home/room-leer';
      const shown = await room({ area: 'leer', variant: 'tile', path });
      expect(root(shown).querySelector('.fv-head__open')).not.toBeNull();
      const hidden = await room({ area: 'leer', variant: 'tile', path, show_arrow: false });
      expect(root(hidden).querySelector('.fv-head__open')).toBeNull();
      root(hidden).querySelector<HTMLElement>('.fv-card__tap')!.click();
      expect(went.at(-1)).toBe(path);
    } finally {
      window.removeEventListener('location-changed', listen);
    }
  });

  it('keeps an empty card’s way in: its tap, its hold and its chevron', async () => {
    const went: string[] = [];
    const listen = (): void => void went.push(window.location.pathname);
    window.addEventListener('location-changed', listen);
    try {
      const actions = {
        path: '/fluvy-home/room-leer',
        hold_action: { action: 'navigate', navigation_path: '/hold' },
      } as const;
      const tile = await room({ area: 'leer', variant: 'tile', ...actions });
      const head = root(tile).querySelector('.fv-card__head')!;
      expect(head.classList.contains('fv-card__head--hold')).toBe(true);
      expect(root(tile).querySelector('.fv-head__open')).not.toBeNull();
      root(tile).querySelector<HTMLElement>('.fv-card__tap')!.click();
      expect(went.at(-1)).toBe('/fluvy-home/room-leer');
      const photo = await room({ area: 'leer', variant: 'photo', ...actions });
      const cover = root(photo).querySelector<HTMLElement & { fvHold?: () => void }>(
        '.rm-hero .fv-tile__tap',
      )!;
      expect(cover.fvHold).toBeTypeOf('function');
      expect(root(photo).querySelector('.rm-hero + .fv-empty-state')).not.toBeNull();
    } finally {
      window.removeEventListener('location-changed', listen);
    }
  });

  it('fills the room when a sensor comes late, with the same registries', async () => {
    const early = house();
    const card = await room({ area: 'spaet', ...REPORTER }, early);
    expect(root(card).querySelector('.fv-empty-state')).not.toBeNull();
    card.hass = house([...SEEDS, temperature('sensor.spaet_t', '18.2')]);
    await card.updateComplete;
    expect(readouts(card)).toEqual(['18.2°C']);
  });

  it('is never starved by an earlier reader that saw fewer states (the automatic dashboard while Home Assistant starts)', async () => {
    const partial = house(SEEDS.filter(([id]) => !id.startsWith('sensor.garten')));
    expect(areaEntities(partial, 'garten')).toEqual([]);
    const card = await room({ area: 'garten', ...REPORTER });
    expect(readouts(card)).toEqual(['16.4°C', '92%']);
  });

  it('shows in the editor the variant it draws and the readings it found', () => {
    const defaults = roomEditor.defaults(
      { type: 'custom:fluvy-room-card', area: 'kuche' },
      house(),
    );
    expect(defaults).toMatchObject({
      variant: 'tile',
      temperature_entity: 'sensor.kuche_t',
      humidity_entity: 'sensor.kuche_h',
    });
    const pictured = roomEditor.defaults(
      { type: 'custom:fluvy-room-card', area: 'garten', picture: '/local/garten.jpg' },
      house(),
    );
    expect(pictured['variant']).toBe('photo');
  });

  it('is offered with a room that holds something', () => {
    expect(FluvyRoomCard.getStubConfig(house(), []).area).toBe('buero');
  });
});

describe('a room counts its devices, never an appliance’s controls (#95)', () => {
  afterEach(() => document.body.replaceChildren());

  /**
   * The reporter's kitchen: two lights, and a dishwasher of an integration the appliance card does not read
   * (an ESPHome build), whose options are switches beside its programme, its delay and its start.
   */
  const KITCHEN: readonly Seed[] = [
    ['light.kitchen_ceiling', 'on'],
    ['light.kitchen_counter', 'off'],
    ['switch.dishwasher_power', 'on'],
    ['switch.dishwasher_extra_dry', 'on'],
    ['switch.dishwasher_sanitize', 'off'],
    ['select.dishwasher_course', 'eco', { options: ['eco', 'auto'] }],
    ['number.dishwasher_delay_start', '0', { min: 0, max: 24 }],
    ['button.dishwasher_start', 'unknown'],
    ['sensor.dishwasher_remaining', '42', { unit_of_measurement: 'min' }],
    ['binary_sensor.dishwasher_door', 'on', { device_class: 'door' }],
  ];
  const kitchen = (ceiling = 'on'): HomeAssistant => {
    const seeds = KITCHEN.map((seed): Seed =>
      seed[0] === 'light.kitchen_ceiling' ? [seed[0], ceiling] : seed,
    );
    const hass = house([...SEEDS, ...seeds]);
    const entries = KITCHEN.map(([entity_id]) => [
      entity_id,
      entity_id.includes('dishwasher')
        ? { entity_id, device_id: 'dishwasher', platform: 'esphome' }
        : { entity_id, area_id: 'kitchen' },
    ]);
    return {
      ...hass,
      entities: { ...hass.entities, ...Object.fromEntries(entries) },
      devices: {
        dishwasher: {
          id: 'dishwasher',
          area_id: 'kitchen',
          name: 'Dishwasher',
          name_by_user: null,
        },
      },
      areas: { ...hass.areas, kitchen: area('kitchen', 'Kitchen') },
    } as HomeAssistant;
  };

  it('counts its lights: the readout, the line and the rows say "1 of 2 on" where they said "5 of 10"', async () => {
    const card = await room({ area: 'kitchen', variant: 'photo' }, kitchen());
    expect(readouts(card)).toEqual(['1of 2']);
    const all = [...root(card).querySelectorAll('.am-rows .fv-row')].at(-1)!;
    expect(all.querySelector('.fv-row__sub')?.textContent?.trim()).toBe('1 of 2 on');
    const row = await room({ area: 'kitchen', variant: 'row' }, kitchen());
    expect(root(row).querySelector('.fv-tile__state')?.textContent?.trim()).toBe('1 of 2 on');
    // its tiles are its lights, never a dishwasher's option
    const tiles = await room({ area: 'kitchen', variant: 'tile', controls: 'tiles' }, kitchen());
    expect(root(tiles).querySelectorAll('.rm-controls .fv-tile')).toHaveLength(2);
  });

  it('is off while its lights are, whatever the dishwasher’s options and door say', async () => {
    const row = await room({ area: 'kitchen', variant: 'row' }, kitchen('off'));
    expect(root(row).querySelector('.rm-tile')?.classList.contains('is-on')).toBe(false);
    expect(root(row).querySelector('.fv-tile__state')?.textContent?.trim()).toBe('2 devices');
  });
});

describe('a room of sensors alone', () => {
  afterEach(() => document.body.replaceChildren());

  it('shows its readings and no row of the devices it has none of, and declares as much', async () => {
    for (const variant of ['photo', 'tile'] as const) {
      const card = await room({ area: 'garten', variant });
      expect(root(card).querySelector('.am-rows'), variant).toBeNull();
      expect(root(card).querySelector('.fv-empty-state'), variant).toBeNull();
    }
    const hass = house();
    // the house's height: the photo's hero and its readouts, the tile's head, and nothing under them
    for (const [variant, height] of [
      ['photo', 160 + 64 + 20],
      ['tile', 20 + 44 + 20],
    ] as const) {
      const config = { type: 'x', area: 'garten', variant } as const;
      expect(roomHeight(config, holding(hass, config, { picture: false, admin: true }))).toBe(
        height,
      );
    }
  });
});

/** A room drawn at `width` on a stub ruler: what happy-dom cannot lay out. */
async function roomAt(
  config: Partial<RoomCardConfig> & { area: string },
  width: number,
  ruler: { width: (cls: string, text: string) => number },
  hass: HomeAssistant = house(),
): Promise<RoomElement> {
  const card = document.createElement('fluvy-room-card') as RoomElement;
  Object.assign((card as unknown as { headFit: object }).headFit, {
    ruler: {
      ...ruler,
      pill: (_cls: string, text: string, pad: number) => text.length * 8 + pad,
      clear() {},
    },
  });
  card.setConfig({ type: 'custom:fluvy-room-card', ...config });
  card.hass = hass;
  (card as unknown as { width: number }).width = width;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

describe('a room in a narrow column', () => {
  afterEach(() => document.body.replaceChildren());

  it('gives its tile head’s circle to a name that would be cut beside it, as every head does', async () => {
    // 8 px a glyph: "Wohnzimmer" (80) beside the circle and the chevron at 211 has 171 − 56 − 48 = 67; without the
    // circle, 123
    const ruler = { width: (_cls: string, text: string) => text.length * 8 };
    const narrow = await roomAt({ area: 'wohnzimmer', variant: 'tile' }, 211, ruler);
    const head = root(narrow).querySelector('.fv-card__head')!;
    expect(head.querySelector('.fv-ico')).toBeNull();
    expect(head.querySelector('.fv-card__title')?.textContent?.trim()).toBe('Wohnzimmer');
    expect(head.querySelector('.fv-card__tap')?.hasAttribute('title')).toBe(false);
    // a name that holds beside it keeps the circle, and so does every name in a wide column
    const short = await roomAt({ area: 'flur', variant: 'tile' }, 211, ruler);
    expect(root(short).querySelector('.fv-card__head .fv-ico')).not.toBeNull();
    const wide = await roomAt({ area: 'wohnzimmer', variant: 'tile' }, 360, ruler);
    expect(root(wide).querySelector('.fv-card__head .fv-ico')).not.toBeNull();
    // never asked for, never drawn
    const none = await roomAt({ area: 'flur', variant: 'tile', show_icon: 'never' }, 360, ruler);
    expect(root(none).querySelector('.fv-card__head .fv-ico')).toBeNull();
  });

  it('keeps an administrator’s hint to three lines at 211 in every language: the why, the way out left out where the whole runs past them', async () => {
    await preloadLanguages();
    // the ruler as a browser's: a class's measure caps its probe, as the hint's 380 does — the room measures the hint's
    // whole line (7 px a glyph, 14 a kana or kanji), so a long one is never taken for three lines it would run past
    const glyphs = (text: string): number =>
      [...text].reduce((sum, ch) => sum + (/[\u3000-\u9fff]/u.test(ch) ? 14 : 7), 0);
    const ruler = {
      width: (cls: string, text: string) =>
        (cls === 'fv-empty-state__hint' ? Math.min(glyphs(text), 380) : glyphs(text)) + 1,
    };
    for (const language of LANGUAGE_CODES) {
      const hass = { ...house(), language, locale: { language, number_format: 'language' } };
      const full = plural(hass as HomeAssistant, 'room.kept_out', 2);
      const why = full.split(' · ')[0]!;
      const narrow = await roomAt(
        { area: 'wohnzimmer', ...REPORTER },
        211,
        ruler,
        hass as HomeAssistant,
      );
      // three lines of 211's 139 less what wrapping by words loses: 389 — Chinese says the whole in that
      expect(hint(narrow), language).toBe(glyphs(full) + 1 <= 389 ? full : why);
      expect(glyphs(why) + 1, language).toBeLessThanOrEqual(389);
      const wide = await roomAt(
        { area: 'wohnzimmer', ...REPORTER },
        360,
        ruler,
        hass as HomeAssistant,
      );
      expect(hint(wide), language).toBe(full);
      document.body.replaceChildren();
    }
  });
});

describe('the room card’s editor offers what acts in the room’s style (#58)', () => {
  const editor = async (config: Record<string, unknown>) => {
    const element = await FluvyRoomCard.getConfigElement();
    (element as HTMLElement & { hass: HomeAssistant }).hass = house();
    return drawEditor(element, { type: 'custom:fluvy-room-card', area: 'garten', ...config });
  };
  const shown = async (config: Record<string, unknown>): Promise<string[]> =>
    shownNames(cardForm(await editor(config)).schema);
  afterEach(() => document.body.replaceChildren());

  it('a row draws neither controls, tiles, a picture nor the lights’ colours: none of them is offered', async () => {
    const photo = await shown({ variant: 'photo', controls: 'tiles' });
    for (const name of ['controls', 'picture', 'tint', 'light_colors'])
      expect(photo).toContain(name);
    const row = await shown({ variant: 'row', controls: 'tiles', light_colors: true });
    for (const name of ['controls', 'picture', 'tint', 'light_colors', 'light_whites'])
      expect(row).not.toContain(name);
    // what a row does draw stays: its line, its way in
    for (const name of ['show_climate', 'show_count', 'path']) expect(row).toContain(name);
    // its quick actions it draws in every variant, unless it hides them
    expect(listTitles(await editor({ variant: 'row', controls: 'tiles' }))).toEqual([
      'Quick actions',
    ]);
    expect(listTitles(await editor({ variant: 'row', show_quick_actions: false }))).toEqual([]);
  });

  it('the tiles and their colour at rest with tiles alone; the lights’ colours wherever lights are drawn', async () => {
    const rows = await editor({ variant: 'tile' });
    expect(shownNames(cardForm(rows).schema)).not.toContain('tint');
    expect(shownNames(cardForm(rows).schema)).toContain('light_colors');
    // its rows, in the order it lists them (#319), where it draws them
    expect(listTitles(rows)).toEqual(['Quick actions', 'Rows']);
    const tiles = await editor({ variant: 'tile', controls: 'tiles' });
    expect(shownNames(cardForm(tiles).schema)).toContain('tint');
    expect(listTitles(tiles)).toEqual(['Tiles', 'Quick actions']);
    expect(await shown({ variant: 'tile', controls: 'none' })).not.toContain('light_colors');
  });

  it('its lights wherever its rows or its quick actions count them (#170)', async () => {
    expect(await shown({ variant: 'tile' })).toContain('lights');
    expect(await shown({ variant: 'row' })).toContain('lights');
    expect(await shown({ variant: 'tile', controls: 'tiles' })).toContain('lights');
    expect(
      await shown({ variant: 'tile', controls: 'tiles', show_quick_actions: false }),
    ).not.toContain('lights');
    expect(await shown({ variant: 'row', show_quick_actions: false })).not.toContain('lights');
    expect(await shown({ controls: 'rows', show_quick_actions: false })).toContain('lights');
  });

  it('a picture for the photo alone: its default where the room has one or the card names one', async () => {
    expect(await shown({ variant: 'tile', controls: 'tiles' })).not.toContain('picture');
    expect(await shown({ variant: 'tile', picture: '/local/garden.jpg' })).not.toContain('picture');
    expect(await shown({ variant: 'photo' })).toContain('picture');
    // no variant: the photo where the card names a picture, the tile where nothing does
    expect(await shown({ picture: '/local/garden.jpg' })).toContain('picture');
    expect(await shown({})).not.toContain('picture');
  });

  it('a name in two lines where a compact tile is drawn: its tiles, or the row (#100)', async () => {
    expect(await shown({ variant: 'tile', controls: 'tiles' })).toContain('name_lines');
    expect(await shown({ variant: 'row' })).toContain('name_lines');
    expect(await shown({ variant: 'tile' })).not.toContain('name_lines');
    expect(await shown({ variant: 'photo', controls: 'none' })).not.toContain('name_lines');
    // each tile, and the row, a line taller, from the config alone
    const tiles: RoomCardConfig = {
      type: 'custom:fluvy-room-card',
      area: 'garten',
      variant: 'tile',
      controls: 'tiles',
    };
    expect(
      FluvyRoomCard.layoutHeight({ ...tiles, name_lines: 2 }) - FluvyRoomCard.layoutHeight(tiles),
    ).toBe(2 * 12);
    expect(FluvyRoomCard.layoutHeight({ ...tiles, variant: 'row', name_lines: '2' })).toBe(88);
  });

  it('never the size it never read (its YAML key stays, ignored), nor readouts where it draws none (#292)', async () => {
    const names = await shown({ variant: 'tile', size: 'mini', readouts: ['sensor.garten_t'] });
    expect(names).not.toContain('size');
    expect(names).not.toContain('readouts');
    expect(roomEditor.keys).not.toContain('size');
    // its readouts are the photo's and the strip's (#292): a tile draws none, and its list is not offered there
    expect(roomEditor.keys).toContain('readouts');
    expect(
      listTitles(await editor({ variant: 'tile', readouts: ['sensor.garten_t'] })),
    ).not.toContain('Readouts');
  });

  it('the quick actions’ states while it draws them, their place once one is asked for, and each round’s own (#205)', async () => {
    expect(await shown({ variant: 'row' })).toContain('show_quick_states');
    expect(await shown({ variant: 'row', show_quick_actions: false })).not.toContain(
      'show_quick_states',
    );
    // their place where a state is asked for: by the card, or by a round of its own
    expect(await shown({ variant: 'row' })).not.toContain('quick_state_position');
    expect(await shown({ variant: 'row', show_quick_states: true })).toContain(
      'quick_state_position',
    );
    expect(
      await shown({
        variant: 'photo',
        quick_actions: ['lights', { entity: 'sensor.garten_t', show_state: true }],
      }),
    ).toContain('quick_state_position');
    // what the editor shows where the config says nothing is what the card does: none, under their glyphs
    expect(
      roomEditor.defaults({ type: 'custom:fluvy-room-card', area: 'garten' }, house()),
    ).toMatchObject({ show_quick_states: false, quick_state_position: 'under' });
    // a round's own: empty (the card's), on or off, written as the toggle it says beside what it acts on
    const list = roomEditor.lists.find(({ key }) => key === 'quick_actions')!;
    expect(list.keys).toContain('show_state');
    for (const group of ['lights', 'entity'])
      expect(shownNames(list.schemaOf!({ group })), group).toContain('show_state');
    expect(list.write!({ group: 'lights', show_state: true })).toEqual({
      group: 'lights',
      show_state: true,
    });
    expect(list.write!({ group: 'entity', entity: 'sensor.garten_t', show_state: false })).toEqual({
      entity: 'sensor.garten_t',
      show_state: false,
    });
  });
});

describe('a room’s quick actions (#113)', () => {
  beforeAll(() => loadQuickActions());
  afterEach(() => document.body.replaceChildren());

  /** A player's `supported_features`: pause, volume, on, off, stop, play. */
  const PLAYER = 1 | 4 | 128 | 256 | 4096 | 16384;
  /** A lounge: three lights (one dims at 70 %, one only switches, one off), blinds at 40 %, a fan, a speaker, a door. */
  const LOUNGE: readonly Seed[] = [
    ['light.lounge_ceiling', 'on', { brightness: 178, supported_color_modes: ['brightness'] }],
    ['light.lounge_shelf', 'on', { supported_color_modes: ['onoff'] }],
    ['light.lounge_reading', 'off', { supported_color_modes: ['brightness'] }],
    ['cover.lounge_blinds', 'open', { current_position: 40, supported_features: 15 }],
    ['cover.lounge_door', 'closed', { device_class: 'door', supported_features: 3 }],
    ['fan.lounge', 'off', { percentage: 0, supported_features: 1 }],
    ['media_player.lounge', 'playing', { volume_level: 0.3, supported_features: PLAYER }],
    ['switch.kettle', 'off', { device_class: 'outlet', friendly_name: 'Kettle' }],
    ['lock.front', 'locked', { friendly_name: 'Front door' }],
    ['switch.porch', 'unavailable', { friendly_name: 'Porch' }],
  ];
  const sent: { domain: string; service: string; data: Record<string, unknown> }[] = [];
  /** The lounge, with more of its own (`more`: its ids name it). */
  const lounge = (more: readonly Seed[] = []): HomeAssistant => {
    const seeds = [...LOUNGE, ...more];
    const hass = house([...SEEDS, ...seeds]);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        ...Object.fromEntries(
          seeds
            .filter(([id]) => id.includes('lounge'))
            .map(([entity_id]) => [entity_id, { entity_id, area_id: 'lounge' }]),
        ),
      },
      areas: { ...hass.areas, lounge: area('lounge', 'Lounge') },
      callService: (domain: string, service: string, data: Record<string, unknown>) => {
        sent.push({ domain, service, data });
        return Promise.resolve();
      },
    } as unknown as HomeAssistant;
  };
  type Round = HTMLElement & { fvHold?: () => void };
  const rounds = (card: RoomElement): Round[] => [
    ...root(card).querySelectorAll<Round>('.rm-quick .lt-bulb'),
  ];
  const names = (card: RoomElement): string[] =>
    rounds(card).map((round) => round.getAttribute('aria-label') ?? '');
  /** A round's ring as a share of its circle, in %; none while it is off. */
  const ring = (round: Round): number | undefined => {
    const dash = round.querySelector('.lt-ring circle')?.getAttribute('stroke-dasharray');
    if (!dash) return undefined;
    const [lit = 0, whole = 1] = dash.split(' ').map(Number);
    return Math.round((lit / whole) * 100);
  };

  it('hides the arrows of its rows where asked (#151)', async () => {
    const path = '/fluvy-home/room-lounge';
    const shown = await room({ area: 'lounge', path }, lounge());
    expect(root(shown).querySelector('.fv-row__chevron')).not.toBeNull();
    const hidden = await room({ area: 'lounge', path, show_arrow: false }, lounge());
    expect(root(hidden).querySelector('.fv-row__chevron')).toBeNull();
  });

  it('stands for the room’s lights, then its blinds, at the end of its picture, its head and its row', async () => {
    const parts = { photo: '.rm-hero', tile: '.fv-card__head', row: '.rm-tile' } as const;
    for (const [variant, part] of Object.entries(parts)) {
      const card = await room({ area: 'lounge', variant: variant as never }, lounge());
      expect(names(card), variant).toEqual(['Lights', 'Blinds']);
      expect(root(card).querySelectorAll(`${part} .rm-quick`), variant).toHaveLength(1);
    }
    // none where the card hides them; a room of neither has none
    const hidden = await room({ area: 'lounge', show_quick_actions: false }, lounge());
    expect(rounds(hidden)).toHaveLength(0);
    expect(rounds(await room({ area: 'garten' }))).toHaveLength(0);
  });

  it('says how much of the room is lit and how far its blinds are open: off counts as nothing, a door never', async () => {
    const card = await room({ area: 'lounge', variant: 'tile' }, lounge());
    const [lights, blinds] = rounds(card);
    // (70 + 100 + 0) / 3 lit; the blinds at 40, the door not one of them
    expect(ring(lights!)).toBe(57);
    expect(ring(blinds!)).toBe(40);
    expect(lights?.getAttribute('aria-checked')).toBe('true');
    expect(lights?.classList.contains('is-on')).toBe(true);
  });

  it('draws the ones asked for, in their order: a set, an entity of one’s own, one that cannot be read, never a set it has none of', async () => {
    const card = await room(
      {
        area: 'lounge',
        quick_actions: [
          'media',
          { entity: 'switch.kettle', name: 'Tea', color: '#e2725b' },
          'switch.porch',
          { group: 'fans', icon: 'mdi:ceiling-fan' },
          'nonsense',
          { group: 'entity' },
        ],
      },
      lounge(),
    );
    expect(names(card)).toEqual(['Media', 'Tea', 'Porch', 'Fans']);
    const [media, , porch] = rounds(card);
    // the speaker at 30 % while it plays
    expect(ring(media!)).toBe(30);
    expect(porch?.getAttribute('aria-disabled')).toBe('true');
    expect(porch?.classList.contains('fv-ico--off')).toBe(true);
  });

  it('takes a template for a round’s name, icon and colour, rendered with its own entity (#356)', async () => {
    const open: Array<{ template: string; variables: unknown; answer: (e: unknown) => void }> = [];
    const connection = {
      subscribeMessage: (
        answer: (event: unknown) => void,
        message: { template: string; variables: unknown },
      ) => {
        open.push({ ...message, answer });
        return Promise.resolve(() => undefined);
      },
    };
    const name = "{{ 'Music' if is_state(entity, 'playing') else 'Speaker' }}";
    const icon = "{{ 'mdi:music' }}";
    const color = "{{ '#e2725b' }}";
    const card = await room(
      { area: 'lounge', quick_actions: [{ entity: 'media_player.lounge', name, icon, color }] },
      { ...lounge(), connection } as unknown as HomeAssistant,
    );
    await new Promise((resolve) => setTimeout(resolve));
    await card.updateComplete;
    // until Home Assistant answers, the round is its entity's own: its name, its glyph, its kind's colour
    const [round] = rounds(card);
    expect(names(card)).toEqual(['Lounge']);
    expect(round!.querySelector('ha-icon')).toBeNull();
    expect(round!.hasAttribute('data-accent')).toBe(false);
    expect(open.map(({ variables }) => (variables as { entity: string }).entity)).toEqual(
      Array(3).fill('media_player.lounge'),
    );
    const said: Record<string, string> = {
      [name]: 'Music',
      [icon]: 'mdi:music',
      [color]: '#e2725b',
    };
    for (const entry of open) entry.answer({ result: said[entry.template] });
    await card.updateComplete;
    expect(names(card)).toEqual(['Music']);
    expect((rounds(card)[0]!.querySelector('ha-icon') as HTMLElement & { icon: string }).icon).toBe(
      'mdi:music',
    );
    expect(rounds(card)[0]!.getAttribute('data-accent')).toBe('#e2725b');
  });

  it('turns the room’s lights off in one call while one is on, and on again', async () => {
    sent.length = 0;
    const card = await room({ area: 'lounge', variant: 'tile' }, lounge());
    rounds(card)[0]!.click();
    await card.updateComplete;
    expect(sent).toEqual([
      {
        domain: 'light',
        service: 'turn_off',
        data: { entity_id: ['light.lounge_ceiling', 'light.lounge_reading', 'light.lounge_shelf'] },
      },
    ]);
    // the round answers under the finger
    expect(rounds(card)[0]?.getAttribute('aria-checked')).toBe('false');
    rounds(card)[0]!.click();
    expect(sent.at(-1)?.service).toBe('turn_on');
  });

  it('counts a lamp on a plug among its lights where it lists one, and switches it as a switch (#170)', async () => {
    const lamp: Seed = ['switch.lounge_floor_lamp', 'on', { friendly_name: 'Floor lamp' }];
    const lights = ['light.lounge_ceiling', 'light.lounge_reading', 'switch.lounge_floor_lamp'];
    sent.length = 0;
    const card = await room({ area: 'lounge', variant: 'tile', lights }, lounge([lamp]));
    const row = [...root(card).querySelectorAll('.am-rows .fv-row')][0]!;
    expect(row.querySelector('.fv-row__title')?.textContent?.trim()).toBe('Lights');
    expect(row.querySelector('.fv-row__sub')?.textContent?.trim()).toBe('2 of 3 on');
    // (70 + 0 + 100) / 3 lit: the plug at its whole while on
    expect(ring(rounds(card)[0]!)).toBe(57);
    rounds(card)[0]!.click();
    await card.updateComplete;
    expect(sent).toEqual([
      {
        domain: 'light',
        service: 'turn_off',
        data: { entity_id: ['light.lounge_ceiling', 'light.lounge_reading'] },
      },
      { domain: 'switch', service: 'turn_off', data: { entity_id: ['switch.lounge_floor_lamp'] } },
    ]);
    expect(rounds(card)[0]?.getAttribute('aria-checked')).toBe('false');
    // a room whose one lamp is on a plug has its lights' round and row, the height it declares counting the row
    const alone = lounge([lamp]);
    for (const id of Object.keys(alone.states))
      if (id.startsWith('light.lounge')) delete alone.states[id];
    const only = await room(
      { area: 'lounge', quick_actions: ['lights'], lights: ['switch.lounge_floor_lamp'] },
      alone,
    );
    expect(names(only)).toEqual(['Lights']);
    const height = (config: RoomCardConfig): number =>
      roomHeight(config, holding(alone, config, { picture: false, admin: false }));
    expect(
      height({
        type: 'custom:fluvy-room-card',
        area: 'lounge',
        lights: ['switch.lounge_floor_lamp'],
      }),
    ).toBe(height({ type: 'custom:fluvy-room-card', area: 'lounge' }) + ROW);
  });

  it('closes open blinds, opens closed ones, and stops them while they move', async () => {
    const at = async (state: string): Promise<string | undefined> => {
      sent.length = 0;
      const hass = lounge();
      hass.states['cover.lounge_blinds'] = { ...hass.states['cover.lounge_blinds']!, state };
      const card = await room({ area: 'lounge', quick_actions: ['covers'] }, hass);
      rounds(card)[0]!.click();
      expect(sent[0]?.data).toEqual({ entity_id: ['cover.lounge_blinds'] });
      return sent[0]?.service;
    };
    expect(await at('open')).toBe('close_cover');
    expect(await at('closed')).toBe('open_cover');
    expect(await at('opening')).toBe('stop_cover');
  });

  /** What a tap on the round of `group` sends in a lounge with `more`: each call as `domain.service ids`. */
  const tapped = async (group: string, more: readonly Seed[]): Promise<string[]> => {
    sent.length = 0;
    const card = await room({ area: 'lounge', quick_actions: [group] }, lounge(more));
    rounds(card)[0]!.click();
    return sent.map(
      ({ domain, service, data }) => `${domain}.${service} ${String(data['entity_id'])}`,
    );
  };
  /** One of the lounge's own in another state. */
  const at = (id: string, state: string): Seed => [
    id,
    state,
    LOUNGE.find(([own]) => own === id)?.[2] ?? {},
  ];
  /** An entity of the lounge in `state` that supports `features`. */
  const of = (id: string, state: string, features: number): Seed => [
    id,
    state,
    { supported_features: features },
  ];

  it('sends each blind what it takes, one call a service: one that only tilts by its slats, one that does neither none', async () => {
    // a louvre that only tilts, and a screen that only takes a position: Home Assistant refuses a whole call to either
    const louvre = (state: string): Seed => of('cover.lounge_louvre', state, 16 | 32 | 64 | 128);
    const screen = (state: string): Seed => of('cover.lounge_screen', state, 4);
    expect(await tapped('covers', [louvre('open'), screen('open')])).toEqual([
      'cover.close_cover cover.lounge_blinds',
      'cover.close_cover_tilt cover.lounge_louvre',
    ]);
    expect(
      await tapped('covers', [
        louvre('closed'),
        screen('closed'),
        at('cover.lounge_blinds', 'closed'),
      ]),
    ).toEqual([
      'cover.open_cover cover.lounge_blinds',
      'cover.open_cover_tilt cover.lounge_louvre',
    ]);
    // the louvre stops by its slats while it moves
    expect(await tapped('covers', [louvre('closing')])).toEqual([
      'cover.stop_cover_tilt cover.lounge_louvre',
    ]);
  });

  it('sends each player what it takes: one that cannot pause stops, then goes off; one that takes none is left out', async () => {
    expect(
      await tapped('media', [
        of('media_player.lounge_radio', 'playing', 4096),
        of('media_player.lounge_tv', 'playing', 128 | 256),
        of('media_player.lounge_display', 'playing', 0),
      ]),
    ).toEqual([
      'media_player.media_pause media_player.lounge',
      'media_player.media_stop media_player.lounge_radio',
      'media_player.turn_off media_player.lounge_tv',
    ]);
    // none plays: those on play where they can; none on: those that can come on
    expect(
      await tapped('media', [
        at('media_player.lounge', 'paused'),
        of('media_player.lounge_tv', 'idle', 128 | 256),
      ]),
    ).toEqual(['media_player.media_play media_player.lounge']);
    expect(
      await tapped('media', [
        at('media_player.lounge', 'off'),
        of('media_player.lounge_radio', 'off', 4096 | 16384),
      ]),
    ).toEqual(['media_player.turn_on media_player.lounge']);
    // a television in standby is asleep as one that is off: it comes on, as its own toggle wakes it (#252)
    expect(
      await tapped('media', [
        at('media_player.lounge', 'standby'),
        of('media_player.lounge_radio', 'off', 4096 | 16384),
      ]),
    ).toEqual(['media_player.turn_on media_player.lounge']);
    // one in standby that cannot be turned on plays, as a player at rest does
    expect(
      await tapped('media', [
        at('media_player.lounge', 'off'),
        of('media_player.lounge_radio', 'standby', 16384),
      ]),
    ).toEqual(['media_player.media_play media_player.lounge_radio']);
  });

  it('takes no tap where none of its members can act, and is drawn as it reads', async () => {
    // a speaker that plays and can only have its volume set: on, in its colour, its tap off
    const hass = lounge([of('media_player.lounge', 'playing', 4)]);
    sent.length = 0;
    const card = await room({ area: 'lounge', quick_actions: ['media', 'lights'] }, hass);
    const [media, lights] = rounds(card);
    expect(media?.getAttribute('aria-disabled')).toBe('true');
    expect(media?.classList.contains('is-on')).toBe(true);
    expect(media?.classList.contains('fv-ico--off')).toBe(false);
    expect(lights?.getAttribute('aria-disabled')).toBeNull();
    media!.click();
    expect(sent).toEqual([]);
  });

  it('reads one quick action written without its dash as a list of one, says what is wrong with a number', async () => {
    const card = document.createElement('fluvy-room-card') as RoomElement;
    for (const quick_actions of [3, true])
      expect(() =>
        card.setConfig({
          type: 'custom:fluvy-room-card',
          area: 'lounge',
          quick_actions: quick_actions as never,
        }),
      ).toThrow('fluvy-room-card: "quick_actions" must be a list');
    expect(
      names(await room({ area: 'lounge', quick_actions: 'lights' as never }, lounge())),
    ).toEqual(['Lights']);
    expect(
      names(await room({ area: 'lounge', quick_actions: { group: 'covers' } as never }, lounge())),
    ).toEqual(['Blinds']);
    // `quick_actions:` with nothing after it: the room's lights and blinds, as with none
    const bare = await room({ area: 'lounge', quick_actions: null as never }, lounge());
    expect(names(bare)).toEqual(['Lights', 'Blinds']);
  });

  it('pauses what plays, asks before it unlocks a lock, and runs an action of its own', async () => {
    sent.length = 0;
    const asked: unknown[] = [];
    const ask = (event: Event): void => void asked.push((event as CustomEvent).detail);
    document.addEventListener('hass-action', ask);
    try {
      const card = await room(
        {
          area: 'lounge',
          quick_actions: [
            'media',
            'lock.front',
            {
              entity: 'switch.kettle',
              tap_action: { action: 'perform-action', perform_action: 'script.tea' },
            },
          ],
        },
        lounge(),
      );
      for (const round of rounds(card)) round.click();
      await new Promise((resolve) => setTimeout(resolve));
      // the locked front door is Home Assistant's dialog's to unlock, at its yes (1.23): one tap never opens it
      expect(sent.map(({ domain, service }) => `${domain}.${service}`)).toEqual([
        'media_player.media_pause',
        'script.tea',
      ]);
      expect(asked).toEqual([
        {
          config: {
            entity: 'lock.front',
            tap_action: {
              action: 'perform-action',
              perform_action: 'lock.unlock',
              target: { entity_id: 'lock.front' },
              confirmation: true,
            },
          },
          action: 'tap',
        },
      ]);
    } finally {
      document.removeEventListener('hass-action', ask);
    }
  });

  it('locks an unlocked lock at one tap, and unlocks at once where its own tap says `confirmation: false`', async () => {
    sent.length = 0;
    const open: Seed = ['lock.back', 'unlocked', { friendly_name: 'Back door' }];
    const card = await room(
      {
        area: 'lounge',
        quick_actions: [
          'lock.back',
          { entity: 'lock.front', tap_action: { action: 'toggle', confirmation: false } },
        ],
      },
      lounge([open]),
    );
    for (const round of rounds(card)) round.click();
    await new Promise((resolve) => setTimeout(resolve));
    // the back door locks, the front door (its own tap) unlocks
    expect(sent.map(({ domain, service }) => `${domain}.${service}`)).toEqual([
      'lock.lock',
      'lock.unlock',
    ]);
  });

  it('asks before a lock unlocks whatever its round’s `confirm` says: confirm only ever adds a question (#322)', async () => {
    sent.length = 0;
    const asked: unknown[] = [];
    const ask = (event: Event): void => void asked.push((event as CustomEvent).detail);
    document.addEventListener('hass-action', ask);
    try {
      const card = await room(
        { area: 'lounge', quick_actions: [{ entity: 'lock.front', confirm: false }] },
        lounge(),
      );
      for (const round of rounds(card)) round.click();
      await new Promise((resolve) => setTimeout(resolve));
      // the locked front door still waits for Home Assistant's dialog: nothing sent, the unlock asked
      expect(sent).toEqual([]);
      expect(asked).toHaveLength(1);
    } finally {
      document.removeEventListener('hass-action', ask);
    }
  });

  it('counts its lamps on plugs among its lights where it asks, by their names (#219)', async () => {
    const lamp: Seed = ['switch.lounge_corner', 'on', { friendly_name: 'Corner lamp' }];
    const lightsRow = async (config: Partial<RoomCardConfig>): Promise<string> => {
      const card = await room({ area: 'lounge', ...config }, lounge([lamp]));
      // the rule's chunk lands, and the card is drawn again
      await import('../shared/lamps.js');
      await new Promise((resolve) => setTimeout(resolve));
      await card.updateComplete;
      return root(card).querySelector('.am-rows .fv-row__sub')?.textContent?.trim() ?? '';
    };
    expect(await lightsRow({})).toBe('2 of 3 on');
    const asked = await room({ area: 'lounge', lamp_switches: true }, lounge([lamp]));
    await import('../shared/lamps.js');
    await new Promise((resolve) => setTimeout(resolve));
    await asked.updateComplete;
    // the lights' round switches the lamp with them, as a switch
    sent.length = 0;
    rounds(asked)[0]!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(sent.map(({ domain, service, data }) => [domain, service, data['entity_id']])).toEqual([
      ['light', 'turn_off', ['light.lounge_ceiling', 'light.lounge_reading', 'light.lounge_shelf']],
      ['switch', 'turn_off', ['switch.lounge_corner']],
    ]);
    expect(await lightsRow({ lamp_switches: true })).toBe('3 of 4 on');
  });

  it('runs a scene of its own at a tap, never drawn as on (#172)', async () => {
    sent.length = 0;
    const evening: Seed = [
      'scene.lounge_evening',
      '2026-09-17T18:31:00+00:00',
      { friendly_name: 'Evening' },
    ];
    const card = await room(
      { area: 'lounge', quick_actions: ['scene.lounge_evening'] },
      lounge([evening]),
    );
    const [round] = rounds(card);
    expect(names(card)).toEqual(['Evening']);
    expect(round?.classList.contains('is-on')).toBe(false);
    round!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(sent.map(({ domain, service }) => `${domain}.${service}`)).toEqual(['scene.turn_on']);
  });

  it('holds: an entity’s details, a set of one’s too; a set of several opens where the room opens', async () => {
    const opened: string[] = [];
    const went: string[] = [];
    const more = (event: Event): void =>
      void opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
    const moved = (): void => void went.push(window.location.pathname);
    window.addEventListener('location-changed', moved);
    document.addEventListener('hass-more-info', more);
    try {
      const card = await room(
        { area: 'lounge', path: '/lounge', quick_actions: ['lights', 'covers', 'switch.kettle'] },
        lounge(),
      );
      for (const round of rounds(card)) round.fvHold?.();
      expect(went).toEqual(['/lounge']);
      expect(opened).toEqual(['cover.lounge_blinds', 'switch.kettle']);
      // nowhere to open (no path, no administrator): a set of several holds nothing
      const guest = await room({ area: 'lounge', quick_actions: ['lights'] }, {
        ...lounge(),
        user: { id: 'u2', name: 'Guest', is_admin: false },
      } as HomeAssistant);
      expect(rounds(guest)[0]?.fvHold).toBeUndefined();
    } finally {
      window.removeEventListener('location-changed', moved);
      document.removeEventListener('hass-more-info', more);
    }
  });

  /**
   * Home Assistant's root as it answers a tap asked about first: the action from the element that asked
   * (`composedPath()[0]`), its yes handed back from that element as `ll-custom`.
   */
  const homeAssistant = () => {
    const asked: { node: EventTarget; action: Record<string, unknown> }[] = [];
    const ask = (event: Event): void =>
      void asked.push({
        node: event.composedPath()[0]!,
        action: (event as CustomEvent<{ config: { tap_action: Record<string, unknown> } }>).detail
          .config.tap_action,
      });
    document.addEventListener('hass-action', ask);
    const yes = (question: (typeof asked)[number] | undefined): void =>
      void question?.node.dispatchEvent(
        new CustomEvent('ll-custom', { detail: question.action, bubbles: true, composed: true }),
      );
    return { asked, yes, done: () => document.removeEventListener('hass-action', ask) };
  };
  const moved = (): string[] =>
    sent.map(({ service, data }) => `${service} ${String(data['entity_id'])}`);

  it('asks first where its tap says so, in Home Assistant’s own dialog, then turns the set off: nothing moves before', async () => {
    const { asked, yes, done } = homeAssistant();
    try {
      sent.length = 0;
      const confirmation = { text: 'Every light off?' };
      const quick_actions = [
        { group: 'lights', tap_action: { action: 'toggle', confirmation } },
        { group: 'covers', tap_action: { action: 'toggle', confirmation: true } },
        { group: 'media', tap_action: { action: 'toggle', confirmation: { title: 'Music' } } },
      ] as const;
      const house = lounge([
        ['cover.lounge_louvre', 'open', { supported_features: 16 | 32 }],
        ['media_player.lounge_radio', 'playing', { supported_features: 4096 }],
      ]);
      // Home Assistant's own words where the tap says none
      const localize = (key: string, values?: Record<string, unknown>): string =>
        key === 'ui.panel.lovelace.cards.actions.action_confirmation'
          ? `Are you sure you want to run action "${String(values?.['action'])}"?`
          : key;
      const card = await room({ area: 'lounge', quick_actions }, { ...house, localize });
      const [lights, blinds, media] = rounds(card);
      lights!.click();
      blinds!.click();
      media!.click();
      await card.updateComplete;
      expect(sent).toEqual([]);
      expect(asked.map(({ action }) => action)).toEqual([
        // one call: handed to Home Assistant whole, which names its service where the tap says no words
        {
          action: 'perform-action',
          perform_action: 'light.turn_off',
          target: {
            entity_id: ['light.lounge_ceiling', 'light.lounge_reading', 'light.lounge_shelf'],
          },
          confirmation,
        },
        // several (the louvre only tilts, the radio only stops): asked once for all of the set, which Home Assistant
        // hands back once answered yes
        {
          action: 'fire-dom-event',
          confirmation: { text: 'Are you sure you want to run action "Blinds"?' },
        },
        {
          action: 'fire-dom-event',
          confirmation: { title: 'Music', text: 'Are you sure you want to run action "Media"?' },
        },
      ]);
      // still on until Home Assistant has asked
      expect(lights?.getAttribute('aria-checked')).toBe('true');
      // a yes moves the set it answers, and only it
      yes(asked[2]);
      expect(moved()).toEqual([
        'media_pause media_player.lounge',
        'media_stop media_player.lounge_radio',
      ]);
      // asked again, every blind moves at the answer, drawn as it will be
      sent.length = 0;
      blinds!.click();
      yes(asked[3]);
      await card.updateComplete;
      expect(moved()).toEqual([
        'close_cover cover.lounge_blinds',
        'close_cover_tilt cover.lounge_louvre',
      ]);
      expect(blinds?.getAttribute('aria-checked')).toBe('false');
      // answered once, a set does not move again on the same answer
      yes(asked[3]);
      expect(sent).toHaveLength(2);
    } finally {
      done();
    }
  });

  it('moves a set at the yes Home Assistant 2026.9 fires from its root, which bubbles to the window and never through the card', async () => {
    const { asked, done } = homeAssistant();
    try {
      sent.length = 0;
      const config = {
        area: 'lounge',
        quick_actions: [{ group: 'covers', tap_action: { action: 'toggle', confirmation: true } }],
      } as const;
      const house = lounge([['cover.lounge_louvre', 'open', { supported_features: 16 | 32 }]]);
      const card = await room(config, house);
      rounds(card)[0]!.click();
      expect(sent).toEqual([]);
      const action = asked[0]!.action;
      document.body.dispatchEvent(
        new CustomEvent('ll-custom', { detail: action, bubbles: true, composed: true }),
      );
      expect(moved()).toEqual([
        'close_cover cover.lounge_blinds',
        'close_cover_tilt cover.lounge_louvre',
      ]);
      // once: the same yes again, or a foreign one, moves nothing
      document.body.dispatchEvent(
        new CustomEvent('ll-custom', { detail: action, bubbles: true, composed: true }),
      );
      window.dispatchEvent(new CustomEvent('ll-custom', { detail: { ...action } }));
      expect(sent).toHaveLength(2);
    } finally {
      done();
    }
  });

  it('moves a set at its yes where the card was drawn anew while Home Assistant asked, and keeps nothing of a question answered no', async () => {
    const { asked, yes, done } = homeAssistant();
    const listening: string[] = [];
    const add = window.addEventListener;
    window.addEventListener = function (
      this: Window,
      ...args: Parameters<Window['addEventListener']>
    ) {
      listening.push(args[0]);
      return add.apply(this, args);
    } as Window['addEventListener'];
    try {
      sent.length = 0;
      const config = {
        area: 'lounge',
        quick_actions: [{ group: 'covers', tap_action: { action: 'toggle', confirmation: true } }],
      } as const;
      const house = lounge([['cover.lounge_louvre', 'open', { supported_features: 16 | 32 }]]);
      const first = await room(config, house);
      rounds(first)[0]!.click();
      // the dashboard draws the card anew while the dialog is open: the yes comes from the card that asked, out of the page
      first.remove();
      const again = await room(config, house);
      expect(asked[0]?.node).toBe(first);
      yes(asked[0]);
      expect(moved()).toEqual([
        'close_cover cover.lounge_blinds',
        'close_cover_tilt cover.lounge_louvre',
      ]);
      // only its own question moves it, and once: a replayed yes, or one like it, does nothing
      yes(asked[0]);
      yes({ node: again, action: { ...asked[0]!.action } });
      expect(sent).toHaveLength(2);
      // a question answered no (Home Assistant says nothing) moves nothing, and the window hears the yes once at most
      rounds(again)[0]!.click();
      expect(asked).toHaveLength(2);
      expect(listening.filter((type) => type === 'll-custom').length).toBeLessThanOrEqual(1);
      expect(sent).toHaveLength(2);
    } finally {
      window.addEventListener = add;
      done();
    }
  });

  it('opens a set’s details where its tap or hold says so: its one member’s, else where the room opens, else none', async () => {
    const opened: string[] = [];
    const went: string[] = [];
    const more = (event: Event): void =>
      void opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
    const moved = (): void => void went.push(window.location.pathname);
    window.addEventListener('location-changed', moved);
    document.addEventListener('hass-more-info', more);
    try {
      const details = { action: 'more-info' } as const;
      const quick_actions = [
        { group: 'covers', tap_action: details },
        { group: 'lights', tap_action: details },
        { group: 'fans', tap_action: { action: 'toggle' }, hold_action: details },
      ] as const;
      const card = await room({ area: 'lounge', path: '/lounge', quick_actions }, lounge());
      const [blinds, lights, fans] = rounds(card);
      blinds!.click();
      lights!.click();
      fans!.fvHold?.();
      expect(opened).toEqual(['cover.lounge_blinds', 'fan.lounge']);
      expect(went).toEqual(['/lounge']);
      // nowhere to open (no path, no administrator): the lights’ round takes no tap
      const guest = await room({ area: 'lounge', quick_actions }, {
        ...lounge(),
        user: { id: 'u2', name: 'Guest', is_admin: false },
      } as HomeAssistant);
      expect((rounds(guest)[1] as Round & { fvTap?: () => void }).fvTap).toBeUndefined();
    } finally {
      window.removeEventListener('location-changed', moved);
      document.removeEventListener('hass-more-info', more);
    }
  });

  it('takes as many as the width holds once the name has what it needs: none in half a section, the name whole', async () => {
    // 8 px a glyph: "Lounge" (48)
    const ruler = { width: (_cls: string, text: string) => text.length * 8 };
    const count = async (variant: string, width: number): Promise<number> =>
      rounds(
        await roomAt(
          { area: 'lounge', variant: variant as never, path: '/l' },
          width,
          ruler,
          lounge(),
        ),
      ).length;
    // a head at 360: 320 − 48 (the chevron) − 56 (the circle) − 48 = 168 → two rounds and their 12 (108)
    expect(await count('tile', 360)).toBe(2);
    // at 211: 171 − 48 − 56 − 48 = 19, none; at 266: 74, one
    expect(await count('tile', 211)).toBe(0);
    expect(await count('tile', 266)).toBe(1);
    // the picture's pill keeps its glyph: 320 − 56 − 48 = 216; half a section's 132 − 56 − 48 = 28, none
    expect(await count('photo', 360)).toBe(2);
    expect(await count('photo', 172)).toBe(0);
    // a row: 360 − 32 − 56 − 48 = 224; 172 − 32 − 56 − 48 = 36, none
    expect(await count('row', 360)).toBe(2);
    expect(await count('row', 172)).toBe(0);
  });

  /** #205: what the lounge reads besides its lights and blinds, a window, one out of reach, the daylight. */
  const SAID: readonly Seed[] = [
    [
      'sensor.lounge_temperature',
      '21.46',
      { friendly_name: 'Temperature', device_class: 'temperature', unit_of_measurement: '°C' },
    ],
    [
      'sensor.lounge_humidity',
      '48',
      { friendly_name: 'Humidity', device_class: 'humidity', unit_of_measurement: '%' },
    ],
    ['binary_sensor.lounge_window', 'on', { friendly_name: 'Window', device_class: 'window' }],
    ['sensor.lounge_outside', 'unavailable', { friendly_name: 'Outside' }],
    [
      'sensor.lounge_daylight',
      '12345',
      { friendly_name: 'Daylight', device_class: 'illuminance', unit_of_measurement: 'lx' },
    ],
  ];
  const OPENS: Readonly<Record<string, string>> = { on: 'Open', off: 'Closed' };
  const SWITCHES: Readonly<Record<string, string>> = { on: 'On', off: 'Off' };
  /** The lounge as Home Assistant words its states: a window's Open and Closed, the rest's On and Off. */
  const reads = (): HomeAssistant => ({
    ...lounge(SAID),
    formatEntityState: (s: { entity_id: string; state: string }, state = s.state) =>
      (s.entity_id.startsWith('binary_sensor.') ? OPENS : SWITCHES)[state] ?? state,
  });
  /** The states the rounds say, in their order. */
  const states = (card: RoomElement): string[] =>
    [...root(card).querySelectorAll('.rm-quick .lt-said')].map((said) => said.textContent ?? '');
  // 8 px a glyph: "Lounge" (48)
  const ruler = { width: (_cls: string, text: string) => text.length * 8 };
  const TEMPERATURE = { entity: 'sensor.lounge_temperature', show_state: true };
  const HUMIDITY = { entity: 'sensor.lounge_humidity', show_state: true };

  it('says the state each round asks for, as Home Assistant says it: a reading and its unit, a word, the level its ring draws, a dash out of reach (#205)', async () => {
    const card = await roomAt(
      {
        area: 'lounge',
        variant: 'photo',
        name_position: 'top',
        show_quick_states: true,
        quick_actions: [
          'lights',
          'covers',
          'sensor.lounge_temperature',
          'binary_sensor.lounge_window',
          'sensor.lounge_outside',
        ],
      },
      360,
      ruler,
      reads(),
    );
    // the lights' share of all they could give and where the blinds stand, as their rings drew them: no ring now; the
    // temperature its degree alone, which holds 12 from its key's sides where "21.5 °C" would not
    expect(states(card)).toEqual(['57 %', '40 %', '21.5°', 'Open', '—']);
    expect(root(card).querySelector('.lt-ring')).toBeNull();
    // a reader hears each state whole, whatever its key draws of it
    expect(names(card)).toEqual([
      'Lights, 57 %',
      'Blinds, 40 %',
      'Temperature, 21.5 °C',
      'Window, Open',
      'Outside, —',
    ]);
    // under their glyphs by default, each a key as wide as its words and 12 a side, 44 the least
    expect(root(card).querySelector('.rm-quick')?.classList.contains('rm-quick--under')).toBe(true);
    const [, , temperature, , outside] = rounds(card);
    expect(temperature?.style.width).toBe('64px');
    expect(outside?.style.width).toBe('44px');
    // one out of reach keeps its dashed ring and takes no tap
    expect(outside?.classList.contains('fv-ico--off')).toBe(true);
    // off, a set says Home Assistant's word; a large count its short words where its whole does not hold
    const off = await roomAt(
      {
        area: 'lounge',
        variant: 'tile',
        show_quick_states: true,
        quick_actions: ['fans', 'sensor.lounge_daylight'],
      },
      320,
      ruler,
      reads(),
    );
    expect(states(off)).toEqual(['Off', '12K lx']);
  });

  it('gives way where the line is short: the degree alone, then a state left out whole from the last, never a word cut (#205)', async () => {
    const at = async (width: number, position: 'under' | 'beside'): Promise<string[]> =>
      states(
        await roomAt(
          {
            area: 'lounge',
            variant: 'row',
            quick_state_position: position,
            quick_actions: [TEMPERATURE, HUMIDITY],
          },
          width,
          ruler,
          reads(),
        ),
      );
    // beside their glyphs a row of 360 holds both (the name's 48, two rounds' 108, their words' 68 and 44)
    expect(await at(360, 'beside')).toEqual(['21.5 °C', '48 %']);
    expect(await at(320, 'beside')).toEqual(['21.5 °C']);
    expect(await at(300, 'beside')).toEqual(['21.5°']);
    expect(await at(280, 'beside')).toEqual([]);
    // under them, a state takes its words' width and its key's sides: both whole in a row of 300 (their keys 80 and
    // 56), the degree alone before the sides give (64), then both 8 from their sides (56 and 48), then the last left out
    const widths = (card: RoomElement): string[] => rounds(card).map((round) => round.style.width);
    expect(await at(300, 'under')).toEqual(['21.5 °C', '48 %']);
    expect(await at(280, 'under')).toEqual(['21.5°', '48 %']);
    const tight = await roomAt(
      { area: 'lounge', variant: 'row', quick_actions: [TEMPERATURE, HUMIDITY] },
      260,
      ruler,
      reads(),
    );
    expect([states(tight), widths(tight)]).toEqual([
      ['21.5°', '48 %'],
      ['56px', '48px'],
    ]);
    expect(await at(256, 'under')).toEqual(['21.5°']);
    expect(await at(252, 'under')).toEqual([]);
    // the rounds stay whatever their states do
    const bare = await roomAt(
      {
        area: 'lounge',
        variant: 'row',
        quick_state_position: 'beside',
        quick_actions: [TEMPERATURE, HUMIDITY],
      },
      280,
      ruler,
      reads(),
    );
    expect(rounds(bare)).toHaveLength(2);
    expect(root(bare).querySelector('.rm-quick--under')).toBeNull();
  });

  it('draws nothing new where no state is asked for: a room from before keeps its rounds and its height (#205)', async () => {
    for (const variant of ['photo', 'tile', 'row'] as const) {
      const card = await room({ area: 'lounge', variant }, reads());
      expect(rounds(card).length, variant).toBeGreaterThan(0);
      expect(root(card).querySelector('.lt-bulb--said, .rm-quick--under, .rm-under'), variant).toBe(
        null,
      );
      expect(root(card).querySelector('.lt-ring'), variant).not.toBeNull();
    }
    const config: RoomCardConfig = { type: 'custom:fluvy-room-card', area: 'lounge' };
    expect(roomHeight({ ...config, variant: 'row' })).toBe(76);
    expect(roomHeight({ ...config, variant: 'row', quick_state_position: 'under' })).toBe(76);
  });

  it('declares the row and the head 20 taller for states under their glyphs, from its config alone (#205)', async () => {
    const config: RoomCardConfig = { type: 'custom:fluvy-room-card', area: 'lounge' };
    const row = { ...config, variant: 'row' } as const;
    const tile = { ...config, variant: 'tile', controls: 'none' } as const;
    // asked by the card or by one round, under (the default): 20 more
    expect(roomHeight({ ...row, show_quick_states: true })).toBe(96);
    expect(roomHeight({ ...row, quick_actions: ['lights', HUMIDITY] })).toBe(96);
    expect(roomHeight({ ...row, quick_actions: HUMIDITY as never })).toBe(96);
    expect(roomHeight({ ...row, show_quick_states: true, name_lines: 2 })).toBe(108);
    expect(roomHeight({ ...tile, show_quick_states: true }) - roomHeight(tile)).toBe(20);
    // beside, hidden, every round saying none: as tall as ever; the photo's states stand on its picture
    expect(roomHeight({ ...row, show_quick_states: true, quick_state_position: 'beside' })).toBe(
      76,
    );
    expect(roomHeight({ ...row, show_quick_states: true, show_quick_actions: false })).toBe(76);
    expect(
      roomHeight({
        ...row,
        show_quick_states: true,
        quick_actions: [{ group: 'lights', show_state: false }],
      }),
    ).toBe(76);
    const photo = { ...config, variant: 'photo' } as const;
    expect(roomHeight({ ...photo, show_quick_states: true })).toBe(roomHeight(photo));
    // and draws what it declares: the row and the head wear it
    expect(
      root(await room({ ...row, show_quick_states: true }, reads())).querySelector(
        '.rm-tile.rm-under',
      ),
    ).not.toBeNull();
    expect(
      root(await room({ ...tile, show_quick_states: true }, reads())).querySelector(
        '.am-card.rm-under',
      ),
    ).not.toBeNull();
  });

  it('says a round’s own say over the card’s, wears a reading’s own tone, and says a tap’s state at once (#205)', async () => {
    sent.length = 0;
    const card = await room(
      {
        area: 'lounge',
        variant: 'photo',
        name_position: 'top',
        show_quick_states: true,
        quick_actions: [
          { entity: 'sensor.lounge_temperature', tone: 'heat' },
          { entity: 'sensor.lounge_humidity', show_state: false },
          'switch.kettle',
          'sensor.lounge_daylight',
        ],
      },
      reads(),
    );
    expect(states(card)).toEqual(['21.5 °C', 'Off', '12,345 lx']);
    const [temperature, humidity, kettle, daylight] = rounds(card);
    // a reading that names its tone is drawn in it; one that names none rests neutral, as it always did
    expect(temperature?.classList.contains('fv-ico--heat')).toBe(true);
    expect(temperature?.classList.contains('is-on')).toBe(true);
    expect(temperature?.getAttribute('role')).toBeNull();
    expect(daylight?.classList.contains('fv-ico--neutral')).toBe(true);
    expect(humidity?.classList.contains('lt-bulb--said')).toBe(false);
    // the kettle's tap switches it and says On before Home Assistant does
    kettle!.click();
    await card.updateComplete;
    expect(sent.map(({ service }) => service)).toEqual(['turn_on']);
    expect(states(card)).toEqual(['21.5 °C', 'On', '12,345 lx']);
  });
});

describe('a room’s thermostat and its robot among its quick actions (#322)', () => {
  beforeAll(() => loadQuickActions());
  afterEach(() => document.body.replaceChildren());

  /** A robot that cleans by area (and starts, pauses, docks), one that does not, a thermostat in the lounge. */
  const CLEANS = 16384 | 8192 | 4 | 16;
  const ROBOTS: readonly Seed[] = [
    ['vacuum.upstairs', 'docked', { friendly_name: 'Upstairs robot', supported_features: CLEANS }],
    [
      'vacuum.downstairs',
      'docked',
      { friendly_name: 'Downstairs robot', supported_features: CLEANS },
    ],
    ['vacuum.old', 'docked', { friendly_name: 'Old robot', supported_features: 8192 | 4 }],
    ['climate.lounge', 'heat', { friendly_name: 'Lounge heating', current_temperature: 20 }],
  ];
  const sent: unknown[][] = [];
  const lounge = (robots: readonly Seed[] = ROBOTS): HomeAssistant => {
    const hass = house([...SEEDS, ...robots]);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        'climate.lounge': { entity_id: 'climate.lounge', area_id: 'lounge' },
      },
      areas: { ...hass.areas, lounge: area('lounge', 'Lounge') },
      callService: (...call: unknown[]) => (sent.push(call), Promise.resolve()),
    } as unknown as HomeAssistant;
  };
  type Round = HTMLElement & { fvHold?: () => void };
  const rounds = (card: RoomElement): Round[] => [
    ...root(card).querySelectorAll<Round>('.rm-quick .lt-bulb'),
  ];

  it('sends the house’s robot that cleans by area to clean the room at a tap, lit while it cleans', async () => {
    sent.length = 0;
    const hass = lounge();
    const card = await room(
      { area: 'lounge', variant: 'tile', quick_actions: ['climate', 'vacuum'] },
      hass,
    );
    // its thermostat is its first, as an entity's round; its robot the first of the house's that cleans by area
    const [heating, robot] = rounds(card);
    expect(heating?.getAttribute('aria-label')).toBe('Lounge heating');
    expect(robot?.getAttribute('aria-label')).toBe('Vacuum');
    expect(robot?.classList.contains('is-on')).toBe(false);
    robot!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(sent).toEqual([
      [
        'vacuum',
        'clean_area',
        { cleaning_area_id: ['lounge'] },
        { entity_id: 'vacuum.downstairs' },
      ],
    ]);
    // lit while it cleans, wherever it cleans: the robot is no device of the room's, and the card is drawn again as
    // it starts all the same
    const robotState = hass.states['vacuum.downstairs']!;
    card.hass = {
      ...hass,
      states: { ...hass.states, 'vacuum.downstairs': { ...robotState, state: 'cleaning' } },
    };
    await card.updateComplete;
    expect(rounds(card)[1]?.classList.contains('is-on')).toBe(true);
    // its hold opens the robot
    const opened: string[] = [];
    const open = (event: Event): void =>
      void opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
    document.addEventListener('hass-more-info', open);
    rounds(card)[1]!.fvHold?.();
    document.removeEventListener('hass-more-info', open);
    expect(opened).toEqual(['vacuum.downstairs']);
  });

  it('sends the robot the card names, asks first where the round says so, and has none in a house of none', async () => {
    sent.length = 0;
    const asked: unknown[] = [];
    const ask = (event: Event): void => void asked.push((event as CustomEvent).detail);
    document.addEventListener('hass-action', ask);
    try {
      const card = await room(
        {
          area: 'lounge',
          variant: 'tile',
          vacuum: 'vacuum.upstairs',
          quick_actions: [{ group: 'vacuum', confirm: true }],
        },
        lounge(),
      );
      rounds(card)[0]!.click();
      await new Promise((resolve) => setTimeout(resolve));
      expect(sent).toEqual([]);
      expect(asked).toEqual([
        {
          config: {
            entity: 'vacuum.upstairs',
            tap_action: {
              action: 'perform-action',
              perform_action: 'vacuum.clean_area',
              target: { entity_id: 'vacuum.upstairs' },
              data: { cleaning_area_id: ['lounge'] },
              confirmation: true,
            },
          },
          action: 'tap',
        },
      ]);
    } finally {
      document.removeEventListener('hass-action', ask);
    }
    // a robot that cannot clean by area is never the house's: no round, none of its place
    const none = await room(
      { area: 'lounge', variant: 'tile', quick_actions: ['vacuum', 'climate'] },
      lounge(ROBOTS.filter(([id]) => id === 'vacuum.old' || id === 'climate.lounge')),
    );
    expect(rounds(none).map((round) => round.getAttribute('aria-label'))).toEqual([
      'Lounge heating',
    ]);
  });

  it('cleans the room from its square’s line too (#343)', async () => {
    sent.length = 0;
    const card = await room(
      { area: 'lounge', variant: 'square', quick_actions: ['climate', 'vacuum'] },
      lounge(),
    );
    const robot = root(card).querySelector<HTMLElement>('.lt-bulb[aria-label="Vacuum"]');
    expect(robot).not.toBeNull();
    robot!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(sent).toEqual([
      [
        'vacuum',
        'clean_area',
        { cleaning_area_id: ['lounge'] },
        { entity_id: 'vacuum.downstairs' },
      ],
    ]);
  });

  it('its editor: the robot’s field while a round is its robot’s, the house’s by default; every round may ask first', () => {
    const shown = (data: Record<string, unknown>): string[] =>
      shownNames(visibleFields(roomEditor.getConfigForm().schema, { area: 'lounge', ...data }));
    expect(shown({})).not.toContain('vacuum');
    expect(shown({ quick_actions: ['lights', 'vacuum'] })).toContain('vacuum');
    expect(shown({ quick_actions: [{ group: 'vacuum' }], variant: 'readouts' })).not.toContain(
      'vacuum',
    );
    expect(roomEditor.defaults({ type: '', area: 'lounge' }, lounge())['vacuum']).toBe(
      'vacuum.downstairs',
    );
    const [, quick] = roomEditor.lists;
    expect(quick?.keys).toContain('confirm');
    expect(quick?.schemaOf?.({ group: 'vacuum' }).map((field) => field.name)).toContain('confirm');
  });
});

describe('a room’s rows of its own choosing (#319)', () => {
  afterEach(() => document.body.replaceChildren());

  /** A study: a lamp, a thermostat, three blinds (one 40 % open), a door, two fans (one on), a speaker. */
  const STUDY: readonly Seed[] = [
    ['light.study_lamp', 'on', { friendly_name: 'Lamp', supported_color_modes: ['onoff'] }],
    ['climate.study', 'heat', { friendly_name: 'Study', current_temperature: 20.5 }],
    ['cover.study_left', 'open', { current_position: 40, supported_features: 15 }],
    ['cover.study_right', 'closed', { current_position: 0, supported_features: 15 }],
    ['cover.study_roof', 'closed', { current_position: 0, supported_features: 15 }],
    ['cover.study_door', 'open', { device_class: 'door', supported_features: 3 }],
    ['fan.study_desk', 'on', { percentage: 50, supported_features: 1 }],
    ['fan.study_ceiling', 'off', { percentage: 0, supported_features: 1 }],
    ['media_player.study', 'idle', { friendly_name: 'Speaker' }],
  ];
  const study = (seeds: readonly Seed[] = STUDY): HomeAssistant => {
    const hass = house([...SEEDS, ...seeds]);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        ...Object.fromEntries(
          seeds.map(([entity_id]) => [entity_id, { entity_id, area_id: 'study' }]),
        ),
      },
      areas: { ...hass.areas, study: area('study', 'Study') },
    } as unknown as HomeAssistant;
  };
  type Row = HTMLElement & { fvTap?: () => void; fvHold?: () => void };
  const rows = (card: RoomElement): Row[] => [
    ...root(card).querySelectorAll<Row>('.am-rows .fv-row'),
  ];
  const text = (row: Element, part: string): string =>
    row.querySelector(`.fv-row__${part}`)?.textContent?.trim() ?? '';
  const drawn = async (config: Partial<RoomCardConfig>, hass = study()) => {
    const card = await room({ area: 'study', variant: 'tile', ...config }, hass);
    return rows(card).map((row) => [text(row, 'title'), text(row, 'sub')]);
  };

  it('draws its four where it lists none, as ever', async () => {
    expect((await drawn({})).map(([title]) => title)).toEqual([
      'Lights',
      'Climate',
      'Media',
      'All devices',
    ]);
  });

  it('draws the rows it lists, in its order, its blinds and its fans among them, each once', async () => {
    expect(
      await drawn({ rows: ['covers', 'lights', 'fans', 'all', 'covers', 'nonsense'] as never }),
    ).toEqual([
      // its blinds, never its door: how many of them are open
      ['Blinds', '1 of 3 open'],
      ['Lights', '1 of 1 on'],
      ['Fans', '1 of 2 on'],
      ['All devices', '5 of 9 on'],
    ]);
    // a list of nothing it knows, or none, asks for its four
    expect(await drawn({ rows: [] })).toHaveLength(4);
    expect(await drawn({ rows: ['nonsense'] as never })).toHaveLength(4);
  });

  it('says what its blinds do: one alone its state and how far it is open, one moving, none open', async () => {
    const blinds = (seeds: readonly Seed[]) => drawn({ rows: ['covers'] }, study(seeds));
    expect(await blinds([STUDY[2]!])).toEqual([['Blinds', 'Open · 40 %']]);
    expect(await blinds([STUDY[3]!, STUDY[4]!])).toEqual([['Blinds', 'Closed']]);
    expect(
      await blinds([['cover.study_left', 'opening', { supported_features: 15 }], STUDY[3]!]),
    ).toEqual([['Blinds', 'Opening']]);
    // a room of no blinds, a door alone, draws no row of them
    expect(await blinds([STUDY[5]!])).toEqual([]);
  });

  it('wears its blinds’ and its fans’ tone while one is open or turns, the neutral circle at rest', async () => {
    const card = await room({ area: 'study', variant: 'tile', rows: ['covers', 'fans'] }, study());
    const [blinds, fans] = rows(card);
    expect(blinds?.querySelector('.fv-ico--accent')).not.toBeNull();
    expect(fans?.querySelector('.fv-ico--fan')).not.toBeNull();
    const shut = await room(
      { area: 'study', variant: 'tile', rows: ['covers', 'fans'] },
      study([STUDY[3]!, STUDY[7]!]),
    );
    expect(rows(shut).map((row) => row.querySelector('.fv-ico--neutral') !== null)).toEqual([
      true,
      true,
    ]);
  });

  it('gives a row its own name, icon, tap and hold; a row of a tap of its own has no chevron', async () => {
    const opened: string[] = [];
    const open = (event: Event): void =>
      void opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
    document.addEventListener('hass-more-info', open);
    try {
      const card = await room(
        {
          area: 'study',
          variant: 'tile',
          path: '/fluvy-home/room-study',
          rows: [
            {
              row: 'covers',
              name: 'Shutters',
              icon: 'mdi:window-shutter',
              tap_action: { action: 'more-info', entity: 'cover.study_left' },
            },
            { row: 'lights', hold_action: { action: 'more-info', entity: 'light.study_lamp' } },
            'climate',
          ],
        },
        study(),
      );
      const [shutters, lights, climate] = rows(card);
      expect(text(shutters!, 'title')).toBe('Shutters');
      expect(shutters!.querySelector('.fv-row__title')?.hasAttribute('data-name')).toBe(true);
      expect(shutters!.querySelector<HTMLElement & { icon?: string }>('ha-icon')?.icon).toBe(
        'mdi:window-shutter',
      );
      expect(shutters!.querySelector('.fv-row__chevron')).toBeNull();
      expect(lights!.querySelector('.fv-row__chevron')).not.toBeNull();
      history.replaceState(null, '', '/');
      shutters!.click();
      lights!.fvHold?.();
      expect(opened).toEqual(['cover.study_left', 'light.study_lamp']);
      expect(location.pathname).toBe('/');
      // a row that names no tap opens the room, as every row does
      lights!.fvTap?.();
      expect(location.pathname).toBe('/fluvy-home/room-study');
      climate!.click();
      expect(location.pathname).toBe('/fluvy-home/room-study');
    } finally {
      document.removeEventListener('hass-more-info', open);
      history.replaceState(null, '', '/');
    }
  });

  it('declares the rows it lists that the room holds, as many as it lists where the house is not there to say', async () => {
    const hass = study();
    const tile = { type: 'x', area: 'study', variant: 'tile' } as const;
    const height = (config: RoomCardConfig): number =>
      roomHeight(config, holding(hass, config, { picture: false, admin: true }));
    // the head's 20 + 44 + 20, 16 over the rows, a 60 row each
    expect(height(tile)).toBe(84 + 16 + 4 * ROW);
    expect(height({ ...tile, rows: ['covers', 'fans', 'lights'] })).toBe(84 + 16 + 3 * ROW);
    expect(height({ ...tile, rows: ['covers', 'covers'] })).toBe(84 + 16 + ROW);
    // a row of what the room does not hold is not drawn, nor declared
    const bare = study(STUDY.filter(([id]) => !id.startsWith('fan.')));
    expect(
      roomHeight(
        { ...tile, rows: ['fans', 'lights'] },
        holding(bare, { ...tile, rows: ['fans', 'lights'] }, { picture: false, admin: true }),
      ),
    ).toBe(84 + 16 + ROW);
    // from its config alone: as many as it lists
    expect(FluvyRoomCard.layoutHeight({ ...tile, rows: ['covers', 'fans'] })).toBe(
      84 + 16 + 2 * ROW,
    );
    expect(FluvyRoomCard.layoutHeight(tile)).toBe(84 + 16 + 4 * ROW);
    // what it draws, as tall as it declares (each row 60 in the head's 84 and its 16)
    for (const asked of [
      ['covers', 'fans', 'lights'],
      ['fans', 'media'],
    ] as const) {
      const config = { ...tile, rows: [...asked] };
      expect((await drawn(config)).length, asked.join()).toBe((height(config) - 100) / ROW);
    }
  });

  it('gives a narrow column’s room to its counts: the circles, then the chevrons, then a count in figures', async () => {
    // seven pixels a letter: "1 of 3 open" is 77, "1/3" 21; a row's room is the column less 56 for a circle and 56
    // for a chevron and its gap
    const ruler = { width: (_cls: string, text: string) => text.length * 7 };
    const laid = async (width: number) => {
      const card = await roomAt(
        { area: 'study', variant: 'tile', rows: ['covers'], path: '/fluvy-home/room-study' },
        width,
        ruler,
        study(),
      );
      const [row] = rows(card);
      return [
        row!.querySelector('.fv-ico') !== null,
        row!.querySelector('.fv-row__chevron') !== null,
        text(row!, 'sub'),
      ];
    };
    // 320: all of it
    expect(await laid(360)).toEqual([true, true, '1 of 3 open']);
    // 211 (171): the words do not hold beside both, their figures do: the chevron goes, the words stay
    expect(await laid(211)).toEqual([true, false, '1 of 3 open']);
    // 152 (112): the figures do not hold beside both, nor the words beside the chevron alone: neither stays
    expect(await laid(152)).toEqual([false, false, '1 of 3 open']);
    // 120 (80): the words hold nowhere: their figures
    expect(await laid(120)).toEqual([false, false, '1/3']);
  });

  it('its editor: the rows while the room draws rows, its four it holds by default, a row alone as its word', () => {
    const shown = (data: Record<string, unknown>) =>
      roomEditor.lists
        .filter((list) => list.when?.({ area: 'study', ...data }) ?? true)
        .map((list) => list.key);
    expect(shown({})).toContain('rows');
    expect(shown({ controls: 'tiles' })).not.toContain('rows');
    expect(shown({ variant: 'row' })).not.toContain('rows');
    const bare = study(STUDY.filter(([id]) => !id.startsWith('media_player.')));
    expect(roomEditor.defaults({ type: '', area: 'study' }, bare)['rows']).toEqual([
      'lights',
      'climate',
      'all',
    ]);
    const list = roomEditor.lists.find(({ key }) => key === 'rows')!;
    expect(list.read?.('covers')).toEqual({ row: 'covers' });
    expect(list.write?.({ row: 'covers', name: '', icon: undefined })).toBe('covers');
    expect(list.write?.({ row: 'covers', name: 'Shutters' })).toEqual({
      row: 'covers',
      name: 'Shutters',
    });
  });
});

describe('a room’s Other devices row and rows of its own (#353, requested by @Gnomi2)', () => {
  afterEach(() => document.body.replaceChildren());

  /** The issue's office: two lamps on, its heating, a blind open and its door, two fans (one on), a speaker, a plug. */
  const OFFICE: readonly Seed[] = [
    ['light.office_desk', 'on', { friendly_name: 'Desk lamp', supported_color_modes: ['onoff'] }],
    ['light.office_ceiling', 'on', { friendly_name: 'Ceiling', supported_color_modes: ['onoff'] }],
    ['climate.office', 'heat', { friendly_name: 'Office', hvac_action: 'heating' }],
    ['cover.office_blind', 'open', { current_position: 100, supported_features: 15 }],
    ['cover.office_door', 'closed', { device_class: 'door', supported_features: 3 }],
    ['fan.office_desk', 'on', { percentage: 50, supported_features: 1 }],
    ['fan.office_ceiling', 'off', { percentage: 0, supported_features: 1 }],
    ['media_player.office', 'idle', { friendly_name: 'Speaker' }],
    ['switch.office_heater', 'off', { friendly_name: 'Heater plug' }],
  ];
  /** The office, its plug and its ceiling fan labelled `plugs` (the plug on its own entity, the fan by its device). */
  const office = (seeds: readonly Seed[] = OFFICE): HomeAssistant => {
    const hass = house([...SEEDS, ...seeds]);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        ...Object.fromEntries(
          seeds.map(([entity_id]) => [
            entity_id,
            {
              entity_id,
              area_id: 'office',
              ...(entity_id === 'switch.office_heater' ? { labels: ['plugs'] } : {}),
              ...(entity_id === 'fan.office_ceiling' ? { device_id: 'ceiling_fan' } : {}),
            },
          ]),
        ),
      },
      devices: { ...hass.devices, ceiling_fan: { id: 'ceiling_fan', labels: ['plugs'] } },
      areas: { ...hass.areas, office: area('office', 'Office') },
    } as unknown as HomeAssistant;
  };
  type Row = HTMLElement & { fvTap?: () => void };
  const rows = (card: RoomElement): Row[] => [
    ...root(card).querySelectorAll<Row>('.am-rows .fv-row'),
  ];
  const text = (row: Element, part: string): string =>
    row.querySelector(`.fv-row__${part}`)?.textContent?.trim() ?? '';
  const drawn = async (config: Partial<RoomCardConfig>, hass = office()) => {
    const card = await room({ area: 'office', variant: 'tile', ...config }, hass);
    return rows(card).map((row) => [text(row, 'title'), text(row, 'sub')]);
  };

  it('counts what no other row it lists counts, the head’s count as ever', async () => {
    const card = await room(
      { area: 'office', variant: 'tile', rows: ['lights', 'climate', 'covers', 'media', 'other'] },
      office(),
    );
    // the head still counts every device: two lamps, the heating, the blind and the fan are on
    expect(root(card).querySelector('.fv-card__sub')?.textContent?.trim()).toBe('5 of 9 on');
    expect(rows(card).map((row) => [text(row, 'title'), text(row, 'sub')])).toEqual([
      ['Lights', '2 of 2 on'],
      ['Climate', 'Heat'],
      ['Blinds', 'Open'],
      ['Media', 'Idle'],
      // the door (no blind), the two fans and the plug: what no row of the card shows
      ['Other devices', '1 of 4 on'],
    ]);
    // fewer rows, more of the room is other
    expect(await drawn({ rows: ['lights', 'other'] })).toEqual([
      ['Lights', '2 of 2 on'],
      ['Other devices', '3 of 7 on'],
    ]);
    // listed alone, it is every device
    expect(await drawn({ rows: ['other', 'all'] })).toEqual([
      ['Other devices', '5 of 9 on'],
      ['All devices', '5 of 9 on'],
    ]);
  });

  it('lights Other devices only for a device left in that row (#366)', async () => {
    const card = await room(
      { area: 'office', variant: 'tile', rows: ['lights', 'climate', 'covers', 'media', 'other'] },
      office(),
    );
    expect(rows(card).at(-1)?.querySelector('.fv-ico--accent')).toBeTruthy();
    card.hass = office(OFFICE.filter(([id]) => id !== 'fan.office_desk'));
    await card.updateComplete;
    expect(rows(card).at(-1)?.querySelector('.fv-ico--neutral')).toBeTruthy();
    const own = await room(
      { area: 'office', variant: 'tile', rows: [{ row: 'other', tone: 'cool', color: 'teal' }] },
      office(),
    );
    expect(rows(own)[0]?.querySelector('.fv-ico--cool')).toBeTruthy();
    expect(rows(own)[0]?.getAttribute('data-accent')).toBeTruthy();
  });

  it('is not drawn where the rest count everything, and says what cannot be read as every device’s row does', async () => {
    const every = ['lights', 'climate', 'covers', 'fans', 'media', 'other'] as const;
    const covered = office(
      OFFICE.filter(([id]) => id !== 'cover.office_door' && !id.startsWith('switch.')),
    );
    expect((await drawn({ rows: [...every] }, covered)).map(([title]) => title)).toEqual([
      'Lights',
      'Climate',
      'Blinds',
      'Fans',
      'Media',
    ]);
    const gone = office([...OFFICE, ['switch.office_printer', 'unavailable', {}]]);
    expect((await drawn({ rows: [...every] }, gone)).at(-1)).toEqual([
      'Other devices',
      '1 unavailable',
    ]);
  });

  it('counts a row of its own: the entities it names, the room’s devices of its domains and with its labels', async () => {
    expect(
      await drawn({
        rows: [
          { row: 'custom', name: 'Plugs', label: 'plugs' },
          { row: 'custom', domain: ['fan', 'switch'] },
          {
            row: 'custom',
            name: 'Desk',
            entities: ['light.office_desk', 'fan.office_desk', 'light.gone'],
          },
          // both: its fans with the label
          { row: 'custom', name: 'Labelled fans', domain: 'fan', label: ['plugs'] },
          // nothing named: nothing counted, no row
          { row: 'custom', name: 'Empty' },
        ],
      }),
    ).toEqual([
      // the plug by its own label, the ceiling fan by its device's
      ['Plugs', '2 devices'],
      ['Devices', '1 of 3 on'],
      ['Desk', '2 of 2 on'],
      ['Labelled fans', '1 device'],
    ]);
  });

  it('leaves what a row of its own counts out of Other devices, and wears its own tone while one is on', async () => {
    expect(
      await drawn({
        rows: ['lights', 'climate', { row: 'custom', name: 'Fans', domain: 'fan' }, 'other'],
      }),
    ).toEqual([
      ['Lights', '2 of 2 on'],
      ['Climate', 'Heat'],
      ['Fans', '1 of 2 on'],
      ['Other devices', '1 of 4 on'],
    ]);
    const card = await room(
      {
        area: 'office',
        variant: 'tile',
        rows: [
          { row: 'custom', name: 'Fans', domain: 'fan', tone: 'cool', color: 'teal' },
          { row: 'custom', name: 'Plugs', label: 'plugs' },
        ],
      },
      office(),
    );
    const [fans, plugs] = rows(card);
    expect(fans?.querySelector('.fv-ico--cool')).not.toBeNull();
    expect(fans?.getAttribute('data-accent')).toBeTruthy();
    // none on: at rest
    expect(plugs?.querySelector('.fv-ico--neutral')).not.toBeNull();
    expect(plugs?.hasAttribute('data-accent')).toBe(false);
  });

  it('declares what it draws, as tall as it declares', async () => {
    const hass = office();
    const tile = { type: 'x', area: 'office', variant: 'tile' } as const;
    const height = (config: RoomCardConfig): number =>
      roomHeight(config, holding(hass, config, { picture: false, admin: true }));
    for (const asked of [
      ['lights', 'other'],
      ['lights', 'climate', 'covers', 'fans', 'media', 'other'],
      [{ row: 'custom', domain: 'fan' }, { row: 'custom', name: 'Empty' }, 'other'],
    ] as const) {
      const config = { ...tile, rows: [...asked] } as RoomCardConfig;
      expect((await drawn(config)).length, JSON.stringify(asked)).toBe(
        (height(config) - 100) / ROW,
      );
    }
  });

  it('its editor: Other devices and a row of its own among the rows, the room’s domains to choose from', () => {
    const list = roomEditor.lists.find(({ key }) => key === 'rows')!;
    const offered = (list.picker?.selector as { select: { options: { value: string }[] } }).select
      .options;
    expect(offered.map(({ value }) => value)).toEqual(
      expect.arrayContaining(['all', 'other', 'custom']),
    );
    const names = (item: Record<string, unknown>): string[] =>
      shownNames(list.schemaOf!(item) ?? list.schema);
    expect(names({ row: 'other' })).not.toContain('entities');
    expect(names({ row: 'other' })).toEqual(expect.arrayContaining(['tone', 'color']));
    expect(names({ row: 'custom' })).toEqual(
      expect.arrayContaining(['entities', 'domain', 'label', 'tone', 'color', 'name', 'icon']),
    );
    expect(list.write?.({ row: 'custom', entities: [], name: '' })).toBe('custom');
    const choices = roomEditor.choices!({ type: '', area: 'office' }, office());
    expect(choices['domain']?.map(({ value }) => value)).toEqual([
      'climate',
      'cover',
      'fan',
      'light',
      'media_player',
      'switch',
    ]);
  });
});

describe('a room’s own include and exclude (#95)', () => {
  afterEach(() => document.body.replaceChildren());

  it('counts what it includes and leaves out what it excludes, in its readout and its line alike', async () => {
    const hass = house([...SEEDS, ['light.flur', 'on'], ['switch.flur_heater', 'on']]);
    const tuned = {
      ...hass,
      entities: {
        ...hass.entities,
        'light.flur': { entity_id: 'light.flur', area_id: 'flur' },
        'switch.flur_heater': { entity_id: 'switch.flur_heater', area_id: 'flur' },
      },
    } as HomeAssistant;
    const card = await room({ area: 'flur', variant: 'photo', exclude: ['switch'] }, tuned);
    expect(readouts(card).at(-1)).toBe('1of 1');
    const row = await room(
      { area: 'flur', variant: 'row', exclude: ['switch'], include: ['light.keller'] },
      tuned,
    );
    expect(root(row).querySelector('.fv-tile__state')?.textContent?.trim()).toBe(
      '1 of 2 on · 19.8°',
    );
  });

  it('offers its entities, devices and domains to choose, and a pattern typed', async () => {
    const element = await FluvyRoomCard.getConfigElement();
    (element as HTMLElement & { hass: HomeAssistant }).hass = house();
    const editor = await drawEditor(element, { type: 'custom:fluvy-room-card', area: 'flur' });
    const selects = [...editor.shadowRoot!.querySelectorAll<FormStub>('ha-form')]
      .flatMap((form) => shownFields(form.schema))
      .filter((item) => item.name === 'include' || item.name === 'exclude')
      .map(
        (item) =>
          (item.selector as { select: { options: { value: string }[]; custom_value: boolean } })
            .select,
      );
    expect(selects).toHaveLength(2);
    for (const select of selects) {
      expect(select.custom_value).toBe(true);
      expect(select.options.map((option) => option.value)).toEqual([
        'sensor.flur_a',
        'sensor.flur_b',
        'sensor',
      ]);
    }
  });
});

/*
 * #159: on a phone the name's pill took the quick actions' room at the photo's foot, and three readouts fell to two
 * rows. The reporter's room: a temperature and a humidity sensor, two lights (one on), blinds (open), a fan, a
 * speaker and a plug (on): "3 of 6".
 */
describe('a room’s name at the top and its readouts on one row (#159)', () => {
  beforeAll(() => loadQuickActions());
  afterEach(() => document.body.replaceChildren());

  const SALON: readonly Seed[] = [
    temperature('sensor.salon_t', '17.4'),
    humidity('sensor.salon_h', '51'),
    ['light.salon_ceiling', 'on', { supported_color_modes: ['onoff'] }],
    ['light.salon_lamp', 'off', { supported_color_modes: ['onoff'] }],
    ['cover.salon_blinds', 'open', { current_position: 40, supported_features: 15 }],
    ['fan.salon', 'off', { percentage: 0, supported_features: 1 }],
    ['media_player.salon', 'off', { supported_features: 1 | 4 | 128 | 256 | 4096 | 16384 }],
    ['switch.salon_plug', 'on', { device_class: 'outlet' }],
  ];
  const salon = (more: readonly Seed[] = [], language = 'en'): HomeAssistant => {
    const hass = house([...SEEDS, ...SALON, ...more]);
    return {
      ...hass,
      language,
      locale: { language, number_format: 'language', time_format: '24' },
      entities: {
        ...hass.entities,
        ...Object.fromEntries(
          SALON.map(([entity_id]) => [entity_id, { entity_id, area_id: 'salon' }]),
        ),
      },
      areas: { ...hass.areas, salon: area('salon', 'Salon') },
    } as unknown as HomeAssistant;
  };
  /**
   * A ruler of 8 px a letter; a figure with its unit 11 a character at s and 9 at xs. In English "Temperature" is 88,
   * "17.4 °C" 66 at s and 54 at xs, "17.4°" 45, "3 of 6" 55 and 45, "3/6" 27.
   */
  const ruler = {
    width: (cls: string, text: string, _unitCls?: string, unit = '') =>
      cls.includes('fv-readout__value')
        ? (text.length + unit.length) * (cls.includes('--xs') ? 9 : 11)
        : text.length * 8,
  };
  const PHOTO = { area: 'salon', variant: 'photo', controls: 'none' } as const;
  const drawn = (config: Partial<RoomCardConfig>, width: number, hass = salon()) =>
    roomAt({ ...PHOTO, ...config }, width, ruler, hass);
  /** The readouts' row as drawn: its columns, a shorter last row, the figures' size, and how each label is written. */
  const row = (card: RoomElement) => {
    const stats = root(card).querySelector('.am-area__stats')!;
    const cells = [...stats.querySelectorAll('.fv-readout')];
    return {
      columns: Number(stats.getAttribute('style')?.match(/--am-stats:(\d)/)?.[1]),
      odd: stats.classList.contains('fv-cols--odd'),
      size: cells[0]?.className.match(/fv-readout--(\w+)/)?.[1],
      labels: cells.map((cell) =>
        cell.querySelector('.fv-readout__label--icon')
          ? 'icon'
          : cell.querySelector('.fv-readout__label')
            ? 'word'
            : 'none',
      ),
      figures: readouts(card),
    };
  };
  const rounds = (card: RoomElement): number =>
    root(card).querySelectorAll('.rm-hero .rm-quick .lt-bulb').length;
  const SIX = ['lights', 'covers', 'fans', 'media', 'switch.salon_plug', 'light.salon_lamp'];
  const WORDS = ['word', 'word', 'word'];
  const ICONS = ['icon', 'icon', 'icon'];
  const WHOLE = ['17.4°C', '51%', '3of 6'];
  const SHORT = ['17.4°', '51%', '3/6'];

  it('stands the name at the photo’s top where asked, its foot then the quick actions’ alone', async () => {
    const bottom = await drawn({ quick_actions: SIX }, 328);
    expect(root(bottom).querySelector('.rm-hero--top')).toBeNull();
    // beside "Salon" (40) and its glyph: 288 − 56 − 40 = 192 holds three rounds
    expect(rounds(bottom)).toBe(3);
    const top = await drawn({ quick_actions: SIX, name_position: 'top' }, 328);
    expect(root(top).querySelector('.rm-hero.rm-hero--top .am-area__badge')).not.toBeNull();
    // the whole foot: five rounds in 288 (5 × 44 + 4 × 8 = 252), never a sixth cut
    expect(rounds(top)).toBe(5);
    // 211 held one beside the name and holds three under it; half a section held none and holds two
    expect(rounds(await drawn({ quick_actions: SIX }, 211))).toBe(1);
    expect(rounds(await drawn({ quick_actions: SIX, name_position: 'top' }, 211))).toBe(3);
    expect(rounds(await drawn({ quick_actions: SIX }, 152))).toBe(0);
    expect(rounds(await drawn({ quick_actions: SIX, name_position: 'top' }, 152))).toBe(2);
    // a word it does not know is the default; the tile and the row have no photo to carry it
    const unknown = await drawn({ name_position: 'middle' as never }, 328);
    expect(root(unknown).querySelector('.rm-hero--top')).toBeNull();
    const tile = await drawn({ variant: 'tile', name_position: 'top' }, 328);
    expect(root(tile).querySelector('.rm-hero')).toBeNull();
  });

  it('gives the pill the photo’s whole width at the top: its glyph back, its name to its ellipsis only there', async () => {
    // "Arbeitszimmer oben" (144) beside two rounds has 288 − 108 = 180: its name whole (172), its glyph gone (200)
    const name = 'Arbeitszimmer oben';
    const beside = root(await drawn({ name }, 328)).querySelector('.am-area__badge')!;
    expect(beside.querySelector('svg')).toBeNull();
    expect(beside.classList.contains('is-cut')).toBe(false);
    const over = root(await drawn({ name, name_position: 'top' }, 328));
    expect(over.querySelector('.am-area__badge svg')).not.toBeNull();
    // half a section's 132 holds neither: the name ends in its ellipsis in a pill as wide as the photo allows
    const half = root(await drawn({ name, name_position: 'top' }, 172)).querySelector<HTMLElement>(
      '.am-area__badge',
    )!;
    expect(half.classList.contains('is-cut')).toBe(true);
    expect(half.style.width).toBe('132px');
    // an empty room keeps its photo and its name where it was asked for
    const empty = await roomAt(
      { area: 'leer', variant: 'photo', name_position: 'top' },
      328,
      ruler,
    );
    expect(root(empty).querySelector('.rm-hero--top .am-area__badge')).not.toBeNull();
    expect(root(empty).querySelector('.fv-empty-state')).not.toBeNull();
  });

  it('keeps its readouts on one row as the card narrows: the words, the size, then the units give way', async () => {
    // 360: thirds of 96 hold "Temperature" (88) and every figure at s
    expect(row(await drawn({}, 360))).toEqual({
      columns: 3,
      odd: false,
      size: 's',
      labels: WORDS,
      figures: WHOLE,
    });
    // the reporter's 328: thirds of 85 do not hold the word — icons, the figures as they were (two and one before)
    const phone = await drawn({}, 328);
    expect(row(phone)).toEqual({
      columns: 3,
      odd: false,
      size: 's',
      labels: ICONS,
      figures: WHOLE,
    });
    // the words are still said
    expect(
      [...root(phone).querySelectorAll('.fv-readout__label .fv-sr')].map((el) => el.textContent),
    ).toEqual(['Temperature', 'Humidity', 'Devices on']);
    // 266: thirds of 64 do not hold "17.4 °C" at s (66)
    expect(row(await drawn({}, 266))).toMatchObject({ columns: 3, size: 'xs', figures: WHOLE });
    // 211: thirds of 46 hold it short, its degree attached
    const narrow = await drawn({}, 211);
    expect(row(narrow)).toEqual({
      columns: 3,
      odd: false,
      size: 'xs',
      labels: ICONS,
      figures: SHORT,
    });
    expect(root(narrow).querySelector('.fv-unit')?.className).toBe('fv-unit fv-unit--tight');
  });

  it('lets the columns give way in half a section, where the shortest figures hold no third: two and one, nothing cut', async () => {
    // 172: halves of 58 hold the figures at xs with their units
    expect(row(await drawn({}, 172))).toEqual({
      columns: 2,
      odd: true,
      size: 'xs',
      labels: ICONS,
      figures: WHOLE,
    });
    // 152: halves of 48 hold them short
    expect(row(await drawn({}, 152))).toEqual({
      columns: 2,
      odd: true,
      size: 'xs',
      labels: ICONS,
      figures: SHORT,
    });
    // two readouts keep one row there: before, one a line
    expect(row(await drawn({ show_count: false }, 152))).toMatchObject({ columns: 2, odd: false });
  });

  it('wraps where asked, as before: the words stay, two and one at the reporter’s 328', async () => {
    const wrapped = { columns: 2, odd: true, size: 's', labels: WORDS, figures: WHOLE };
    expect(row(await drawn({ readout_style: 'wrap' }, 328))).toEqual(wrapped);
    // and one a line at 211, never an icon nor a short unit
    expect(row(await drawn({ readout_style: 'wrap' }, 211))).toEqual({
      ...wrapped,
      columns: 1,
      odd: false,
    });
  });

  it('keeps icons and bare figures to one row asked to wrap, as the height it declares says: wrapping keeps words', async () => {
    // 211: thirds of 46 hold the figures short; wrapped, they once stood two and one, a row over the declared height
    for (const labels of ['icons', 'none'] as const) {
      const one = row(await drawn({ readout_labels: labels }, 211));
      expect(
        row(await drawn({ readout_style: 'wrap', readout_labels: labels }, 211)),
        labels,
      ).toEqual(one);
      expect(one.columns, labels).toBe(3);
    }
    // the editor offers the style only where it acts: with words over the figures
    const element = await FluvyRoomCard.getConfigElement();
    (element as HTMLElement & { hass: HomeAssistant }).hass = house();
    const style = async (config: Record<string, unknown>) =>
      shownNames(
        cardForm(
          await drawEditor(element, {
            type: 'custom:fluvy-room-card',
            area: 'garten',
            variant: 'photo',
            ...config,
          }),
        ).schema,
      ).includes('readout_style');
    expect(await style({})).toBe(true);
    expect(await style({ readout_labels: 'words' })).toBe(true);
    expect(await style({ readout_labels: 'icons' })).toBe(false);
    expect(await style({ readout_labels: 'none' })).toBe(false);
    document.body.replaceChildren();
  });

  it('writes the labels one way where asked: words (the row wraps for them), icons, or none, the words still said', async () => {
    expect(row(await drawn({ readout_labels: 'words' }, 328))).toMatchObject({
      columns: 2,
      odd: true,
      labels: WORDS,
    });
    expect(row(await drawn({ readout_labels: 'icons' }, 360))).toMatchObject({
      columns: 3,
      labels: ICONS,
    });
    const bare = await drawn({ readout_labels: 'none' }, 328);
    expect(row(bare)).toMatchObject({
      columns: 3,
      labels: ['none', 'none', 'none'],
      figures: WHOLE,
    });
    expect(
      [...root(bare).querySelectorAll('.fv-readout > .fv-sr')].map((el) => el.textContent),
    ).toEqual(['Temperature', 'Humidity', 'Devices on']);
    // a word it does not know is the default: words while they hold
    expect(row(await drawn({ readout_labels: 'glyphs' as never }, 360))).toMatchObject({
      labels: WORDS,
    });
    expect(row(await drawn({ readout_labels: 'glyphs' as never }, 328))).toMatchObject({
      labels: ICONS,
    });
  });

  it('lays its row out by what the room shows, never by what its sensors say: a dash, a single digit, nothing on', async () => {
    /** The row less its figures: its columns, its size and its labels. */
    const shape = ({ columns, odd, size, labels }: ReturnType<typeof row>) => ({
      columns,
      odd,
      size,
      labels,
    });
    const OFF: readonly Seed[] = [
      ['light.salon_ceiling', 'off', { supported_color_modes: ['onoff'] }],
      ['cover.salon_blinds', 'closed', { current_position: 0, supported_features: 15 }],
      ['switch.salon_plug', 'off', { device_class: 'outlet' }],
    ];
    // a sensor Home Assistant cannot reach, every reading unknown with nothing on, and a cold room of one digit
    const unavailable = salon([temperature('sensor.salon_t', 'unavailable')]);
    const unknown = salon([
      temperature('sensor.salon_t', 'unknown'),
      humidity('sensor.salon_h', 'unknown'),
      ...OFF,
    ]);
    const cold = salon([temperature('sensor.salon_t', '9.5'), humidity('sensor.salon_h', '8')]);
    for (const width of [360, 328, 266, 211, 172, 152]) {
      const live = row(await drawn({}, width));
      // short where the live row is short, at the size the live row takes
      const short = live.figures[0] === '17.4°';
      expect(row(await drawn({}, width, unavailable)), `${width}`).toEqual({
        ...live,
        figures: ['—', ...live.figures.slice(1)],
      });
      expect(row(await drawn({}, width, unknown)), `${width}`).toEqual({
        ...shape(live),
        figures: ['—', '—', short ? '0/6' : '0of 6'],
      });
      expect(row(await drawn({}, width, cold)), `${width}`).toEqual({
        ...shape(live),
        figures: [short ? '9.5°' : '9.5°C', '8%', live.figures[2]],
      });
    }
    // a figure wider than its kind usually writes is still held, never cut: 211's thirds of 46 do not hold a frost of
    // five characters and its degree (54), so the columns give way for it
    const frost = row(await drawn({}, 211, salon([temperature('sensor.salon_t', '-12.5')])));
    expect(frost).toMatchObject({ columns: 2, odd: true });
    expect(frost.figures[0]).toMatch(/^.12\.5°C$/);
    expect(frost.figures.slice(1)).toEqual(['51%', '3of 6']);
  });

  it('declares the row it draws: 20 shorter without its labels, the rows its words take where they must stay', async () => {
    await preloadLanguages();
    const config: RoomCardConfig = { type: 'custom:fluvy-room-card', ...PHOTO };
    const holds = (language: string) =>
      holding(salon(), config, { picture: false, admin: true, reader: { language } });
    // the photo, 20, a row of readouts, 20
    expect(roomHeight(config, holds('en'))).toBe(160 + 20 + 44 + 20);
    expect(roomHeight({ ...config, readout_labels: 'none' }, holds('en'))).toBe(160 + 20 + 24 + 20);
    expect(roomHeight({ ...config, readout_labels: 'icons' }, holds('de'))).toBe(244);
    // one row whatever the language, where the words may give way
    expect(roomHeight(config, holds('de'))).toBe(244);
    // wrapped, or asked for as words: English holds its thirds at 360, German's "Eingeschaltet" does not — two and one
    for (const asked of [{ readout_style: 'wrap' }, { readout_labels: 'words' }] as const) {
      expect(roomHeight({ ...config, ...asked }, holds('en')), 'en').toBe(244);
      expect(roomHeight({ ...config, ...asked }, holds('de')), 'de').toBe(244 + 16 + 44);
      // its two readings hold their halves
      expect(roomHeight({ ...config, ...asked, show_count: false }, holds('de'))).toBe(244);
    }
    // wrapped with icons, by the figures alone: one row
    expect(
      roomHeight({ ...config, readout_style: 'wrap', readout_labels: 'icons' }, holds('de')),
    ).toBe(244);
    // from its config alone, where no house says who reads it: one row
    const bare = FluvyRoomCard.layoutHeight({ ...config, readout_labels: 'none' });
    expect(FluvyRoomCard.layoutHeight(config) - bare).toBe(20);
    expect(FluvyRoomCard.layoutHeight({ ...config, readout_style: 'wrap' })).toBe(
      FluvyRoomCard.layoutHeight(config),
    );
  });

  it('offers the name’s place with the photo alone, and the readouts’ row and labels while it shows a readout', async () => {
    const shown = async (config: Record<string, unknown>): Promise<string[]> => {
      const element = await FluvyRoomCard.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = salon();
      const editor = await drawEditor(element, {
        type: 'custom:fluvy-room-card',
        area: 'salon',
        ...config,
      });
      return shownNames(cardForm(editor).schema);
    };
    const own = ['name_position', 'readout_style', 'readout_labels'];
    expect(await shown({ variant: 'photo' })).toEqual(expect.arrayContaining(own));
    for (const variant of ['tile', 'row'])
      for (const name of own) expect(await shown({ variant }), variant).not.toContain(name);
    // no readout shown: their row and labels have nothing to act on, the name's place still does
    const bare = await shown({ variant: 'photo', show_climate: false, show_count: false });
    expect(bare).toContain('name_position');
    expect(bare).not.toContain('readout_style');
    expect(bare).not.toContain('readout_labels');
    // what the editor shows where the config says nothing is what the card does
    const config = { type: 'custom:fluvy-room-card', area: 'salon' };
    expect(roomEditor.defaults(config, salon())).toMatchObject({
      name_position: 'bottom',
      readout_style: 'row',
      readout_labels: 'auto',
    });
    for (const name of own) expect(roomEditor.keys).toContain(name);
  });
});

describe('a room’s readouts alone (#292)', () => {
  afterEach(() => document.body.replaceChildren());

  /** The reporter's living room: its climate, three lights (two on), a plug that is on, its air and its plug's power. */
  const LOUNGE: readonly Seed[] = [
    temperature('sensor.lounge_t', '18.2'),
    humidity('sensor.lounge_h', '43'),
    ['light.lounge_ceiling', 'on', { supported_color_modes: ['onoff'] }],
    ['light.lounge_lamp', 'on', { supported_color_modes: ['onoff'] }],
    ['light.lounge_shelf', 'off', { supported_color_modes: ['onoff'] }],
    ['switch.lounge_plug', 'on', { device_class: 'outlet' }],
    [
      'sensor.lounge_co2',
      '640',
      { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm', friendly_name: 'Lounge CO2' },
    ],
    [
      'sensor.lounge_power',
      '182',
      { device_class: 'power', unit_of_measurement: 'W', friendly_name: 'Lounge plug power' },
    ],
  ];
  const lounge = (more: readonly Seed[] = [], admin = true): HomeAssistant => {
    const hass = house([...SEEDS, ...LOUNGE, ...more], admin);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        ...Object.fromEntries(
          LOUNGE.map(([entity_id]) => [entity_id, { entity_id, area_id: 'lounge' }]),
        ),
      },
      areas: { ...hass.areas, lounge: area('lounge', 'Lounge') },
    } as unknown as HomeAssistant;
  };
  /** The #159 ruler: 8 px a letter; a figure with its unit 11 a character at s and 9 at xs. */
  const ruler = {
    width: (cls: string, text: string, _unitCls?: string, unit = '') =>
      cls.includes('fv-readout__value')
        ? (text.length + unit.length) * (cls.includes('--xs') ? 9 : 11)
        : text.length * 8,
  };
  const STRIP = { area: 'lounge', variant: 'readouts' } as const;
  const drawn = (config: Partial<RoomCardConfig>, width = 360, hass = lounge()) =>
    roomAt({ ...STRIP, ...config }, width, ruler, hass);
  /** The row as drawn: its columns, a shorter last row, the figures' size, each label as written, the figures. */
  const row = (card: RoomElement) => {
    const stats = root(card).querySelector('.am-area__stats')!;
    const cells = [...stats.querySelectorAll('.fv-readout')];
    return {
      columns: Number(stats.getAttribute('style')?.match(/--am-stats:(\d)/)?.[1]),
      odd: stats.classList.contains('fv-cols--odd'),
      size: cells[0]?.className.match(/fv-readout--(\w+)/)?.[1],
      labels: cells.map((cell) =>
        cell.querySelector('.fv-readout__label--icon')
          ? 'icon'
          : (cell.querySelector('.fv-readout__label')?.textContent?.trim() ?? 'none'),
      ),
      figures: readouts(card),
    };
  };
  const config = (more: Partial<RoomCardConfig> = {}): RoomCardConfig => ({
    type: 'custom:fluvy-room-card',
    ...STRIP,
    ...more,
  });

  it('draws the readouts alone on the card’s own surface: no picture, no name, no rows, no quick actions', async () => {
    const strip = await drawn({ quick_actions: ['lights'], controls: 'tiles' });
    const card = root(strip).querySelector('article.fv-card.rm-strip')!;
    expect(card).not.toBeNull();
    for (const part of ['.rm-hero', '.am-area__badge', '.am-rows', '.rm-controls', '.rm-quick'])
      expect(card.querySelector(part), part).toBeNull();
    // today's three, in their words where every one holds its third
    expect(row(strip)).toEqual({
      columns: 3,
      odd: false,
      size: 's',
      labels: ['Temperature', 'Humidity', 'Devices on'],
      figures: ['18.2°C', '43%', '3of 4'],
    });
    // the room's button, named after it (its name is read out, never drawn): it opens what the room opens
    expect(card.querySelector('.rm-strip__name')).toBeNull();
    expect(card.querySelector('.fv-tile__tap')?.getAttribute('aria-label')).toBe('Lounge');
    expect(card.classList.contains('fv-tile--tap')).toBe(true);
    expect((strip as unknown as FluvyRoomCard).getCardSize()).toBe(2);
    // someone who may not open the area's settings, and no path: no button, its name said all the same
    const looker = await drawn({}, 360, lounge([], false));
    expect(root(looker).querySelector('.fv-tile__tap')).toBeNull();
    expect(root(looker).querySelector('.rm-strip')?.classList.contains('fv-tile--tap')).toBe(false);
    expect(root(looker).querySelector('.rm-strip > .fv-sr')?.textContent).toBe('Lounge');
  });

  it('puts the room’s name over them where asked, its glyph giving way first', async () => {
    const named = root(await drawn({ show_name: true, icon: 'mdi:sofa' }));
    const line = named.querySelector('.rm-strip__name')!;
    expect(line.textContent?.trim()).toBe('Lounge');
    expect(line.querySelector('ha-icon')).not.toBeNull();
    // the cover still names the room
    expect(named.querySelector('.fv-tile__tap')?.getAttribute('aria-label')).toBe('Lounge');
    // a name that holds the line only without its glyph: 112 holds "Conservatory" (96) but not 24 more
    const narrow = root(await drawn({ show_name: true, name: 'Conservatory' }, 152));
    expect(narrow.querySelector('.rm-strip__name svg, .rm-strip__name ha-icon')).toBeNull();
    expect(narrow.querySelector('.rm-strip__name')?.textContent?.trim()).toBe('Conservatory');
    // never asked for an icon, none
    const bare = root(await drawn({ show_name: true, show_icon: 'never' }));
    expect(bare.querySelector('.rm-strip__name svg')).toBeNull();
  });

  it('declares the row it draws from its config alone: its name’s line where asked, 20 shorter without labels', async () => {
    await preloadLanguages();
    expect(FluvyRoomCard.layoutHeight(config())).toBe(20 + 44 + 20);
    expect(FluvyRoomCard.layoutHeight(config({ show_name: true }))).toBe(20 + 20 + 12 + 44 + 20);
    expect(FluvyRoomCard.layoutHeight(config({ readout_labels: 'none' }))).toBe(20 + 24 + 20);
    expect(FluvyRoomCard.layoutHeight(config({ show_name: true, readout_labels: 'none' }))).toBe(
      96,
    );
    // one row whatever it lists, however it is labelled, whoever reads it: what does not hold leaves
    const many = config({
      readouts: ['temperature', 'humidity', 'lights', 'devices_on', 'sensor.lounge_co2'],
      readout_labels: 'words',
      readout_style: 'wrap',
    });
    const holds = holding(lounge(), many, {
      picture: false,
      admin: true,
      reader: { language: 'de' },
    });
    expect(roomHeight(many, holds)).toBe(84);
    expect(FluvyRoomCard.layoutHeight(many)).toBe(84);
  });

  it('says what its list says, in its order: the room’s own by their words, sensors with their own name, icon, unit and decimals', async () => {
    const listed = await drawn({
      readouts: [
        'humidity',
        { entity: 'sensor.lounge_co2', name: 'Air', icon: 'mdi:molecule-co2' },
        'lights',
        { entity: 'sensor.lounge_power', unit: 'kW', decimals: 2 },
      ],
    });
    expect(row(listed)).toEqual({
      columns: 4,
      odd: false,
      size: 's',
      // a power's word for the plug's power ("Lounge plug power" on the lounge's card)
      labels: ['Humidity', 'Air', 'Lights', 'Power'],
      figures: ['43%', '640ppm', '2of 3', '0.18kW'],
    });
    // a word it does not know and an entry of nothing are left out; a sensor gone from the house keeps its place
    const odd = await drawn({
      readouts: ['co2', 'temperature', 7 as never, 'sensor.lounge_gone'],
    });
    expect(row(odd).figures).toEqual(['18.2°C', '—']);
    // a room without lights says nothing of them
    const garden = await drawn({ area: 'garten', readouts: ['lights', 'temperature'] });
    expect(row(garden).figures).toEqual(['16.4°C']);
    // an empty list asks for none, as no list does
    expect(row(await drawn({ readouts: [] })).figures).toEqual(['18.2°C', '43%', '3of 4']);
    // a word of the room's as the docs write an item, a map with `readout`
    const mapped = await drawn({ readouts: [{ readout: 'lights' } as RoomReadout, 'humidity'] });
    expect(row(mapped).figures).toEqual(['2of 3', '43%']);
  });

  it('stands what it lists under the photo too, the photo as it was', async () => {
    const photo = await drawn({
      variant: 'photo',
      controls: 'none',
      readouts: ['devices_on', 'sensor.lounge_co2'],
    });
    expect(root(photo).querySelector('.rm-hero')).not.toBeNull();
    expect(row(photo)).toMatchObject({ columns: 2, figures: ['3of 4', '640ppm'] });
    // a room that lists its readouts is never empty, as one asked for its tiles is not
    const leer = await drawn({ area: 'leer', variant: 'photo', readouts: ['sensor.lounge_co2'] });
    expect(root(leer).querySelector('.fv-empty-state')).toBeNull();
    expect(row(leer).figures).toEqual(['640ppm']);
  });

  it('follows a sensor it lists from outside the room: its new figure redraws the card, under the photo too', async () => {
    const outside = lounge([temperature('sensor.terrace_t', '9.5')]);
    for (const variant of ['readouts', 'photo'] as const) {
      const card = await drawn(
        { variant, controls: 'none', readouts: ['temperature', 'sensor.terrace_t'] },
        360,
        outside,
      );
      expect(row(card).figures, variant).toEqual(['18.2°C', '9.5°C']);
      // Home Assistant hands over the same registries with that one state new
      card.hass = {
        ...outside,
        states: { ...outside.states, ...states([temperature('sensor.terrace_t', '7.1')]) },
      };
      await card.updateComplete;
      expect(row(card).figures, variant).toEqual(['18.2°C', '7.1°C']);
    }
  });

  it('keeps one row as the card narrows: what does not hold gives way, then the last readouts leave', async () => {
    const at = async (width: number) => row(await drawn({}, width));
    expect(await at(266)).toMatchObject({
      columns: 3,
      size: 'xs',
      labels: ['icon', 'icon', 'icon'],
    });
    expect((await at(211)).figures).toEqual(['18.2°', '43%', '3/4']);
    // half a section holds two of its three, never a row of their own: under the photo they stood two and one
    expect(await at(172)).toEqual({
      columns: 2,
      odd: false,
      size: 'xs',
      labels: ['icon', 'icon'],
      figures: ['18.2°C', '43%'],
    });
    expect(await at(152)).toMatchObject({ columns: 2, odd: false, figures: ['18.2°', '43%'] });
    // the last leave one by one: the air (54 at its smallest) holds no half of 152's 112, the two before it do
    const air = await drawn({ readouts: ['temperature', 'humidity', 'sensor.lounge_co2'] }, 152);
    expect(row(air)).toMatchObject({ columns: 2, odd: false, figures: ['18.2°', '43%'] });
    // asked for their words, the words stay and fewer readouts hold them
    expect(row(await drawn({ readout_labels: 'words' }, 328))).toMatchObject({
      columns: 2,
      odd: false,
      labels: ['Temperature', 'Humidity'],
    });
  });

  it('keeps its size and its readouts out of reach: a dash where a figure would be', async () => {
    const away = lounge([
      temperature('sensor.lounge_t', 'unavailable'),
      humidity('sensor.lounge_h', 'unavailable'),
    ]);
    for (const width of [360, 266, 211, 172, 152]) {
      const live = row(await drawn({}, width));
      expect(row(await drawn({}, width, away)), `${width}`).toEqual({
        ...live,
        figures: ['—', '—', ...live.figures.slice(2)],
      });
    }
  });

  it('says so where a room has nothing to read, as tall; a room the house does not know is the empty card', async () => {
    const leer = root(await drawn({ area: 'leer', show_name: true }));
    expect(leer.querySelector('.am-area__stats')).toBeNull();
    expect(leer.querySelector('.rm-strip__none')?.textContent?.trim()).toBe(
      'Nothing in this room yet',
    );
    expect(leer.querySelector<HTMLElement>('.rm-strip__none')?.style.height).toBe('44px');
    expect(leer.querySelector('.rm-strip__name')?.textContent?.trim()).toBe('Leer');
    const bare = root(await drawn({ area: 'leer', readout_labels: 'none' }));
    expect(bare.querySelector<HTMLElement>('.rm-strip__none')?.style.height).toBe('24px');
    const gone = root(await drawn({ area: 'nowhere' }));
    expect(gone.querySelector('.fv-card--empty')).not.toBeNull();
  });

  it('offers the variant, its name where it acts, its readouts’ list and labels, and nothing it does not draw', async () => {
    const editor = async (more: Record<string, unknown>) => {
      const element = await FluvyRoomCard.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = lounge();
      return drawEditor(element, { type: 'custom:fluvy-room-card', area: 'lounge', ...more });
    };
    const shown = async (more: Record<string, unknown>) =>
      shownNames(cardForm(await editor(more)).schema);
    const variant = cardForm(await editor({})).schema.flatMap((item) =>
      item.schema ? item.schema : [item],
    );
    expect(
      (
        variant.find((item) => item.name === 'variant')?.selector as {
          select: { options: { value: string }[] };
        }
      ).select.options.map(({ value }) => value),
    ).toEqual(['photo', 'tile', 'row', 'readouts', 'square']);
    const strip = await shown({ variant: 'readouts' });
    for (const name of ['show_name', 'readout_labels', 'show_climate', 'show_count', 'path'])
      expect(strip, name).toContain(name);
    for (const name of [
      'controls',
      'picture',
      'name_position',
      'readout_style',
      'show_quick_actions',
      'show_quick_states',
      'show_arrow',
      'tint',
      'light_colors',
      'show_icon',
    ])
      expect(strip, name).not.toContain(name);
    // its icon beside its name, where it draws it
    expect(await shown({ variant: 'readouts', show_name: true })).toContain('show_icon');
    for (const other of ['photo', 'tile', 'row'])
      expect(await shown({ variant: other }), other).not.toContain('show_name');
    // the list where a row of readouts is drawn; the climate and the count are then the list's to say
    expect(listTitles(await editor({ variant: 'readouts' }))).toEqual(['Readouts']);
    expect(listTitles(await editor({ variant: 'photo' }))).toEqual([
      'Quick actions',
      'Readouts',
      'Rows',
    ]);
    const listing = await shown({ variant: 'readouts', readouts: ['temperature'] });
    expect(listing).not.toContain('show_climate');
    expect(listing).not.toContain('show_count');
    expect(listing).toContain('readout_labels');
    // a tile's line keeps them
    expect(await shown({ variant: 'tile', readouts: ['temperature'] })).toContain('show_climate');
    // the lights it counts where a readout says how many are on
    expect(strip).not.toContain('lights');
    expect(await shown({ variant: 'readouts', readouts: ['lights'] })).toContain('lights');
    expect(roomEditor.defaults(config(), lounge())).toMatchObject({ show_name: false });
    for (const name of ['show_name', 'readouts']) expect(roomEditor.keys).toContain(name);
    document.body.replaceChildren();
  });

  it('offers over its readouts how a sensor of a device it lists is named, where it lists one (names)', async () => {
    const loose = lounge();
    const plugged = {
      ...loose,
      entities: {
        ...loose.entities,
        'sensor.lounge_power': {
          entity_id: 'sensor.lounge_power',
          area_id: 'lounge',
          device_id: 'lounge_plug',
        },
      },
    } as unknown as HomeAssistant;
    const offered = async (readouts: readonly unknown[], hass: HomeAssistant) => {
      const element = await FluvyRoomCard.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = hass;
      const editor = await drawEditor(element, {
        type: 'custom:fluvy-room-card',
        ...STRIP,
        readouts,
      });
      const [card, ...lists] = editor.shadowRoot!.querySelectorAll<FormStub>('ha-form');
      // never in the card's own form: the readouts' section draws it over them
      expect(shownNames(card!.schema)).not.toContain('names');
      document.body.replaceChildren();
      return lists.some((form) => shownNames(form.schema).includes('names'));
    };
    expect(await offered(['temperature', 'sensor.lounge_power'], plugged)).toBe(true);
    // a sensor of no device has one name, its own; the room's own readouts name themselves
    expect(await offered(['temperature', 'sensor.lounge_power'], loose)).toBe(false);
    expect(await offered(['temperature', 'lights'], plugged)).toBe(false);
    expect(roomEditor.base).toContain('names');
  });

  it('writes its list as the card reads it: a word, a sensor alone as its id, a sensor with what it says of its own', () => {
    const list = roomEditor.lists.find(({ key }) => key === 'readouts')!;
    expect(list.read!('humidity')).toEqual({ readout: 'humidity' });
    expect(list.read!('sensor.lounge_co2')).toEqual({
      readout: 'entity',
      entity: 'sensor.lounge_co2',
    });
    expect(list.read!({ entity: 'sensor.lounge_co2', name: 'Air' })).toEqual({
      readout: 'entity',
      entity: 'sensor.lounge_co2',
      name: 'Air',
    });
    expect(list.write!({ readout: 'lights' })).toBe('lights');
    expect(list.write!({ readout: 'entity', entity: 'sensor.lounge_co2', name: '' })).toBe(
      'sensor.lounge_co2',
    );
    expect(list.write!({ readout: 'entity', entity: 'sensor.lounge_co2', decimals: 0 })).toEqual({
      entity: 'sensor.lounge_co2',
      decimals: 0,
    });
    // a sensor's own name, icon, unit and decimals; a word of the room's carries nothing more
    expect(shownNames(list.schemaOf!({ readout: 'entity' }))).toEqual([
      'readout',
      'entity',
      'name',
      'icon',
      'unit',
      'decimals',
    ]);
    expect(shownNames(list.schemaOf!({ readout: 'temperature' }))).toEqual(['readout']);
  });
});

/*
 * #318: a room's rows wear their tone only while what each stands for is on — a lamp lit, the thermostat at work as
 * what it is doing says (by its mode where it says nothing; by its action before that reading has landed, or where it
 * is not asked), the player on (#320) — the dashed ring where its one device is out of reach; every device's row is an
 * index, quiet.
 */
describe('a room’s rows by what is on (#318)', () => {
  afterEach(() => document.body.replaceChildren());

  const bathroom = (
    lamp: string,
    climate: string,
    action: string,
    player: string,
    more: Record<string, unknown> = {},
  ): HomeAssistant => {
    const seeds: Seed[] = [
      ['light.bath_mirror', lamp, { supported_color_modes: ['onoff'] }],
      ['light.bath_ceiling', 'off', { supported_color_modes: ['brightness'] }],
      ['light.bath_shower', 'off', { supported_color_modes: ['onoff'] }],
      [
        'climate.bath',
        climate,
        {
          ...(action ? { hvac_action: action } : {}),
          current_temperature: 15.6,
          temperature: 15,
          ...more,
        },
      ],
      ['media_player.bath', player, {}],
    ];
    const hass = house([...SEEDS, ...seeds]);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        ...Object.fromEntries(
          seeds.map(([entity_id]) => [entity_id, { entity_id, area_id: 'bath' }]),
        ),
      },
      areas: { ...hass.areas, bath: area('bath', 'Bathroom') },
    } as unknown as HomeAssistant;
  };
  /** Each row's title and the tone its circle wears. */
  const tones = (card: RoomElement): string[] =>
    [...root(card).querySelectorAll('.am-rows .fv-row')].map((row) => {
      const tone = [...(row.querySelector('.fv-ico')?.classList ?? [])].find((name) =>
        name.startsWith('fv-ico--'),
      );
      return `${row.querySelector('.fv-row__title')?.textContent?.trim()} ${tone?.slice(8)}`;
    });
  const drawn = async (hass: HomeAssistant, show_action = true): Promise<RoomElement> => {
    const card = await room({ area: 'bath', variant: 'photo', show_action }, hass);
    // what the thermostat is doing lands with the Thermostat card's chunk, and the card draws again
    await loadDoing();
    await card.updateComplete;
    return card;
  };

  it('is quiet where nothing is on: the lamps off, the thermostat idle in its mode, the speaker idle', async () => {
    const card = await drawn(bathroom('off', 'heat', 'idle', 'idle'));
    expect(tones(card)).toEqual([
      'Lights neutral',
      'Climate neutral',
      'Media neutral',
      'All devices neutral',
    ]);
    expect(root(card).querySelectorAll('.am-rows .fv-row__sub')[1]?.textContent).toMatch(/^Idle/);
  });

  it('wears each tone while it is on: a lamp lit, the thermostat heating, the speaker playing', async () => {
    const card = await drawn(bathroom('on', 'heat', 'heating', 'playing'));
    expect(tones(card)).toEqual([
      'Lights light',
      'Climate heat',
      'Media media',
      'All devices neutral',
    ]);
  });

  it('reads the thermostat by its mode where it says nothing, by its action where it is not asked to say it', async () => {
    expect(tones(await drawn(bathroom('off', 'heat', '', 'off')))[1]).toBe('Climate heat');
    expect(tones(await drawn(bathroom('off', 'heat', 'idle', 'off'), false))[1]).toBe(
      'Climate neutral',
    );
    expect(tones(await drawn(bathroom('off', 'heat', 'heating', 'off'), false))[1]).toBe(
      'Climate heat',
    );
    // a window open holds it back: the warning its line says
    const open = await drawn(bathroom('off', 'heat', 'idle', 'off', { window_open: true }));
    expect(tones(open)[1]).toBe('Climate warning');
  });

  it('wears the dashed ring where the thermostat or the player is out of reach', async () => {
    const card = await drawn(bathroom('off', 'unavailable', '', 'unavailable'));
    expect(tones(card).slice(1, 3)).toEqual(['Climate off', 'Media off']);
  });

  it('lights the Media row as its head and its count say on: a television idle at its home screen, a speaker paused (#320)', async () => {
    const playing = async (state: string, attributes: Record<string, unknown>) => {
      const hass = bathroom('off', 'heat', 'idle', state);
      const card = await room({ area: 'bath', variant: 'tile', show_action: true }, {
        ...hass,
        states: { ...hass.states, ...states([['media_player.bath', state, attributes]]) },
      } as HomeAssistant);
      await loadDoing();
      await card.updateComplete;
      const head = root(card).querySelector('.fv-card__head .fv-ico');
      return {
        rows: tones(card),
        head: [...(head?.classList ?? [])].find((name) => name.startsWith('fv-ico--')),
        line: root(card).querySelector('.fv-card__sub')?.textContent?.trim(),
        all: [...root(card).querySelectorAll('.am-rows .fv-row__sub')].at(-1)?.textContent?.trim(),
      };
    };
    for (const [state, attributes] of [
      ['idle', { device_class: 'tv' }],
      ['paused', {}],
    ] as const)
      expect(await playing(state, attributes), state).toEqual({
        rows: ['Lights neutral', 'Climate neutral', 'Media media', 'All devices neutral'],
        head: 'fv-ico--accent',
        line: '1 of 5 on · 15.6°',
        all: '1 of 5 on',
      });
    // a speaker idle is at rest, in every one of them
    expect(await playing('idle', {})).toEqual({
      rows: ['Lights neutral', 'Climate neutral', 'Media neutral', 'All devices neutral'],
      head: 'fv-ico--neutral',
      line: '5 devices · 15.6°',
      all: '5 devices',
    });
  });
});

describe('a room as a square (#343)', () => {
  afterEach(() => document.body.replaceChildren());

  /** The den: its climate, two lights (one on), its blinds, a plug. */
  const DEN: readonly Seed[] = [
    temperature('sensor.den_t', '21.4'),
    humidity('sensor.den_h', '46'),
    ['light.den_lamp', 'on', { supported_color_modes: ['onoff'] }],
    ['light.den_ceiling', 'off', { supported_color_modes: ['onoff'] }],
    ['cover.den_blinds', 'open', { current_position: 100, supported_features: 15 }],
    ['switch.den_plug', 'on', { device_class: 'outlet' }],
  ];
  /** The house with the den, its area's own picture where given. */
  const den = (more: readonly Seed[] = [], picture: string | null = null): HomeAssistant => {
    const hass = house([...SEEDS, ...DEN, ...more]);
    return {
      ...hass,
      entities: {
        ...hass.entities,
        ...Object.fromEntries(DEN.map(([entity_id]) => [entity_id, { entity_id, area_id: 'den' }])),
      },
      areas: { ...hass.areas, den: area('den', 'Den', { picture, icon: 'mdi:sofa' }) },
    } as unknown as HomeAssistant;
  };
  /** A ruler for the square: a big figure 18 a character with its unit, 11 at 24, 8 small; a name 8 a letter. */
  const ruler = {
    width: (cls: string, text: string, _unitCls?: string, unit = '') =>
      cls.includes('fv-readout__value')
        ? (text.length + unit.length) * (cls.includes('--l') ? 18 : cls.includes('--m') ? 11 : 8)
        : text.length * 8,
  };
  /** The den as a square, without a picture, and with one of its own (as most of these draw it). */
  const PLAIN = { area: 'den', variant: 'square' } as const;
  const SQUARE = { ...PLAIN, picture: '/local/den.png' } as const;
  const drawn = (config: Partial<RoomCardConfig>, width = 266, hass = den()) =>
    roomAt({ ...SQUARE, ...config }, width, ruler, hass);
  /** The square as drawn: its reading's size and words, its corner's size and what it holds, the name's room. */
  const square = (card: RoomElement) => {
    const shadow = root(card);
    const reading = shadow.querySelector('.rm-square__reading');
    const corner = shadow.querySelector<HTMLElement>('.rm-square__corner');
    return {
      size: reading?.className.match(/fv-readout--(\w+)/)?.[1],
      figure: (reading?.querySelector('.fv-readout__value')?.textContent ?? '')
        .replace(/\s+/g, '')
        .trim(),
      corner: corner ? Number.parseInt(corner.style.width) : 0,
      holds: corner?.querySelector('img')
        ? 'picture'
        : corner?.querySelector('.fv-ico')
          ? 'circle'
          : '',
      named: shadow.querySelector<HTMLElement>('.rm-square__top > h3')?.style.marginInlineEnd ?? '',
    };
  };
  const config = (more: Partial<RoomCardConfig> = {}): RoomCardConfig => ({
    type: 'custom:fluvy-room-card',
    ...SQUARE,
    ...more,
  });

  it('draws the reporter’s anatomy: its name, its reading large, its picture, a hairline, its quick actions', async () => {
    const card = await drawn({ quick_actions: ['lights', 'covers'] });
    const article = root(card).querySelector('article.rm-square')!;
    expect(article).not.toBeNull();
    for (const part of [
      '.rm-hero',
      '.am-area__badge',
      '.am-rows',
      '.rm-controls',
      '.am-area__stats',
    ])
      expect(article.querySelector(part), part).toBeNull();
    expect(article.querySelector('.rm-square__top > h3')?.textContent?.trim()).toBe('Den');
    // its temperature, its words read out: the figure large and its unit
    expect(square(card)).toMatchObject({ size: 'l', figure: 'Temperature21.4°C', corner: 76 });
    expect(article.querySelector('.rm-square__corner img')?.getAttribute('src')).toBe(
      '/local/den.png',
    );
    // its hairline over its rounds, the room's lights and blinds
    const quick = article.querySelector('.rm-square__quick')!;
    expect(quick.classList.contains('rm-square__quick--divider')).toBe(true);
    expect(quick.querySelectorAll('.lt-bulb')).toHaveLength(2);
    // the card is the room's button, its rounds their own
    expect(article.classList.contains('fv-tile--tap')).toBe(true);
    expect(article.querySelector(':scope > .fv-tile__tap')?.getAttribute('aria-label')).toBe('Den');
    const square3 = card as unknown as FluvyRoomCard;
    expect(square3.getGridOptions()).toEqual({ columns: 6, rows: 'auto', min_columns: 3 });
    expect(square3.getCardSize()).toBe(4);
  });

  it('declares one height from its config alone, whatever it holds: 20 taller with its states under their glyphs', () => {
    expect(FluvyRoomCard.layoutHeight(config())).toBe(20 + 76 + 16 + 16 + 44 + 20);
    expect(FluvyRoomCard.layoutHeight(config({ show_quick_states: true }))).toBe(212);
    expect(
      FluvyRoomCard.layoutHeight(
        config({ show_quick_states: true, quick_state_position: 'beside' }),
      ),
    ).toBe(192);
    expect(FluvyRoomCard.layoutHeight(config({ show_quick_actions: false }))).toBe(116);
    // a second readout, no hairline, no picture, a room that holds nothing: as tall
    const holds = holding(den(), config({ area: 'leer' }), { picture: true, admin: true });
    const asked: Partial<RoomCardConfig>[] = [
      { show_second_readout: true },
      { show_divider: false },
      { area: 'leer' },
    ];
    for (const more of asked)
      expect(roomHeight(config(more), holds), JSON.stringify(more)).toBe(192);
    expect(roomHeight({ type: 'custom:fluvy-room-card', ...PLAIN }, holds)).toBe(192);
  });

  it('gives way by measure: the reading never shrinks for the corner, the name is never squeezed by it', async () => {
    const at = async (width: number, more: Partial<RoomCardConfig> = {}) =>
      square(await drawn(more, width));
    // the corner as large as the name and the reading leave it, up to the top's 76, on the 4 grid
    expect(await at(266)).toMatchObject({ size: 'l', corner: 76, holds: 'picture', named: '88px' });
    expect(await at(211)).toMatchObject({ size: 'l', corner: 48, named: '60px' });
    // less than a circle beside them both: the picture beside the name alone, 32, over the reading's line
    expect(await at(172)).toMatchObject({ size: 'l', corner: 32, named: '44px' });
    expect(await at(152)).toMatchObject({ size: 'l', corner: 32 });
    // a long name keeps its line whole: the corner shrinks, then leaves
    expect(await at(211, { name: 'Conservatory' })).toMatchObject({ corner: 48 });
    expect(await at(172, { name: 'Conservatory' })).toMatchObject({
      size: 'l',
      corner: 0,
      named: '',
    });
    // the reading takes its smaller size, then its short unit, where the card would not hold it
    const cold = den([temperature('sensor.den_t', '-12.5')]);
    expect(square(await drawn({}, 152, cold))).toMatchObject({
      size: 'm',
      figure: 'Temperature−12.5°C',
    });
    expect(square(await drawn({}, 112, cold))).toMatchObject({
      size: 'm',
      figure: 'Temperature−12.5°',
    });
  });

  it('reads in a unit of its own (#316): its short form says the unit where it is not the house’s', async () => {
    const cold = den([temperature('sensor.den_t', '-12.5')]);
    // −12.5 °C is 9.5 °F: whole at 266, the degree with its unit where the short form stands in
    expect(square(await drawn({ temperature_unit: 'f' }, 266, cold))).toMatchObject({
      figure: 'Temperature9.5°F',
    });
    expect(square(await drawn({ temperature_unit: 'f' }, 112, cold)).figure).toBe(
      'Temperature9.5°F',
    );
    expect(square(await drawn({ temperature_unit: 'c' }, 112, cold)).figure).toBe(
      'Temperature−12.5°',
    );
  });

  it('keeps its layout out of reach and where it reads nothing: a dash, or the reading’s place kept', async () => {
    const away = den([temperature('sensor.den_t', 'unavailable')]);
    for (const width of [266, 211, 172, 152]) {
      const live = square(await drawn({}, width));
      expect(square(await drawn({}, width, away)), `${width}`).toEqual({
        ...live,
        figure: 'Temperature—',
      });
    }
    // no temperature in the room: what it gives next is its reading — its humidity, else its devices on
    const damp = den([], null);
    const dry = {
      ...damp,
      states: Object.fromEntries(
        Object.entries(damp.states).filter(([id]) => id !== 'sensor.den_t'),
      ),
    } as HomeAssistant;
    expect(square(await drawn({}, 360, dry))).toMatchObject({
      size: 'l',
      figure: 'Humidity46%',
    });
    expect(square(await drawn({ area: 'keller' }, 266))).toMatchObject({
      figure: 'Deviceson0of1',
    });
    // nothing it gives: its place is kept empty, its corner as its neighbours'
    expect(square(await drawn({ area: 'keller', show_count: false }, 266))).toMatchObject({
      size: 'l',
      figure: '',
      corner: 76,
    });
  });

  it('says what its readouts say first, and the second small beside it where asked and where it holds', async () => {
    const listed = await drawn(
      { readouts: ['humidity', 'temperature'], show_second_readout: true },
      360,
    );
    expect(square(listed).figure).toBe('Humidity46%Temperature21.4°C');
    expect(root(listed).querySelector('.rm-square__second')).not.toBeNull();
    // off by default; where it does not hold beside the reading and the corner, it leaves
    expect(root(await drawn({}, 360)).querySelector('.rm-square__second')).toBeNull();
    const narrow = await drawn({ show_second_readout: true }, 266);
    expect(root(narrow).querySelector('.rm-square__second')).toBeNull();
    expect(square(narrow).corner).toBe(76);
    // the lights on of all the room's lights
    expect(square(await drawn({ readouts: ['lights'] }, 360)).figure).toBe('Lights1of2');
  });

  it('stands its quick actions in the line’s columns, or across it; its hairline and its corner as asked', async () => {
    const lefts = (card: RoomElement) =>
      [...root(card).querySelectorAll<HTMLElement>('.lt-bulbs--columns > .lt-bulb')].map(
        (bulb) => bulb.style.left,
      );
    // 226 holds four columns: the room's two rounds in the first two, edge to edge on them
    const columns = await drawn({ quick_actions: ['lights', 'covers'] });
    expect(lefts(columns)).toEqual(['0px', '61px']);
    const across = await drawn({ quick_actions: ['lights', 'covers'], quick_align: 'across' });
    expect(lefts(across)).toEqual([]);
    expect(root(across).querySelectorAll('.lt-bulbs--across > .lt-bulb')).toHaveLength(2);
    // their states: 320 holds four keys; two stand on those columns, each its share on the 4 grid; four are the line's
    const keys = await drawn({ quick_actions: ['lights', 'covers'], show_quick_states: true }, 360);
    expect(lefts(keys)).toEqual(['0px', '83px']);
    const widths = [...root(keys).querySelectorAll<HTMLElement>('.lt-bulbs--columns > .lt-bulb')];
    expect(widths.map((bulb) => bulb.style.width)).toEqual(['72px', '72px']);
    const four = await drawn(
      {
        quick_actions: ['lights', 'covers', 'switch.den_plug', 'light.den_lamp'],
        show_quick_states: true,
      },
      360,
    );
    expect(root(four).querySelectorAll('.lt-bulbs--keys[data-fill-row] > .lt-bulb')).toHaveLength(
      4,
    );
    // no hairline; a photo filling its corner; nothing in the corner
    const bare = await drawn({ show_divider: false, picture_fit: 'cover' });
    expect(root(bare).querySelector('.rm-square__quick--divider')).toBeNull();
    expect(root(bare).querySelector('.rm-square__corner--cover')).not.toBeNull();
    expect(square(await drawn({ show_icon: 'never' }))).toMatchObject({ corner: 0, named: '' });
    // no picture, asked for the picture's look: the room's icon in its circle, where it holds beside the name and the
    // reading, else none
    const plain = (width: number) =>
      roomAt({ ...PLAIN, square_style: 'picture' }, width, ruler, den());
    expect(square(await plain(266))).toMatchObject({ corner: 44, holds: 'circle' });
    expect(square(await plain(172))).toMatchObject({ corner: 0 });
    // no quick actions: no line, no hairline
    const quiet = await drawn({ show_quick_actions: false });
    expect(root(quiet).querySelector('.rm-square__quick')).toBeNull();
  });

  it('draws itself once its chunk lands where it is asked for after its first frame (a config saved in place)', async () => {
    const card = await drawn({ variant: 'photo' });
    expect(root(card).querySelector('.rm-hero')).not.toBeNull();
    card.setConfig(config());
    await card.updateComplete;
    await new Promise((settle) => setTimeout(settle));
    await card.updateComplete;
    expect(root(card).querySelector('.rm-square')).not.toBeNull();
  });

  it('offers the square’s own fields, and none it does not draw', async () => {
    const editor = async (more: Record<string, unknown>, hass = den()) => {
      const element = await FluvyRoomCard.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = hass;
      return drawEditor(element, { type: 'custom:fluvy-room-card', area: 'den', ...more });
    };
    const shown = async (more: Record<string, unknown>, hass = den()) =>
      shownNames(cardForm(await editor(more, hass)).schema);
    const variant = cardForm(await editor({})).schema.flatMap((item) =>
      item.schema ? item.schema : [item],
    );
    expect(
      (
        variant.find((item) => item.name === 'variant')?.selector as {
          select: { options: { value: string }[] };
        }
      ).select.options.map(({ value }) => value),
    ).toEqual(['photo', 'tile', 'row', 'readouts', 'square']);
    const own = await shown({ variant: 'square', picture: '/local/den.png' });
    for (const name of [
      'show_icon',
      'picture_fit',
      'picture',
      'path',
      'show_climate',
      'show_count',
      'show_second_readout',
      'show_quick_actions',
      'quick_align',
      'show_divider',
      'show_quick_states',
    ])
      expect(own, name).toContain(name);
    for (const name of [
      'controls',
      'name_position',
      'readout_style',
      'readout_labels',
      'show_arrow',
      'show_name',
      'tint',
    ])
      expect(own, name).not.toContain(name);
    // the fit acts on a picture: none, or none shown, and it is not offered; the area's own is one
    expect(await shown({ variant: 'square' })).not.toContain('picture_fit');
    expect(
      await shown({ variant: 'square', picture: '/local/den.png', show_icon: 'never' }),
    ).not.toContain('picture_fit');
    expect(await shown({ variant: 'square' }, den([], '/local/den.png'))).toContain('picture_fit');
    // the quick actions' layout and hairline where it draws them
    const quiet = await shown({ variant: 'square', show_quick_actions: false });
    expect(quiet).not.toContain('quick_align');
    expect(quiet).not.toContain('show_divider');
    for (const other of ['photo', 'tile', 'row', 'readouts'])
      for (const name of ['picture_fit', 'show_second_readout', 'quick_align', 'show_divider'])
        expect(await shown({ variant: other }), `${other} ${name}`).not.toContain(name);
    // its readouts' list; the editor shows what the card does where the config says nothing
    expect(listTitles(await editor({ variant: 'square' }))).toEqual(['Quick actions', 'Readouts']);
    expect(roomEditor.defaults(config(), den())).toMatchObject({
      picture_fit: 'contain',
      show_second_readout: false,
      quick_align: 'columns',
      show_divider: true,
    });
    for (const name of ['picture_fit', 'show_second_readout', 'quick_align', 'show_divider'])
      expect(roomEditor.keys).toContain(name);
    document.body.replaceChildren();
  });

  /** The icon look as drawn: its circle (44, the smaller 40, none) and what it draws, its reading, its name's line. */
  const iconic = (card: RoomElement) => {
    const shadow = root(card);
    const circle = shadow.querySelector('.rm-square__line > .fv-ico');
    return {
      lit: shadow.querySelector('article.rm-square')!.classList.contains('is-lit'),
      circle: circle ? (circle.classList.contains('fv-ico--small') ? 40 : 44) : 0,
      glyph: circle ? (circle.querySelector('ha-icon') ? 'home assistant' : 'fluvy') : '',
      size: shadow.querySelector('.rm-square__reading')?.className.match(/fv-readout--(\w+)/)?.[1],
      figure: (shadow.querySelector('.rm-square__reading')?.textContent ?? '').replace(/\s+/g, ''),
      name: shadow.querySelector('.rm-square__named > h3')?.textContent?.trim(),
      second: (shadow.querySelector('.rm-square__named > .rm-square__second')?.textContent ?? '')
        .replace(/\s+/g, '')
        .trim(),
    };
  };
  const ICON = { area: 'den', variant: 'square', square_style: 'icon' } as const;
  const drawnIcon = (config: Partial<RoomCardConfig>, width = 266, hass = den()) =>
    roomAt({ ...ICON, ...config }, width, ruler, hass);

  it('draws the house’s look: the room’s own glyph in its circle, its reading at the line’s end, the card lit while anything is on', async () => {
    const card = await drawnIcon({ quick_actions: ['lights', 'covers'] });
    // the den's `mdi:sofa` is Fluvy's living room; its lamp is on, so the card is a lit tile
    expect(iconic(card)).toEqual({
      lit: true,
      circle: 44,
      glyph: 'fluvy',
      size: 'l',
      figure: 'Temperature21.4°C',
      name: 'Den',
      second: '',
    });
    const article = root(card).querySelector('article.rm-square')!;
    expect(article.classList.contains('fv-tone--accent')).toBe(true);
    for (const part of ['.rm-square__corner', '.fv-plate__img'])
      expect(article.querySelector(part), part).toBeNull();
    // the same hairline and rounds as the picture's look
    expect(article.querySelector('.rm-square__quick--divider')).not.toBeNull();
    expect(article.querySelectorAll('.rm-square__quick .lt-bulb')).toHaveLength(2);
    // nothing on: the card's own surface; an icon of the person's own is drawn as it is
    const dark = den([
      ['light.den_lamp', 'off', { supported_color_modes: ['onoff'] }],
      ['switch.den_plug', 'off', { device_class: 'outlet' }],
      ['cover.den_blinds', 'closed', { current_position: 0, supported_features: 15 }],
    ]);
    expect(iconic(await drawnIcon({}, 266, dark))).toMatchObject({ lit: false, circle: 44 });
    expect(iconic(await drawnIcon({ icon: 'mdi:dumbbell' }))).toMatchObject({
      glyph: 'home assistant',
    });
    // as tall as the picture's look, whatever it holds
    expect(FluvyRoomCard.layoutHeight({ type: 'x', ...ICON })).toBe(
      FluvyRoomCard.layoutHeight(config()),
    );
    expect(FluvyRoomCard.layoutHeight({ type: 'x', ...ICON, show_quick_states: true })).toBe(212);
  });

  it('takes the picture’s look where the room has a picture, the house’s where it has none, unless asked', async () => {
    const picture = root(await roomAt(SQUARE, 266, ruler, den()));
    expect(picture.querySelector('.rm-square__corner img')).not.toBeNull();
    expect(picture.querySelector('.rm-square__line')).toBeNull();
    const area = root(await roomAt(PLAIN, 266, ruler, den([], '/local/den.png')));
    expect(area.querySelector('.rm-square__corner img')).not.toBeNull();
    const none = root(await roomAt(PLAIN, 266, ruler, den()));
    expect(none.querySelector('.rm-square__line > .fv-ico')).not.toBeNull();
    const asked = root(await roomAt({ ...SQUARE, square_style: 'icon' }, 266, ruler, den()));
    expect(asked.querySelector('.rm-square__corner')).toBeNull();
    expect(asked.querySelector('.rm-square__line > .fv-ico')).not.toBeNull();
  });

  it('gives way by measure in the house’s look: the reading’s forms beside the circle, the smaller circle, then none', async () => {
    const at = async (width: number, more: Partial<RoomCardConfig> = {}) =>
      iconic(await drawnIcon(more, width));
    expect(await at(266)).toMatchObject({ circle: 44, size: 'l' });
    expect(await at(211)).toMatchObject({ circle: 44, size: 'l' });
    expect(await at(172)).toMatchObject({ circle: 44, size: 'm', figure: 'Temperature21.4°C' });
    expect(await at(152)).toMatchObject({ circle: 44, size: 'm', figure: 'Temperature21.4°' });
    // the head's smaller circle where the 44 would leave the reading no room, then none
    expect(await at(148)).toMatchObject({ circle: 40, size: 'm', figure: 'Temperature21.4°' });
    expect(await at(140)).toMatchObject({ circle: 0, size: 'm', figure: 'Temperature21.4°C' });
    expect(await at(266, { show_icon: 'never' })).toMatchObject({ circle: 0, size: 'l' });
    // the name has its whole line; out of reach, a dash and the same circle
    expect((await at(152, { name: 'Conservatory' })).name).toBe('Conservatory');
    const away = den([temperature('sensor.den_t', 'unavailable')]);
    for (const width of [266, 211, 172, 152]) {
      const live = iconic(await drawnIcon({}, width));
      expect(iconic(await drawnIcon({}, width, away)), `${width}`).toEqual({
        ...live,
        figure: 'Temperature—',
      });
    }
  });

  it('draws no hairline over a line with no round, and keeps the line’s room, in both looks', async () => {
    // the den holds no fan: nothing of what its list names to draw
    for (const card of [
      await drawn({ quick_actions: ['fans'] }),
      await drawnIcon({ quick_actions: ['fans'] }),
    ]) {
      const quick = root(card).querySelector('.rm-square__quick');
      expect(quick).not.toBeNull();
      expect(quick!.querySelectorAll('.lt-bulb')).toHaveLength(0);
      expect(quick!.classList.contains('rm-square__quick--divider')).toBe(false);
    }
    // the same room with a round to draw keeps its hairline; every square as tall
    const lit = root(await drawnIcon({ quick_actions: ['lights'] }));
    expect(lit.querySelector('.rm-square__quick--divider')).not.toBeNull();
    for (const style of ['picture', 'icon'] as const)
      expect(
        FluvyRoomCard.layoutHeight(config({ square_style: style, quick_actions: ['fans'] })),
      ).toBe(192);
    // a room of sensors alone (no lights, no blinds) by default
    const garden = root(await drawn({ area: 'garten' }));
    expect(garden.querySelector('.rm-square__quick')).not.toBeNull();
    expect(garden.querySelector('.rm-square__quick--divider')).toBeNull();
  });

  it('draws nothing past its edge in a quarter of a phone’s section: the smaller sizes, then no reading, no round', async () => {
    // 83 wide (43 inside): the reading at 20 in its short form; 70 (30 inside): none holds, read out whole
    for (const [width, size] of [
      [83, 's'],
      [70, undefined],
    ] as const) {
      const picture = await drawn({ quick_actions: ['lights'] }, width);
      expect(square(picture).size, `picture ${width}`).toBe(size);
      const icon = await drawnIcon({ quick_actions: ['lights'] }, width);
      expect(iconic(icon), `icon ${width}`).toMatchObject({ circle: 0, size });
      // a line too narrow for a round holds none
      for (const card of [picture, icon])
        expect(root(card).querySelectorAll('.rm-square__quick .lt-bulb')).toHaveLength(0);
    }
    const gone = root(await drawn({}, 70));
    expect(gone.querySelector('.rm-square__reading .fv-sr')?.textContent).toBe(
      'Temperature, 21.4 °C',
    );
    // 84 (44 inside) holds its one round
    const one = await drawn({ quick_actions: ['lights', 'covers'] }, 84);
    expect(root(one).querySelectorAll('.rm-square__quick .lt-bulb')).toHaveLength(1);
  });

  it('says its second readout at the end of its name’s line, where the name leaves it room', async () => {
    expect(iconic(await drawnIcon({ show_second_readout: true })).second).toBe('Humidity46%');
    // a name that takes the line keeps it: the second readout leaves first
    const long = await drawnIcon({ show_second_readout: true, name: 'Conservatory room' }, 172);
    expect(iconic(long)).toMatchObject({ name: 'Conservatory room', second: '' });
  });

  it('offers the square’s look, and the picture’s fields only in the picture’s look', async () => {
    const shown = async (more: Record<string, unknown>, hass = den()) => {
      const element = await FluvyRoomCard.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = hass;
      const drawnEditor = await drawEditor(element, {
        type: 'custom:fluvy-room-card',
        area: 'den',
        ...more,
      });
      return shownNames(cardForm(drawnEditor).schema);
    };
    expect(await shown({ variant: 'square' })).toContain('square_style');
    expect(await shown({ variant: 'photo' })).not.toContain('square_style');
    const icon = await shown({
      variant: 'square',
      square_style: 'icon',
      picture: '/local/den.png',
    });
    expect(icon).not.toContain('picture');
    expect(icon).not.toContain('picture_fit');
    // with no picture, its look is the house's by default: the picture's field shows once the picture's is asked for
    expect(await shown({ variant: 'square' })).not.toContain('picture');
    expect(await shown({ variant: 'square', square_style: 'picture' })).toContain('picture');
    expect(roomEditor.defaults(config(), den())).toMatchObject({ square_style: 'picture' });
    expect(roomEditor.defaults({ type: 'custom:fluvy-room-card', ...PLAIN }, den())).toMatchObject({
      square_style: 'icon',
    });
    expect(roomEditor.keys).toContain('square_style');
    document.body.replaceChildren();
  });
});
