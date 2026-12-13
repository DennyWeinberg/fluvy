// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import type { TextRuler } from '../shared/fit.js';

/*
 * The Readouts card's row, laid out from what it measures (1.27, #294, requested by @Gnomi2): three readouts on one
 * row in a phone's column, where 88 a column, fixed, laid them two and one; what does not hold its column gives way —
 * the names' tracking, the figures' size, their arrows, their unit — before a column goes.
 */

beforeAll(() => cardsDefined());
afterEach(() => document.body.replaceChildren());

/**
 * A stand-in for the card's ruler: a name's letters at 8 (7 untracked), a figure's with its unit at 12, 10 and 8 at
 * m, s and xs. "Vochtigheid" is 88 (77 untracked); "24,5 °C" is 72, 60 and 48.
 */
const ruler = {
  width(cls: string, text: string, _unitCls?: string, unit = ''): number {
    if (cls.includes('fv-readout__label')) return text.length * (cls.includes('untracked') ? 7 : 8);
    const pace = cls.includes('fv-readout--xs') ? 8 : cls.includes('fv-readout--s') ? 10 : 12;
    return (text.length + unit.length) * pace;
  },
  clear() {},
} as unknown as TextRuler;

const STAMP = '2026-09-17T19:00:00+00:00';
const reading = (id: string, name: string, state: string, unit = '°C'): HassEntity => ({
  entity_id: id,
  state,
  attributes: { friendly_name: name, unit_of_measurement: unit, device_class: 'temperature' },
  last_changed: STAMP,
  last_updated: STAMP,
  context: { id: '', parent_id: null, user_id: null },
});

/** The reporter's Kantoor: what his thermostat is set to and reads, and the room's humidity. */
const KANTOOR = [
  reading('sensor.doel', 'Doel', '24.5'),
  reading('sensor.huidig', 'Huidig', '14.9'),
  reading('sensor.vochtigheid', 'Vochtigheid', '58', '%'),
];
/** Three thermometers of the house, named short. */
const HOUSE = [
  reading('sensor.hall', 'Hall', '19.8'),
  reading('sensor.garden', 'Garden', '11.4'),
  reading('sensor.loft', 'Loft', '23.6'),
];

const house = (states: readonly HassEntity[]): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' }, time_zone: 'UTC' },
    states: Object.fromEntries(states.map((state) => [state.entity_id, state])),
    entities: {},
    devices: {},
    areas: {},
    themes: { darkMode: false },
    localize: (key: string) => key,
    formatEntityState: (state: { state: string }) => state.state,
    callWS: async () => ({}),
  }) as unknown as HomeAssistant;

type Drawn = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
};

/**
 * The card at a width, on the stand-in ruler, its readings' arrows as their history would draw them (`trends`: a
 * reading rising, by its entity).
 */
const draw = async (
  states: readonly HassEntity[],
  width: number,
  config: object = {},
  trends: readonly string[] = [],
): Promise<Drawn> => {
  const card = document.createElement('fluvy-readouts-card') as Drawn;
  Object.assign(card, { ruler });
  const baselines = (card as unknown as { baselines: Map<string, unknown> }).baselines;
  for (const id of trends)
    baselines.set(`${id}|6`, { at: Date.now(), baseline: { base: 0, range: 50 } });
  card.setConfig({
    type: 'custom:fluvy-readouts-card',
    entities: states.map((state) => state.entity_id),
    ...config,
  });
  card.hass = house(states);
  card.width = width;
  document.body.append(card);
  await card.updateComplete;
  return card;
};

/** What the row drew: its columns, and each readout's size, label, figure and whether it takes the whole row. */
const row = (card: Drawn) => {
  const strip = card.shadowRoot!.querySelector<HTMLElement>('.hm-stats')!;
  return {
    columns: Number(/repeat\((\d+)/.exec(strip.style.gridTemplateColumns)?.[1]),
    cells: [...strip.querySelectorAll('.hm-stat')].map((cell) => ({
      size: /fv-readout--(m|s|xs)/.exec(cell.className)?.[1],
      untracked: cell
        .querySelector('.fv-readout__label')!
        .classList.contains('fv-readout__label--untracked'),
      figure: cell.querySelector('.fv-readout__value')!.textContent!.replace(/\s+/g, ' ').trim(),
      arrow: Boolean(cell.querySelector('.fv-trend')),
      whole: cell.classList.contains('is-orphan'),
    })),
  };
};

describe('the Readouts card’s row (#294)', () => {
  it('holds three on one row in a phone’s column, the names untracked where one would be cut', async () => {
    // 328 (a 360 phone's column): three of 85 — "Vochtigheid" (88) holds untracked (77)
    const phone = row(await draw(KANTOOR, 328));
    expect(phone.columns).toBe(3);
    expect(phone.cells.map(({ untracked }) => untracked)).toEqual([true, true, true]);
    expect(phone.cells.map(({ size }) => size)).toEqual(['m', 'm', 'm']);
    // 344 (Home Assistant's column at 360): three of 91, every name tracked
    const wider = row(await draw(KANTOOR, 344));
    expect(wider.columns).toBe(3);
    expect(wider.cells.some(({ untracked }) => untracked)).toBe(false);
  });

  it('gives a name longer than 88 its 88 and its ellipsis, never a column it held before', async () => {
    const long = [
      reading('sensor.one', 'Living room temperature', '21.3'),
      reading('sensor.two', 'Main bedroom temperature', '18.6'),
      reading('sensor.three', 'Kitchen', '22.4'),
    ];
    // 360: three of 96, as the card always laid them
    expect(row(await draw(long, 360)).columns).toBe(3);
    // 328: three of 85 are narrower than 88, as they were: two and one, the last across the row
    const narrow = row(await draw(long, 328));
    expect(narrow.columns).toBe(2);
    expect(narrow.cells.map(({ whole }) => whole)).toEqual([false, false, true]);
  });

  it('shrinks its figures with their arrows, then lets the arrows go, then writes degrees short', async () => {
    const rising = HOUSE.map((state) => state.entity_id);
    // 328: "19.8 °C" and its arrow are 98 at m, 82 at s: s with the arrows
    const phone = row(await draw(HOUSE, 328, {}, rising));
    expect(phone.cells.map(({ size, arrow }) => [size, arrow])).toEqual([
      ['s', true],
      ['s', true],
      ['s', true],
    ]);
    // 252: three of 60 hold neither xs with its arrow (64) nor m without (72): s without the arrows (60)
    const narrow = row(await draw(HOUSE, 252, {}, rising));
    expect(narrow.columns).toBe(3);
    expect(narrow.cells.map(({ size, arrow }) => [size, arrow])).toEqual([
      ['s', false],
      ['s', false],
      ['s', false],
    ]);
    // 211: three of 46 hold "19.8°" (40) at xs, not "19.8 °C" (48)
    const short = row(await draw(HOUSE, 211, {}, rising));
    expect(short.columns).toBe(3);
    expect(short.cells.map(({ size, figure }) => [size, figure])).toEqual([
      ['xs', '19.8°'],
      ['xs', '11.4°'],
      ['xs', '23.6°'],
    ]);
  });

  it('gives a column up only where the shortest figures or the untracked names would not hold', async () => {
    // 176: three of 35 do not hold "Garden" even untracked (42): two of 60, the third across the row, at s
    const narrow = row(await draw(HOUSE, 176));
    expect(narrow.columns).toBe(2);
    expect(narrow.cells.map(({ size, whole }) => [size, whole])).toEqual([
      ['s', false],
      ['s', false],
      ['s', true],
    ]);
    // a figure that holds no third even short ("1,013 hPa" is 72 at xs) gives one up too
    const pressure = [...HOUSE.slice(0, 2), reading('sensor.pressure', 'Air', '1013', 'hPa')];
    expect(row(await draw(pressure, 252)).columns).toBe(2);
  });

  it('pairs four two by two in the grid, and lays them across where they hold in a row', async () => {
    const four = [...HOUSE, reading('sensor.cellar', 'Cellar', '14.2')];
    expect(row(await draw(four, 480)).columns).toBe(2);
    expect(row(await draw(four, 480, { variant: 'row' })).columns).toBe(4);
    // 360: four of 68 hold every name and "19.8 °C" at s (60): four across, where 88 a column laid three and one
    expect(row(await draw(four, 360, { variant: 'row' })).columns).toBe(4);
  });
});
