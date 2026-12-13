// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { familiesDefined } from '../index.js';
import { itemsHeight, itemsList } from '../items-family.js';
import { TextRuler } from '../shared/fit.js';
import { cardForm, drawEditor, listTitles, shownNames } from '../shared/fixtures/editor.js';
import type { FormHelper } from '../shared/rows-editor.js';
import { FluvyItemsCard, type ItemsCardConfig } from './items-card.js';
import * as itemsEditor from './items-editor.js';

// the items family lands with the index: the card's tag is defined before a page needs it
await familiesDefined;

/*
 * The Items card (#66): the height it declares (its rows, never the list's length), its stub, the list cut to its
 * rows and sorted, the head's count, the empty panel, the rows at rest out of reach, a picture that falls back to the
 * glyph, the list a template gives, the sheet fetched on a tap, and its editor.
 */

const STAMP = '2026-10-26T09:00:00Z';
const state = (entity_id: string, value: string, attributes: Record<string, unknown> = {}) =>
  ({
    entity_id,
    state: value,
    attributes: { friendly_name: entity_id.split('.')[1]!.replace(/_/g, ' '), ...attributes },
    last_changed: STAMP,
    last_updated: STAMP,
  }) as HassEntity;

const flight = (
  callsign: string,
  altitude: number,
  vertical: number,
  distance: number,
  extra: Record<string, unknown> = {},
) => ({
  callsign,
  airport_origin_code_iata: 'AMS',
  airport_destination_code_iata: 'BCN',
  aircraft_model: 'Boeing 737-800',
  aircraft_photo_small: `https://cdn.example/${callsign}.jpg`,
  altitude,
  vertical_speed: vertical,
  distance,
  on_ground: 0,
  ...extra,
});

const FLIGHTS = [
  flight('RYR4PV', 12_500, 2400, 14.1),
  flight('KLM1412', 0, 0, 3.2, { on_ground: 1 }),
  flight('VLG8012', 4200, -1100, 8.7),
];
const DEPARTURES = [
  { line: 'L3', destination: 'Trinitat Nova', due: 5 },
  { line: 'L5', destination: 'Cornellà', due: 2 },
];

/** Appliances as a table (#272): what each draws, has used today and cost, the power in its tone past 1.5 kW. */
const APPLIANCES = [
  { name: 'Dishwasher', room: 'Kitchen', power: 1820.6, energy: 0.8, cost: 0.24, tone: 'warning' },
  { name: 'Heat pump', room: 'Garden', power: 1265, energy: 6.42, cost: 1.93 },
  { name: 'Fridge', room: 'Kitchen', power: 86.2, energy: 0.61, cost: 0.18 },
];

const STATES = [
  state('sensor.flights', '3', { flights: FLIGHTS }),
  state('sensor.appliances', '3', { appliances: APPLIANCES }),
  state('sensor.departures', '2', { departures: DEPARTURES }),
  // a list whose state is no count: the head counts the whole list
  state('sensor.board', 'updated', {
    departures: [...DEPARTURES, { line: 'L1', destination: 'Hospital de Bellvitge', due: 9 }],
  }),
  state('sensor.none', '0', { flights: [] }),
  state('sensor.plain', '7'),
  state('sensor.gone', 'unavailable'),
];

/** A socket that holds each `render_template` subscription, for the test to answer as Home Assistant would. */
function socket() {
  const open: Array<{ template: string; answer: (event: unknown) => void }> = [];
  const connection = {
    subscribeMessage: (answer: (event: unknown) => void, message: { template: string }) => {
      open.push({ template: message.template, answer });
      return Promise.resolve(() => undefined);
    },
  };
  return { connection, open };
}

const house = (
  connection: unknown = socket().connection,
  states: readonly HassEntity[] = STATES,
): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { time_zone: 'UTC' },
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    entities: {},
    devices: {},
    areas: {},
    user: { id: 'u', name: 'Marta', is_admin: true },
    connection,
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => `https://home.example${path}`,
    callService: () => Promise.resolve(),
  }) as unknown as HomeAssistant;

type Inner = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  config: ItemsCardConfig;
  updateComplete: Promise<boolean>;
  getCardSize(): number;
};

async function draw(
  config: Record<string, unknown>,
  width = 360,
  hass: HomeAssistant = house(),
): Promise<Inner> {
  const card = document.createElement('fluvy-items-card') as Inner;
  card.setConfig({ type: 'custom:fluvy-items-card', entity: 'sensor.flights', ...config });
  card.hass = hass;
  card.width = width;
  document.body.append(card);
  await card.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  await card.updateComplete;
  return card;
}

const root = (card: Inner): ShadowRoot => card.shadowRoot!;
const texts = (card: Inner, selector: string): string[] =>
  [...root(card).querySelectorAll(selector)].map((el) => el.textContent?.trim() ?? '');

afterEach(() => document.body.replaceChildren());

describe('the Items card’s height at a 360 column', () => {
  it('is its rows (60, 48 compact, tiles of 76 two a row), never the list’s length', () => {
    const height = (config: Record<string, unknown>) =>
      itemsHeight({ type: 'custom:fluvy-items-card', ...config });
    expect(height({})).toBe(400);
    expect(height({ max_rows: 3 })).toBe(280);
    expect(height({ variant: 'compact' })).toBe(340);
    expect(height({ variant: 'tiles' })).toBe(344);
    expect(height({ variant: 'tiles', max_rows: 4 })).toBe(260);
    expect(height({ variant: 'tiles', max_rows: 1 })).toBe(176);
    // 1 to 20, five where it is no number
    expect(height({ max_rows: 0 })).toBe(160);
    expect(height({ max_rows: 99 })).toBe(1300);
    expect(height({ max_rows: 'many' })).toBe(400);
    expect(FluvyItemsCard.layoutHeight({ type: 'custom:fluvy-items-card', max_rows: 2 })).toBe(220);
  });

  it('holds its list’s box from the config at any width: tiles one a row hold their rows there', () => {
    const box = (config: Record<string, unknown>, columns?: number) =>
      itemsList({ type: 'custom:fluvy-items-card', ...config }, columns);
    expect(box({ max_rows: 3 })).toBe(180);
    expect(box({ max_rows: 3 }, 1)).toBe(180);
    expect(box({ variant: 'tiles', max_rows: 3 })).toBe(160);
    expect(box({ variant: 'tiles', max_rows: 3 }, 1)).toBe(244);
  });

  it('draws that box whatever the list holds — three aircraft, none or out of reach — at its width', async () => {
    const box = async (entity: string, width: number): Promise<string> => {
      const card = await draw({ entity, variant: 'tiles', max_rows: 3 }, width);
      return root(card).querySelector<HTMLElement>('.it-list')!.style.getPropertyValue('--it-min');
    };
    for (const [width, held] of [
      [360, '160px'],
      [328, '160px'],
      [211, '244px'],
    ] as const)
      for (const entity of ['sensor.flights', 'sensor.none', 'sensor.gone'])
        expect(await box(entity, width), `${entity} @ ${width}`).toBe(held);
  });

  it('says its size from it', async () => {
    expect((await draw({})).getCardSize()).toBe(8);
    expect((await draw({ max_rows: 2, variant: 'compact' })).getCardSize()).toBe(4);
  });
});

describe('the Items card’s stub', () => {
  it('takes a flights sensor, else the first sensor', () => {
    const stub = (ids: string[]) => FluvyItemsCard.getStubConfig(undefined, ids).entity;
    expect(stub(['light.a', 'sensor.temperature', 'sensor.flightradar24_current'])).toBe(
      'sensor.flightradar24_current',
    );
    expect(stub(['light.a', 'sensor.temperature'])).toBe('sensor.temperature');
    expect(stub(['light.a'])).toBe('');
  });
});

describe('the Items card’s list', () => {
  it('is the flights nearest first, cut to its rows, the head counting them all from the state', async () => {
    const card = await draw({ max_rows: 2 });
    expect(texts(card, '.fv-row__title')).toEqual(['KLM1412', 'VLG8012']);
    expect(texts(card, '.fv-card__title')).toEqual(['Flights nearby']);
    expect(texts(card, '.fv-card__sub')).toEqual(['3 aircraft']);
    // a state that is no count: the whole list's length, not the rows'
    const board = await draw({ entity: 'sensor.board', item_name: 'line', max_rows: 1 });
    expect(texts(board, '.fv-row__title')).toEqual(['L3']);
    expect(texts(board, '.fv-card__sub')).toEqual(['3 items']);
  });

  it('is sorted as asked, with the sensor’s order where no field is named', async () => {
    const card = await draw({ sort: 'altitude', sort_order: 'descending' });
    expect(texts(card, '.fv-row__title')).toEqual(['RYR4PV', 'VLG8012', 'KLM1412']);
    expect(texts(card, '.fv-row__value')).toEqual(['12,500 ft', '4,200 ft', 'On ground']);
    // the arrows: climbing, descending, none on the ground
    expect(
      [...root(card).querySelectorAll('.fv-row__value')].map((value) =>
        Boolean(value.querySelector('svg')),
      ),
    ).toEqual([true, true, false]);
    const kept = await draw({ sort: '' });
    expect(texts(kept, '.fv-row__title')).toEqual(['RYR4PV', 'KLM1412', 'VLG8012']);
  });

  it('is a list of the person’s own, mapped field by field, counted as items', async () => {
    const card = await draw({
      entity: 'sensor.departures',
      item_name: '{line} → {destination}',
      item_value: 'due',
      item_unit: 'min',
      sort: 'due',
    });
    expect(texts(card, '.fv-row__title')).toEqual(['L5 → Cornellà', 'L3 → Trinitat Nova']);
    expect(texts(card, '.fv-row__value')).toEqual(['2 min', '5 min']);
    expect(texts(card, '.fv-card__title')).toEqual(['departures']);
    expect(texts(card, '.fv-card__sub')).toEqual(['2 items']);
    expect(
      texts(await draw({ entity: 'sensor.departures', show_count: false }), '.fv-card__sub'),
    ).toEqual([]);
    expect(texts(await draw({ subtitle: 'Overhead' }), '.fv-card__sub')).toEqual(['Overhead']);
  });

  it('is the list a template gives, nothing while Home Assistant has not answered', async () => {
    const { connection, open } = socket();
    const card = await draw(
      {
        entity: 'sensor.plain',
        items_template: "{{ state_attr('sensor.departures', 'departures') }}",
        item_name: 'line',
        item_value: 'due',
      },
      360,
      house(connection),
    );
    expect(open.map((entry) => entry.template)).toEqual([
      "{{ state_attr('sensor.departures', 'departures') }}",
    ]);
    expect(root(card).querySelectorAll('.fv-row')).toHaveLength(0);
    expect(root(card).querySelector('.fv-empty-state')).toBeNull();
    open[0]!.answer({ result: DEPARTURES });
    await card.updateComplete;
    expect(texts(card, '.fv-row__title')).toEqual(['L3', 'L5']);
    // the sensor's state is the count, as the card is told
    expect(texts(card, '.fv-card__sub')).toEqual(['7 items']);
    open[0]!.answer({ result: 'not a list' });
    await card.updateComplete;
    expect(root(card).querySelector('.fv-empty-state')).not.toBeNull();
  });

  it('shows the empty panel where nothing is listed, in the preset’s words or the config’s', async () => {
    const card = await draw({ entity: 'sensor.none' });
    expect(texts(card, '.fv-empty-state__text')).toEqual(['No aircraft nearby']);
    expect(root(card).querySelector('.it-list.is-empty')).not.toBeNull();
    expect(texts(card, '.fv-card__sub')).toEqual(['0 aircraft']);
    const own = await draw({ entity: 'sensor.none', empty_text: 'Clear skies' });
    expect(texts(own, '.fv-empty-state__text')).toEqual(['Clear skies']);
    const plain = await draw({ entity: 'sensor.plain' });
    expect(texts(plain, '.fv-empty-state__text')).toEqual(['Nothing listed']);
    expect(texts(plain, '.fv-card__sub')).toEqual(['7 items']);
  });

  it('sets the panel in the middle of the box on the 4 grid, and its words alone in a box shorter than it', async () => {
    const box = async (config: Record<string, unknown>) => {
      const list = root(
        await draw({ entity: 'sensor.none', ...config }),
      ).querySelector<HTMLElement>('.it-list')!;
      return [list.classList.contains('is-short'), list.style.getPropertyValue('--it-inset')];
    };
    // three rows (180): 30 above the 120 panel would leave the grid, 28 does not
    expect(await box({ max_rows: 3 })).toEqual([false, '28px']);
    expect(await box({ max_rows: 4 })).toEqual([false, '60px']);
    // one compact row (48): the words alone
    expect(await box({ variant: 'compact', max_rows: 1 })).toEqual([true, '0px']);
  });
});

describe('the Items card drawn', () => {
  it('keeps its rows out of reach: dashes in resting rings, as many as it declares', async () => {
    const card = await draw({ entity: 'sensor.gone', max_rows: 4 });
    expect(root(card).querySelector('.fv-card')!.classList.contains('is-unavailable')).toBe(true);
    expect(root(card).querySelectorAll('.fv-row.is-unavailable')).toHaveLength(4);
    expect(root(card).querySelectorAll('.fv-row .fv-ico--off')).toHaveLength(4);
    expect(texts(card, '.fv-row__value')).toEqual(['—', '—', '—', '—']);
    expect(texts(card, '.fv-card__sub')).toEqual(['Unavailable']);
    expect(root(card).querySelector('.fv-empty-state')).toBeNull();
    const tiles = await draw({ entity: 'sensor.gone', variant: 'tiles', max_rows: 3 });
    expect(tiles.shadowRoot!.querySelectorAll('.it-tile.is-unavailable')).toHaveLength(3);
  });

  it('keeps its preset out of reach: what the config names, else what its list was last drawn by', async () => {
    const icons = (card: Inner): string[] =>
      [...root(card).querySelectorAll<HTMLElement & { icon?: string }>('.fv-row ha-icon')].map(
        (el) => el.icon ?? '',
      );
    // nothing known of the list: the plain list, the sensor's name over its state
    const plain = await draw({ entity: 'sensor.gone', max_rows: 2 });
    expect(texts(plain, '.fv-card__title')).toEqual(['gone']);
    // the config names the flights' list
    const named = await draw({ entity: 'sensor.gone', attribute: 'flights', max_rows: 2 });
    expect(texts(named, '.fv-card__title')).toEqual(['Flights nearby']);
    expect(icons(named)).toEqual(['mdi:airplane', 'mdi:airplane']);
    // a list drawn as flights while its sensor answered keeps them once it is out of reach, as Home Assistant writes
    // it: its state unavailable, its list gone
    const live = house();
    const card = await draw({ entity: 'sensor.flights', max_rows: 2 }, 360, live);
    expect(texts(card, '.fv-card__title')).toEqual(['Flights nearby']);
    const away = house(undefined, [
      ...STATES.filter((s) => s.entity_id !== 'sensor.flights'),
      state('sensor.flights', 'unavailable'),
    ]);
    card.hass = away;
    await card.updateComplete;
    expect(texts(card, '.fv-card__title')).toEqual(['Flights nearby']);
    expect(texts(card, '.fv-row__value')).toEqual(['—', '—']);
    expect(icons(card)).toEqual(['mdi:airplane', 'mdi:airplane']);
    // a card asked for no preset never takes one back
    const none = await draw({ entity: 'sensor.flights', preset: 'none', max_rows: 2 }, 360, away);
    expect(texts(none, '.fv-card__title')).toEqual(['flights']);
  });

  it('shows a flight’s photo in its circle, and its glyph where the photo will not load', async () => {
    const card = await draw({ max_rows: 1 });
    const img = root(card).querySelector<HTMLImageElement>('.it-pic img')!;
    expect(img.getAttribute('src')).toBe('https://cdn.example/KLM1412.jpg');
    img.dispatchEvent(new Event('error'));
    await card.updateComplete;
    expect(root(card).querySelector('.it-pic')).toBeNull();
    expect(root(card).querySelector('.fv-row .fv-ico')).not.toBeNull();
    const hidden = await draw({ max_rows: 1, show_image: false });
    expect(root(hidden).querySelector('.it-pic')).toBeNull();
    // Home Assistant's own paths go through `hassUrl`
    const own = await draw({
      entity: 'sensor.departures',
      item_image: 'picture',
      items_template: undefined,
      max_rows: 1,
    });
    expect(root(own).querySelector('.it-pic')).toBeNull();
  });

  it('draws its items bare where asked (#311): no circle, no picture, the head’s own kept, the rows as tall', async () => {
    const circles = (card: Inner): number =>
      root(card).querySelectorAll(':is(.fv-row, .it-tile) > :is(.fv-ico, .it-pic)').length;
    for (const variant of ['rows', 'compact', 'tiles'] as const) {
      const shown = await draw({ variant });
      const bare = await draw({ variant, show_item_icon: false });
      expect(circles(shown), variant).toBeGreaterThan(0);
      expect(circles(bare), variant).toBe(0);
      // the head keeps its circle
      expect(root(bare).querySelector('.fv-card__head > .fv-ico'), variant).not.toBeNull();
      if (variant !== 'tiles')
        expect(root(bare).querySelectorAll('.fv-row--bare'), variant).toHaveLength(3);
    }
    // out of reach, its resting rows bare too
    const dead = await draw({ entity: 'sensor.gone', show_item_icon: false });
    expect(circles(dead)).toBe(0);
    expect(root(dead).querySelectorAll('.fv-row--bare').length).toBeGreaterThan(0);
    expect(FluvyItemsCard.layoutHeight({ type: 'x', show_item_icon: false })).toBe(
      FluvyItemsCard.layoutHeight({ type: 'x' }),
    );
  });

  it('draws compact rows of the name and the value, and tiles of its circle, name and value', async () => {
    const compact = await draw({ variant: 'compact' });
    expect(root(compact).querySelectorAll('.fv-row--compact')).toHaveLength(3);
    expect(root(compact).querySelectorAll('.fv-row__sub')).toHaveLength(0);
    expect(root(compact).querySelectorAll('.it-pic')).toHaveLength(0);
    const tiles = await draw({ variant: 'tiles' });
    expect(root(tiles).querySelectorAll('.it-tile')).toHaveLength(3);
    expect(texts(tiles, '.fv-tile__name')).toEqual(['KLM1412', 'VLG8012', 'RYR4PV']);
    expect(texts(tiles, '.fv-tile__state')).toEqual(['On ground', '4,200 ft', '12,500 ft']);
    expect(root(tiles).querySelectorAll('.it-tile[role="button"]')).toHaveLength(3);
    expect(
      root(await draw({ variant: 'tiles', item_tap: 'none' })).querySelectorAll('[role="button"]'),
    ).toHaveLength(0);
  });

  it('gives its tiles’ arrows away before their circles, and the arrows back once the circles have gone', async () => {
    // happy-dom lays nothing out: words of 7 a letter
    const width = vi
      .spyOn(TextRuler.prototype, 'width')
      .mockImplementation((_cls: string, text: string) => text.length * 7);
    const glyphs = (card: Inner): number =>
      root(card).querySelectorAll('.fv-tile__state > svg').length;
    // two a row at 360: each tile's value holds beside its photo only without its arrow
    const wide = await draw({ variant: 'tiles' }, 360);
    expect(root(wide).querySelectorAll('.it-tile .it-pic')).toHaveLength(3);
    expect(glyphs(wide)).toBe(0);
    // one a row in a narrow column: the words take the tile, the arrows are back
    const narrow = await draw({ variant: 'tiles' }, 160);
    expect(root(narrow).querySelectorAll('.it-tile .it-pic, .it-tile .fv-ico')).toHaveLength(0);
    expect(glyphs(narrow)).toBe(2);
    width.mockRestore();
  });

  it('gives a compact row’s name its least from the value, every row’s together: its arrow, its unit, its place', async () => {
    // happy-dom lays nothing out: words of 7 a letter; the flights' widest ends a row at 83 ("↗ 88,888 ft")
    const width = vi
      .spyOn(TextRuler.prototype, 'width')
      .mockImplementation((_cls: string, text: string) => text.length * 7);
    const glyphs = (card: Inner): number =>
      root(card).querySelectorAll('.fv-row__value > svg').length;
    const under = (card: Inner): number => root(card).querySelectorAll('.fv-row--stack').length;
    // 180 of content: without the circles, the names keep 48 beside the whole values
    const wide = await draw({ variant: 'compact' }, 220);
    expect([glyphs(wide), under(wide)]).toEqual([2, 0]);
    // 140: the arrows go, every row's, the units stay
    const narrower = await draw({ variant: 'compact' }, 180);
    expect([glyphs(narrower), under(narrower)]).toEqual([0, 0]);
    expect(texts(narrower, '.fv-row__value')).toEqual(['On ground', '4,200 ft', '12,500 ft']);
    // half a section (112): not even bare ("On ground" has no unit to give) — the values go under the names, whole
    const half = await draw({ variant: 'compact' }, 152);
    expect([glyphs(half), under(half)]).toEqual([2, 3]);
    expect(root(half).querySelectorAll('.fv-row--compact')).toHaveLength(3);
    // a mapped figure with its unit says it bare before it leaves the name's line
    const due = await draw(
      {
        entity: 'sensor.departures',
        variant: 'compact',
        item_name: '{line}',
        item_value: 'due',
        item_unit: 'min',
      },
      120,
    );
    expect([texts(due, '.fv-row__value'), under(due)]).toEqual([['5', '2'], 0]);
    width.mockRestore();
  });

  it('opens an item’s sheet on a tap, its chunk fetched the first time, unless the tap does nothing', async () => {
    const card = await draw({});
    root(card).querySelector<HTMLElement>('.fv-row--tap')!.click();
    await vi.waitFor(() =>
      expect(
        root(card).querySelector('fluvy-items-sheet')?.shadowRoot?.querySelector('dialog'),
      ).toBeTruthy(),
    );
    expect(
      root(card).querySelector('fluvy-items-sheet')!.shadowRoot!.querySelector('.fv-sheet__title')!
        .textContent,
    ).toBe('KLM1412');
    const still = await draw({ item_tap: 'none' });
    expect(root(still).querySelector('.fv-row--tap')).toBeNull();
  });

  it('keeps its item while the list moves under it, and says so once the item has left', async () => {
    const card = await draw({ max_rows: 2 });
    root(card).querySelectorAll<HTMLElement>('.fv-row--tap')[1]!.click();
    const title = (): string | null | undefined =>
      root(card)
        .querySelector('fluvy-items-sheet')
        ?.shadowRoot?.querySelector('.fv-sheet__title')
        ?.textContent?.trim();
    await vi.waitFor(() => expect(title()).toBe('VLG8012'));
    // VLG8012 flies off, past the rows the card shows: the sheet still shows it
    const moved = STATES.map((s) =>
      s.entity_id === 'sensor.flights'
        ? state('sensor.flights', '3', {
            flights: FLIGHTS.map((f) => (f.callsign === 'VLG8012' ? { ...f, distance: 21.4 } : f)),
          })
        : s,
    );
    card.hass = house(undefined, moved);
    await card.updateComplete;
    expect(texts(card, '.fv-row__title')).toEqual(['KLM1412', 'RYR4PV']);
    await vi.waitFor(() => expect(title()).toBe('VLG8012'));
    // gone from the sensor's list: the sheet says nothing is listed
    const gone = STATES.map((s) =>
      s.entity_id === 'sensor.flights'
        ? state('sensor.flights', '2', {
            flights: FLIGHTS.filter((f) => f.callsign !== 'VLG8012'),
          })
        : s,
    );
    card.hass = house(undefined, gone);
    await card.updateComplete;
    await vi.waitFor(() => expect(title()).toBe('Flights nearby'));
  });

  it('is the head’s own button for the sensor’s details', async () => {
    const card = await draw({});
    expect(root(card).querySelector('.fv-card__head .fv-card__tap')).not.toBeNull();
  });
});

describe('several values a row (#272)', () => {
  const TABLE = {
    entity: 'sensor.appliances',
    preset: 'none',
    item_secondary: 'room',
    item_values: [
      { value: 'power', name: 'Power', unit: 'W', decimals: 0, color: '{tone}' },
      { value: 'energy', name: 'Today', unit: 'kWh', decimals: 2 },
      { value: '£{cost}', name: 'Cost', decimals: 2 },
    ],
    show_columns: true,
  };
  /** Each row's values, and the widths of its columns. */
  const values = (card: Inner): string[][] =>
    [...root(card).querySelectorAll('.fv-row')].map((row) =>
      [...row.querySelectorAll('.fv-row__value')].map((value) => value.textContent?.trim() ?? ''),
    );
  const widths = (card: Inner): string[][] =>
    [...root(card).querySelectorAll('.fv-row')].map((row) =>
      [...row.querySelectorAll<HTMLElement>('.it-col')].map((value) => value.style.width),
    );
  /** happy-dom lays nothing out: words of 7 a letter, so the columns are 49, 56 and 35 (164 with their gaps). */
  const letters = () =>
    vi
      .spyOn(TextRuler.prototype, 'width')
      .mockImplementation((_cls: string, text: string) => text.length * 7);

  it('declares a heading row more where its rows end in the values it lists and asks for their headings', () => {
    const height = (config: Record<string, unknown>) =>
      itemsHeight({ type: 'custom:fluvy-items-card', max_rows: 3, ...config });
    expect(height({ item_values: ['power'], show_columns: true })).toBe(300);
    expect(height({ item_values: ['power'] })).toBe(280);
    expect(height({ item_value: 'power', show_columns: true })).toBe(280);
    expect(height({ item_values: ['power'], show_columns: true, variant: 'compact' })).toBe(244);
    expect(height({ item_values: ['power'], show_columns: true, variant: 'tiles' })).toBe(260);
    // a preset draws the rows, and no headings: one asked for, or the flights its attribute names
    expect(height({ item_values: ['power'], show_columns: true, preset: 'flights' })).toBe(280);
    expect(height({ item_values: ['power'], show_columns: true, attribute: 'flights' })).toBe(280);
    expect(
      height({ item_values: ['power'], show_columns: true, attribute: 'flights', preset: 'none' }),
    ).toBe(300);
  });

  it('ends each row in its values, each column as wide as its widest over the list, under its heading, in its colour', async () => {
    const width = letters();
    const card = await draw(TABLE, 440);
    expect(values(card)).toEqual([
      ['1,821 W', '0.80 kWh', '£0.24'],
      ['1,265 W', '6.42 kWh', '£1.93'],
      ['86 W', '0.61 kWh', '£0.18'],
    ]);
    expect(widths(card)).toEqual(Array.from({ length: 3 }, () => ['49px', '56px', '35px']));
    expect(texts(card, '.it-heads > .fv-label')).toEqual(['Power', 'Today', 'Cost']);
    expect(
      [...root(card).querySelectorAll<HTMLElement>('.it-heads > .fv-label')].map(
        (h) => h.style.width,
      ),
    ).toEqual(['49px', '56px', '35px']);
    // the dishwasher's power in the warning's ink, the rest in the value's
    const inks = [...root(card).querySelectorAll('.it-col')].map((cell) =>
      cell.hasAttribute('data-ink'),
    );
    expect(inks).toEqual([true, false, false, false, false, false, false, false, false]);
    // room enough for the circles; a reader hears each value after its name
    expect(root(card).querySelectorAll('.fv-row > .fv-ico')).toHaveLength(3);
    expect(root(card).querySelector('.fv-row')!.getAttribute('aria-label')).toBe(
      'Dishwasher · Kitchen · Power 1,821 W · Today 0.80 kWh · Cost £0.24',
    );
    width.mockRestore();
  });

  it('gives way: the circles, the names down to 64, the columns from the last, then the value under the name', async () => {
    const width = letters();
    const laid = async (content: number, config: Record<string, unknown> = {}) => {
      const card = await draw({ ...TABLE, ...config }, content + 40);
      return {
        columns: values(card)[0],
        heads: texts(card, '.it-heads > .fv-label'),
        circles: root(card).querySelectorAll('.fv-row > .fv-ico').length,
        under: root(card).querySelectorAll('.fv-row--stack').length,
      };
    };
    // 260: three columns leave the names 84 without their circles
    expect(await laid(260)).toEqual({
      columns: ['1,821 W', '0.80 kWh', '£0.24'],
      heads: ['Power', 'Today', 'Cost'],
      circles: 0,
      under: 0,
    });
    // 210: three would leave 34, two leave 81
    expect(await laid(210)).toMatchObject({
      columns: ['1,821 W', '0.80 kWh'],
      heads: ['Power', 'Today'],
    });
    // 170: one, beside names of 109 (a row of one value, as `item_value` draws it)
    const one = await laid(170);
    expect(one).toMatchObject({ columns: ['1,821 W'], heads: ['Power'], under: 0 });
    // 140: one would leave the names 79, under the rows' 96: the value under the name
    expect(await laid(140)).toMatchObject({ columns: ['1,821 W'], heads: ['Power'], under: 3 });
    // a line's first part is never cut for a column: "Kitchen and garage" (126) keeps two at 260
    expect(await laid(260, { item_secondary: '{room} and garage' })).toMatchObject({
      columns: ['1,821 W', '0.80 kWh'],
    });
    width.mockRestore();
  });

  it('says its first value on compact rows and tiles, in its colour, with no headings', async () => {
    const compact = await draw({ ...TABLE, variant: 'compact' });
    expect(texts(compact, '.fv-row__value')).toEqual(['1,821 W', '1,265 W', '86 W']);
    expect(root(compact).querySelector('.fv-row__value')!.hasAttribute('data-ink')).toBe(true);
    expect(root(compact).querySelector('.it-heads')).toBeNull();
    const tiles = await draw({ ...TABLE, variant: 'tiles' });
    expect(texts(tiles, '.fv-tile__state')).toEqual(['1,821 W', '1,265 W', '86 W']);
    expect(
      [...root(tiles).querySelectorAll('.fv-tile__state')].map((state) =>
        state.hasAttribute('data-ink'),
      ),
    ).toEqual([true, false, false]);
  });

  it('keeps its headings out of reach, a dash in every column', async () => {
    const card = await draw({ ...TABLE, entity: 'sensor.gone', max_rows: 2 }, 440);
    expect(values(card)).toEqual([
      ['—', '—', '—'],
      ['—', '—', '—'],
    ]);
    expect(texts(card, '.it-heads > .fv-label')).toEqual(['Power', 'Today', 'Cost']);
    expect(root(card).querySelector('[data-ink]')).toBeNull();
  });

  it('says the named values first in an item’s sheet', async () => {
    const card = await draw(TABLE);
    root(card).querySelector<HTMLElement>('.fv-row--tap')!.click();
    const labels = (): string[] =>
      [
        ...(root(card)
          .querySelector('fluvy-items-sheet')
          ?.shadowRoot?.querySelectorAll('.is-field__label') ?? []),
      ].map((label) => label.textContent?.trim() ?? '');
    await vi.waitFor(() => expect(labels()).toEqual(['Power', 'Today', 'Cost', 'Name', 'Room']));
  });
});

describe('the Items card’s editor', () => {
  const shown = async (config: Record<string, unknown>): Promise<string[]> =>
    shownNames(
      cardForm(
        await drawEditor(await FluvyItemsCard.getConfigElement(), {
          type: 'custom:fluvy-items-card',
          ...config,
        }),
      ).schema,
    );

  it('hides the mapped fields under a preset, and the pictures in compact rows', async () => {
    expect(await shown({ preset: 'flights' })).not.toContain('item_name');
    expect(await shown({ preset: 'none' })).toContain('item_name');
    expect(await shown({})).toContain('item_url');
    expect(await shown({ variant: 'compact' })).not.toContain('show_image');
    expect(await shown({ variant: 'tiles' })).toContain('show_image');
    // no pictures to show where the items' circles are hidden (#311)
    expect(await shown({})).toContain('show_item_icon');
    expect(await shown({ show_item_icon: false })).not.toContain('show_image');
  });

  it('edits the values value by value, the columns’ headings at their head, where no preset draws the items (#272)', async () => {
    const editor = async (config: Record<string, unknown>) =>
      drawEditor(await FluvyItemsCard.getConfigElement(), {
        type: 'custom:fluvy-items-card',
        preset: 'none',
        ...config,
      });
    const heads = (drawn: Awaited<ReturnType<typeof editor>>): string[] =>
      shownNames(
        drawn.shadowRoot!.querySelector<HTMLElement & { schema: [] }>('.list .list__fields')
          ?.schema ?? [],
      );
    const listed = await editor({ item_values: ['power', 'energy'] });
    expect(listTitles(listed)).toEqual(['Values']);
    expect(heads(listed)).toEqual(['show_columns']);
    // the list wins: the single value and its unit have nothing to do beside it
    expect(shownNames(cardForm(listed).schema)).not.toContain('item_value');
    expect(shownNames(cardForm(listed).schema)).not.toContain('show_columns');
    expect(await shown({ preset: 'none' })).toContain('item_value');
    // the headings stand over rows alone, and only over values listed
    expect(heads(await editor({ item_values: ['power'], variant: 'compact' }))).toEqual([]);
    expect(heads(await editor({}))).toEqual([]);
    // a preset draws its own rows
    expect(listTitles(await editor({ preset: 'flights' }))).toEqual([]);
  });

  it('offers the sensor’s lists as the attribute, and says what automatic found', async () => {
    const choices = itemsEditor.choices!({ type: '', entity: 'sensor.flights' }, house());
    expect(choices['attribute']?.map((option) => option.value)).toEqual(['auto', 'flights']);
    expect(itemsEditor.choices!({ type: '', entity: 'sensor.plain' }, house())).toEqual({});
    // the card's helper is told what the form holds and the house (the base editor hands both over)
    const helper = itemsEditor.getConfigForm().computeHelper as FormHelper;
    const key = (k: string) => k;
    expect(helper({ name: 'preset' }, key, { entity: 'sensor.flights' }, house())).toBe(
      'Automatic found flights: a FlightRadar24 sensor',
    );
    expect(helper({ name: 'preset' }, key, { entity: 'sensor.departures' }, house())).toBe(
      'Automatic found no preset: the fields below map the items',
    );
    expect(helper({ name: 'preset' }, key, { preset: 'none' }, house())).toBeUndefined();
    expect(helper({ name: 'item_value' }, key, {}, house())).toContain('{a|b}');
  });
});
