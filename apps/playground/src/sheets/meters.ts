import { FluvyMetersCard } from '../../../../packages/cards/src/meters/meters-card.js';
import { house } from '../houses.js';
import type { SheetSpec } from '../scenes.js';

if (!customElements.get('fluvy-meters-card'))
  customElements.define('fluvy-meters-card', FluvyMetersCard);

/**
 * Water & gas (1.4): the approved figure's house at 21:47 — 84 L of water against a typical 150 L (the mean of its
 * last seven days), 2.7 m³ of gas against the 3.0 m³ its card was given, the leak sensor dry, the main valve open.
 */
const NOW = '2026-09-17T21:47:12';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Attributes = Record<string, unknown>;
const meter = (name: string, unit: string, kind: 'water' | 'gas'): Attributes => ({
  friendly_name: name,
  unit_of_measurement: unit,
  device_class: kind,
  state_class: 'total_increasing',
});
const flow = (name: string, unit: string): Attributes => ({
  friendly_name: name,
  unit_of_measurement: unit,
  device_class: 'volume_flow_rate',
  state_class: 'measurement',
});

interface Row {
  start: number;
  end: number;
  change: number;
  state: number;
}

/**
 * A meter's statistics as the recorder keeps them: from the hour the card asks from (23:00 the evening before), one
 * row per compiled hour — the last one 20:00–21:00 — each ending on the reading `opening` plus what came before.
 */
const hours = (
  message: Record<string, unknown>,
  opening: number,
  changes: readonly number[],
): Row[] => {
  const from = Date.parse(String(message['start_time']));
  let state = opening;
  const out: Row[] = [{ start: from, end: from + HOUR, change: 0.1, state }];
  changes.forEach((change, i) => {
    state = Math.round((state + change) * 1000) / 1000;
    out.push({ start: from + (i + 1) * HOUR, end: from + (i + 2) * HOUR, change, state });
  });
  return out;
};
/** The last seven full days, one row each. */
const days = (message: Record<string, unknown>, changes: readonly number[]): Row[] => {
  const from = Date.parse(String(message['start_time']));
  return changes.map((change, i) => ({
    start: from + i * DAY,
    end: from + (i + 1) * DAY,
    change,
    state: 0,
  }));
};

/** 21 compiled hours of water (80 L), the meter 4 L on since: 84 L today. Its week: a mean of 150 L. */
const WATER_HOURS = [0, 0, 0, 0, 0, 0, 4, 18, 9, 3, 2, 1, 6, 5, 2, 1, 2, 3, 6, 11, 7];
/** 21 compiled hours of gas (2.3 m³), 0.4 m³ since: 2.7 m³ today. */
const GAS_HOURS = [
  0.05, 0.05, 0.05, 0.05, 0.1, 0.1, 0.25, 0.3, 0.15, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.1,
  0.2, 0.25, 0.2, 0.05,
];

/** An American house's water in gallons: 20.8 compiled, 1.1 since; and one that has used nothing since midnight. */
const GALLON_HOURS = WATER_HOURS.map((v) => Math.round(v * 0.26 * 10) / 10);
const NIGHT_HOURS = WATER_HOURS.map(() => 0);

const TODAY: Record<string, (message: Record<string, unknown>) => Row[]> = {
  'sensor.mt_water_gal': (m) => hours(m, 12_718.4, GALLON_HOURS),
  // the hour before midnight's 0.1 gal, then nothing: the meter now reads 0.003 gal under its last hour (#181)
  'sensor.mt_dip': (m) => hours(m, 30_512.6, NIGHT_HOURS),
  'sensor.mt_water': (m) => hours(m, 48_126, WATER_HOURS),
  'sensor.mt_gas': (m) => hours(m, 1529.7, GAS_HOURS),
  'sensor.mt_water_long': (m) => hours(m, 48_126, WATER_HOURS),
  'sensor.mt_gas_long': (m) => hours(m, 1529.7, GAS_HOURS),
  'sensor.mt_garden': (m) =>
    hours(
      m,
      212.3,
      WATER_HOURS.map((v) => v / 100),
    ),
  'sensor.mt_gas_kwh': (m) =>
    hours(
      m,
      16_402,
      GAS_HOURS.map((v) => v * 10.5),
    ),
};
const WEEK: Record<string, (message: Record<string, unknown>) => Row[]> = {
  'sensor.mt_water': (m) => days(m, [140, 165, 150, 138, 160, 147, 150]),
  'sensor.mt_water_long': (m) => days(m, [140, 165, 150, 138, 160, 147, 150]),
  'sensor.mt_gas_kwh': (m) => days(m, [29, 33, 31, 30, 28, 32, 34]),
  // a meter added three days ago: the mean of the days there are
  'sensor.mt_garden': (m) => days(m, [0.3, 0.9, 0.6]),
  'sensor.mt_water_gal': (m) => days(m, [36, 43, 39, 36, 42, 38, 39]),
  'sensor.mt_dip': (m) => days(m, [41, 38, 44, 40, 37, 42, 39]),
};

/** The recorder as the sheet keeps it: the hours of today, else the days of the last week. */
const statistics = (message: Record<string, unknown>) => {
  const ids = (message['statistic_ids'] as string[] | undefined) ?? [];
  const table = message['period'] === 'day' ? WEEK : TODAY;
  return Object.fromEntries(ids.map((id) => [id, table[id]?.(message) ?? []]));
};

/**
 * A house whose gas is a statistic its utility imports (#181: `opower:…`, in CCF, one figure a day): its days of the
 * last month up to `behind` days before today, a winter's use, beside the house's own water meter in gallons. Each
 * frame's its own statistic: the meters' answers are kept by what was asked, as one house's are.
 */
const utility = (behind: number, gas = 'opower:pge_gas') =>
  house({
    'energy/get_prefs': () => ({
      energy_sources: [
        { type: 'water', stat_energy_from: 'sensor.mt_water_gal' },
        { type: 'gas', stat_energy_from: gas },
      ],
      device_consumption: [],
    }),
    'recorder/get_statistics_metadata': () => [
      {
        statistic_id: gas,
        name: 'PG&E gas consumption',
        source: 'opower',
        has_sum: true,
        mean_type: 0,
        statistics_unit_of_measurement: 'CCF',
      },
    ],
    'recorder/statistics_during_period': (message) => {
      const ids = (message['statistic_ids'] as string[] | undefined) ?? [];
      if (!ids.includes(gas)) return statistics(message);
      const from = Date.parse(String(message['start_time']));
      const to = Date.parse(String(message['end_time']));
      const count = Math.max(0, Math.floor((to - from) / DAY) - behind);
      const use = [2.4, 1.8, 2.0, 2.2, 1.9, 2.3, 2.1];
      return {
        [gas]: Array.from({ length: count }, (_u, i) => ({
          start: from + i * DAY,
          end: from + (i + 1) * DAY,
          change: use[i % use.length],
          state: 0,
        })),
      };
    },
  });

export const sheet: SheetSpec = {
  states: [
    ['sensor.mt_water', '48210', meter('Water meter', 'L', 'water')],
    ['sensor.mt_water_flow', '6', flow('Water flow', 'L/min')],
    ['sensor.mt_gas', '1532.4', meter('Gas meter', 'm³', 'gas')],
    ['sensor.mt_gas_flow', '0.4', flow('Gas flow', 'm³/h')],
    [
      'binary_sensor.mt_leak',
      'off',
      { friendly_name: 'Leak sensor', device_class: 'moisture' },
      432,
    ],
    ['valve.mt_main', 'open', { friendly_name: 'Main valve', device_class: 'water' }],
    ['sensor.mt_water_gal', '12740.3', meter('Water meter', 'gal', 'water')],
    ['sensor.mt_dip', '30512.597', meter('Water meter', 'gal', 'water')],

    /* the hard ones */
    ['sensor.mt_water_dead', 'unavailable', meter('Water meter', 'L', 'water')],
    ['sensor.mt_flow_dead', 'unavailable', flow('Water flow', 'L/min')],
    ['sensor.mt_nostats', '812.5', meter('Well pump meter', 'm³', 'water')],
    [
      'binary_sensor.mt_leak_wet',
      'on',
      { friendly_name: 'Leak under the sink', device_class: 'moisture' },
      30,
    ],
    ['valve.mt_main_closed', 'closed', { friendly_name: 'Main valve', device_class: 'water' }],
    [
      'sensor.mt_pressure',
      '3.1',
      { friendly_name: 'Water pressure', unit_of_measurement: 'bar', device_class: 'pressure' },
    ],

    /* long names, a garden tap in m³ beside the house in litres, gas billed in kWh */
    ['sensor.mt_water_long', '48210', meter('Water meter', 'L', 'water')],
    ['sensor.mt_gas_long', '1532.4', meter('Gas meter', 'm³', 'gas')],
    ['sensor.mt_garden', '213.12', meter('Garden tap', 'm³', 'water')],
    ['sensor.mt_gas_kwh', '16430.35', meter('Gas', 'kWh', 'gas')],
    [
      'binary_sensor.mt_leak_long',
      'off',
      {
        friendly_name: 'Leak sensor under the dishwasher in the kitchen',
        device_class: 'moisture',
      },
      432,
    ],
    [
      'valve.mt_main_long',
      'open',
      { friendly_name: 'Main water valve in the utility room downstairs', device_class: 'water' },
    ],
  ],

  registry: {
    entities: {
      'binary_sensor.mt_leak': { entity_id: 'binary_sensor.mt_leak', area_id: 'mt_kitchen' },
      'binary_sensor.mt_leak_wet': {
        entity_id: 'binary_sensor.mt_leak_wet',
        area_id: 'mt_kitchen',
      },
      'binary_sensor.mt_leak_long': {
        entity_id: 'binary_sensor.mt_leak_long',
        area_id: 'mt_kitchen',
      },
    },
    areas: { mt_kitchen: { area_id: 'mt_kitchen', name: 'Kitchen' } },
  },

  ws: {
    'energy/get_prefs': () => ({
      energy_sources: [
        { type: 'water', stat_energy_from: 'sensor.mt_water' },
        { type: 'gas', stat_energy_from: 'sensor.mt_gas' },
      ],
      device_consumption: [],
    }),
    'recorder/statistics_during_period': statistics,
  },

  frames: [
    {
      title: 'Water & gas',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [
            { entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow' },
            { entity: 'sensor.mt_gas', rate: 'sensor.mt_gas_flow', typical: 3 },
          ],
          rows: ['binary_sensor.mt_leak', { entity: 'valve.mt_main', icon: 'sliders' }],
          _now: NOW,
        },
      ],
    },
    // the line under the title the person's own: an entity's state (the water flowing now)
    {
      title: 'Own subtitle',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [{ entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow' }],
          subtitle: 'sensor.mt_water_flow',
          _now: NOW,
        },
      ],
    },
    {
      title: 'From the Energy dashboard',
      cards: [{ type: 'custom:fluvy-meters-card', _now: NOW }],
    },
    {
      title: 'Gas only',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [{ entity: 'sensor.mt_gas', rate: 'sensor.mt_gas_flow', typical: 3 }],
          _now: NOW,
        },
      ],
    },
    {
      title: 'Rows',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          variant: 'rows',
          meters: [
            { entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow' },
            { entity: 'sensor.mt_gas', rate: 'sensor.mt_gas_flow', typical: 3 },
          ],
          rows: [{ entity: 'valve.mt_main', icon: 'sliders' }],
          _now: NOW,
        },
      ],
    },
    {
      title: 'A leak, the valve closed',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [{ entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow' }],
          rows: [
            'binary_sensor.mt_leak_wet',
            { entity: 'valve.mt_main_closed', icon: 'sliders' },
            'sensor.mt_pressure',
          ],
          _now: NOW,
        },
      ],
    },
    {
      title: 'Unreadable',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [
            { entity: 'sensor.mt_water_dead', rate: 'sensor.mt_flow_dead', typical: 150 },
            { entity: 'sensor.mt_gas', rate: 'sensor.mt_flow_dead', typical: 3 },
            { entity: 'sensor.mt_nostats', name: 'Well' },
            { entity: 'sensor.mt_nowhere', kind: 'water', name: 'Garden' },
          ],
          rows: ['binary_sensor.mt_nowhere'],
          _now: NOW,
        },
      ],
    },
    {
      title: 'Three meters, three units',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [
            { entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow', name: 'House' },
            { entity: 'sensor.mt_garden', name: 'Garden' },
            { entity: 'sensor.mt_gas_kwh' },
          ],
          _now: NOW,
        },
      ],
    },
    {
      title: 'Long names',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          title: 'Water and gas in the house and the garden',
          meters: [
            {
              entity: 'sensor.mt_water_long',
              rate: 'sensor.mt_water_flow',
              name: 'Cold water, main line',
            },
            {
              entity: 'sensor.mt_gas_long',
              rate: 'sensor.mt_gas_flow',
              typical: 3,
              name: 'Gas for the boiler and the hob',
            },
          ],
          rows: ['binary_sensor.mt_leak_long', 'valve.mt_main_long'],
          _now: NOW,
        },
      ],
    },
    {
      title: 'A desktop column',
      width: 392,
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [
            { entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow' },
            { entity: 'sensor.mt_gas', rate: 'sensor.mt_gas_flow', typical: 3 },
          ],
          rows: ['binary_sensor.mt_leak', { entity: 'valve.mt_main', icon: 'sliders' }],
          _now: NOW,
        },
      ],
    },
    {
      title: 'Half a column',
      cards: [
        {
          type: 'custom:fluvy-meters-card',
          meters: [{ entity: 'sensor.mt_water', rate: 'sensor.mt_water_flow' }],
          cols: 6,
          _now: NOW,
        },
        {
          type: 'custom:fluvy-meters-card',
          meters: [{ entity: 'sensor.mt_gas', rate: 'sensor.mt_gas_flow', typical: 3 }],
          rows: [{ entity: 'valve.mt_main', icon: 'sliders' }],
          cols: 6,
          _now: NOW,
        },
      ],
    },
    // #181: a meter a hair under its last compiled hour has used nothing since: "0 gal", never "-0.00 gal"
    {
      title: 'A dip under the last hour',
      cards: [{ type: 'custom:fluvy-meters-card', meters: ['sensor.mt_dip'], _now: NOW }],
    },
    // #181: the Energy dashboard's gas a statistic its utility imports: its latest day with its date, beside the
    // house's water today; then its figures a fortnight old
    {
      title: 'A utility’s gas, imported',
      hass: utility(2),
      cards: [{ type: 'custom:fluvy-meters-card', _now: NOW }],
    },
    {
      title: 'A utility’s gas, imported · its figures a fortnight old',
      hass: utility(14, 'opower:pge_gas_old'),
      cards: [{ type: 'custom:fluvy-meters-card', _now: NOW }],
    },
    {
      title: 'A utility’s gas, imported · rows',
      hass: utility(2, 'opower:pge_gas_rows'),
      cards: [{ type: 'custom:fluvy-meters-card', variant: 'rows', _now: NOW }],
    },
  ],
};
