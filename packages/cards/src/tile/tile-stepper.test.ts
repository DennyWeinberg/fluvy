// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig, LovelaceConfigForm } from '@fluvy/core';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { cardsDefined } from '../index.js';
import * as roomEditor from '../room/room-editor.js';
import { shownNames } from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import { tilesHeight } from '../tiles/tiles-card.js';
import * as tilesEditor from '../tiles/tiles-editor.js';
import { FluvyTileCard, type TileCardConfig } from './tile-card.js';
import * as tileEditor from './tile-editor.js';

// every card defined and what the index fetched as it started landed before this file's page goes
afterAll(() => cardsDefined());

/*
 * A number's − and + on its tile (`show_stepper`, 1.27, #297): asked of a tile of a number or a helper and nothing
 * without it; the house's stepper in the form the tile holds — a large tile's at its head's end, a compact one's at its
 * row's, a mini one's in its circle's place — its figure between its halves where it holds, else on the tile's line;
 * each step the entity's own, shown at once and sent once the taps stop; disabled out of reach; the tile's height its
 * config's alone and its own tap what it was; and the editors that offer it where it acts.
 */

const STAMP = '2026-09-17T19:00:00+00:00';
const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
});
/** A preset of the heating, 5 to 30 °C in steps of 0.5. */
const preset = (id: string, name: string, value: string) =>
  state(id, value, { friendly_name: name, min: 5, max: 30, step: 0.5, unit_of_measurement: '°C' });

const STATES = {
  'input_number.comfort': preset('input_number.comfort', 'Comfort', '21.5'),
  'input_number.frost': preset('input_number.frost', 'Frost', '5'),
  'number.delay': state('number.delay', '3', {
    friendly_name: 'Dishwasher start delay',
    min: 0,
    max: 24,
    step: 1,
    unit_of_measurement: 'h',
  }),
  'input_number.boiler': state('input_number.boiler', 'unavailable', { friendly_name: 'Boiler' }),
  'counter.pods': state('counter.pods', '12', { friendly_name: 'Pods', step: 1 }),
  'light.lamp': state('light.lamp', 'on', {
    friendly_name: 'Lamp',
    brightness: 128,
    supported_color_modes: ['brightness'],
  }),
  'sensor.office': state('sensor.office', '21.5', {
    friendly_name: 'Office',
    unit_of_measurement: '°C',
  }),
};

/** The house, with the calls it is sent kept. */
const house = (states: Record<string, unknown> = STATES) => {
  const calls: unknown[][] = [];
  const hass = {
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' } },
    states,
    entities: Object.fromEntries(
      Object.keys(states).map((id) => [id, { entity_id: id, area_id: 'bedroom', device_id: null }]),
    ),
    devices: {},
    areas: { bedroom: { area_id: 'bedroom', name: 'Bedroom', picture: null } },
    user: { id: 'u', is_admin: true },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => path,
    callService: (...call: unknown[]) => (calls.push(call), Promise.resolve()),
  } as unknown as HomeAssistant;
  return { hass, calls };
};

type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

/**
 * The card on the page at `width`, once the numbers' controls have landed. The page lays nothing out: a text is 8 wide
 * a letter, as the Entities card's rows are measured in their tests.
 */
async function draw(config: LovelaceCardConfig, width = 360, hass = house().hass) {
  const card = document.createElement(String(config.type).replace('custom:', '')) as CardElement;
  const inner = card as unknown as {
    width: number;
    ruler: { width: (cls: string, text: string, unitCls?: string, unit?: string) => number };
    nameWidth: (name: string) => number;
  };
  vi.spyOn(inner.ruler, 'width').mockImplementation(
    (_cls, text, _unitCls, unit = '') => (text.length + unit.length) * 8,
  );
  vi.spyOn(inner, 'nameWidth').mockImplementation((name) => name.length * 8);
  card.setConfig(config);
  card.hass = hass;
  inner.width = width;
  document.body.append(card);
  await card.updateComplete;
  await new Promise((resolve) => setTimeout(resolve));
  await card.updateComplete;
  return card;
}

const tile = (entity: string, more: Record<string, unknown> = {}): LovelaceCardConfig => ({
  type: 'custom:fluvy-tile-card',
  entity,
  show_stepper: true,
  ...more,
});
const tiles = (list: readonly unknown[], more: Record<string, unknown> = {}): LovelaceCardConfig =>
  ({ type: 'custom:fluvy-tiles-card', columns: 1, tiles: list, ...more }) as LovelaceCardConfig;
const articles = (card: CardElement): HTMLElement[] => [
  ...card.shadowRoot!.querySelectorAll<HTMLElement>('article.fv-tile'),
];
/** A tile's parts, read in the tile itself or in its card's root. */
const pill = (of: ParentNode): HTMLElement | null => of.querySelector<HTMLElement>('.fv-stepper');
const halves = (of: ParentNode): HTMLButtonElement[] => [
  ...of.querySelectorAll<HTMLButtonElement>('.fv-stepper__half'),
];
const words = (element: Element | null | undefined): string =>
  element?.textContent?.replace(/\s/g, '') ?? '';
const figure = (of: ParentNode): string => words(of.querySelector('.fv-stepper__value'));
const line = (of: ParentNode): string =>
  of.querySelector('.fv-tile__state')?.textContent?.trim() ?? '';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a tile’s − and + are asked for, of a number', () => {
  it('draws none where nothing asks: the tile as it was', async () => {
    const card = await draw({ type: 'custom:fluvy-tile-card', entity: 'input_number.comfort' });
    expect(pill(card.shadowRoot!)).toBeNull();
    expect(line(card.shadowRoot!)).toBe('Bedroom · 21.5 °C');
    const group = await draw(tiles(['input_number.comfort']));
    expect(pill(group.shadowRoot!)).toBeNull();
    expect(line(group.shadowRoot!)).toBe('21.5 °C');
  });

  it('acts for a number or a helper, never a counter, a light or a sensor', async () => {
    for (const entity of ['counter.pods', 'light.lamp', 'sensor.office'])
      for (const size of ['large', 'compact', 'mini'])
        expect(
          pill((await draw(tile(entity, { size }))).shadowRoot!),
          `${entity} ${size}`,
        ).toBeNull();
    for (const entity of ['input_number.comfort', 'number.delay'])
      expect(pill((await draw(tile(entity))).shadowRoot!), entity).not.toBeNull();
  });

  it('a group asks for all its numbers, and a tile says otherwise', async () => {
    const card = await draw(
      tiles(
        [
          'input_number.comfort',
          { entity: 'number.delay', show_stepper: false },
          'light.lamp',
          'input_number.frost',
        ],
        { show_stepper: true },
      ),
    );
    expect(articles(card).map((article) => pill(article) !== null)).toEqual([
      true,
      false,
      false,
      true,
    ]);
    // a tile's own say without its group's
    const one = await draw(
      tiles(['input_number.comfort', { entity: 'number.delay', show_stepper: true }]),
    );
    expect(articles(one).map((article) => pill(article) !== null)).toEqual([false, true]);
  });
});

describe('the form each tile holds', () => {
  it('a large tile: at its head’s end, its figure between its halves where the head holds them', async () => {
    // 360: the circle, and − 21.5 °C + ; the line says the room, the figure once
    const wide = articles(await draw(tile('input_number.comfort')))[0]!;
    const head = wide.querySelector('.fv-tile__head')!;
    expect(head.querySelector('.fv-ico')).not.toBeNull();
    expect(pill(head)?.classList.contains('fv-stepper--value')).toBe(true);
    expect(figure(wide)).toBe('21.5°C');
    expect(line(wide)).toBe('Bedroom');
    // its ruler stays at its foot
    expect(wide.querySelector('fluvy-ruler')).not.toBeNull();
    // 172: the circle and the halves alone, the figure on its line as before
    const half = articles(await draw(tile('input_number.comfort'), 172))[0]!;
    expect(half.querySelector('.fv-tile__head .fv-ico')).not.toBeNull();
    expect(pill(half)?.classList.contains('fv-stepper--value')).toBe(false);
    expect(halves(half)).toHaveLength(2);
    expect(line(half)).toBe('Bedroom · 21.5 °C');
    // 152: the halves across the head, the circle giving way
    const narrow = articles(await draw(tile('input_number.comfort'), 152))[0]!;
    expect(narrow.querySelector('.fv-tile__head .fv-ico')).toBeNull();
    expect(pill(narrow)?.classList.contains('nm-across')).toBe(true);
    // under the halves' own 88, none: the tile as it was
    const least = articles(await draw(tile('input_number.comfort'), 112))[0]!;
    expect(pill(least)).toBeNull();
    expect(least.querySelector('.fv-tile__head .fv-ico')).not.toBeNull();
  });

  it('a compact tile: at its row’s end, the circle giving way before the figure leaves its halves', async () => {
    const compact = (width: number) =>
      draw(tile('input_number.comfort', { size: 'compact' }), width).then(
        (card) => articles(card)[0]!,
      );
    // 360: the circle, the name, − 21.5 °C + ; its line the room
    const wide = await compact(360);
    expect(wide.querySelector(':scope > .fv-ico')).not.toBeNull();
    expect(figure(wide)).toBe('21.5°C');
    expect(line(wide)).toBe('Bedroom');
    expect(wide.lastElementChild?.previousElementSibling).toBe(pill(wide));
    // 266: the figure still between them, the circle's room the name's
    const column = await compact(266);
    expect(column.querySelector(':scope > .fv-ico')).toBeNull();
    expect(figure(column)).toBe('21.5°C');
    // 211: the halves alone, the figure on the line
    const narrow = await compact(211);
    expect(pill(narrow)?.classList.contains('fv-stepper--value')).toBe(false);
    expect(halves(narrow)).toHaveLength(2);
    expect(line(narrow)).toBe('21.5 °C');
    // 172: no room for a control beside a name: the tile as it was
    const half = await compact(172);
    expect(pill(half)).toBeNull();
    expect(half.querySelector(':scope > .fv-ico')).not.toBeNull();
    expect(line(half)).toBe('21.5 °C');
  });

  it('a mini tile: in its circle’s place from 104 wide, its figure on its line', async () => {
    const mini = (width: number) =>
      draw(tile('input_number.comfort', { size: 'mini' }), width).then(
        (card) => articles(card)[0]!,
      );
    const held = await mini(109);
    expect(held.firstElementChild).toBe(pill(held));
    expect(held.querySelector('.fv-ico')).toBeNull();
    expect(pill(held)?.classList.contains('nm-across')).toBe(true);
    expect(line(held)).toBe('21.5 °C');
    expect(pill(await mini(104))).not.toBeNull();
    // three a row on a phone of 360 are 98 each: the tile as it was
    const narrow = await mini(98);
    expect(pill(narrow)).toBeNull();
    expect(narrow.querySelector('.fv-ico')).not.toBeNull();
  });

  it('is laid out for every figure of the group, so a step moves nothing and its pills stand in one column', async () => {
    const card = await draw(
      tiles(['input_number.comfort', 'number.delay', 'input_number.frost'], {
        show_stepper: true,
      }),
    );
    const rooms = articles(card).map(
      (article) => article.querySelector<HTMLElement>('.fv-stepper__value')!.style.width,
    );
    // 30.0 °C at 8 a letter and 4 on either side: 56, the delay's "24 h" in the same room
    expect(rooms).toEqual(['56px', '56px', '56px']);
  });

  it('keeps the tile’s height: its config’s alone, whatever it asks', () => {
    for (const size of ['large', 'compact', 'mini'] as const) {
      const config: TileCardConfig = {
        type: 'custom:fluvy-tile-card',
        entity: 'number.delay',
        size,
      };
      expect(FluvyTileCard.layoutHeight({ ...config, show_stepper: true })).toBe(
        FluvyTileCard.layoutHeight(config),
      );
      const group = { type: 'custom:fluvy-tiles-card', size, tiles: ['number.delay'] };
      expect(tilesHeight({ ...group, show_stepper: true })).toBe(tilesHeight(group));
    }
  });
});

describe('a step', () => {
  const SET = (entity: string, value: number) => [
    entity.split('.')[0],
    'set_value',
    { value },
    { entity_id: entity },
  ];

  it('is the entity’s own, shown at once and sent once the taps stop', async () => {
    const { hass, calls } = house();
    const card = await draw(tile('input_number.comfort', { size: 'compact' }), 360, hass);
    vi.useFakeTimers();
    const [, plus] = halves(card.shadowRoot!);
    plus!.click();
    await card.updateComplete;
    expect(figure(card.shadowRoot!)).toBe('22.0°C');
    expect(calls).toEqual([]);
    // three more taps inside the wait: one call, the last value
    for (let tap = 0; tap < 3; tap += 1) {
      vi.advanceTimersByTime(200);
      halves(card.shadowRoot!)[1]!.click();
      await card.updateComplete;
    }
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(650);
    expect(calls).toEqual([SET('input_number.comfort', 23.5)]);
    // − steps back by the same step
    halves(card.shadowRoot!)[0]!.click();
    await card.updateComplete;
    expect(figure(card.shadowRoot!)).toBe('23.0°C');
    vi.advanceTimersByTime(650);
    expect(calls).toEqual([SET('input_number.comfort', 23.5), SET('input_number.comfort', 23)]);
  });

  it('stays inside the range: at its end a half takes no step', async () => {
    const { hass, calls } = house();
    const card = await draw(tile('input_number.frost', { size: 'compact' }), 360, hass);
    vi.useFakeTimers();
    halves(card.shadowRoot!)[0]!.click();
    vi.advanceTimersByTime(650);
    expect(calls).toEqual([]);
    expect(figure(card.shadowRoot!)).toBe('5.0°C');
  });

  it('moves the line’s figure and the ruler with it, and the ruler’s own choice moves the figure', async () => {
    const { hass, calls } = house();
    const card = await draw(tile('number.delay'), 172, hass);
    vi.useFakeTimers();
    const ruler = () =>
      card.shadowRoot!.querySelector('fluvy-ruler') as unknown as HTMLElement & { value: number };
    halves(card.shadowRoot!)[1]!.click();
    await card.updateComplete;
    expect(line(card.shadowRoot!)).toBe('Bedroom · 4 h');
    expect(ruler().value).toBe(4);
    // a choice on the ruler is sent at once, and is where the next step counts from
    ruler().dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 10 } }));
    await card.updateComplete;
    expect(calls).toEqual([SET('number.delay', 10)]);
    expect(line(card.shadowRoot!)).toBe('Bedroom · 10 h');
    halves(card.shadowRoot!)[1]!.click();
    vi.advanceTimersByTime(650);
    expect(calls).toEqual([SET('number.delay', 10), SET('number.delay', 11)]);
  });

  it('is none out of reach: its halves disabled, a dash for its figure, the pill in its place', async () => {
    const { hass, calls } = house();
    const card = await draw(tile('input_number.boiler', { size: 'compact' }), 360, hass);
    vi.useFakeTimers();
    const article = articles(card)[0]!;
    expect(halves(article).map((half) => half.disabled)).toEqual([true, true]);
    expect(figure(article)).toBe('—');
    expect(line(article)).toBe('Unavailable');
    halves(article)[1]!.click();
    vi.advanceTimersByTime(650);
    expect(calls).toEqual([]);
  });

  it('shares its level with a tile that is its own slider: a drag and a step say one figure', async () => {
    const { hass, calls } = house();
    const card = await draw(tile('number.delay', { size: 'compact', slider: true }), 360, hass);
    // the line's chunk lands on the first tile that asks for it, and the card draws again
    await import('./line.js');
    await new Promise((resolve) => setTimeout(resolve));
    await card.updateComplete;
    vi.useFakeTimers();
    const band = () =>
      card.shadowRoot!.querySelector('fluvy-ruler[look="fill"]') as unknown as HTMLElement & {
        value: number;
      };
    expect(band().value).toBe(3);
    // a step moves the band with the figure, before the number answers
    halves(card.shadowRoot!)[1]!.click();
    await card.updateComplete;
    expect(figure(card.shadowRoot!)).toBe('4h');
    expect(band().value).toBe(4);
    // the figure follows the finger along the band, and the band's choice is where the next step counts from
    band().dispatchEvent(new CustomEvent('fluvy-input', { detail: { value: 9 } }));
    await card.updateComplete;
    expect(figure(card.shadowRoot!)).toBe('9h');
    band().dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 10 } }));
    await card.updateComplete;
    expect(figure(card.shadowRoot!)).toBe('10h');
    halves(card.shadowRoot!)[0]!.click();
    vi.advanceTimersByTime(650);
    expect(calls).toEqual([SET('number.delay', 10), SET('number.delay', 9)]);
  });

  it('leaves the tile’s own tap what it was, and is never the tile’s', async () => {
    const card = await draw(tile('input_number.comfort', { size: 'compact' }));
    const opened: string[] = [];
    card.addEventListener('hass-more-info', (event) =>
      opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId),
    );
    const article = articles(card)[0]!;
    // a press on the pill, a half's or the figure's, is its own
    article.querySelector<HTMLElement>('.fv-stepper__value')!.click();
    halves(article)[1]!.click();
    expect(opened).toEqual([]);
    article.querySelector<HTMLElement>('.fv-tile__tap')!.click();
    expect(opened).toEqual(['input_number.comfort']);
  });
});

describe('the editors offer it where it acts', () => {
  const form = (
    editor: { getConfigForm(): LovelaceConfigForm; defaults: EditorDefaults },
    config: Record<string, unknown>,
  ): string[] => {
    const data = { type: 'custom:fluvy-tile-card', ...config } as LovelaceCardConfig;
    const shown = { ...editor.defaults(data, house().hass), ...data };
    return shownNames(visibleFields(editor.getConfigForm().schema, shown, house().hass));
  };

  it('the tile: for a number or a helper, in every size, off until asked', () => {
    const shows = (config: Record<string, unknown>) =>
      form(tileEditor, config).includes('show_stepper');
    for (const size of ['large', 'compact', 'mini'])
      expect(shows({ entity: 'input_number.comfort', size })).toBe(true);
    expect(shows({ entity: 'number.delay' })).toBe(true);
    for (const entity of ['counter.pods', 'light.lamp', 'sensor.office'])
      expect(shows({ entity }), entity).toBe(false);
    expect(tileEditor.defaults({ type: '' }, house().hass)['show_stepper']).toBe(false);
  });

  it('a group: where it holds a number, and each number’s own say', () => {
    expect(form(tilesEditor, { tiles: ['light.lamp', 'number.delay'] })).toContain('show_stepper');
    expect(form(tilesEditor, { tiles: ['light.lamp'] })).not.toContain('show_stepper');
    expect(tilesEditor.defaults({ type: '' }, house().hass)['show_stepper']).toBe(false);
    const [list] = tilesEditor.lists;
    const fields = (item: Record<string, unknown>) =>
      list!.schemaOf!(item, {}, house().hass).map((field) => field.name);
    expect(fields({ entity: 'number.delay' })).toContain('show_stepper');
    expect(fields({ entity: 'light.lamp' })).not.toContain('show_stepper');
  });

  it('a room’s tiles: never, two a row inside a card hold none beside a name', () => {
    const [list] = roomEditor.lists;
    expect(
      list!.schemaOf!({ entity: 'number.delay' }, {}, house().hass).map((field) => field.name),
    ).not.toContain('show_stepper');
    expect(list!.keys).not.toContain('show_stepper');
  });
});
