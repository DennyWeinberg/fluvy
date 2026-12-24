// @vitest-environment happy-dom
import {
  CHART_DEFAULTS,
  setChartDefaults,
  type EntityView,
  type HaFormSchemaItem,
  type HassEntity,
  type HomeAssistant,
} from '@fluvy/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chartHeight } from '../chart-family.js';
import type { EnergyCollectionLike, EnergyDataLike } from '../energy-model/collection.js';
import { rangeWords } from '../energy-model/range-words.js';
import { cardsDefined } from '../index.js';
import { visibleFields } from '../shared/form.js';
import { FluvyChartCard, legendColumns, type ChartCardConfig } from './chart-card.js';
import * as chartEditor from './chart-editor.js';
import { capsIn, defaultWindows, isPrice, seriesOf, spanIn, windowAt } from './config.js';
import type { Reading } from './data/attribute.js';
import { historyReadings, sourceOf, stateReadings } from './data/sources.js';
import { evenEdges, gains, slotted, spanOf, stepOf, windowOf } from './data/span.js';

// the chart family lands with the index: the card's tag is defined before a page needs it
await cardsDefined();

const { SERIES_LIST } = chartEditor;

/*
 * The Chart card (#68): what it reads from (history, statistics, a list, a forecast) and the window it reads (a rolling
 * span, today, today and tomorrow until tomorrow is published), how readings lie on its slots, its thresholds and its
 * marked windows, its height by variant and series alone (empty and out of reach too), its stub and its editor.
 */

const HOUR = 3_600_000;
const QUARTER = HOUR / 4;
/** The sheets' evening, in UTC (the tests' clock has no zone of its own). */
const NOW = '2026-09-17T21:47:00Z';
const MIDNIGHT = Date.parse('2026-09-17T00:00:00Z');

const state = (entity_id: string, value: string, attributes: Record<string, unknown> = {}) =>
  ({
    entity_id,
    state: value,
    attributes: { friendly_name: entity_id.split('.')[1]!.replace(/_/g, ' '), ...attributes },
    last_changed: NOW,
    last_updated: NOW,
  }) as HassEntity;

/** A day of Nordpool's quarters: a cheap afternoon, a dear evening. */
const quarters = (start: number, value: (q: number) => number) =>
  Array.from({ length: 96 }, (_unused, q) => ({
    start: new Date(start + q * QUARTER).toISOString(),
    end: new Date(start + (q + 1) * QUARTER).toISOString(),
    value: value(q),
  }));
const day = (q: number): number =>
  q >= 52 && q < 60 ? 0.02 : q >= 76 && q < 84 ? 0.34 : 0.12 + (q % 4) / 1000;

const STATES = [
  state('sensor.nordpool', '0.125', {
    unit_of_measurement: 'EUR/kWh',
    raw_today: quarters(MIDNIGHT, day),
    raw_tomorrow: quarters(MIDNIGHT + 24 * HOUR, day),
  }),
  state('sensor.nordpool_morning', '0.125', {
    unit_of_measurement: 'EUR/kWh',
    raw_today: quarters(MIDNIGHT, day),
    raw_tomorrow: [],
  }),
  state('sensor.temperature', '21.4', {
    unit_of_measurement: '°C',
    device_class: 'temperature',
    state_class: 'measurement',
  }),
  state('sensor.cellar', '14.2', { unit_of_measurement: '°C', state_class: 'measurement' }),
  state('weather.home', 'sunny', { temperature: 16.8, temperature_unit: '°C' }),
  state('sensor.gone', 'unavailable', { unit_of_measurement: 'EUR/kWh' }),
  // #228: a charger's plug, a back door, a heat pump's mode as words, a room sensor that went away, a 0/100 template
  state('switch.charger', 'on'),
  state('binary_sensor.door', 'off', { device_class: 'door' }),
  state('sensor.mode', 'heating', { device_class: 'enum' }),
  state('sensor.flaky', '21', { unit_of_measurement: '°C', state_class: 'measurement' }),
  state('sensor.boiler', '0'),
];

/** What the recorder kept of these at their own moments (from MIDNIGHT, in hours): each state until the next. */
const RECORDED: Readonly<Record<string, ReadonlyArray<readonly [number, string]>>> = {
  // on 02:00–04:00; off the network 05:00–05:30; on again from 20:00
  'switch.charger': [
    [-30, 'off'],
    [2, 'on'],
    [4, 'off'],
    [5, 'unavailable'],
    [5.5, 'off'],
    [20, 'on'],
  ],
  // open a quarter of an hour at 08:00, and a minute at noon
  'binary_sensor.door': [
    [-30, 'off'],
    [8, 'on'],
    [8.25, 'off'],
    [12, 'on'],
    [12 + 1 / 60, 'off'],
  ],
  'sensor.mode': [
    [-30, 'standby'],
    [6, 'heating'],
    [7, 'hot_water'],
    [7.5, 'heating'],
    [9, 'standby'],
    [16, 'heating'],
  ],
  // 20 °C, unavailable 03:00–06:00, 21 °C, unknown 12:00–13:00, 21 °C
  'sensor.flaky': [
    [-30, '20'],
    [3, 'unavailable'],
    [6, '21'],
    [12, 'unknown'],
    [13, '21'],
  ],
  // the boiler's call: 100 for twenty minutes every two hours from 10:10
  'sensor.boiler': [
    [-30, '0'],
    ...[10, 12, 14, 16, 18, 20].flatMap((h) => [
      [h + 1 / 6, '100'] as const,
      [h + 0.5, '0'] as const,
    ]),
  ],
};

interface Asked {
  readonly messages: Array<Record<string, unknown>>;
  readonly subscriptions: Array<Record<string, unknown>>;
}

/** A house whose recorder spreads its readings across the window asked, and whose weather forecasts its next hours. */
function house(asked: Asked = { messages: [], subscriptions: [] }): HomeAssistant {
  const history: Record<string, readonly number[]> = {
    // yesterday a degree cooler: today's change on it is up
    'sensor.temperature': [
      ...Array.from({ length: 48 }, () => 20),
      ...Array.from({ length: 48 }, () => 21),
    ],
    'sensor.cellar': [],
  };
  return {
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24', time_zone: 'server' },
    config: { time_zone: 'UTC', unit_system: { temperature: '°C' } },
    states: Object.fromEntries(STATES.map((s) => [s.entity_id, s])),
    entities: {},
    devices: {},
    areas: {},
    user: { id: 'u', name: 'Marta', is_admin: true },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    callService: () => Promise.resolve(),
    callWS: (message: Record<string, unknown>) => {
      asked.messages.push(message);
      if (message['type'] !== 'history/history_during_period') return Promise.resolve({});
      const start = Date.parse(String(message['start_time']));
      const end = Date.parse(String(message['end_time']));
      const id = (message['entity_ids'] as string[])[0] as string;
      const recorded = RECORDED[id];
      // the state at the window's start, then each change in it
      if (recorded) {
        const at = (h: number): number => MIDNIGHT + h * HOUR;
        const before = recorded.filter(([h]) => at(h) <= start).at(-1);
        return Promise.resolve({
          [id]: [
            ...(before ? [{ s: before[1], lu: start / 1000 }] : []),
            ...recorded
              .filter(([h]) => at(h) > start && at(h) <= end)
              .map(([h, s]) => ({ s, lu: at(h) / 1000 })),
          ],
        });
      }
      const values = history[id] ?? [];
      return Promise.resolve({
        [id]: values.map((v, i) => ({
          s: String(v),
          lu: (start + (i / Math.max(1, values.length - 1)) * (end - start)) / 1000,
        })),
      });
    },
    connection: {
      subscribeMessage: (answer: (event: unknown) => void, message: Record<string, unknown>) => {
        asked.subscriptions.push(message);
        const daily = message['forecast_type'] === 'daily';
        const first = daily ? MIDNIGHT + 12 * HOUR : Date.parse(NOW) + 13 * 60_000;
        setTimeout(() =>
          answer({
            forecast: Array.from({ length: daily ? 7 : 24 }, (_unused, h) => ({
              datetime: new Date(first + h * (daily ? 24 : 1) * HOUR).toISOString(),
              temperature: 15 + h / 4,
            })),
          }),
        );
        return Promise.resolve(() => undefined);
      },
    },
  } as unknown as HomeAssistant;
}

type Inner = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
  getCardSize(): number;
};

async function draw(
  config: Partial<ChartCardConfig> & Record<string, unknown>,
  hass: HomeAssistant = house(),
  width = 360,
): Promise<Inner> {
  const card = document.createElement('fluvy-chart-card') as Inner;
  card.setConfig({ type: 'custom:fluvy-chart-card', _now: NOW, ...config });
  card.hass = hass;
  card.width = width;
  document.body.append(card);
  for (let i = 0; i < 3; i++) {
    await card.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  await card.updateComplete;
  return card;
}

const root = (card: Inner): ShadowRoot => card.shadowRoot!;
const texts = (card: Inner, selector: string): string[] =>
  [...root(card).querySelectorAll(selector)].map((el) => el.textContent?.trim() ?? '');

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const NORDPOOL = {
  series: [{ entity: 'sensor.nordpool', tone: 'ok' as const }],
  span: 'today+tomorrow',
  chart: 'step' as const,
  thresholds: [
    { tone: 'warning' as const, value: 0.2 },
    { tone: 'danger' as const, value: 0.3 },
  ],
  highlight: 'both' as const,
  highlight_hours: 2,
};

describe('where a series is read from', () => {
  it('is what it names, else a weather’s forecast, a list it names or holds, else its history', () => {
    const attributes = STATES[0]!.attributes;
    expect(sourceOf({ entity: 'weather.home' })).toBe('forecast');
    expect(sourceOf({ entity: 'sensor.solcast', attribute: 'detailedForecast' })).toBe('attribute');
    expect(sourceOf({ entity: 'sensor.nordpool' }, attributes)).toBe('attribute');
    expect(sourceOf({ entity: 'sensor.temperature' }, {})).toBe('history');
    expect(sourceOf({ entity: 'sensor.nordpool', source: 'statistics' }, attributes)).toBe(
      'statistics',
    );
  });

  it('reads a config’s series as items, six at most, an id alone as its entity', () => {
    const series = seriesOf({
      series: ['sensor.a', { entity: 'sensor.b', name: 'B' }, '', { name: 'no entity' }, 7],
    });
    expect(series).toEqual([{ entity: 'sensor.a' }, { entity: 'sensor.b', name: 'B' }]);
    expect(seriesOf({ series: Array.from({ length: 9 }, (_u, i) => `sensor.${i}`) })).toHaveLength(
      6,
    );
  });

  it('knows a price by its unit or its class', () => {
    expect(isPrice('EUR/kWh')).toBe(true);
    expect(isPrice('€/kWh')).toBe(true);
    expect(isPrice('c/kWh')).toBe(true);
    expect(isPrice('kWh')).toBe(false);
    expect(isPrice('°C')).toBe(false);
    expect(isPrice('', 'monetary')).toBe(true);
  });
});

describe('the window', () => {
  const now = new Date(NOW);
  const hass = house();

  it('reads a span as the card says it, else the house’s window (the last 12 hours from the factory)', () => {
    expect(spanOf('today')).toEqual({ kind: 'today', hours: 24 });
    expect(spanOf('today + tomorrow')).toEqual({ kind: 'today+tomorrow', hours: 48 });
    expect(spanOf('7d')).toEqual({ kind: 'rolling', hours: 168 });
    expect(spanOf('4h')).toEqual({ kind: 'rolling', hours: 4 });
    expect(spanOf(undefined)).toEqual({ kind: 'rolling', hours: 12 });
    expect(spanOf('nonsense')).toEqual({ kind: 'rolling', hours: 12 });
    expect(spanOf('5000d').hours).toBe(90 * 24);
    setChartDefaults({ settings: { ...CHART_DEFAULTS, window: 168 }, sets: [] });
    expect(spanOf(undefined)).toEqual({ kind: 'rolling', hours: 168 });
    setChartDefaults({ settings: CHART_DEFAULTS, sets: [] });
  });

  it('runs two years where every series reads statistics by the day, the week or the month, 90 days else (#305)', () => {
    const odometer = (more: Record<string, unknown> = {}) => ({
      entity: 'sensor.odometer',
      source: 'statistics',
      ...more,
    });
    const span = (series: readonly unknown[], raw = '365d') => spanIn({ span: raw, series }, hass);
    // the reporter's card: twelve months, a column each
    expect(span([odometer({ period: 'month' })]).hours).toBe(365 * 24);
    expect(span([odometer({ period: 'week' }), odometer({ period: 'day' })]).hours).toBe(365 * 24);
    // a statistic that names no bucket is read by the day past a week
    expect(span([odometer()]).hours).toBe(365 * 24);
    expect(span([odometer({ period: 'month' })], '5000d').hours).toBe(2 * 365 * 24);
    // anything read finer keeps the window to 90 days: the recorder's history, a statistic by the hour, a strip
    expect(span([odometer({ period: 'month' }), { entity: 'sensor.temperature' }]).hours).toBe(
      90 * 24,
    );
    expect(span([odometer({ period: 'hour' })]).hours).toBe(90 * 24);
    expect(span([odometer({ period: 'month', kind: 'states' })]).hours).toBe(90 * 24);
    expect(span([]).hours).toBe(90 * 24);
    // a window of 90 days or less is as it was
    expect(span([{ entity: 'sensor.temperature' }], '30d').hours).toBe(30 * 24);
  });

  it('follows the house clock through short and long calendar days and zones with half hours', () => {
    const zone = (time_zone: string) => ({ ...hass, config: { ...hass.config, time_zone } });
    const madrid = zone('Europe/Madrid');
    for (const [date, length] of [
      ['2026-03-29T13:00:00Z', 23],
      ['2026-10-25T13:00:00Z', 25],
    ] as const) {
      const day = windowOf(spanOf('next1d'), new Date(date), madrid);
      expect(day.end - day.start).toBe(length * HOUR);
      const hours = windowOf(spanOf('next24h'), new Date(date), madrid);
      expect(hours.end - hours.start).toBe(24 * HOUR);
    }
    const kathmandu = windowOf(
      spanOf('next12h'),
      new Date('2026-09-17T10:43:59.899Z'),
      zone('Asia/Kathmandu'),
    );
    expect(new Date(kathmandu.start).toISOString()).toBe('2026-09-17T10:15:00.000Z');
  });

  it('rolls up to now, or runs over the house’s day — today and tomorrow once tomorrow is published', () => {
    const hour = Math.floor(now.getTime() / HOUR) * HOUR;
    expect(windowOf(spanOf('next24h'), now, hass)).toMatchObject({
      start: hour,
      end: hour + 24 * HOUR,
    });
    expect(windowOf(spanOf('next7d'), now, hass)).toMatchObject({
      start: MIDNIGHT,
      end: MIDNIGHT + 7 * 24 * HOUR,
    });
    expect(windowOf(spanOf('24h'), now, hass)).toEqual({
      start: now.getTime() - 24 * HOUR,
      end: now.getTime(),
      now: now.getTime(),
    });
    expect(windowOf(spanOf('today'), now, hass)).toMatchObject({
      start: MIDNIGHT,
      end: MIDNIGHT + 24 * HOUR,
    });
    const both = spanOf('today+tomorrow');
    expect(windowOf(both, now, hass, MIDNIGHT + 30 * HOUR).end).toBe(MIDNIGHT + 48 * HOUR);
    expect(windowOf(both, now, hass, MIDNIGHT + 23 * HOUR).end).toBe(MIDNIGHT + 24 * HOUR);
    expect(windowOf(both, now, hass).end).toBe(MIDNIGHT + 24 * HOUR);
  });
});

describe('the slots', () => {
  const window = { start: MIDNIGHT, end: MIDNIGHT + 4 * HOUR };
  const prices: Reading[] = [0.1, 0.2, 0.3, 0.4].map((v, q) => ({
    t: MIDNIGHT + q * QUARTER,
    v,
    end: MIDNIGHT + (q + 1) * QUARTER,
  }));

  it('read what was in force across each: an hour’s quarters their mean, a gap where nothing was', () => {
    expect(slotted(prices, window, 4, { hold: QUARTER })).toEqual([0.25, null, null, null]);
    expect(slotted(prices, window, 16, { hold: QUARTER }).slice(0, 5)).toEqual([
      0.1,
      0.2,
      0.3,
      0.4,
      null,
    ]);
  });

  it('hold the recorder’s readings until the next, never past now', () => {
    const states: Reading[] = [
      { t: MIDNIGHT, v: 20 },
      { t: MIDNIGHT + 2 * HOUR, v: 22 },
    ];
    expect(slotted(states, window, 4, { hold: Infinity, until: MIDNIGHT + 3 * HOUR })).toEqual([
      20,
      20,
      22,
      null,
    ]);
  });

  it('read a meter’s gain in each, a reset as what it shows since', () => {
    const meter: Reading[] = [10, 11, 13, 1].map((v, h) => ({ t: MIDNIGHT + h * HOUR, v }));
    expect(
      gains(meter, evenEdges(window, 3), { hold: Infinity, until: window.end }, true, window.end),
    ).toEqual([1, 2, 1]);
  });

  it('know a list’s step: its entries’ own end, else the usual distance between them', () => {
    expect(stepOf(prices)).toBe(QUARTER);
    expect(stepOf([0, 1, 2, 4].map((h) => ({ t: h * HOUR, v: 1 })))).toBe(HOUR);
  });
});

describe('the marked windows', () => {
  it('find the lowest and the highest mean of a run of whole readings, from a slot on', () => {
    const values = [5, 1, 1, 4, null, 0, 9, 9];
    expect(windowAt(values, 2, 'min')).toEqual({ start: 1, mean: 1 });
    expect(windowAt(values, 2, 'max')).toEqual({ start: 6, mean: 9 });
    expect(windowAt(values, 2, 'min', 3)).toEqual({ start: 5, mean: 4.5 });
    expect(windowAt(values, 9, 'min')).toBeNull();
  });

  it('are the style’s where the card names none: step marks both, the others none', () => {
    expect(defaultWindows('step')).toBe('both');
    expect(defaultWindows('soft')).toBe('none');
    expect(defaultWindows(undefined)).toBe('none');
  });
});

describe('the Chart card’s height at a 360 column', () => {
  it('is its variant’s and its series count’s alone: 320, 364 with a legend of four or more, 240, 168', () => {
    const height = (config: Record<string, unknown>) =>
      chartHeight({ type: 'custom:fluvy-chart-card', ...config });
    const four = { series: ['a', 'b', 'c', 'd'] };
    expect(height({})).toBe(320);
    expect(height({ series: ['a', 'b', 'c'] })).toBe(320);
    expect(height(four)).toBe(364);
    expect(height({ ...four, show_legend: false })).toBe(320);
    expect(height({ ...four, variant: 'compact' })).toBe(240);
    expect(height({ ...four, variant: 'tile' })).toBe(168);
    expect(FluvyChartCard.layoutHeight({ type: 'custom:fluvy-chart-card' })).toBe(320);
  });

  it('keeps it loading, empty and out of reach, the chart’s room its 120', async () => {
    for (const series of [['sensor.cellar'], ['sensor.gone'], ['sensor.temperature']]) {
      const card = await draw({ series });
      expect(card.getCardSize()).toBe(6);
      const chart = root(card).querySelector<HTMLElement>('.ch-chart');
      expect(chart?.style.height).toBe('120px');
    }
  });

  it('gives the chart the room a plot_height asks, 80 to 480 on the 4 grid; the tile keeps its spark', async () => {
    const height = (config: Record<string, unknown>) =>
      chartHeight({ type: 'custom:fluvy-chart-card', ...config });
    expect(height({ plot_height: 240 })).toBe(440);
    expect(height({ variant: 'compact', plot_height: 241 })).toBe(360);
    expect(height({ variant: 'compact', plot_height: 20 })).toBe(200);
    expect(height({ variant: 'compact', plot_height: 900 })).toBe(600);
    expect(height({ variant: 'tile', plot_height: 240 })).toBe(168);
    const card = await draw({ series: ['sensor.temperature'], plot_height: 240 });
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('240px');
    expect(card.getCardSize()).toBe(9);
  });

  it('draws its chart to the room its row gives it where it is as tall as its row, and back as the row shrinks (#276, on #285)', async () => {
    // the observers watching the card and its chart, told of a box as a browser tells them (happy-dom's never are)
    const watching: Array<readonly [ResizeObserverCallback, Element]> = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe(target: Element) {
          watching.push([this.callback, target]);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    /** The chart's element laid out `laid` tall (a row's room, interaction.css): the height it asks, and it drawn. */
    const laidOut = async (card: Inner, laid: number) => {
      const chart = root(card).querySelector<HTMLElement>('.ch-chart')!;
      for (const [callback, target] of watching)
        if (target === chart)
          callback(
            [
              {
                target,
                contentRect: { width: 320, height: laid },
              } as unknown as ResizeObserverEntry,
            ],
            {} as ResizeObserver,
          );
      await card.updateComplete;
      return [
        chart.style.height,
        root(card).querySelector('.ch-chart > svg')?.getAttribute('height'),
      ];
    };
    const card = await draw({ series: ['sensor.temperature'], stretch: true });
    // its own 120, drawn so, until its row gives it more
    expect(await laidOut(card, 120)).toEqual(['120px', '120']);
    // a row of 480: 160 more, drawn to it in whole fours, its element asking its own height still (what it draws in
    // the room never makes the row taller)
    expect(await laidOut(card, 280)).toEqual(['120px', '280']);
    expect(await laidOut(card, 290)).toEqual(['120px', '288']);
    // the row shrinks: so does the chart, to its own at the least
    expect(await laidOut(card, 200)).toEqual(['120px', '200']);
    expect(await laidOut(card, 120)).toEqual(['120px', '120']);
    // a plot_height of its own is the floor the row's room is given on top of
    const high = await draw({ series: ['sensor.temperature'], stretch: true, plot_height: 200 });
    expect(await laidOut(high, 360)).toEqual(['200px', '360']);
    // a cell of fixed rows no longer stretches the card by itself: #285's fill is `stretch`'s
    const rows = await draw({ series: ['sensor.temperature'], grid_options: { rows: 8 } });
    expect(rows.style.height).toBe('');
    expect(await laidOut(rows, 120)).toEqual(['120px', '120']);
  });
});

describe('a legend of four series or more', () => {
  it('lies in the columns under the axis that hold its items, by count and width alone, else in the value row', () => {
    // a card's content at 360, 320, 266, 211, 172 and 152; with its readings, then names alone
    const widths = [320, 280, 226, 171, 132, 112];
    expect(widths.map((w) => legendColumns(4, w, true))).toEqual([2, 2, 0, 0, 0, 0]);
    expect(widths.map((w) => legendColumns(4, w, false))).toEqual([2, 2, 2, 2, 0, 0]);
    expect([460, 320, 226].map((w) => legendColumns(6, w, true))).toEqual([3, 2, 0]);
  });

  it('keeps the card at its height: the plot gives the lines it takes past its room, and takes what it leaves', async () => {
    const series = ['sensor.temperature', 'sensor.cellar', 'sensor.nordpool', 'sensor.gone'];
    const laid = async (more: Record<string, unknown>, width: number) => {
      const card = await draw({ series, ...more }, house(), width);
      return {
        cols: root(card)
          .querySelector<HTMLElement>('.ch-legend')
          ?.style.getPropertyValue('--ch-cols'),
        lines: root(card).querySelectorAll('.ch-lines .fc-legend__item').length,
        row: root(card).querySelector<HTMLElement>('.ch-top')?.style.height,
        plot: root(card).querySelector<HTMLElement>('.ch-chart')?.style.height,
      };
    };
    // two lines under the axis at 360: the 44 the card's height counts
    expect(await laid({}, 360)).toEqual({ cols: '2', lines: 0, row: '', plot: '120px' });
    // narrower, the value row's four lines (76, 12 past its 64), the legend's 44 the plot's
    for (const width of [266, 211, 152])
      expect(await laid({}, width)).toEqual({
        cols: undefined,
        lines: 4,
        row: '76px',
        plot: '152px',
      });
    // six at 360: three lines under the axis, the third the plot's
    const six = [...series, 'sensor.nordpool_morning', 'weather.home'];
    expect(await laid({ series: six }, 360)).toMatchObject({ cols: '2', plot: '100px' });
  });
});

describe('the Chart card’s stub', () => {
  it('takes a sensor that holds a list (its day and tomorrow), else the first sensor', () => {
    const hass = house();
    expect(
      FluvyChartCard.getStubConfig(hass, ['light.a', 'sensor.temperature', 'sensor.nordpool']),
    ).toEqual({
      type: 'custom:fluvy-chart-card',
      series: ['sensor.nordpool'],
      span: 'today+tomorrow',
    });
    expect(FluvyChartCard.getStubConfig(hass, ['light.a', 'sensor.temperature']).series).toEqual([
      'sensor.temperature',
    ]);
    expect(FluvyChartCard.getStubConfig(hass, ['light.a']).series).toEqual([]);
  });
});

describe('a price list: Nordpool today and tomorrow', () => {
  it('draws its line again in each threshold’s tone where it crosses it', async () => {
    const card = await draw(NORDPOOL);
    const runs = [...root(card).querySelectorAll('.fc-run')].map(
      (run) => run.parentElement?.getAttribute('class') ?? '',
    );
    expect(new Set(runs)).toEqual(new Set(['fv-tone--warning', 'fv-tone--danger']));
    // the past solid, what is to come dashed from now
    expect(root(card).querySelector('.fc-line')).not.toBeNull();
    expect(root(card).querySelector('.fc-future')).not.toBeNull();
    expect(root(card).querySelector('.fc-now')).not.toBeNull();
  });

  it('steps never narrower than 6: a phone’s card reads the quarters by the hour, a wide one keeps them', async () => {
    const steps = async (width: number): Promise<number[]> => {
      const card = await draw(NORDPOOL, house(), width);
      const d = root(card).querySelector('.fc-line:not(.fc-run)')?.getAttribute('d') ?? '';
      expect(d.match(/M/g)).toHaveLength(1);
      const xs = (d.match(/H[\d.]+/g) ?? []).map((h) => Number(h.slice(1)));
      return xs.slice(1).map((x, i) => x - (xs[i] as number));
    };
    const phone = await steps(360);
    expect(Math.min(...phone)).toBeGreaterThanOrEqual(6);
    // two days of quarters across a wide card: 192 slots, each still 6 or more
    const wide = await steps(1400);
    expect(Math.min(...wide)).toBeGreaterThanOrEqual(6);
    expect(wide.length).toBeGreaterThan(3 * phone.length);
  });

  it('says the day of a midnight between its axis’s ends', async () => {
    // the axis's marks are the browser's clock: a house on it, not the server's
    const local = {
      ...house(),
      locale: { language: 'en', number_format: 'language', time_format: '24' },
    };
    const card = await draw(NORDPOOL, local as HomeAssistant);
    expect(texts(card, '.ch-axis .fv-axis > *')).toEqual(['Thu 00:00', 'Fri 00:00', 'Sat 00:00']);
  });

  it('raises its plot under the value row, which reads the chart with it: no bubble over the row', async () => {
    // the chart read at its start by the keys: where the plot's top is, what says the moment
    const read = async (config: Record<string, unknown>) => {
      const card = await draw(config);
      root(card)
        .querySelector('.ch-chart')
        ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
      await card.updateComplete;
      const grid = [...root(card).querySelectorAll('.fc-grid')].map((g) =>
        Number(g.getAttribute('y1')),
      );
      return {
        top: Math.min(...grid),
        label: texts(card, '.ch-now .fv-readout__label'),
        bubble: texts(card, '.ch-chart > .fv-bubble'),
        when: texts(card, '.ch-axis.is-reading > .ch-when'),
      };
    };
    const head = await read(NORDPOOL);
    expect(head).toMatchObject({ label: ['00:00'], bubble: [], when: [] });
    expect(head.top).toBeLessThan(16);
    // the marked windows' pills alone leave the bubble its room, under them; without a row, the chart's own
    for (const bare of [{ show_head: false }, { show_head: false, highlight: 'none' }]) {
      const got = await read({ ...NORDPOOL, ...bare });
      expect(got.bubble).toHaveLength(1);
      expect(got.bubble[0]).toMatch(/00:00$/);
      expect(got.top).toBeGreaterThanOrEqual(44);
    }
    // two series' lines in the row read each: when that is goes on the axis, under the cursor
    const two = await read({ ...NORDPOOL, series: ['sensor.nordpool', 'sensor.temperature'] });
    expect(two).toMatchObject({ bubble: [], when: ['00:00'] });
  });

  it('marks the cheapest and the dearest two hours of what is to come, and names them', async () => {
    const card = await draw(NORDPOOL);
    const stretches = [...root(card).querySelectorAll('.fc-stretch')];
    expect(stretches.map((s) => s.parentElement?.getAttribute('class'))).toEqual([
      'fv-tone--ok',
      'fv-tone--danger',
    ]);
    // tomorrow's 13:00 and 19:00: past today's, which have happened
    expect(texts(card, '.ch-side .fc-pill')).toEqual([
      'Cheapest Fri 13:00–15:00 · 0.020 EUR/kWh',
      'Priciest Fri 19:00–21:00 · 0.340 EUR/kWh',
    ]);
    // the reading now (its quarter's, 21:45), big, in the list's own decimals
    expect(texts(card, '.ch-now .fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('0.123EUR/kWh');
  });

  it('before tomorrow is published: today alone, marked across the whole of it', async () => {
    const card = await draw({
      ...NORDPOOL,
      series: [{ entity: 'sensor.nordpool_morning', tone: 'ok' }],
    });
    expect(texts(card, '.fv-card__sub')).toEqual(['Today']);
    expect(texts(card, '.ch-side .fc-pill')).toEqual([
      'Cheapest 13:00–15:00 · 0.020 EUR/kWh',
      'Priciest 19:00–21:00 · 0.340 EUR/kWh',
    ]);
  });

  it('drawn hidden (a folded section, a closed tab), says its pills in the forms their room holds once shown', async () => {
    // the browser measures nothing wide while the card has no box, and a 7 px glyph once it has one
    let laid = false;
    const ruler = {
      width: (_cls: string, text: string, _unitCls?: string, unit = '') =>
        laid ? (text.length + unit.length) * 7 + 1 : 0,
      pill: (_cls: string, text: string, sides: number) =>
        laid ? Math.ceil((text.length * 7 + sides) / 4) * 4 : 0,
      clear() {},
    };
    const card = document.createElement('fluvy-chart-card') as Inner;
    // the observers watching the card, told of its box as a browser tells them (happy-dom's never are)
    const told: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly callback: ResizeObserverCallback;
        constructor(callback: ResizeObserverCallback) {
          this.callback = callback;
        }
        observe(target: Element) {
          if (target === card) told.push(this.callback);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    Object.assign((card as unknown as { headFit: { ruler: object } }).headFit.ruler, ruler);
    card.setConfig({ type: 'custom:fluvy-chart-card', _now: NOW, ...NORDPOOL });
    card.hass = house();
    document.body.append(card);
    for (let i = 0; i < 3; i++) {
      await card.updateComplete;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(texts(card, '.ch-side .fc-pill')[0]).toBe('Cheapest Fri 13:00–15:00 · 0.020 EUR/kWh');
    // shown in a 360 column, the width it kept: what the figure leaves them holds the windows' words alone
    laid = true;
    for (const callback of told)
      callback(
        [{ target: card, contentRect: { width: 360 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    await card.updateComplete;
    expect(texts(card, '.ch-side .fc-pill')).toEqual([
      'Cheapest Fri 13:00–15:00',
      'Priciest Fri 19:00–21:00',
    ]);
  });

  it('marks nothing over several series, whose legend says each', async () => {
    const card = await draw({
      ...NORDPOOL,
      series: ['sensor.nordpool', 'sensor.temperature'],
    });
    expect(root(card).querySelector('.fc-stretch')).toBeNull();
    expect(texts(card, '.ch-lines .fc-legend__name')).toEqual(['nordpool', 'temperature']);
  });
});

describe('a sensor’s history', () => {
  it('is asked from as far before its window as the period it is compared with, and says its change', async () => {
    const asked: Asked = { messages: [], subscriptions: [] };
    // a moment of its own: the page's one cache has the sheets' evening already
    const at = '2026-09-18T09:00:00Z';
    const card = await draw(
      { series: ['sensor.temperature'], span: '24h', _now: at },
      house(asked),
    );
    const history = asked.messages.find((m) => m['type'] === 'history/history_during_period');
    expect(Date.parse(String(history?.['start_time']))).toBe(Date.parse(at) - 48 * HOUR);
    expect(texts(card, '.ch-delta')).toEqual(['+5 %']);
    expect(root(card).querySelector('.curve-line')).not.toBeNull();
  });

  it('is a line through time: calm on a phone, and read at the round time nearest the pointer, its reading then (1.18)', async () => {
    const card = await draw({ series: ['sensor.temperature'], span: '24h', chart: 'soft' });
    const line = root(card).querySelector('.fc-line')?.getAttribute('d') ?? '';
    // a day on a 360 card: a point every half hour at most, never closer than the soft line's 5 px
    expect(line.split(' C').length).toBeLessThanOrEqual(52);
    (card as unknown as { scrubber: { set(value: number): void } }).scrubber.set(0.5);
    await card.updateComplete;
    // 09:47 is half way through the day to 21:47: a pixel holds five minutes, so 09:45 and its reading then
    expect(texts(card, '.ch-now .fv-readout__label')).toEqual(['09:45']);
    expect(texts(card, '.ch-now .fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('21.0°C');
  });

  it('with nothing in its window: the empty panel in the chart’s room', async () => {
    const card = await draw({ series: ['sensor.cellar'] });
    expect(texts(card, '.ch-empty .fv-empty')).toEqual(['Nothing to chart in this window']);
  });
});

describe('a calendar day of history (#158)', () => {
  /** Noon on the tests' day: half of today has happened. */
  const NOON = '2026-09-17T12:00:00Z';
  const ROOMS = ['sensor.living', 'sensor.office', 'sensor.bedroom'];
  /** A house whose recorder keeps three rooms, a reading every ten minutes up to what it is asked. */
  const rooms = (): HomeAssistant => {
    const base = house();
    const room = {
      unit_of_measurement: '°C',
      device_class: 'temperature',
      state_class: 'measurement',
    };
    return {
      ...base,
      states: {
        ...base.states,
        ...Object.fromEntries(ROOMS.map((id, n) => [id, state(id, String(20 + n), room)])),
      },
      callWS: (message: Record<string, unknown>) => {
        if (message['type'] !== 'history/history_during_period')
          return base.callWS(message as never);
        const start = Date.parse(String(message['start_time']));
        const end = Date.parse(String(message['end_time']));
        const id = (message['entity_ids'] as string[])[0] as string;
        const n = ROOMS.indexOf(id);
        const rows = [];
        for (let t = start; t <= end; t += 600_000)
          rows.push({ s: String(20 + n + Math.sin(t / 7_200_000)), lu: t / 1000 });
        return Promise.resolve({ [id]: rows });
      },
    } as HomeAssistant;
  };
  /** Where a path ends across the plot: its last point's x. */
  const endOf = (d: string | null | undefined): number =>
    Number([...(d ?? '').matchAll(/(-?[\d.]+),-?[\d.]+$/g)].at(-1)?.[1]);

  it('draws what has happened whole: three lines of today at noon, none of them dashed as to come', async () => {
    for (const chart of ['classic', 'soft'] as const) {
      const card = await draw({ series: ROOMS, span: 'today', chart, _now: NOON }, rooms());
      const svg = root(card).querySelector('svg.fc-chart') as SVGSVGElement;
      const lines = [...svg.querySelectorAll('.curve-line, .fc-line:not(.fc-run)')];
      expect(lines).toHaveLength(3);
      expect(svg.querySelector('.fc-future')).toBeNull();
      // each line ends on now, half way across the day
      const half = Number(svg.getAttribute('width')) / 2;
      for (const line of lines) expect(endOf(line.getAttribute('d'))).toBeCloseTo(half, 1);
      // soft marks now there, its knob on the first line's end
      if (chart === 'soft')
        expect(Number(svg.querySelector('.fc-now')?.getAttribute('x1'))).toBeCloseTo(half, 1);
    }
  });

  it('marks the end of what has happened off the round times: the tile’s dot, a band’s knob and now', async () => {
    const at = '2026-09-17T12:20:00Z';
    const tile = await draw(
      { series: ['sensor.living'], span: 'today', variant: 'tile', _now: at },
      rooms(),
    );
    const spark = root(tile).querySelector('.ch-spark svg') as SVGSVGElement;
    expect(spark.querySelector('.fc-future')).toBeNull();
    const end = endOf(spark.querySelector('.curve-line')?.getAttribute('d'));
    expect(end).toBeCloseTo((Number(spark.getAttribute('width')) * (12 + 20 / 60)) / 24, 1);
    expect(Number(spark.querySelector('.curve-dot')?.getAttribute('cx'))).toBeCloseTo(end, 2);
    // a band's mean stands in its slots' middles: now's hairline and knob on the last of them that has passed
    const band = await draw(
      {
        series: [{ entity: 'sensor.living', kind: 'band' }],
        chart: 'band',
        span: 'today',
        _now: at,
      },
      rooms(),
    );
    const svg = root(band).querySelector('svg.fc-chart') as SVGSVGElement;
    const now = Number(svg.querySelector('.fc-now')?.getAttribute('x1'));
    expect(endOf(svg.querySelector('.fc-line:not(.fc-run)')?.getAttribute('d'))).toBeCloseTo(
      now,
      2,
    );
    const knobs = [...root(band).querySelectorAll<HTMLElement>('.ch-chart > .fv-knob')];
    expect(knobs).toHaveLength(1);
    expect(parseFloat(knobs[0]?.style.left ?? '') + 8).toBeCloseTo(now, 2);
  });

  it('marks now once where a line is drawn over columns: on the line’s end, the columns after it hollow', async () => {
    const hairlines = async (chart: NonNullable<ChartCardConfig['chart']>) => {
      const card = await draw(
        {
          series: [{ entity: 'sensor.nordpool', kind: 'columns' }, 'sensor.living'],
          span: 'today',
          chart,
          _now: NOON,
        },
        rooms(),
      );
      const svgs = [...root(card).querySelectorAll('svg.fc-chart')];
      const line = svgs.at(-1)?.querySelector('.fc-line:not(.fc-run)')?.getAttribute('d');
      return {
        now: [...root(card).querySelectorAll('.fc-now')].map((n) => Number(n.getAttribute('x1'))),
        end: line ? endOf(line) : null,
        hollow: root(card).querySelectorAll('.fc-bar--hollow').length,
      };
    };
    // a line style draws the columns, the line over them, and now on the line's end alone (a step's in the slot that
    // holds it, where the columns' was too); classic marks no now
    for (const chart of ['soft', 'glow', 'band', 'step'] as const) {
      const drawn = await hairlines(chart);
      expect(drawn.now, chart).toHaveLength(1);
      if (chart !== 'step') expect(drawn.now[0], chart).toBeCloseTo(drawn.end as number, 2);
      expect(drawn.hollow, chart).toBe(12);
    }
    expect((await hairlines('classic')).now).toHaveLength(0);
    // bars and columns draw every series as bars: their own now, once
    for (const chart of ['bars', 'columns'] as const) {
      const drawn = await hairlines(chart);
      expect(drawn.now, chart).toHaveLength(1);
      expect(drawn.hollow, chart).toBeGreaterThan(0);
    }
  });

  it('is read by the keys from where it rests: ← a step back from now, not from tonight', async () => {
    const press = async (card: Inner, key: string) => {
      root(card).querySelector('.ch-chart')?.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await card.updateComplete;
      return texts(card, '.ch-now .fv-readout__label')[0];
    };
    // a line of today at noon, read in half hours
    const line = await draw(
      { series: ['sensor.living'], span: 'today', chart: 'soft', _now: NOON },
      rooms(),
    );
    expect(await press(line, 'ArrowLeft')).toBe('11:30');
    expect(await press(line, 'ArrowLeft')).toBe('11:00');
    // Nordpool's hours at the sheets' 21:47: the hour of now rests in its middle, ← reads the one before it
    const prices = await draw(NORDPOOL);
    expect(await press(prices, 'ArrowLeft')).toBe('20:00');
    expect(await press(prices, 'ArrowRight')).toBe('21:00');
  });

  it('stands two units each on a scale of its own, the ticks the columns’ and every value in its unit', async () => {
    /** A drawing's ticks, its plot (from the lowest tick to the highest) and how far up it each thing reaches. */
    const read = (svg: Element) => {
      const ticks = [...svg.querySelectorAll('.fc-tick')];
      const ys = ticks.map((t) => Number(t.getAttribute('y')) - 4);
      const [floor, top] = [Math.max(...ys), Math.min(...ys)];
      return {
        ticks: ticks.map((t) => Number(t.textContent)),
        reach: (y: number) => (floor - y) / (floor - top),
        floor,
        top,
      };
    };
    const ysOf = (d: string | null | undefined): number[] =>
      [...(d ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    const card = await draw(
      {
        series: [{ entity: 'sensor.nordpool', kind: 'columns' }, 'sensor.living'],
        span: 'today',
        chart: 'soft',
        _now: NOON,
      },
      rooms(),
    );
    const [columns, lines] = [...root(card).querySelectorAll('svg.fc-chart')] as Element[];
    const scale = read(columns as Element);
    // the ticks are the price's (the columns'), never the temperature's 0 … 30
    expect(Math.max(...scale.ticks)).toBeLessThan(1);
    // the dearest column reaches the plot's top part; the temperature's line takes its height on its own scale
    const tops = [...(columns as Element).querySelectorAll('.fc-bar')].map((bar) =>
      Number(/^M[\d.]+,([\d.]+)/.exec(bar.getAttribute('d') ?? '')?.[1]),
    );
    expect(scale.reach(Math.min(...tops))).toBeGreaterThan(0.7);
    const line = ysOf(lines?.querySelector('.fc-line:not(.fc-run)')?.getAttribute('d'));
    expect((Math.max(...line) - Math.min(...line)) / (scale.floor - scale.top)).toBeGreaterThan(
      0.7,
    );
    // each read in its own unit in the row
    const values = texts(card, '.ch-lines .fc-legend__value').map((v) => v.replace(/\s+/g, ''));
    expect(values[0]).toMatch(/EUR\/kWh$/);
    expect(values[1]).toMatch(/°C$/);
  });

  it('gives lines of two units the first one’s ticks, the other its height, neither held at a zero not its own', async () => {
    const card = await draw(
      {
        series: ['sensor.living', 'sensor.nordpool'],
        span: 'today+tomorrow',
        chart: 'soft',
        show_grid: 'y',
        _now: NOON,
      },
      rooms(),
    );
    const svg = root(card).querySelector('svg.fc-chart') as SVGSVGElement;
    const ticks = [...svg.querySelectorAll('.fc-tick')];
    const ys = ticks.map((t) => Number(t.getAttribute('y')) - 4);
    const plot = Math.max(...ys) - Math.min(...ys);
    // a temperature's ticks, around its readings (19 … 21): never from the price's zero
    expect(Math.min(...ticks.map((t) => Number(t.textContent)))).toBeGreaterThan(10);
    const span = (paths: Element[]): number => {
      const all = paths.flatMap((p) =>
        [...(p.getAttribute('d') ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => Number(m[1])),
      );
      return (Math.max(...all) - Math.min(...all)) / plot;
    };
    const groups = [...svg.querySelectorAll('.fc-line:not(.fc-run)')].map((line) =>
      line.closest('g'),
    ) as Element[];
    // the room's day so far and the price's two days (what has happened and what is to come) each take its height
    for (const group of groups)
      expect(span([...group.querySelectorAll('.fc-line, .fc-future')])).toBeGreaterThan(0.7);
  });

  it('keeps a price that runs past now dashed from now on, beside a history that ends there', async () => {
    const card = await draw(
      {
        series: ['sensor.living', 'sensor.nordpool'],
        span: 'today+tomorrow',
        chart: 'soft',
        _now: NOON,
      },
      rooms(),
    );
    const svg = root(card).querySelector('svg.fc-chart') as SVGSVGElement;
    // noon is a quarter of the two days
    const now = Number(svg.getAttribute('width')) / 4;
    expect(Number(svg.querySelector('.fc-now')?.getAttribute('x1'))).toBeCloseTo(now, 1);
    const [history, price] = [...svg.querySelectorAll('.fc-line:not(.fc-run)')];
    expect(endOf(history?.getAttribute('d'))).toBeCloseTo(now, 1);
    expect(endOf(price?.getAttribute('d'))).toBeCloseTo(now, 1);
    // the price's tomorrow alone is to come
    const future = [...svg.querySelectorAll('.fc-future:not(.fc-run)')];
    expect(future).toHaveLength(1);
    expect(future[0]?.closest('g')).toBe(price?.closest('g'));
    expect(Number(future[0]?.getAttribute('d')?.match(/^M(-?[\d.]+),/)?.[1])).toBeCloseTo(now, 1);
  });
});

describe('the scale’s ends (#298)', () => {
  const ticksOf = (card: Inner): number[] =>
    texts(card, 'svg.fc-chart .fc-tick').map((t) => Number(t.replace(/[^\d.-]/g, '')));
  /** A room's temperature (20 °C, then 21) on a style that writes its scale. */
  const room = (more: Record<string, unknown>) =>
    draw({ series: ['sensor.temperature'], chart: 'soft', show_grid: 'y', ...more });

  it('runs the scale from y_min to y_max, its ticks on them, either alone', async () => {
    expect(ticksOf(await room({ y_min: 15, y_max: 30 }))).toEqual([15, 20, 25, 30]);
    // one alone: the other end the readings'
    expect(ticksOf(await room({ y_max: 30 }))).toEqual([20, 25, 30]);
    expect(ticksOf(await room({ y_min: 10 }))).toEqual([10, 15, 20, 25]);
    // none: the readings' own, as before
    expect(Math.min(...ticksOf(await room({})))).toBeGreaterThanOrEqual(19);
  });

  it('stretches past an end a reading passes: the 21 °C over a top of 20.5 is on the scale', async () => {
    const ticks = ticksOf(await room({ y_min: 15, y_max: 20.5 }));
    expect(ticks[0]).toBe(15);
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(21);
  });

  it('stands columns on zero whatever the floor', async () => {
    const card = await draw({
      series: [{ entity: 'sensor.nordpool', kind: 'columns' }],
      span: 'today',
      y_min: 0.1,
      y_max: 0.4,
    });
    expect(ticksOf(card)).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
  });

  it('says so where the ends cross', () => {
    const card = document.createElement('fluvy-chart-card') as Inner;
    expect(() =>
      card.setConfig({
        type: 'custom:fluvy-chart-card',
        series: ['sensor.temperature'],
        y_min: 40,
        y_max: 40,
      }),
    ).toThrow(/"y_max" must be greater than "y_min"/);
    expect(() =>
      card.setConfig({
        type: 'custom:fluvy-chart-card',
        series: ['sensor.temperature'],
        y_min: 40,
      }),
    ).not.toThrow();
  });

  it('offers the two ends side by side in the Chart section where a series of numbers draws a scale', () => {
    const form = chartEditor.getConfigForm();
    const row = (config: Record<string, unknown>): string[] | undefined => {
      const find = (items: readonly HaFormSchemaItem[]): HaFormSchemaItem | undefined =>
        items
          .flatMap((item) => (item.type === 'grid' ? [item] : (item.schema ?? [])))
          .find((item) => item.schema?.some((field) => field.name === 'y_min'));
      return find(visibleFields(form.schema, config))?.schema?.map((field) => field.name);
    };
    expect(row({ series: ['sensor.temperature'] })).toEqual(['y_min', 'y_max']);
    expect(row({ series: [{ entity: 'switch.charger', kind: 'states' }] })).toBeUndefined();
    const label = (name: string) => form.computeLabel?.({ name } as HaFormSchemaItem, (k) => k);
    expect([label('y_min'), label('y_max')]).toEqual(['Minimum', 'Maximum']);
    expect(form.computeHelper?.({ name: 'y_min' } as HaFormSchemaItem, (k) => k)).toMatch(
      /still stretches the scale/,
    );
    // nothing written where the config says nothing
    expect(chartEditor.defaults?.({ type: 'x' }, undefined)).not.toHaveProperty('y_min');
  });
});

describe('a scale written for the line over the columns (`scale: line`)', () => {
  /** A week's weather as lists of days from today: its highs across 0 °C, its rain and its sunshine. */
  const HIGHS = [-3, -1, 2, 5, 8, 9, 4];
  const RAIN = [0, 2.5, 6, 0.5, 0, 1, 3];
  const SUN = [1, 0, 3, 5, 6, 2, 0];
  const week = (): HomeAssistant => {
    const base = house();
    const list = (values: readonly number[]) =>
      values.map((value, d) => ({ time: new Date(MIDNIGHT + d * 24 * HOUR).toISOString(), value }));
    return {
      ...base,
      states: {
        ...base.states,
        'sensor.weather_daily': state('sensor.weather_daily', 'ok', {
          highs: list(HIGHS),
          rain: list(RAIN),
          sun: list(SUN),
        }),
      },
    } as HomeAssistant;
  };
  const WEATHER = {
    series: [
      { entity: 'sensor.weather_daily', attribute: 'highs', unit: '°C', name: 'High' },
      { entity: 'sensor.weather_daily', attribute: 'rain', unit: 'mm', kind: 'columns' as const },
      { entity: 'sensor.weather_daily', attribute: 'sun', unit: 'h', kind: 'columns' as const },
    ],
    span: 'next7d',
    chart: 'soft' as const,
    show_grid: 'y' as const,
  };
  const charts = (card: Inner) => [...root(card).querySelectorAll('svg.fc-chart')] as Element[];
  /** The labelled drawing's ticks and their ys; where a value stands on them. */
  const scaleOf = (card: Inner) => {
    const ticks = [...(charts(card)[0] as Element).querySelectorAll('.fc-tick')];
    const values = ticks.map((t) => Number(t.textContent?.replace('−', '-')));
    const ys = ticks.map((t) => Number(t.getAttribute('y')) - 4);
    const [low, high] = [values[0] as number, values.at(-1) as number];
    const [floor, top] = [ys[0] as number, ys.at(-1) as number];
    return {
      values,
      floor,
      top,
      y: (v: number) => floor - ((v - low) / (high - low)) * (floor - top),
    };
  };
  /** The line's points, what has happened and what is to come (a week from today is nearly all to come). */
  const lineYs = (card: Inner): number[] =>
    [
      ...(charts(card)[1] as Element).querySelectorAll(
        '.fc-line:not(.fc-run), .fc-future:not(.fc-run)',
      ),
    ]
      .flatMap((path) => [...(path.getAttribute('d') ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)])
      .map((m) => Number(m[1]));
  const barTops = (card: Inner): number[] =>
    [...(charts(card)[0] as Element).querySelectorAll('.fc-bar')].map((bar) =>
      Number(/^M[\d.]+,([\d.]+)/.exec(bar.getAttribute('d') ?? '')?.[1]),
    );

  it('labels the columns’ scale where it says nothing, as before', async () => {
    const card = await draw(WEATHER, week());
    // the rain's millimetres, from zero, never the temperature's
    expect(scaleOf(card).values).toEqual([0, 2, 4, 6]);
    expect((await draw({ ...WEATHER, scale: 'columns' }, week())).shadowRoot?.innerHTML).toBe(
      card.shadowRoot?.innerHTML,
    );
  });

  it('writes the first line’s ticks, the line on them and the columns from their own zero', async () => {
    const card = await draw({ ...WEATHER, scale: 'line' }, week());
    const scale = scaleOf(card);
    // the highs' degrees, below zero too: a temperature is not held at zero
    expect(scale.values).toEqual([-5, 0, 5, 10]);
    // the line's highest point stands on its tick's height: 9 °C, a hair under 10
    expect(Math.min(...lineYs(card))).toBeCloseTo(scale.y(9), 0);
    expect(Math.max(...lineYs(card))).toBeCloseTo(scale.y(-3), 0);
    // the columns each take the plot's height on a scale of their own: the wettest and the sunniest near its top
    expect(Math.min(...barTops(card))).toBeLessThan(scale.y(5));
    // the zero line is the columns' floor, at the plot's foot; 0 °C a gridline as any
    const zero = [...(charts(card)[0] as Element).querySelectorAll('.fc-grid--zero')];
    expect(zero).toHaveLength(1);
    expect(Number(zero[0]?.getAttribute('y1'))).toBeCloseTo(scale.floor, -1);
    const lines = [
      ...(charts(card)[0] as Element).querySelectorAll('.fc-grid:not(.fc-grid--zero)'),
    ];
    expect(lines.some((l) => Math.abs(Number(l.getAttribute('y1')) - scale.y(0)) <= 1)).toBe(true);
    // every figure still in its own unit
    const values = texts(card, '.ch-lines .fc-legend__value').map((v) => v.replace(/\s+/g, ''));
    expect(values[0]).toMatch(/°C$/);
    expect(values[1]).toMatch(/mm$/);
    expect(values[2]).toMatch(/h$/);
  });

  it('holds y_min and y_max to the labelled line’s scale, the columns keeping their own', async () => {
    const card = await draw({ ...WEATHER, scale: 'line', y_min: -10, y_max: 20 }, week());
    expect(scaleOf(card).values).toEqual([-10, 0, 10, 20]);
    const loose = await draw({ ...WEATHER, scale: 'line' }, week());
    expect(Math.min(...barTops(card))).toBeCloseTo(Math.min(...barTops(loose)), 0);
  });

  it('stands columns of the line’s unit on its scale, from zero', async () => {
    const card = await draw(
      {
        ...WEATHER,
        series: [
          { entity: 'sensor.weather_daily', attribute: 'highs', unit: '°C' },
          { entity: 'sensor.weather_daily', attribute: 'highs', unit: '°C', kind: 'columns' },
        ],
        scale: 'line',
      },
      week(),
    );
    expect(scaleOf(card).values).toEqual([-5, 0, 5, 10]);
    const zero = (charts(card)[0] as Element).querySelector('.fc-grid--zero');
    expect(Number(zero?.getAttribute('y1'))).toBeCloseTo(scaleOf(card).y(0), -1);
  });

  it('changes nothing where no line stands over columns', async () => {
    const same = async (config: Record<string, unknown>) =>
      expect((await draw({ ...config, scale: 'line' }, week())).shadowRoot?.innerHTML).toBe(
        (await draw(config, week())).shadowRoot?.innerHTML,
      );
    // a lone line, columns alone, and a style of bars that draws every series as columns
    await same({ ...WEATHER, series: [WEATHER.series[0]] });
    await same({ ...WEATHER, series: [WEATHER.series[1]] });
    await same({ ...WEATHER, chart: 'bars' });
  });

  it('is offered in the Chart section where a line stands over columns, on the cards that write a scale', () => {
    const form = chartEditor.getConfigForm();
    const offered = (config: Record<string, unknown>): boolean =>
      JSON.stringify(visibleFields(form.schema, config)).includes('"scale"');
    expect(offered({ series: WEATHER.series })).toBe(true);
    expect(offered({ series: WEATHER.series, variant: 'tile' })).toBe(false);
    expect(offered({ series: WEATHER.series, chart: 'columns' })).toBe(false);
    expect(offered({ series: [WEATHER.series[0]] })).toBe(false);
    expect(offered({ series: [WEATHER.series[1], WEATHER.series[2]] })).toBe(false);
    const label = (name: string) => form.computeLabel?.({ name } as HaFormSchemaItem, (k) => k);
    expect(label('scale')).toBe('Scale follows');
    expect(form.computeHelper?.({ name: 'scale' } as HaFormSchemaItem, (k) => k)).toMatch(
      /scale of its own/,
    );
    expect(chartEditor.defaults?.({ type: 'x' }, undefined)?.['scale']).toBe('columns');
  });
});

describe('a chart in another unit than the house’s (#316)', () => {
  const ticksOf = (card: Inner): number[] =>
    texts(card, 'svg.fc-chart .fc-tick').map((t) => Number(t.replace(/[^\d.-]/g, '')));
  /** A room's temperature (20 °C, then 21) on a style that writes its scale, its ends written for the sensor. */
  const room = (more: Record<string, unknown>, hass?: HomeAssistant) =>
    draw(
      {
        series: ['sensor.temperature'],
        chart: 'soft',
        show_grid: 'y',
        y_min: 15,
        y_max: 30,
        ...more,
      },
      hass,
    );

  it('reads a Celsius history in Fahrenheit, its ends as the person wrote them for the sensor', async () => {
    // 20 °C then 21 °C is 68 °F then 69.8 °F; the ends, 15 and 30 °C, are 59 and 86 °F
    const card = await room({ temperature_unit: 'f' });
    const ticks = ticksOf(card);
    expect(Math.min(...ticks)).toBeGreaterThanOrEqual(50);
    expect(Math.min(...ticks)).toBeLessThanOrEqual(59);
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(86);
    expect(Math.max(...ticks)).toBeLessThan(100);
    expect(root(card).textContent).toContain('°F');
    expect(root(card).textContent).not.toContain('°C');
  });

  it('asks the recorder for statistics in the unit, and draws a forecast in it', async () => {
    const asked: Asked = { messages: [], subscriptions: [] };
    const card = await draw(
      {
        series: [{ entity: 'sensor.temperature', source: 'statistics' }, 'weather.home'],
        span: '5h',
        temperature_unit: 'f',
      },
      house(asked),
    );
    const statistics = asked.messages.find(
      (message) => message['type'] === 'recorder/statistics_during_period',
    );
    expect(statistics?.['units']).toEqual({ temperature: '°F' });
    expect(root(card).textContent).not.toContain('°C');
  });

  it('asks and draws as it always did where nobody chose a unit', async () => {
    const asked: Asked = { messages: [], subscriptions: [] };
    // a window of its own, so the recorder is asked whatever another test kept
    await draw(
      { series: [{ entity: 'sensor.temperature', source: 'statistics' }], span: '5h' },
      house(asked),
    );
    const statistics = asked.messages.find(
      (message) => message['type'] === 'recorder/statistics_during_period',
    );
    expect(statistics).toBeDefined();
    expect(statistics).not.toHaveProperty('units');
    expect(ticksOf(await room({}))).toEqual([15, 20, 25, 30]);
  });
});

describe('bars, a band and a step on the house’s round times (1.18)', () => {
  /** The sheets' clock: its hour's statistic is not compiled yet, its moment not on a round time. */
  const AT = '2026-09-17T14:37:00Z';
  const ROUND = Date.parse('2026-09-17T14:00:00Z');
  const scrubbed = async (card: Inner, fraction: number) => {
    (card as unknown as { scrubber: { set(value: number): void } }).scrubber.set(fraction);
    await card.updateComplete;
    return {
      time: texts(card, '.ch-now .fv-readout__label')[0],
      value: texts(card, '.ch-now .fv-readout__value')[0]?.replace(/\s+/g, ''),
    };
  };
  const ticks = (card: Inner) => texts(card, '.ch-axis .fv-axis > *');

  /** A recorder keeping `id`'s statistics by the hour (a row a whole hour, the running one none), and its raw history. */
  function recorder(
    id: string,
    row: (t: number) => Record<string, number>,
    history?: (t: number) => number,
    attributes: Record<string, unknown> = {
      unit_of_measurement: 'kWh',
      state_class: 'total_increasing',
    },
  ): HomeAssistant {
    const base = house();
    return {
      ...base,
      states: { ...base.states, [id]: state(id, '5', attributes) },
      callWS: (message: Record<string, unknown>) => {
        const start = Date.parse(String(message['start_time']));
        const end = Date.parse(String(message['end_time']));
        if (message['type'] === 'recorder/statistics_during_period') {
          const rows = [];
          for (
            let t = Math.ceil(start / HOUR) * HOUR;
            t + HOUR <= end && t + HOUR <= Date.parse(AT);
            t += HOUR
          )
            rows.push({ start: t, end: t + HOUR, ...row(t) });
          return Promise.resolve({ [id]: rows });
        }
        if (message['type'] === 'history/history_during_period' && history) {
          const rows = [];
          for (let t = start; t <= Math.min(end, Date.parse(AT)); t += 120_000)
            rows.push({ s: String(history(t)), lu: t / 1000 });
          return Promise.resolve({ [id]: rows });
        }
        return base.callWS(message as never);
      },
    } as HomeAssistant;
  }

  const hourOf = (t: number) => new Date(t).getUTCHours();

  it('reads the last compiled change at rest, never the meter state', async () => {
    const card = await draw(
      {
        _now: AT,
        chart: 'bars',
        span: '12h',
        series: [
          { entity: 'sensor.new_meter', source: 'statistics', stat: 'change', period: 'hour' },
        ],
      },
      recorder('sensor.new_meter', () => ({ change: 3 })),
    );
    expect(texts(card, '.fv-readout__value').join('')).toContain('3');
  });

  it('a bar labelled 12:00 reads Home Assistant’s 12:00, where a slot from 11:37 blended two of its hours', async () => {
    const card = await draw(
      {
        _now: AT,
        chart: 'bars',
        span: '12h',
        series: [{ entity: 'sensor.kwh', source: 'statistics', stat: 'change', period: 'hour' }],
      },
      recorder('sensor.kwh', (t) => ({ change: hourOf(t) })),
    );
    // whole hours from 02:00 to the last compiled one, none running: twelve bars, the running hour left out
    expect(root(card).querySelectorAll('.fc-bar')).toHaveLength(12);
    expect(root(card).querySelector('.fc-bar--sofar')).toBeNull();
    expect(ticks(card)).toEqual(['02:00', '05:00', '08:00', '11:00', '14:00']);
    // the bar over 12:00 reads that hour's own figure, and the bubble says 12:00
    expect(await scrubbed(card, 10.5 / 12)).toEqual({ time: '12:00', value: '12kWh' });
    expect(await scrubbed(card, 0.5 / 12)).toEqual({ time: '02:00', value: '2kWh' });
  });

  it('a window of days adds up the hours each slot holds', async () => {
    const card = await draw(
      {
        _now: AT,
        chart: 'bars',
        span: '7d',
        series: [{ entity: 'sensor.kwh', source: 'statistics', stat: 'change', period: 'hour' }],
      },
      recorder('sensor.kwh', () => ({ change: 1 })),
    );
    // four hours a slot: the running one (12:00 to 16:00) so far, the two compiled hours of it, paler
    const bars = root(card).querySelectorAll('.fc-bar');
    expect(bars).toHaveLength(42);
    expect(root(card).querySelectorAll('.fc-bar--sofar')).toHaveLength(1);
    expect(await scrubbed(card, 41.5 / 42)).toEqual({ time: 'Now', value: '2kWh' });
    expect(await scrubbed(card, 0.5 / 42)).toMatchObject({ value: '4kWh' });
  });

  it('a sensor’s own history: the running hour is whole on the axis, reads so far and says Now', async () => {
    const card = await draw(
      {
        _now: AT,
        chart: 'bars',
        span: '12h',
        series: ['sensor.power'],
      },
      recorder(
        'sensor.power',
        () => ({}),
        (t) => (t >= ROUND ? 100 : 40),
        {
          unit_of_measurement: 'W',
          state_class: 'measurement',
        },
      ),
    );
    const bars = root(card).querySelectorAll('.fc-bar');
    expect(bars).toHaveLength(12);
    expect([...bars].map((b) => b.classList.contains('fc-bar--sofar')).at(-1)).toBe(true);
    expect(ticks(card).slice(0, 2)).toEqual(['03:00', '06:00']);
    expect(ticks(card).at(-1)).toBe('Now');
    // so far: the 40 of the reading at 13:59 for a minute, then 100 until 14:37
    expect(await scrubbed(card, 11.5 / 12)).toEqual({ time: 'Now', value: '98W' });
    expect(await scrubbed(card, 10.5 / 12)).toEqual({ time: '13:00', value: '40W' });
  });

  it('a band reads per slot: its low and its high around its mean, a whole hour each', async () => {
    const card = await draw(
      {
        _now: AT,
        chart: 'band',
        span: '12h',
        series: [
          {
            entity: 'sensor.room',
            source: 'statistics',
            stat: 'mean',
            period: 'hour',
            kind: 'band',
          },
        ],
      },
      recorder(
        'sensor.room',
        (t) => ({ mean: hourOf(t), min: hourOf(t) - 1, max: hourOf(t) + 1 }),
        undefined,
        { unit_of_measurement: '°C', state_class: 'measurement', device_class: 'temperature' },
      ),
    );
    // the band is drawn: a rolling window no longer leaves its last slot empty, which dropped the whole of it
    expect(root(card).querySelector('.fc-band')).not.toBeNull();
    expect(await scrubbed(card, 10.5 / 12)).toEqual({ time: '12:00', value: '12°C' });
    expect(ticks(card)).toEqual(['02:00', '05:00', '08:00', '11:00', '14:00']);
  });

  it('a stepped line of the history: each step a whole hour, the running one dashed', async () => {
    const card = await draw(
      { _now: AT, chart: 'step', span: '12h', series: ['sensor.room'] },
      recorder(
        'sensor.room',
        () => ({}),
        (t) => hourOf(t),
        {
          unit_of_measurement: '°C',
          state_class: 'measurement',
        },
      ),
    );
    const line = root(card).querySelector('.fc-line')?.getAttribute('d') ?? '';
    expect(line.startsWith('M')).toBe(true);
    expect(root(card).querySelector('.fc-future')).not.toBeNull();
    expect(ticks(card).at(-1)).toBe('Now');
    // a slot of a quarter of an hour (the card's width), on the house's round quarters
    for (const tick of ticks(card).slice(0, -1)) expect(tick).toMatch(/:(00|15|30|45)$/);
    // read at a slot, it says that slot's reading, on the round time
    expect((await scrubbed(card, 0.04)).time).toMatch(/:(00|15|30|45)$/);
  });

  it('a plain line card keeps its rolling window: its axis says when it is, not a round time', async () => {
    const card = await draw({ series: ['sensor.temperature'], span: '12h' });
    expect(ticks(card)[0]).toBe('09:47');
  });
});

describe('a weather’s forecast', () => {
  it('requests daily data and puts a button over each legend entry only when asked', async () => {
    const asked: Asked = { messages: [], subscriptions: [] };
    const card = await draw(
      {
        series: ['weather.home', 'sensor.temperature'],
        span: 'next7d',
        legend_actions: true,
        day_marks: true,
      },
      house(asked),
    );
    expect(asked.subscriptions).toContainEqual({
      type: 'weather/subscribe_forecast',
      forecast_type: 'daily',
      entity_id: 'weather.home',
    });
    expect(texts(card, '.ch-axis .fv-axis > *')[0]).toBe('Today');
    const plain = await draw({ series: ['sensor.cellar', 'sensor.temperature'] });
    expect(root(plain).querySelector('button.fc-legend__open')).toBeNull();
    expect(root(card).querySelectorAll('button.fc-legend__open')).toHaveLength(2);
    expect(root(card).textContent).toContain('Next 7 days');
  });
  it('is subscribed by the hour and drawn as what is to come', async () => {
    const asked: Asked = { messages: [], subscriptions: [] };
    const card = await draw(
      { series: ['weather.home'], span: 'today+tomorrow', chart: 'soft' },
      house(asked),
    );
    expect(asked.subscriptions).toContainEqual({
      type: 'weather/subscribe_forecast',
      forecast_type: 'hourly',
      entity_id: 'weather.home',
    });
    expect(root(card).querySelector('.fc-future')).not.toBeNull();
    // the reading now is the weather's own
    expect(texts(card, '.ch-now .fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('16.8°C');
  });
  it('says each day under its column, an end’s name flush with the plot where its column cannot hold it', async () => {
    const axis = async (width: number) => {
      const card = document.createElement('fluvy-chart-card') as Inner;
      // a 7 px glyph: "Today" is 36 wide, more than the half of its column a narrow column leaves it
      Object.assign((card as unknown as { headFit: { ruler: object } }).headFit.ruler, {
        width: (_cls: string, text: string) => text.length * 7 + 1,
        pill: (_cls: string, text: string, sides: number) =>
          Math.ceil((text.length * 7 + sides) / 4) * 4,
        clear() {},
      });
      card.setConfig({
        type: 'custom:fluvy-chart-card',
        _now: NOW,
        series: ['weather.home'],
        span: 'next7d',
      });
      card.hass = house();
      card.width = width;
      document.body.append(card);
      for (let i = 0; i < 3; i++) {
        await card.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      return [...root(card).querySelectorAll('.ch-axis .fv-axis > *')].map(
        (label) => `${label.textContent?.trim()} ${label.className || label.getAttribute('style')}`,
      );
    };
    const wide = await axis(360);
    expect(wide[0]).toBe('Today left:7.143%');
    const narrow = await axis(211);
    expect(narrow[0]).toBe('Today is-first');
  });
});

describe('out of reach', () => {
  it('keeps its anatomy in the off skin: the state under the title, the reading a dash', async () => {
    const card = await draw({ series: ['sensor.gone'], span: 'today' });
    expect(root(card).querySelector('.fv-card.is-unavailable')).not.toBeNull();
    expect(texts(card, '.fv-card__sub')).toEqual(['Unavailable']);
    expect(texts(card, '.ch-now .fv-readout__value')).toEqual(['—']);
    expect(root(card).querySelector('.ch-empty')).not.toBeNull();
    expect(root(card).querySelector('.ch-axis .fv-axis')).not.toBeNull();
  });
});

describe('the variants', () => {
  it('compact: the head, the chart and its axis; the tile: the reading over its spark', async () => {
    const compact = await draw({ ...NORDPOOL, variant: 'compact' });
    expect(root(compact).querySelector('.ch-top')).toBeNull();
    expect(root(compact).querySelector('.ch-chart')).not.toBeNull();
    const tile = await draw({ series: ['sensor.temperature'], variant: 'tile' });
    expect(root(tile).querySelector('.fv-tile .ch-spark svg')).not.toBeNull();
    expect(texts(tile, '.fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('21.4°C');
  });

  it('gives the chart the value row’s room where the row has nothing to say', async () => {
    const card = await draw({ series: ['sensor.temperature'], show_head: false });
    expect(root(card).querySelector('.ch-top')).toBeNull();
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('200px');
  });
});

describe('the Chart card’s editor', () => {
  it('offers the now marker only where the window runs past now', () => {
    expect(capsIn({ series: ['sensor.temperature'] }).now).toBe(false);
    expect(capsIn({ series: ['sensor.temperature'], span: 'today' }).now).toBe(true);
    expect(capsIn({ series: ['weather.home'] }).now).toBe(true);
    expect(capsIn({ series: ['a', 'b'] }).several).toBe(true);
  });

  it('offers the chart’s height in the full and compact cards, 120 where none is written', () => {
    const offered = (config: Record<string, unknown>): boolean =>
      JSON.stringify(visibleFields(chartEditor.getConfigForm().schema, config)).includes(
        '"plot_height"',
      );
    expect(offered({})).toBe(true);
    expect(offered({ variant: 'compact' })).toBe(true);
    expect(offered({ variant: 'tile' })).toBe(false);
    expect(chartEditor.defaults?.({ type: 'x' }, undefined)?.['plot_height']).toBe(120);
  });

  it('shows the windows a stepped chart marks by default, and the style’s highlight never', () => {
    const defaults = chartEditor.defaults?.({ type: 'x', chart: 'step' }, undefined) ?? {};
    expect(defaults['highlight']).toBe('both');
    const names = JSON.stringify(chartEditor.getConfigForm().schema);
    expect(names.match(/"name":"highlight"/g)).toHaveLength(1);
  });

  it('offers how far apart a line’s points stand only where a series reads the recorder, and no step finer than its statistics come', () => {
    // the field where the form shows it: in the chart's section, which keeps its title over what it has left (#269)
    const fields = (form: readonly HaFormSchemaItem[]): HaFormSchemaItem[] =>
      form.flatMap((item) => (item.schema ? fields(item.schema) : [item]));
    const steps = (config: Record<string, unknown>): string[] =>
      (
        fields(visibleFields(chartEditor.getConfigForm().schema, config, house())).find(
          (field) => field.name === 'points',
        )?.selector as { select: { options: { value: string }[] } } | undefined
      )?.select.options.map((o) => o.value) ?? [];
    expect(steps({ series: ['sensor.temperature'] })).toEqual(['auto', '5m', '15m', '30m', '1h']);
    expect(steps({ series: [{ entity: 'sensor.temperature', source: 'statistics' }] })).toEqual([
      'auto',
      '1h',
    ]);
    // a day's statistics come by the day: automatic is all there is, and no field asks
    expect(
      steps({ series: [{ entity: 'sensor.temperature', source: 'statistics', period: 'day' }] }),
    ).toEqual([]);
    expect(steps({ series: ['sensor.nordpool'] })).toEqual([]);
    expect(steps({ series: ['sensor.temperature'], chart: 'bars' })).toEqual([]);
    // the house's window where the card names none
    expect(chartEditor.defaults?.({ type: 'x' }, undefined)?.['span']).toBe('12h');
  });

  it('offers the legend only where one is drawn: several series on the full card', () => {
    const offered = (config: Record<string, unknown>) =>
      JSON.stringify(visibleFields(chartEditor.getConfigForm().schema, config)).includes(
        '"name":"show_legend"',
      );
    const two = { series: ['sensor.temperature', 'sensor.cellar'] };
    expect(offered(two)).toBe(true);
    expect(offered({ ...two, variant: 'full' })).toBe(true);
    expect(offered({ series: ['sensor.temperature'] })).toBe(false);
    expect(offered({})).toBe(false);
    expect(offered({ ...two, variant: 'compact' })).toBe(false);
    expect(offered({ ...two, variant: 'tile' })).toBe(false);
  });

  it('offers a series the palette’s colours by their words, and keeps a colour typed (1.11)', () => {
    const field = JSON.stringify(SERIES_LIST.schema).match(
      /\{"name":"color".*?"helper":"[^"]+"\}/,
    )?.[0];
    const { selector, helper } = JSON.parse(field ?? '{}') as {
      selector: { select: { custom_value: boolean; options: { value: string; label: string }[] } };
      helper: string;
    };
    expect(selector.select.custom_value).toBe(true);
    expect(selector.select.options.map((o) => o.value)).toEqual([
      ...Array.from({ length: 12 }, (_u, n) => `graph-${n + 1}`),
      ...['accent', 'ok', 'warning', 'danger', 'notice', 'light'],
      ...['solar', 'grid', 'battery', 'water', 'gas', 'home'],
    ]);
    expect(selector.select.options.map((o) => o.label).slice(10, 18)).toEqual([
      'Series 11',
      'Series 12',
      'Accent',
      'Good',
      'Warning',
      'Danger',
      'Notice',
      'Light',
    ]);
    expect(selector.select.options.at(-1)?.label).toBe('House');
    expect(helper).toBe('chart-card.editor.color_helper');
  });
});

describe('a series’ own colour', () => {
  it('is one of the palette’s by its token, or a colour name as the card’s accent sheet derives it (1.11)', async () => {
    const card = await draw({
      series: [
        { entity: 'sensor.temperature', color: 'graph-9' },
        { entity: 'sensor.nordpool', color: 'solar' },
        { entity: 'sensor.nordpool_morning', color: 'teal' },
      ],
    });
    const groups = [
      ...root(card).querySelectorAll('svg.fc-chart g[style], svg.fc-chart g[data-accent]'),
    ];
    const inks = groups.map((g) => g.getAttribute('style'));
    expect(inks).toContain('--tone-ink:var(--fluvy-graph-9)');
    expect(inks).toContain('--tone-ink:var(--fluvy-state-energy-solar)');
    expect(groups.some((g) => g.hasAttribute('data-accent'))).toBe(true);
    // the legend's swatches wear the same paint
    expect(
      [...root(card).querySelectorAll('.fc-legend__item')].map((item) =>
        item.getAttribute('style'),
      ),
    ).toEqual([
      '--tone-ink:var(--fluvy-graph-9)',
      '--tone-ink:var(--fluvy-state-energy-solar)',
      null,
    ]);
  });
});

describe('following a date picker (#181)', () => {
  /** A picker's collection on the week of the 14th (UTC), comparing with the week before or not. */
  const picker = (compare: boolean): EnergyCollectionLike => {
    const start = new Date('2026-09-14T00:00:00Z');
    const end = new Date('2026-09-20T23:59:59.999Z');
    const state: EnergyDataLike = {
      start,
      end,
      prefs: { energy_sources: [] },
      stats: {},
      ...(compare
        ? {
            startCompare: new Date('2026-09-07T00:00:00Z'),
            endCompare: new Date('2026-09-13T23:59:59.999Z'),
          }
        : {}),
    };
    return {
      start,
      end,
      compare: compare ? 'previous' : '',
      state,
      subscribe: () => () => undefined,
      setPeriod: () => undefined,
      setCompare: () => undefined,
      refresh: () => undefined,
    };
  };

  /** A gas meter whose statistics answer each day asked up to now: 2 m³ a day, 1 the week before. */
  function gas(asked: Array<Record<string, unknown>>, compare = false): HomeAssistant {
    const base = house();
    const week = Date.parse('2026-09-14T00:00:00Z');
    return {
      ...base,
      states: {
        ...base.states,
        'sensor.gas': state('sensor.gas', '812.4', {
          unit_of_measurement: 'm³',
          state_class: 'total_increasing',
        }),
      },
      connection: { ...base.connection, _energy_week: picker(compare) },
      callWS: (message: Record<string, unknown>) => {
        asked.push(message);
        if (message['type'] !== 'recorder/statistics_during_period')
          return base.callWS(message as never);
        const start = Date.parse(String(message['start_time']));
        const end = Date.parse(String(message['end_time']));
        const rows = [];
        for (let t = start; t < end && t < Date.parse(NOW); t += 24 * HOUR)
          rows.push({ start: t, end: t + 24 * HOUR, change: t >= week ? 2 : 1, mean: 14 });
        const id = (message['statistic_ids'] as string[])[0] as string;
        return Promise.resolve({ [id]: rows });
      },
    } as HomeAssistant;
  }

  it('draws the picker’s range in Home Assistant’s grain and says it, its own window set aside', async () => {
    const asked: Array<Record<string, unknown>> = [];
    const hass = gas(asked);
    const card = await draw(
      {
        collection_key: 'energy_week',
        span: '24h',
        chart: 'bars',
        series: [{ entity: 'sensor.gas', source: 'statistics' }],
      },
      hass,
    );
    const statistics = asked.filter((m) => m['type'] === 'recorder/statistics_during_period');
    // a meter over a week, by the day (Home Assistant's `getSuggestedPeriod`), from a week before it for the change
    expect(statistics.map((m) => [m['period'], m['start_time']])).toEqual([
      ['day', '2026-09-07T00:00:00.000Z'],
    ]);
    // the week's days that have happened, Monday to Thursday
    expect(root(card).querySelectorAll('.fc-bar')).toHaveLength(4);
    const range = {
      start: new Date('2026-09-14T00:00:00Z'),
      end: new Date('2026-09-21T00:00:00Z'),
    };
    expect(texts(card, '.fv-card__sub')).toEqual([rangeWords(hass, range, new Date(NOW))]);
    expect(root(card).querySelector('.ch-ghosts')).toBeNull();
    // a measurement over a week comes finer, by five minutes
    const fine: Array<Record<string, unknown>> = [];
    await draw(
      {
        collection_key: 'energy_week',
        series: [{ entity: 'sensor.cellar', source: 'statistics' }],
      },
      gas(fine),
    );
    expect(fine.find((m) => m['type'] === 'recorder/statistics_during_period')?.['period']).toBe(
      '5minute',
    );
  });

  it('draws the range the picker compares with as ghosts behind the bars and behind a line', async () => {
    const series = [{ entity: 'sensor.gas', source: 'statistics' as const }];
    const bars = await draw(
      { collection_key: 'energy_week', chart: 'bars', series },
      gas([], true),
    );
    // the week before, every day of it, one quiet column a slot
    expect(root(bars).querySelectorAll('.ch-ghosts .ch-ghost')).toHaveLength(7);
    const line = await draw({ collection_key: 'energy_week', series }, gas([], true));
    expect(root(line).querySelectorAll('.ch-ghosts .ch-ghost.is-line')).toHaveLength(1);
  });

  it('offers the picker in its editor, its own window only while it follows none', () => {
    const offered = (config: Record<string, unknown>, name: string): boolean =>
      JSON.stringify(visibleFields(chartEditor.getConfigForm().schema, config)).includes(
        `"name":"${name}"`,
      );
    expect(offered({ series: ['sensor.gas'] }, 'collection_key')).toBe(true);
    expect(offered({ series: ['sensor.gas'] }, 'span')).toBe(true);
    expect(offered({ series: ['sensor.gas'], collection_key: 'energy_week' }, 'span')).toBe(false);
    const card = document.createElement('fluvy-chart-card') as Inner;
    expect(() =>
      card.setConfig({ type: 'custom:fluvy-chart-card', collection_key: 'week' }),
    ).toThrow(/energy_/);
  });
});

/* ---------- #228: a thing's states as a strip, the history's own stat, an unavailable stretch a gap ---------- */

type Scrubbed = Inner & { scrubber: { set(value: number | null): void } };

/** The 24 hours to the sheets' evening as fractions: where an hour of Thursday's (from its midnight) lies. */
const DAY_START = Date.parse(NOW) - 24 * HOUR;
const along = (hours: number): number => (MIDNIGHT + hours * HOUR - DAY_START) / (24 * HOUR);

/** A card read where `fraction` of its plot is, as a pointer reads it. */
async function readAt(card: Inner, fraction: number | null): Promise<void> {
  (card as Scrubbed).scrubber.set(fraction);
  await card.updateComplete;
}

/** Each legend line as "name: value". */
const legendWords = (card: Inner): string[] =>
  [...root(card).querySelectorAll('.fc-legend__item')].map(
    (item) =>
      `${item.querySelector('.fc-legend__name')?.textContent?.trim()}: ${item
        .querySelector('.fc-legend__value')
        ?.textContent?.trim()}`,
  );

describe('a sensor that went away (#228)', () => {
  it('ends a reading where the sensor said no number: a gap, never its last number carried across', async () => {
    const readings = await historyReadings(house(), 'sensor.flaky', DAY_START, Date.parse(NOW));
    expect(readings).toEqual([
      { t: DAY_START, v: 20, end: MIDNIGHT + 3 * HOUR },
      { t: MIDNIGHT + 6 * HOUR, v: 21, end: MIDNIGHT + 12 * HOUR },
      { t: MIDNIGHT + 13 * HOUR, v: 21 },
    ]);
  });

  it('is drawn as a gap in its line, its area and its columns, and read there as nothing', async () => {
    for (const kind of ['line', 'area', 'columns'] as const) {
      const card = await draw({ series: [{ entity: 'sensor.flaky', kind }], span: '24h' });
      if (kind !== 'columns') {
        // three runs: before 03:00, 06:00 to 12:00, from 13:00
        const d = root(card).querySelector('.curve-line')?.getAttribute('d') ?? '';
        expect(d.match(/M/g), kind).toHaveLength(3);
      }
      await readAt(card, along(4.5));
      expect(texts(card, '.ch-now .fv-readout__value'), kind).toEqual(['—']);
      await readAt(card, along(9));
      expect(texts(card, '.ch-now .fv-readout__value')[0]?.replace(/\s+/g, ''), kind).toBe('21°C');
    }
  });
});

describe('a series of states (#228, requested by SentinelXS)', () => {
  const CHARGER = { entity: 'switch.charger', kind: 'states' as const, name: 'Charger' };
  const TABLET = { series: ['sensor.temperature', CHARGER], span: '24h' };

  it('lays a thing’s states as the stretches it spent in each, brought up to its state now', () => {
    const rows = [
      { s: 'off', lu: 0 },
      { s: 'on', lu: 10 },
      { s: 'on', lu: 15 },
      { s: 'unavailable', lu: 20 },
    ];
    const view = {
      stateObj: { state: 'off', last_changed: new Date(30_000).toISOString() },
    } as unknown as EntityView;
    expect(stateReadings(rows, 5_000, 40_000, view)).toEqual([
      { from: 5_000, to: 10_000, state: 'off' },
      { from: 10_000, to: 20_000, state: 'on' },
      { from: 20_000, to: 30_000, state: 'unavailable' },
      { from: 30_000, to: 40_000, state: 'off' },
    ]);
  });

  it('is a strip under the plot, from its start to its end, each stretch on its time, unknown striped', async () => {
    const card = await draw({ ...TABLET, chart: 'step' });
    const strips = root(card).querySelector<HTMLElement>('.ch-strips');
    const axis = root(card).querySelector<HTMLElement>('.ch-axis');
    const left = parseFloat(axis?.style.marginInlineStart ?? '');
    // the step style's scale takes a column: the strip starts where the plot does, and ends where it ends
    expect(left).toBeGreaterThan(0);
    expect(parseFloat(strips?.style.marginInlineStart ?? '')).toBe(left);
    expect(parseFloat(strips?.style.width ?? '') + left).toBe(
      parseFloat(root(card).querySelector<HTMLElement>('.ch-chart')?.style.width ?? ''),
    );
    expect(root(card).querySelectorAll('.ch-strips > .ch-strip')).toHaveLength(1);
    // the plot keeps its room: the strip's 16 is the card's own
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('120px');
    expect(card.getCardSize()).toBe(7);
    // on the plot's time: a line's window is the 24 hours to now
    const line = await draw(TABLET);
    const on = [...root(line).querySelectorAll<HTMLElement>('.ch-strip .fv-stretch.is-on')];
    expect(on).toHaveLength(2);
    const share = (hours: number): number => along(hours) * 100;
    expect(parseFloat(on[0]?.style.left ?? '')).toBeCloseTo(share(2), 2);
    expect(parseFloat(on[0]?.style.width ?? '')).toBeCloseTo(share(4) - share(2), 2);
    // off the network: striped, never off; off is the strip's own fill
    const away = root(line).querySelectorAll<HTMLElement>('.ch-strip .fv-stretch.is-away');
    expect(away).toHaveLength(1);
    expect(parseFloat(away[0]?.style.left ?? '')).toBeCloseTo(share(5), 2);
    expect(root(line).querySelectorAll('.ch-strip .fv-stretch')).toHaveLength(3);
  });

  it('stays out of the scales: the plot is its numbers’ alone, the lead the first of them', async () => {
    const card = await draw({ series: [CHARGER, 'sensor.temperature'], span: '24h' });
    expect(root(card).querySelectorAll('.curve-line')).toHaveLength(1);
    expect(legendWords(card)).toEqual(['Charger: On', 'temperature: 21.4 °C']);
    // the lead is the first series of numbers: it is asked from the day before, for its change
    const asked: Asked = { messages: [], subscriptions: [] };
    const noon = '2026-09-17T12:00:00Z';
    await draw({ series: [CHARGER, 'sensor.temperature'], span: '24h', _now: noon }, house(asked));
    const starts = asked.messages
      .filter((m) => m['type'] === 'history/history_during_period')
      .map((m) => [(m['entity_ids'] as string[])[0], Date.parse(String(m['start_time']))]);
    expect(starts).toContainEqual(['sensor.temperature', Date.parse(noon) - 48 * HOUR]);
    expect(starts).toContainEqual(['switch.charger', Date.parse(noon) - 24 * HOUR]);
  });

  it('reads its state at the cursor in Home Assistant’s words, and "—" where nothing was known', async () => {
    const card = await draw(TABLET);
    expect(legendWords(card)).toContain('Charger: On');
    await readAt(card, along(3));
    expect(legendWords(card)).toContain('Charger: On');
    expect(root(card).querySelector('.ch-chart')?.getAttribute('aria-label')).toContain(
      'Charger: On',
    );
    await readAt(card, along(5.25));
    expect(legendWords(card)).toContain('Charger: —');
    await readAt(card, along(10));
    expect(legendWords(card)).toContain('Charger: Off');
    // the cursor runs down the strip at the chart's x
    expect(root(card).querySelector('.ch-strips__cursor')).not.toBeNull();
  });

  it('wears the colours its series gives its states, `none` the strip’s own fill, its legend the first of them', async () => {
    const card = await draw({
      series: [
        'sensor.temperature',
        {
          entity: 'sensor.mode',
          kind: 'states',
          state_colors: { standby: 'none', heating: 'heat', hot_water: 'water' },
        },
      ],
      span: '24h',
    });
    expect(root(card).querySelectorAll('.ch-strip .fv-stretch.is-own.fv-tone--heat')).toHaveLength(
      3,
    );
    expect(root(card).querySelectorAll('.ch-strip .fv-stretch.fv-tone--water')).toHaveLength(1);
    expect(root(card).querySelectorAll('.ch-strip .fv-stretch')).toHaveLength(4);
    expect(root(card).querySelectorAll('.fc-legend__item.fv-tone--heat')).toHaveLength(1);
    // a switch's own: its on in the colour named, in the YAML dashboard's `true` too
    for (const on of ['on', 'true']) {
      const own = await draw({
        series: ['sensor.temperature', { ...CHARGER, state_colors: { [on]: 'ok' } }],
        span: '24h',
      });
      expect(root(own).querySelectorAll('.ch-strip .fv-tone--ok'), on).toHaveLength(2);
    }
  });

  it('alone, takes the plot’s room: one tall strip under the row that reads it', async () => {
    const card = await draw({
      series: [{ entity: 'binary_sensor.door', kind: 'states' }],
      span: '24h',
    });
    const chart = root(card).querySelector<HTMLElement>('.ch-chart');
    expect(chart?.style.height).toBe('136px');
    expect(chart?.querySelector('.ch-strips.is-tall > .ch-strip')).not.toBeNull();
    expect(card.getCardSize()).toBe(7);
    expect(texts(card, '.ch-now .fv-readout__value')).toEqual(['Off']);
    await readAt(card, along(8.1));
    expect(texts(card, '.ch-now .fv-readout__value')).toEqual(['On']);
    expect(texts(card, '.ch-now .fv-readout__label')).toEqual(['08:06']);
    // a minute's opening is drawn two pixels wide (about nine minutes of a day at 360), and read where it is drawn
    await readAt(card, along(12 + 4 / 60));
    expect(texts(card, '.ch-now .fv-readout__value')).toEqual(['On']);
    await readAt(card, along(12 + 15 / 60));
    expect(texts(card, '.ch-now .fv-readout__value')).toEqual(['Off']);
    // the compact card: the bubble says it, over the strip
    const compact = await draw({
      series: [{ entity: 'binary_sensor.door', kind: 'states' }],
      span: '24h',
      variant: 'compact',
    });
    await readAt(compact, along(8.1));
    expect(texts(compact, '.fv-bubble b')).toEqual(['On']);
    // a tile: its state now over its strip
    const tile = await draw({
      series: [{ entity: 'binary_sensor.door', kind: 'states' }],
      span: '24h',
      variant: 'tile',
    });
    expect(texts(tile, '.fv-readout__value')).toEqual(['Off']);
    expect(root(tile).querySelector('.ch-spark > .ch-strip .fv-stretch.is-on')).not.toBeNull();
  });

  it('adds 16 to the card a series of states, from its config alone', () => {
    const height = (config: Record<string, unknown>) =>
      chartHeight({ type: 'custom:fluvy-chart-card', ...config });
    const strip = { entity: 'switch.a', kind: 'states' };
    expect(height({ series: ['sensor.a', strip] })).toBe(336);
    expect(height({ series: [strip, { ...strip, entity: 'switch.b' }] })).toBe(352);
    expect(height({ series: ['a', 'b', 'c', strip] })).toBe(380);
    expect(height({ series: ['sensor.a', strip], variant: 'compact' })).toBe(256);
    expect(height({ series: ['sensor.a', strip], variant: 'tile' })).toBe(168);
    // a word "states" is no series of states: only an item says so
    expect(height({ series: ['states'] })).toBe(320);
  });
});

/** A series' fields in its editor, its rows opened. */
const fieldsOf = (item: Record<string, unknown>): HaFormSchemaItem[] =>
  (SERIES_LIST.schemaOf?.(item) ?? []).flatMap((field) => field.schema ?? [field]);

describe('a history’s own stat (#228, with twodrops)', () => {
  const BOILER = { series: [{ entity: 'sensor.boiler', curve: 'step' as const }], span: '12h' };
  /** What every slot reads, the pointer across them. */
  const slotsRead = async (stat?: 'max' | 'last'): Promise<Set<string>> => {
    const card = await draw({
      ...BOILER,
      series: [{ ...BOILER.series[0]!, ...(stat ? { stat } : {}) }],
    });
    const read = new Set<string>();
    for (let f = 0.01; f < 1; f += 0.01) {
      await readAt(card, f);
      read.add(texts(card, '.ch-now .fv-readout__value')[0] ?? '');
    }
    return read;
  };

  it('reads a 0/100 template sensor as 0 and 100 by its highest or its last, its mean between them', async () => {
    const between = (read: Set<string>): string[] =>
      [...read].filter((v) => v !== '0' && v !== '100' && v !== '—');
    expect(between(await slotsRead())).not.toEqual([]);
    expect(between(await slotsRead('max'))).toEqual([]);
    expect(between(await slotsRead('last'))).toEqual([]);
    expect(await slotsRead('max')).toContain('100');
  });

  it('draws a line’s points by it: the highest around each, never a mean', async () => {
    const ys = async (stat?: 'max'): Promise<Set<string>> => {
      const card = await draw({
        series: [{ entity: 'sensor.boiler', ...(stat ? { stat } : {}) }],
        span: '12h',
        curve: 'straight',
      });
      const d = root(card).querySelector('.curve-line')?.getAttribute('d') ?? '';
      return new Set([...d.matchAll(/[ML]\s*[\d.]+[ ,]([\d.]+)/g)].map((m) => m[1] ?? ''));
    };
    expect((await ys()).size).toBeGreaterThan(2);
    expect((await ys('max')).size).toBe(2);
  });

  it('is offered for a history, its own words', () => {
    const stat = fieldsOf({ entity: 'sensor.temperature' }).find((field) => field.name === 'stat');
    expect(
      (stat?.selector as { select: { options: { value: string }[] } }).select.options.map(
        (o) => o.value,
      ),
    ).toEqual(['mean', 'min', 'max', 'last']);
  });
});

describe('a series of states in the editor (#228)', () => {
  it('reads any entity, and shows what acts: no source, curve, fill, stat, unit or decimals', () => {
    const names = (item: Record<string, unknown>) => fieldsOf(item).map((field) => field.name);
    // its colour, and folded under their own title its states' colours: a switch's on and off
    expect(names({ entity: 'switch.charger', kind: 'states' })).toEqual([
      'entity',
      'name',
      'kind',
      'tone',
      'color',
      'on',
      'off',
    ]);
  });

  it('asks a colour for each state its entity lists, the same form for the same states', () => {
    const hass = {
      ...house(),
      states: {
        ...house().states,
        'sensor.mode': state('sensor.mode', 'heating', {
          device_class: 'enum',
          options: ['standby', 'heating', 'hot_water'],
        }),
      },
    } as HomeAssistant;
    const form = (entity: string) =>
      SERIES_LIST.schemaOf?.({ entity, kind: 'states' }, {}, hass) ?? [];
    const colours = form('sensor.mode').find((field) => field.name === 'state_colors');
    expect(colours?.type).toBe('expandable');
    expect(colours?.schema?.map((field) => field.name)).toEqual([
      'standby',
      'heating',
      'hot_water',
    ]);
    expect(form('sensor.mode')).toBe(form('sensor.mode'));
    // a state is named in Home Assistant's words where it has them, else tidied
    const label = (name: string) =>
      SERIES_LIST.computeLabel?.({ name }, (key) =>
        key === 'component.switch.entity_component._.state.on' ? 'Ein' : key,
      );
    expect([label('on'), label('hot_water'), label('kind')]).toEqual([
      'Ein',
      'Hot water',
      'Drawn as',
    ]);
  });

  it('is what a switch, a binary sensor or a toggle picked becomes; a sensor stays a line', () => {
    expect(SERIES_LIST.domains).toEqual(
      expect.arrayContaining(['sensor', 'binary_sensor', 'input_boolean', 'switch']),
    );
    // a switch, a binary sensor or a toggle picked is a strip of its states; a sensor its line
    expect(SERIES_LIST.picked?.('switch.charger')).toEqual({
      entity: 'switch.charger',
      kind: 'states',
    });
    expect(SERIES_LIST.picked?.('binary_sensor.door')).toMatchObject({ kind: 'states' });
    expect(SERIES_LIST.picked?.('sensor.temperature')).toEqual({ entity: 'sensor.temperature' });
  });

  it('a chart of states alone reads no line: its points are offered nowhere', () => {
    const charger = { entity: 'switch.charger', kind: 'states' };
    expect(capsIn({ series: [charger] }).time).toBe(false);
    expect(capsIn({ series: ['sensor.temperature', charger] }).time).toBe(true);
  });
});

describe('a series’ own thresholds (#264, requested by SentinelXS)', () => {
  /** Each series' threshold runs, by the tones they are drawn in. */
  const runs = (card: Inner, index: number): string[] =>
    [...root(card).querySelectorAll(`[id^="ch-run-${index}-"]`)].map(
      (clip) =>
        root(card).querySelector(`[clip-path="url(#${clip.id})"]`)?.getAttribute('class') ?? '',
    );
  const TWO = [
    { entity: 'sensor.temperature', thresholds: [{ value: 21, tone: 'danger' as const }] },
    { entity: 'sensor.flaky' },
  ];

  it('colour it in the card’s place, the card’s still colouring the others of its unit', async () => {
    const card = await draw({
      series: TWO,
      thresholds: [{ value: 10, tone: 'warning' }],
    });
    expect(runs(card, 0)).toEqual(['fv-tone--danger']);
    expect(runs(card, 1)).toEqual(['fv-tone--warning']);
  });

  it('are read in its own unit: a price beside a temperature, each in its thresholds', async () => {
    const card = await draw({
      series: [
        { entity: 'sensor.temperature', thresholds: [{ value: 21, tone: 'danger' }] },
        { entity: 'sensor.nordpool', thresholds: [{ value: 0.3, tone: 'warning' }] },
      ],
      span: 'today+tomorrow',
    });
    expect(runs(card, 0)).toEqual(['fv-tone--danger']);
    expect(runs(card, 1)).toEqual(['fv-tone--warning']);
  });

  it('colour its figure in the legend; the card’s colour figures only in the readouts, as before', async () => {
    const inks = (card: Inner, selector: string) =>
      [...root(card).querySelectorAll(selector)].map((el) => el.hasAttribute('data-ink'));
    const legend = await draw({ series: TWO, thresholds: [{ value: 10, tone: 'warning' }] });
    expect(inks(legend, '.ch-lines .fc-legend__value')).toEqual([true, false]);
    const read = await draw({
      series: TWO,
      thresholds: [{ value: 10, tone: 'warning' }],
      readouts: true,
    });
    expect(inks(read, '.ch-reads .fv-readout')).toEqual([true, true]);
  });

  it('are edited on a series of numbers, in its unit; never on a series of states', () => {
    const names = (item: Record<string, unknown>) => fieldsOf(item).map((field) => field.name);
    expect(names({ entity: 'sensor.temperature' })).toEqual(
      expect.arrayContaining(['highlight', 'thresholds']),
    );
    expect(names({ entity: 'switch.charger', kind: 'states' })).not.toContain('thresholds');
    expect(SERIES_LIST.keys).toEqual(expect.arrayContaining(['highlight', 'thresholds']));
    expect(SERIES_LIST.computeHelper?.({ name: 'thresholds' }, (key) => key, {})).toBe(
      'In this series’ unit, in place of the card’s',
    );
  });
});

describe('a series’ lowest and highest points (#264)', () => {
  const POINTS = {
    ...NORDPOOL,
    series: [{ entity: 'sensor.nordpool', tone: 'ok' as const, highlight: 'both' as const }],
  };

  it('are dots on a lone line in the ok and the danger tones, and pills in the row beside the windows of their kind', async () => {
    const card = await draw(POINTS);
    expect(root(card).querySelectorAll('svg .curve-dot.fv-tone--ok')).toHaveLength(1);
    expect(root(card).querySelectorAll('svg .curve-dot.fv-tone--danger')).toHaveLength(1);
    const rows = [...root(card).querySelectorAll('.ch-side .ch-pills')].map((row) =>
      [...row.querySelectorAll('.fc-pill')].map((pill) => ({
        text: pill.textContent?.trim(),
        peak: pill.classList.contains('ch-peak'),
      })),
    );
    // over two days, the moment says its day; across what is to come too
    expect(rows).toEqual([
      [
        { text: 'Cheapest Fri 13:00–15:00 · 0.020 EUR/kWh', peak: false },
        { text: 'Low 0.020 EUR/kWh · Thu 13:00', peak: true },
      ],
      [
        { text: 'Priciest Fri 19:00–21:00 · 0.340 EUR/kWh', peak: false },
        { text: 'High 0.340 EUR/kWh · Thu 19:00', peak: true },
      ],
    ]);
    expect(root(card).querySelector('.ch-chart')?.getAttribute('aria-label')).toContain(
      'nordpool: 0.123 EUR/kWh · Low 0.020 EUR/kWh · Thu 13:00 · High 0.340 EUR/kWh · Thu 19:00',
    );
  });

  it('say their time alone in a window of a day, and fill the row of a lone series without a head', async () => {
    const card = await draw({
      series: [{ entity: 'sensor.temperature', highlight: 'max' }],
      show_head: false,
    });
    // its history reads 21.0 at most; the reading now, 21.4, is its highest
    expect(texts(card, '.ch-side .fc-pill')).toEqual(['High 21.4 °C · 21:47']);
    expect(root(card).querySelector('.ch-top')).not.toBeNull();
  });

  it('light their columns with their figures over them; a stack of columns marks none', async () => {
    const columns = await draw({
      ...POINTS,
      chart: 'soft',
      series: [{ entity: 'sensor.nordpool', kind: 'columns', highlight: 'both' }],
      highlight: 'none',
    });
    expect(texts(columns, '.fc-value')).toEqual(['0.020', '0.340']);
    const stacked = await draw({
      chart: 'columns',
      series: [
        { entity: 'sensor.nordpool', highlight: 'both' },
        { entity: 'sensor.nordpool_morning', highlight: 'both' },
      ],
      span: 'today+tomorrow',
    });
    expect(root(stacked).querySelectorAll('.fc-value, .fc-bar--quiet')).toHaveLength(0);
    // and its editor asks for none there
    const names = (card: Record<string, unknown>) =>
      (SERIES_LIST.schemaOf?.({ entity: 'sensor.nordpool' }, card) ?? []).map((f) => f.name);
    expect(names({ chart: 'columns', series: ['sensor.a', 'sensor.b'] })).not.toContain(
      'highlight',
    );
    expect(names({ chart: 'columns', series: ['sensor.a'] })).toContain('highlight');
    expect(names({ series: ['sensor.a', 'sensor.b'] })).toContain('highlight');
  });

  it('are named in the editor by what they are, beside the card’s windows', () => {
    expect(SERIES_LIST.computeLabel?.({ name: 'highlight' }, (key) => key)).toBe(
      'Lowest and highest point',
    );
    const field = fieldsOf({ entity: 'sensor.temperature' }).find((f) => f.name === 'highlight');
    expect(
      (field?.selector as { select: { options: { value: string }[] } }).select.options.map(
        (o) => o.value,
      ),
    ).toEqual(['none', 'min', 'max', 'both']);
  });
});

describe('a series’ lowest and highest are its readings’ own (#264)', () => {
  const MINUTE = 60_000;
  const at = (h: number, m = 0): number => MIDNIGHT + h * HOUR + m * MINUTE;
  const VOLTS = { unit_of_measurement: 'V', device_class: 'voltage', state_class: 'measurement' };
  /**
   * The supply at the meter since the afternoon, five minutes a reading near 245 V, with ten seconds at 254 V at 20:12
   * and ten at 236 V at 19:31; the recorder's last at 21:40, its answer behind the reading now.
   */
  const evening = (
    base = (i: number): number => 245 + (i % 3) * 0.4,
    peak = 254,
    dip = 236,
  ): Array<readonly [number, number]> =>
    [
      ...Array.from({ length: 81 }, (_unused, i) => [at(15, i * 5), base(i)] as const),
      [at(20, 12), peak] as const,
      [at(20, 12) + 10_000, base(1)] as const,
      [at(19, 31), dip] as const,
      [at(19, 31) + 10_000, base(1)] as const,
    ].sort((a, b) => a[0] - b[0]);

  /** The test house with sensors of its own, the recorder keeping each one's readings at their moments. */
  const supplied = (
    states: readonly HassEntity[],
    recorded: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>>,
    asked?: Asked,
  ): HomeAssistant => {
    const base = house(asked);
    return {
      ...base,
      states: { ...base.states, ...Object.fromEntries(states.map((s) => [s.entity_id, s])) },
      callWS: (message: Record<string, unknown>) => {
        const id = (message['entity_ids'] as string[] | undefined)?.[0] ?? '';
        const readings = recorded[id];
        if (message['type'] !== 'history/history_during_period' || !readings)
          return base.callWS(message as { type: string });
        const start = Date.parse(String(message['start_time']));
        const end = Date.parse(String(message['end_time']));
        const before = readings.filter(([t]) => t <= start).at(-1);
        return Promise.resolve({
          [id]: [
            ...(before ? [{ s: String(before[1]), lu: start / 1000 }] : []),
            ...readings
              .filter(([t]) => t > start && t <= end)
              .map(([t, v]) => ({ s: String(v), lu: t / 1000 })),
          ],
        });
      },
    } as unknown as HomeAssistant;
  };
  const supply = (
    id: string,
    now: string,
    attributes: Record<string, unknown> = VOLTS,
    readings = evening(),
  ) => supplied([state(id, now, attributes)], { [id]: readings });
  const pills = (card: Inner): string[] => texts(card, '.ch-side .fc-pill.ch-peak');
  const figure = (text: string | undefined): number =>
    Number(/(-?[\d.]+) (?:V|kW)/.exec(text ?? '')?.[1] ?? NaN);

  it('says the spike and the dip a slot’s mean averages away, each dotted on the line at the point that holds it', async () => {
    const card = await draw(
      { series: [{ entity: 'sensor.supply', highlight: 'both' }], span: '3h', chart: 'soft' },
      supply('sensor.supply', '245.4'),
    );
    // at the readings' own moments, each dot on the point whose half steps hold it, the window 18:47 to 21:47
    expect(pills(card)).toEqual(['Low 236.0 V · 19:31', 'High 254.0 V · 20:12']);
    const svg = root(card).querySelector('svg.fc-chart') as SVGSVGElement;
    const width = Number(svg.getAttribute('width'));
    const xOf = (h: number, m: number): number => ((at(h, m) - at(18, 47)) / (3 * HOUR)) * width;
    const dots = [...svg.querySelectorAll('.curve-dot')].map((dot) =>
      Number(dot.getAttribute('cx')),
    );
    expect(dots).toEqual([expect.closeTo(xOf(19, 30), 1), expect.closeTo(xOf(20, 10), 1)]);
  });

  it('lights the columns that hold them, each its figure over it, from the slot’s start', async () => {
    const card = await draw(
      {
        series: [{ entity: 'sensor.supply_hours', kind: 'columns', highlight: 'both' }],
        span: '3h',
        chart: 'soft',
        highlight: 'none',
      },
      supply('sensor.supply_hours', '245.4'),
    );
    expect(texts(card, '.fc-value')).toEqual(['236.0', '254.0']);
    expect(pills(card)).toEqual(['Low 236.0 V · 19:00', 'High 254.0 V · 20:00']);
  });

  it('counts the reading now: the highest is never under it, the lowest never over it', async () => {
    for (const [chart, kind] of [
      ['soft', 'line'],
      ['step', 'line'],
      ['soft', 'columns'],
    ] as const)
      for (const now of ['258.3', '231.6', '245.4']) {
        const card = await draw(
          { series: [{ entity: 'sensor.supply', kind, highlight: 'both' }], span: '3h', chart },
          supply('sensor.supply', now),
        );
        const [low, high] = pills(card).map(figure);
        expect(high, `${chart} ${kind} ${now}`).toBeGreaterThanOrEqual(Number(now));
        expect(low, `${chart} ${kind} ${now}`).toBeLessThanOrEqual(Number(now));
      }
    // the reading now the highest: said at now, the line's end
    const card = await draw(
      { series: [{ entity: 'sensor.supply', highlight: 'max' }], span: '3h', chart: 'soft' },
      supply('sensor.supply', '258.3'),
    );
    expect(pills(card)).toEqual(['High 258.3 V · 21:47']);
  });

  it('writes them in the unit the series shows: a power in W as kW', async () => {
    // the house's power near 400 W, the kettle's ten seconds at 4,600 W, a dip to 120 W
    const card = await draw(
      {
        series: [{ entity: 'sensor.supply_power', unit: 'kW', highlight: 'both' }],
        span: '3h',
        chart: 'soft',
      },
      supply(
        'sensor.supply_power',
        '412',
        { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' },
        evening((i) => 400 + (i % 3) * 12, 4600, 120),
      ),
    );
    expect(pills(card)).toEqual(['Low 0.12 kW · 19:31', 'High 4.6 kW · 20:12']);
  });

  it('reads a list whose readings are all to come by its own: the sensor’s state now is none of them', async () => {
    const card = await draw(
      {
        series: [{ entity: 'sensor.tomorrow', attribute: 'raw_today', highlight: 'both' }],
        span: 'today+tomorrow',
        chart: 'step',
        highlight: 'none',
      },
      supplied(
        [
          state('sensor.tomorrow', '0.9', {
            unit_of_measurement: 'EUR/kWh',
            raw_today: [],
            raw_tomorrow: quarters(MIDNIGHT + 24 * HOUR, day),
          }),
        ],
        {},
      ),
    );
    expect(pills(card)).toEqual([
      'Low 0.020 EUR/kWh · Fri 13:00',
      'High 0.340 EUR/kWh · Fri 19:00',
    ]);
  });

  it('hands the engine what it did where a series marks none, and asks the recorder as it did', async () => {
    // the drawings as the engine gets them, the main one and the lines over columns
    type Laid = Array<{ series: Array<Record<string, unknown>> } | null>;
    const specs = vi.spyOn(
      FluvyChartCard.prototype as unknown as { specs: (...args: never[]) => unknown },
      'specs',
    );
    const drawn = async (config: Record<string, unknown>, hass: HomeAssistant) => {
      await draw(config, hass);
      const last = specs.mock.results.at(-1)?.value as { main: unknown; over: unknown };
      return JSON.parse(JSON.stringify([last.main, last.over])) as Laid;
    };
    const series = (laid: Laid) => laid.flatMap((spec) => spec?.series ?? []);
    const unmarked = (laid: Laid): Laid =>
      laid.map(
        (spec) =>
          spec && {
            ...spec,
            series: spec.series.map((one) =>
              Object.fromEntries(
                Object.entries(one).filter(([key]) => key !== 'highlight' && key !== 'extremes'),
              ),
            ),
          },
      );
    const configs = [
      { series: ['sensor.supply'], span: '3h', chart: 'soft' },
      { series: [{ entity: 'sensor.supply', kind: 'columns' }], span: '3h', chart: 'soft' },
      { series: ['sensor.supply', 'sensor.temperature'], span: '3h', chart: 'step' },
      { series: ['sensor.nordpool'], span: 'today+tomorrow', chart: 'soft' },
      { ...NORDPOOL, series: ['sensor.nordpool'] },
    ];
    for (const config of configs) {
      const hass = supply('sensor.supply', '245.4');
      const plain = await drawn(config, hass);
      expect(series(plain).some((one) => 'highlight' in one || 'extremes' in one)).toBe(false);
      const marked = await drawn(
        {
          ...config,
          series: config.series.map((item) => ({
            ...(typeof item === 'string' ? { entity: item } : item),
            highlight: 'both',
          })),
        },
        hass,
      );
      expect(series(marked).some((one) => 'extremes' in one)).toBe(true);
      expect(unmarked(marked)).toEqual(plain);
    }
    specs.mockRestore();
    // a statistic's buckets are asked with their lowest and highest only for a series that marks its points
    const types = async (item: Record<string, unknown>): Promise<unknown> => {
      const asked: Asked = { messages: [], subscriptions: [] };
      await draw(
        { series: [{ entity: 'sensor.temperature', source: 'statistics', ...item }] },
        supplied([], {}, asked),
      );
      return asked.messages.find((m) => m['type'] === 'recorder/statistics_during_period')?.[
        'types'
      ];
    };
    expect(await types({})).toEqual(['mean']);
    expect(await types({ highlight: 'max' })).toEqual(['max', 'mean', 'min']);
    expect(await types({ stat: 'max', highlight: 'both' })).toEqual(['max']);
  });
});

describe('the lowest and the highest beside a series of states (#268, requested by ramuwe)', () => {
  /** The living room's temperature with its lowest and highest points, the heat pump's mode under it. */
  const ROOM = [
    { entity: 'sensor.temperature', highlight: 'both' as const },
    { entity: 'sensor.mode', kind: 'states' as const },
  ];
  const line = (card: Inner) => root(card).querySelector('.ch-lines > .ch-ext');
  const parts = (card: Inner) =>
    [...root(card).querySelectorAll('.ch-lines > .ch-ext .ch-ext__part')].map((part) => ({
      text: [...part.querySelectorAll('span')].map((span) => span.textContent?.trim()).join(' '),
      tone: [...part.classList].find((c) => c.startsWith('fv-tone--')),
    }));

  it('says them on one line over the legend’s lines, the lowest first, in the tones of their dots', async () => {
    const card = await draw({ series: ROOM, span: '24h' });
    // the legend's lines as before, the line over them
    expect(texts(card, '.ch-lines .fc-legend__name')).toEqual(['temperature', 'mode']);
    expect(line(card)?.nextElementSibling?.classList.contains('fc-legend')).toBe(true);
    expect(line(card)?.classList.contains('is-toned')).toBe(true);
    // a 360 card holds each figure with its time; its reading now, 21.4, is its highest
    expect(parts(card)).toEqual([
      { text: '20.0 °C 21:47', tone: 'fv-tone--ok' },
      { text: '21.4 °C 21:47', tone: 'fv-tone--danger' },
    ]);
    expect(root(card).querySelectorAll('svg .curve-dot.fv-tone--ok')).toHaveLength(1);
    // the card keeps its height, and the plot too: the line and two of the legend's stand in the row's 64
    expect(card.getCardSize()).toBe(Math.round(chartHeight({ type: 'x', series: ROOM }) / 50));
    expect(root(card).querySelector<HTMLElement>('.ch-top')?.style.height).toBe('');
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('120px');
  });

  it('leaves the times out where they do not fit, then says the highest alone', async () => {
    const measured = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return (this.textContent?.length ?? 0) * 7;
      });
    const said = async (width: number) =>
      parts(await draw({ series: ROOM, span: '24h' }, house(), width)).map((p) => p.text);
    const shown = [await said(360), await said(200), await said(120)];
    measured.mockRestore();
    expect(shown).toEqual([
      ['20.0 °C 21:47', '21.4 °C 21:47'],
      ['20.0 °C', '21.4 °C'],
      ['21.4 °C'],
    ]);
  });

  it('are the lone series’ pills where the legend is hidden: a strip beside it is no other series', async () => {
    const card = await draw({ series: ROOM, span: '24h', show_legend: false });
    expect(line(card)).toBeNull();
    expect(texts(card, '.ch-side .ch-peak')).toEqual([
      'Low 20.0 °C · 21:47',
      'High 21.4 °C · 21:47',
    ]);
    expect(texts(card, '.ch-now .fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('21.4°C');
  });

  it('beside other lines, says the first series’ that marks them in its colour, the plot giving what a third line takes', async () => {
    const card = await draw({
      series: ['sensor.cellar', { entity: 'sensor.temperature', highlight: 'both' }, ROOM[1]!],
      span: '24h',
    });
    expect(line(card)?.getAttribute('style')).toContain('graph-2');
    expect(parts(card).map((p) => p.tone)).toEqual([undefined, undefined]);
    // three lines and the line over them: 80, the plot 16 less, the card its height
    expect(root(card).querySelector<HTMLElement>('.ch-top')?.style.height).toBe('80px');
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('104px');
    expect(card.getCardSize()).toBe(7);
  });
});

describe('the lowest and highest points, 1.26’s loose ends', () => {
  it('keep no room under the readouts of a stack of columns, which marks none', async () => {
    const card = await draw({
      chart: 'columns',
      series: [
        { entity: 'sensor.nordpool', highlight: 'both' },
        { entity: 'sensor.nordpool_morning', highlight: 'both' },
      ],
      span: 'today+tomorrow',
      readouts: true,
    });
    expect(root(card).querySelector('.ch-reads')?.classList.contains('is-tall')).toBe(false);
    expect(root(card).querySelectorAll('.ch-ext')).toHaveLength(0);
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('120px');
  });

  it('mark and say a flat series’ one point once, as its highest', async () => {
    const flat = house();
    const card = await draw(
      { series: [{ entity: 'sensor.boiler', highlight: 'both' }], span: '4h', show_head: false },
      {
        ...flat,
        callWS: (message: Record<string, unknown>) =>
          message['type'] === 'history/history_during_period'
            ? Promise.resolve({
                'sensor.boiler': [{ s: '0', lu: Date.parse(NOW) / 1000 - 86_400 }],
              })
            : flat.callWS(message as never),
      } as HomeAssistant,
    );
    expect(root(card).querySelectorAll('svg .curve-dot.fv-tone--ok')).toHaveLength(0);
    expect(root(card).querySelectorAll('svg .curve-dot.fv-tone--danger')).toHaveLength(1);
    expect(texts(card, '.ch-side .ch-peak')).toEqual([expect.stringMatching(/^High 0 · /)]);
  });

  it('colour with the card’s thresholds written in no unit the series of no unit alone', async () => {
    const card = await draw({
      series: ['sensor.boiler', 'sensor.temperature'],
      span: '24h',
      chart: 'soft',
      thresholds: [{ value: 10, tone: 'warning' }],
    });
    const [boiler, temperature] = [...root(card).querySelectorAll('svg.fc-chart > g')].filter((g) =>
      g.querySelector('.fc-line'),
    );
    expect(boiler?.querySelectorAll('.fc-run').length).toBeGreaterThan(0);
    expect(temperature?.querySelectorAll('.fc-run')).toHaveLength(0);
  });
});

describe('a readout a series (#264)', () => {
  const THREE = ['sensor.temperature', 'sensor.cellar', 'sensor.nordpool'];

  it('lays the series in equal columns over the chart, each its name and key over its reading', async () => {
    const card = await draw({ series: THREE, span: 'today+tomorrow', readouts: true });
    const row = root(card).querySelector<HTMLElement>('.ch-reads');
    expect(row?.style.getPropertyValue('--am-pair')).toBe('3');
    expect(root(card).querySelector('.ch-lines')).toBeNull();
    expect(texts(card, '.ch-reads .am-name')).toEqual(['temperature', 'cellar', 'nordpool']);
    expect(root(card).querySelectorAll('.ch-reads .am-key')).toHaveLength(3);
    expect(texts(card, '.ch-reads .fv-readout__value')).toEqual([
      expect.stringMatching(/^21\.4\s*°C$/),
      expect.stringMatching(/^14\.2\s*°C$/),
      expect.stringMatching(/^0\.123\s*EUR\/kWh$/),
    ]);
    // the card's height is the legend's: 320, the plot's 120
    expect(card.getCardSize()).toBe(6);
    expect(root(card).querySelector<HTMLElement>('.ch-chart')?.style.height).toBe('120px');
  });

  it('says each series’ points under its readout, the lowest first, keeping their line where it has none', async () => {
    const card = await draw({
      series: [{ entity: 'sensor.nordpool', highlight: 'both' }, 'sensor.cellar'],
      span: 'today+tomorrow',
      readouts: true,
    });
    expect(root(card).querySelector('.ch-reads')?.classList.contains('is-tall')).toBe(true);
    const lines = [...root(card).querySelectorAll('.ch-reads .ch-ext')];
    expect(lines).toHaveLength(2);
    // a smooth line's points stand between its quarters: the first that reads the dear hours whole is 19:15
    expect(texts(card, '.ch-ext__figure')).toEqual(['0.020 EUR/kWh', '0.340 EUR/kWh']);
    expect(texts(card, '.ch-ext__time')).toEqual(['Thu 13:15', 'Thu 19:15']);
    expect(lines[0]?.getAttribute('aria-label')).toBe(
      'Low 0.020 EUR/kWh · Thu 13:15 · High 0.340 EUR/kWh · Thu 19:15',
    );
    // under a readout, its glyphs are the text's
    expect(lines[0]?.classList.contains('is-toned')).toBe(false);
    expect(lines[1]?.textContent?.trim()).toBe('');
  });

  it('takes two lines of readouts for four series or more, in the card’s 364, the plot giving what their points take', async () => {
    const four = ['sensor.temperature', 'sensor.cellar', 'sensor.nordpool', 'sensor.flaky'];
    const laid = async (series: NonNullable<ChartCardConfig['series']>) => {
      const card = await draw({ series, readouts: true, show_legend: false });
      return {
        size: card.getCardSize(),
        columns: root(card)
          .querySelector<HTMLElement>('.ch-reads')
          ?.style.getPropertyValue('--am-pair'),
        row: root(card).querySelector<HTMLElement>('.ch-top')?.style.height,
        plot: root(card).querySelector<HTMLElement>('.ch-chart')?.style.height,
        legend: root(card).querySelector('.ch-legend') !== null,
      };
    };
    expect(await laid(four)).toEqual({
      size: 7,
      columns: '2',
      row: '108px',
      plot: '120px',
      legend: false,
    });
    expect(await laid([{ entity: four[0]!, highlight: 'both' }, ...four.slice(1)])).toMatchObject({
      row: '140px',
      plot: '88px',
    });
    expect(await laid([...four, 'sensor.boiler'])).toMatchObject({ columns: '3', row: '108px' });
  });

  it('gives way to the legend’s lines where a name would be cut in its column', async () => {
    // a word measured at 6 a letter: "temperature" and its key hold a third of a phone's card 16 apart, not half a section's
    const measured = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return (this.textContent?.length ?? 0) * 6;
      });
    const shown = async (width: number) => {
      const card = await draw(
        { series: THREE, span: 'today+tomorrow', readouts: true },
        house(),
        width,
      );
      return {
        reads: root(card).querySelector('.ch-reads') !== null,
        lines: root(card).querySelectorAll('.ch-lines .fc-legend__item').length,
        gap: root(card).querySelector<HTMLElement>('.ch-reads')?.style.getPropertyValue('--am-gap'),
      };
    };
    expect(await shown(360)).toEqual({ reads: true, lines: 0, gap: '16px' });
    expect(await shown(172)).toEqual({ reads: false, lines: 3, gap: undefined });
    measured.mockRestore();
  });

  it('reads the chart where it is read: each readout its reading then, the time on the axis', async () => {
    const card = await draw({ series: THREE.slice(0, 2), readouts: true });
    expect(texts(card, '.ch-reads .fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('21.4°C');
    (card as unknown as { scrubber: { set(value: number): void } }).scrubber.set(0.5);
    await card.updateComplete;
    expect(texts(card, '.ch-reads .fv-readout__value')[0]?.replace(/\s+/g, '')).toBe('21.0°C');
    expect(root(card).querySelector('.ch-axis.is-reading .ch-when')).not.toBeNull();
    expect(root(card).querySelector('.fv-bubble')).toBeNull();
  });

  it('out of reach, keeps its place and says "—", the card its height', async () => {
    const card = await draw({ series: ['sensor.gone', 'sensor.temperature'], readouts: true });
    expect(texts(card, '.ch-reads .fv-readout__value')[0]).toBe('—');
    expect(card.getCardSize()).toBe(6);
  });

  it('is offered on the full card with its head over two series of numbers or more, and stands for the legend there', () => {
    const offered = (config: Record<string, unknown>, name: string) =>
      JSON.stringify(visibleFields(chartEditor.getConfigForm().schema, config)).includes(
        `"name":"${name}"`,
      );
    const two = { series: ['sensor.temperature', 'sensor.cellar'] };
    expect(offered(two, 'readouts')).toBe(true);
    expect(offered({ series: ['sensor.temperature'] }, 'readouts')).toBe(false);
    expect(
      offered(
        { series: ['sensor.temperature', { entity: 'switch.charger', kind: 'states' }] },
        'readouts',
      ),
    ).toBe(false);
    expect(offered({ ...two, variant: 'compact' }, 'readouts')).toBe(false);
    expect(offered({ ...two, show_head: false }, 'readouts')).toBe(false);
    // on, the readouts are the legend
    expect(offered({ ...two, readouts: true }, 'show_legend')).toBe(false);
    expect(offered({ ...two, readouts: true, show_head: false }, 'show_legend')).toBe(true);
    expect(chartEditor.defaults?.({ type: 'x' }, undefined)?.['readouts']).toBe(false);
  });

  it('counts in the card’s height from its config alone: 364 with four series or more, the legend off', () => {
    const height = (config: Record<string, unknown>) =>
      chartHeight({ type: 'custom:fluvy-chart-card', ...config });
    const four = { series: ['a', 'b', 'c', 'd'], show_legend: false };
    expect(height(four)).toBe(320);
    expect(height({ ...four, readouts: true })).toBe(364);
    expect(height({ ...four, readouts: true, show_head: false })).toBe(320);
    expect(height({ series: ['a', 'b', 'c'], readouts: true })).toBe(320);
    expect(height({ ...four, readouts: true, variant: 'compact' })).toBe(240);
    // a series of states is no readout's reason: one of numbers is too few
    expect(
      height({
        series: ['a', ...['b', 'c', 'd'].map((entity) => ({ entity, kind: 'states' }))],
        readouts: true,
        show_legend: false,
      }),
    ).toBe(320 + 48);
  });
});

describe('a statistic as columns and as a line (#273, reported by alcohol)', () => {
  const DAY = 24 * HOUR;
  /** Thursday 26 November at 15:00 (UTC, the tests' house's clock). */
  const AT = '2026-11-26T15:00:00Z';
  const TODAY = Date.parse('2026-11-26T00:00:00Z');
  /** The reporter's gas meter, a month of its daily `change` (m³): what he measured, and today so far. */
  const MEASURED: Readonly<Record<string, number>> = {
    '10-28': 4.604,
    '10-29': 5.402,
    '10-30': 5.811,
    '10-31': 9.15,
    '11-01': 9.469,
    '11-02': 7.98,
    '11-04': 13.12,
    '11-05': 16.54,
    '11-15': 19.76,
    '11-16': 13.696,
    '11-17': 16.132,
    '11-21': 10.37,
    '11-22': 19.65,
    '11-24': 27.732,
    '11-25': 28.045,
    '11-26': 13.296,
  };
  const day = (t: number): string => new Date(t).toISOString().slice(5, 10);
  const changeOf = (t: number): number => MEASURED[day(t)] ?? 11 + ((t / DAY) % 7);
  /** A recorder keeping the meter's statistics by the day, today's so far. */
  const recorder = (): HomeAssistant => {
    const base = house();
    return {
      ...base,
      states: {
        ...base.states,
        'sensor.gas_consumption': state('sensor.gas_consumption', '4521.3', {
          unit_of_measurement: 'm³',
          device_class: 'gas',
          state_class: 'total_increasing',
        }),
      },
      callWS: (message: Record<string, unknown>) => {
        if (message['type'] !== 'recorder/statistics_during_period')
          return base.callWS(message as never);
        const start = Date.parse(String(message['start_time']));
        const end = Date.parse(String(message['end_time']));
        const rows = [];
        for (let t = Math.floor(start / DAY) * DAY; t < end && t <= TODAY; t += DAY)
          rows.push({ start: t, end: t + DAY, change: changeOf(t) });
        return Promise.resolve({ 'sensor.gas_consumption': rows });
      },
    } as HomeAssistant;
  };
  /** The issue's card: the same daily change as columns and as a line, a readout each. */
  const series = (['columns', 'line'] as const).map((kind) => ({
    entity: 'sensor.gas_consumption',
    source: 'statistics' as const,
    stat: 'change' as const,
    period: 'day' as const,
    kind,
    decimals: 3,
  }));
  const reporter = (): Promise<Inner> =>
    draw({ _now: AT, span: '30d', readouts: true, show_axis: true, series }, recorder(), 1400);
  /** The plot: where it starts after the scale's column, its slots, and each slot's day. */
  const plotOf = (card: Inner) => {
    const svg = root(card).querySelector('svg.fc-chart') as SVGSVGElement;
    const left = parseFloat(
      root(card).querySelector<HTMLElement>('.ch-axis')?.style.marginInlineStart ?? '0',
    );
    const count = svg.querySelectorAll('.fc-bar').length;
    const slot = (Number(svg.getAttribute('width')) - left) / count;
    return { left, count, slot, width: Number(svg.getAttribute('width')) };
  };
  const readouts = (card: Inner): string[] =>
    texts(card, '.ch-reads .fv-readout__value').map((v) => v.replace(/\s+/g, ''));
  const read = async (card: Inner, fraction: number): Promise<string[]> => {
    (card as unknown as { scrubber: { set(value: number): void } }).scrubber.set(fraction);
    await card.updateComplete;
    return readouts(card);
  };

  it('stands each day’s point of the line over that day’s column, at that day’s own figure', async () => {
    const card = await reporter();
    const { left, count, slot } = plotOf(card);
    // thirty days to today's, a column each
    expect(count).toBe(30);
    const svgs = [...root(card).querySelectorAll('svg.fc-chart')];
    const line = svgs
      .at(-1)
      ?.querySelector('.curve-line, .fc-line:not(.fc-run)')
      ?.getAttribute('d');
    const points = [...(line ?? '').matchAll(/(?:^M| )(-?[\d.]+),(-?[\d.]+)(?= C|$)/g)].map(
      (m) => [Number(m[1]), Number(m[2])] as const,
    );
    // the window's start, every day's middle — today's too: its noon has passed — and now
    expect(points).toHaveLength(count + 2);
    points.slice(1, -1).forEach(([x], i) => expect(x).toBeCloseTo(left + (i + 0.5) * slot, 1));
    // each at its column's top (its path's start less its corner), the columns' figure on their scale: where 31
    // October's stood at the mean of the 30th and the 31st, half a column early
    const tops = [...(svgs[0] as Element).querySelectorAll('.fc-bar')].map((bar) => {
      const [, y, r] = /^M[\d.]+,([\d.]+)a([\d.]+)/.exec(bar.getAttribute('d') ?? '') ?? [];
      return Number(y) - Number(r);
    });
    points
      .slice(1, -1)
      .forEach(([, y], i) => expect(Math.abs(y - (tops[i] as number))).toBeLessThan(0.2));
  });

  it('uses the daily change in the resting bubble when the head is hidden (#391)', async () => {
    const card = await draw(
      { _now: AT, span: '14d', show_head: false, series: [series[0]!] },
      recorder(),
    );
    expect(texts(card, '.fv-bubble').join('').replace(/\s/g, '')).toContain('13.296m³');
    expect(root(card).textContent).not.toContain('4521');
  });

  it('keys the columns’ readout with a column and the line’s with its line, both drawings told they stand together', async () => {
    const card = await reporter();
    expect(
      [...root(card).querySelectorAll('.ch-reads .am-key')].map((key) =>
        key.classList.contains('is-bar'),
      ),
    ).toEqual([true, false]);
    const svgs = [...root(card).querySelectorAll('svg.fc-chart')];
    expect(svgs.map((svg) => svg.classList.contains('fc-combined'))).toEqual([true, true]);
  });

  it('reads the day under the pointer in both, its left quarter, its middle and its right quarter alike, and today so far', async () => {
    const card = await reporter();
    const { count } = plotOf(card);
    const figure = (date: string): string => `${MEASURED[date]?.toFixed(3)}m³`;
    for (const date of ['10-28', '11-01', '11-16', '11-24']) {
      const k = count - 1 - Math.round((TODAY - Date.parse(`2026-${date}T00:00:00Z`)) / DAY);
      for (const quarter of [0.25, 0.5, 0.75])
        expect(await read(card, (k + quarter) / count), `${date} ${quarter}`).toEqual([
          figure(date),
          figure(date),
        ]);
    }
    // a day is said by its date, not its midnight ("Wed 00:00")
    await read(card, 0.5 / count);
    expect(texts(card, '.ch-when')).toEqual(['Wed, Oct 28']);
    // today's column and the line's today: what it has so far, never "—", said as the day it is (#305)
    for (const quarter of [0.25, 0.5, 0.75])
      expect(await read(card, (count - 1 + quarter) / count)).toEqual([
        figure('11-26'),
        figure('11-26'),
      ]);
    expect(texts(card, '.ch-when')).toEqual(['Today']);
  });

  it('lights the column under the pointer, past the scale’s column: the column the pointer is over is the one read', async () => {
    const card = await reporter();
    const { left, count, slot, width } = plotOf(card);
    expect(left).toBeGreaterThan(0);
    const chart = root(card).querySelector<HTMLElement>('.ch-chart') as HTMLElement;
    chart.getBoundingClientRect = () => new DOMRect(100, 0, width, 160);
    const point = async (x: number): Promise<string[]> => {
      chart.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 100 + x, pointerType: 'mouse', bubbles: true }),
      );
      await card.updateComplete;
      return readouts(card);
    };
    // the middle of 28 October's column, the plot's third, and 24 November's, near its end
    for (const date of ['10-28', '11-01', '11-24']) {
      const k = count - 1 - Math.round((TODAY - Date.parse(`2026-${date}T00:00:00Z`)) / DAY);
      const at = left + (k + 0.5) * slot;
      expect(await point(at), date).toEqual([
        `${MEASURED[date]?.toFixed(3)}m³`,
        `${MEASURED[date]?.toFixed(3)}m³`,
      ]);
      // the column lit is the one under the pointer, its middle there: under a line it is the chart's cursor, no
      // hairline over it
      const lit = root(card).querySelectorAll('svg.fc-chart .fc-bar.is-read');
      expect(lit).toHaveLength(1);
      const x = Number(lit[0]?.getAttribute('d')?.match(/^M([\d.]+)/)?.[1]);
      expect(x + Math.round(slot * 0.6) / 2).toBeCloseTo(at, 0);
      expect(
        root(card).querySelector('svg.fc-chart .fc-cursor, svg.fc-chart .curve-cursor'),
      ).toBeNull();
    }
    // over the scale's column, the plot's start
    const first = `${changeOf(TODAY - (count - 1) * DAY).toFixed(3)}m³`;
    expect(await point(left / 2)).toEqual([first, first]);
  });
});

describe('a statistic by the month and by the week (#305, reported by CM000n)', () => {
  /** Thursday 26 November at 15:00 (UTC, the tests' house's clock). */
  const AT = '2026-11-26T15:00:00Z';
  /** Where each bucket of `period` starts, from the one that holds `from` to the one that holds now. */
  const starts = (from: number, period: string): number[] => {
    const out: number[] = [];
    const at = new Date(from);
    let t =
      period === 'month'
        ? Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1)
        : Date.UTC(
            at.getUTCFullYear(),
            at.getUTCMonth(),
            at.getUTCDate() - (period === 'day' ? 0 : (at.getUTCDay() + 6) % 7),
          );
    while (t <= Date.parse(AT)) {
      out.push(t);
      const next = new Date(t);
      t =
        period === 'month'
          ? Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 1)
          : t + (period === 'day' ? 1 : 7) * 24 * HOUR;
    }
    return out;
  };
  /** The periods the recorder was asked for. */
  let asked: string[] = [];
  /** The issue's odometer, kept by the recorder month by month (or week by week): 1 000 km and more a bucket. */
  const recorder = (): HomeAssistant => {
    const base = house();
    return {
      ...base,
      states: {
        ...base.states,
        'sensor.odometer': state('sensor.odometer', '48210', {
          unit_of_measurement: 'km',
          device_class: 'distance',
          state_class: 'total_increasing',
        }),
      },
      callWS: (message: Record<string, unknown>) => {
        if (message['type'] !== 'recorder/statistics_during_period')
          return base.callWS(message as never);
        const period = String(message['period']);
        asked.push(period);
        const list = starts(Date.parse(String(message['start_time'])), period);
        const rows = list.map((t, i) => ({
          start: t,
          end:
            list[i + 1] ??
            (period === 'month'
              ? Date.UTC(2026, 11, 1)
              : t + (period === 'day' ? 1 : 7) * 24 * HOUR),
          change: 1000 + 37 * i,
        }));
        return Promise.resolve({ 'sensor.odometer': rows });
      },
    } as HomeAssistant;
  };
  /** The issue's card, by `period`, over `span`, as columns (or a line). */
  const odometer = (
    period: 'month' | 'week' | 'day',
    span: string,
    kind: 'columns' | 'line' = 'columns',
    width = 400,
  ): Promise<Inner> => {
    asked = [];
    return draw(
      {
        _now: AT,
        span,
        series: [
          {
            entity: 'sensor.odometer',
            source: 'statistics',
            stat: 'change',
            period,
            kind,
          },
        ],
      },
      recorder(),
      width,
    );
  };
  /** What the value row says when the chart is read at `fraction`. */
  const when = async (card: Inner, fraction: number): Promise<string[]> => {
    (card as unknown as { scrubber: { set(value: number): void } }).scrubber.set(fraction);
    await card.updateComplete;
    return texts(card, '.ch-now .fv-readout__label');
  };
  const columns = (card: Inner): number =>
    root(card).querySelectorAll('svg.fc-chart .fc-bar').length;

  it('says a month by its month and its year, never as the day it starts, and the month still running as this one', async () => {
    // the issue's 365 days: the twelve months that start in them, a slot each, November's still running
    const card = await odometer('month', '365d');
    expect(columns(card)).toBe(12);
    expect(await when(card, 10.5 / 12)).toEqual(['October 2026']);
    expect(await when(card, 11.5 / 12)).toEqual(['This month']);
  });

  it('never draws more columns than the plot holds: two years by the week and a year by the day read by the month', async () => {
    // where 104 weeks and 52 slots of seven days stood a hair wide each
    const weeks = await odometer('week', '730d');
    expect(asked.every((period) => period === 'month')).toBe(true);
    expect(columns(weeks)).toBe(24);
    const days = await odometer('day', '365d');
    expect(asked.every((period) => period === 'month')).toBe(true);
    expect(columns(days)).toBe(12);
    expect(await when(days, 11.5 / 12)).toEqual(['This month']);
    // forty weeks hold: their own weeks; at half a section's width they do not, by the month
    const forty = await odometer('week', '280d');
    expect(asked.every((period) => period === 'week')).toBe(true);
    expect(columns(forty)).toBeLessThanOrEqual(41);
    const narrow = await odometer('week', '280d', 'columns', 192);
    expect(asked.every((period) => period === 'month')).toBe(true);
    expect(columns(narrow)).toBeLessThanOrEqual(10);
  });

  it('a line past 90 days keeps its points apart: a year of days by the week, two years by the month', async () => {
    /** The points a drawn line stands on: its start and the end of each of its segments. */
    const points = (card: Inner): number => {
      const d =
        root(card)
          .querySelector('svg.fc-chart .curve-line, svg.fc-chart .fc-line')
          ?.getAttribute('d') ?? '';
      return (d.match(/[LC]/g)?.length ?? 0) + 1;
    };
    // 312 px of plot, a regular line's points 5 apart at the least: 62 at the most
    const year = await odometer('day', '365d', 'line');
    expect(asked.every((period) => period === 'week')).toBe(true);
    expect(points(year)).toBeLessThanOrEqual(62);
    const two = await odometer('day', '730d', 'line');
    expect(asked.every((period) => period === 'month')).toBe(true);
    expect(points(two)).toBeLessThanOrEqual(26);
    // within 90 days a line reads its days as it did
    const ninety = await odometer('day', '90d', 'line');
    expect(asked.every((period) => period === 'day')).toBe(true);
    expect(points(ninety)).toBeGreaterThan(80);
  });

  it('says a slot of two days by its days, the one still running with today among them, never yesterday’s date', async () => {
    // sixty days by the day in 400: thirty slots of two days, the last from yesterday to the end of today
    const card = await odometer('day', '60d');
    expect(asked.every((period) => period === 'day')).toBe(true);
    expect(columns(card)).toBe(30);
    const [running] = await when(card, 29.5 / 30);
    expect(running).toMatch(/25/);
    expect(running).toMatch(/26/);
    expect(running).not.toMatch(/Wed|Now/);
    const [before] = await when(card, 28.5 / 30);
    expect(before).toMatch(/23/);
    expect(before).toMatch(/24/);
  });

  it('says a week by its days, and the week still running as this one', async () => {
    // twelve weeks to Thursday: the weeks that start in them, a slot each, this one still running
    const card = await odometer('week', '84d');
    const count = columns(card);
    expect(count).toBe(12);
    const [last] = await when(card, (count - 2 + 0.5) / count);
    // Monday 16 to Sunday 22 November
    expect(last).toMatch(/16/);
    expect(last).toMatch(/22/);
    expect(last).toMatch(/Nov/);
    expect(await when(card, (count - 1 + 0.5) / count)).toEqual(['This week']);
  });
});

describe('the head of a chart of several entities', () => {
  type Pressable = HTMLElement & { fvHold?: () => void };
  const press = (card: Inner): void => {
    const button = root(card).querySelector<Pressable>('.fv-card__tap');
    button?.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }),
    );
    window.dispatchEvent(new PointerEvent('pointerup'));
    button?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }),
    );
  };
  const went = async (config: Record<string, unknown>, act: (card: Inner) => void) => {
    const paths: string[] = [];
    const heard = (): void => void paths.push(window.location.pathname + window.location.search);
    window.addEventListener('location-changed', heard);
    try {
      const card = await draw(config);
      act(card);
      return paths;
    } finally {
      window.removeEventListener('location-changed', heard);
    }
  };

  it('opens History of all its entities over its window, where the details told of the first alone', async () => {
    const series = ['sensor.temperature', 'sensor.cellar'];
    expect(await went({ series }, press)).toEqual([]);
    expect(await went({ series, history_all: false }, press)).toEqual([]);
    const tapped = await went({ series, span: '24h', history_all: true }, press);
    expect(tapped).toHaveLength(1);
    const url = new URL(tapped[0]!, 'http://h');
    expect(url.pathname).toBe('/history');
    expect(url.searchParams.get('entity_id')).toBe('sensor.temperature,sensor.cellar');
    const start = Date.parse(url.searchParams.get('start_date')!);
    const end = Date.parse(url.searchParams.get('end_date')!);
    expect(end - start).toBeGreaterThanOrEqual(24 * HOUR);
    expect(end).toBeGreaterThanOrEqual(Date.parse(NOW));
    // its hold and its "more" round go there too
    const held = await went({ series, span: '24h', history_all: true }, (card) =>
      root(card).querySelector<Pressable>('.fv-card__head')?.fvHold?.(),
    );
    expect(held[0]).toMatch(/^\/history\?entity_id=sensor\.temperature,sensor\.cellar&/);
  });

  it('keeps one entity’s details for a chart of one, and the card’s own tap where it names one', async () => {
    expect(await went({ series: ['sensor.temperature'] }, press)).toEqual([]);
    const own = await went(
      {
        series: ['sensor.temperature', 'sensor.cellar'],
        history_all: true,
        tap_action: { action: 'navigate', navigation_path: '/own' },
      },
      press,
    );
    expect(own).toEqual(['/own']);
    // one entity drawn twice is a chart of one
    expect(
      await went(
        {
          history_all: true,
          series: ['sensor.temperature', { entity: 'sensor.temperature', stat: 'max' }],
        },
        press,
      ),
    ).toEqual([]);
  });
});
