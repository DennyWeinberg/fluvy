// @vitest-environment happy-dom
import type { HaFormSchemaItem, HomeAssistant } from '@fluvy/core';
import { describe, expect, it } from 'vitest';
import { devicesHeight } from '../energy-family.js';
import { clearPeriodCache } from '../energy-model/period.js';
import { FluvyEnergyDevicesCard } from './energy-devices-card.js';
import * as devicesEditor from './energy-devices-editor.js';

if (!customElements.get('fluvy-energy-devices-card'))
  customElements.define('fluvy-energy-devices-card', FluvyEnergyDevicesCard);

/** #324's plugs: lifetime counters (their states 2574, 344 and 128 kWh), a day of 1.2, 0.19 and 0.85 kWh. */
const sensor = (id: string, state: string, unit: 'W' | 'kWh' | 'L') => ({
  entity_id: id,
  state,
  attributes: {
    unit_of_measurement: unit,
    ...(unit === 'L' ? {} : { device_class: unit === 'W' ? 'power' : 'energy' }),
    friendly_name: id.replace(/^sensor\./, '').replace(/_/g, ' '),
  },
  last_changed: '',
  last_updated: '',
});
const STATES = [
  sensor('sensor.dishwasher_energy', '2574', 'kWh'),
  sensor('sensor.living_room_energy', '344', 'kWh'),
  sensor('sensor.freezer_energy', '128', 'kWh'),
  sensor('sensor.dishwasher_power', '1900', 'W'),
  sensor('sensor.freezer_power', '80', 'W'),
  sensor('sensor.kettle_power', '0', 'W'),
  sensor('sensor.water_meter', '120', 'L'),
  sensor('sensor.house_power', '2100', 'W'),
];
/** Each meter's change, by the span asked: the day, the week. */
const DAY: Record<string, number> = {
  'sensor.dishwasher_energy': 1.2,
  'sensor.living_room_energy': 0.19,
  'sensor.freezer_energy': 0.85,
  'sensor.grid_in': 2.4,
};
const WEEK: Record<string, number> = {
  'sensor.dishwasher_energy': 7.6,
  'sensor.living_room_energy': 1.4,
  'sensor.freezer_energy': 5.9,
};
const START = Date.parse('2026-09-17T00:00:00Z');
const NOW = '2026-09-17T20:00:00Z';
const rowsFor = (table: Record<string, number>, ids: readonly string[]) =>
  Object.fromEntries(
    ids.flatMap((id) =>
      table[id] === undefined ? [] : [[id, [{ start: START, change: table[id] }]]],
    ),
  );
const PREFS = {
  energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.grid_in' }],
  device_consumption: [
    {
      stat_consumption: 'sensor.dishwasher_energy',
      name: 'Dishwasher',
      stat_rate: 'sensor.dishwasher_power',
    },
    { stat_consumption: 'sensor.living_room_energy', name: 'Living room' },
    {
      stat_consumption: 'sensor.freezer_energy',
      name: 'Freezer',
      stat_rate: 'sensor.freezer_power',
    },
  ],
};
const ROWS = [
  { entity: 'sensor.dishwasher_energy', name: 'Dishwasher' },
  { entity: 'sensor.living_room_energy', name: 'Living room' },
  { entity: 'sensor.freezer_energy', name: 'Freezer' },
];

/** A picker's collection over the day, its statistics those `stats` holds. */
const pickerOf = (stats: Record<string, number>) => {
  const start = new Date(START);
  const end = new Date(START + 86_400_000 - 1);
  const state = { start, end, prefs: PREFS, stats: rowsFor(stats, Object.keys(stats)) };
  return {
    start,
    end,
    state,
    subscribe(subscriber: (data: unknown) => void) {
      subscriber(state);
      return () => undefined;
    },
  };
};

interface Drawn {
  readonly card: FluvyEnergyDevicesCard;
  readonly asked: Record<string, unknown>[];
}

/** The card as `config` asks, drawn once the house has answered; a picker's statistics `followed`. */
async function draw(
  config: Record<string, unknown>,
  followed?: Record<string, number>,
): Promise<Drawn> {
  clearPeriodCache();
  const asked: Record<string, unknown>[] = [];
  const card = document.createElement('fluvy-energy-devices-card') as FluvyEnergyDevicesCard;
  card.setConfig({ _now: NOW, ...config, type: 'custom:fluvy-energy-devices-card' });
  card.hass = {
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: {},
    themes: { darkMode: false },
    states: Object.fromEntries(STATES.map((s) => [s.entity_id, s])),
    entities: {},
    devices: {},
    areas: {},
    connection: followed ? { _energy_today: pickerOf(followed) } : {},
    localize: (key: string) => key,
    callWS: async (message: Record<string, unknown>) => {
      asked.push(message);
      if (message['type'] === 'energy/get_prefs') return PREFS;
      const days = (Date.parse(NOW) - Date.parse(String(message['start_time']))) / 86_400_000;
      return rowsFor(days > 1 ? WEEK : DAY, (message['statistic_ids'] as string[]) ?? []);
    },
  } as unknown as HomeAssistant;
  document.body.append(card);
  await settle(card);
  return { card, asked };
}

const settle = async (card: FluvyEnergyDevicesCard): Promise<void> => {
  for (let i = 0; i < 4; i++) {
    await card.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

/** An element's words, each of its texts apart. */
const textOf = (element: Element): string => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    if (node.textContent?.trim()) parts.push(node.textContent.trim());
  return parts.join(' ');
};
const rowsOf = (card: FluvyEnergyDevicesCard): string[] =>
  [...card.shadowRoot!.querySelectorAll('.ef-rows .fv-row')].map(textOf);
const headOf = (card: FluvyEnergyDevicesCard): string =>
  textOf(card.shadowRoot!.querySelector('.fv-card__head')!);
const statsAsked = (asked: readonly Record<string, unknown>[]) =>
  asked.filter((m) => m['type'] === 'recorder/statistics_during_period');

describe('the Energy devices card over a period (#324)', () => {
  it('reads each row’s change over the day, never a lifetime counter’s state', async () => {
    const { card, asked } = await draw({ rows: ROWS, period: 'day' });
    expect(rowsOf(card)).toEqual([
      'Dishwasher 54 % of total 1.2 kWh',
      'Freezer 38 % of total 0.85 kWh',
      'Living room 8 % of total 0.19 kWh',
    ]);
    expect(headOf(card)).toContain('Today · 2.2 kWh');
    // the rows' meters alone: rows of its own have no house to add up
    expect(statsAsked(asked).map((m) => m['statistic_ids'])).toEqual([
      ['sensor.dishwasher_energy', 'sensor.living_room_energy', 'sensor.freezer_energy'],
    ]);
    card.remove();
  });

  it('rows of its own read live by default, as before: their states, nothing asked', async () => {
    const { card, asked } = await draw({ rows: ROWS });
    expect(rowsOf(card)[0]).toBe('Dishwasher 85 % of total 2.6 MWh');
    expect(asked).toEqual([]);
    card.remove();
  });

  it('a power row reads its Energy dashboard device’s meter; one with none stays live, a plain row', async () => {
    const { card } = await draw({
      period: 'day',
      rows: [
        { entity: 'sensor.dishwasher_power', name: 'Dishwasher' },
        { entity: 'sensor.living_room_energy', name: 'Living room' },
        { entity: 'sensor.kettle_power', name: 'Kettle' },
      ],
    });
    expect(rowsOf(card)).toEqual([
      'Dishwasher 86 % of total 1.2 kWh',
      'Living room 14 % of total 0.19 kWh',
      'Kettle 0 W',
    ]);
    card.remove();
  });

  it('its chips choose the week, its words say it, and the card declares their row', async () => {
    const config = { type: '', rows: ROWS, period: 'day', show_period: true };
    const { card, asked } = await draw(config);
    const chips = [...card.shadowRoot!.querySelectorAll('.en-period .fv-chip')];
    expect(chips.map(textOf)).toEqual(['Day', 'Week', 'Month']);
    (chips[1] as HTMLElement).click();
    await settle(card);
    expect(rowsOf(card)[0]).toBe('Dishwasher 51 % of total 7.6 kWh');
    expect(headOf(card)).toContain('Last 7 days');
    expect(statsAsked(asked)).toHaveLength(2);
    expect(devicesHeight(config)).toBe(devicesHeight({ type: '', rows: ROWS, period: 'day' }) + 60);
    card.remove();
  });

  it('declares its chips only where it asks for them over a period', () => {
    const rows = { type: '', rows: ROWS };
    const own = devicesHeight(rows);
    expect(devicesHeight({ ...rows, show_period: true })).toBe(own);
    expect(devicesHeight({ ...rows, period: 'week' })).toBe(own);
    expect(devicesHeight({ ...rows, period: 'week', show_period: true })).toBe(own + 60);
    expect(
      devicesHeight({ ...rows, period: 'week', show_period: true, collection_key: 'energy_x' }),
    ).toBe(own);
    // the Energy dashboard's devices read the day unless they say otherwise
    expect(devicesHeight({ type: '', show_period: true })).toBe(devicesHeight({ type: '' }) + 60);
    expect(devicesHeight({ type: '', period: 'live', show_period: true })).toBe(
      devicesHeight({ type: '' }),
    );
  });

  it('over a followed picker, asks only for the meters its statistics lack', async () => {
    const { card, asked } = await draw(
      { rows: ROWS, period: 'day', collection_key: 'energy_today' },
      { 'sensor.dishwasher_energy': 1.2, 'sensor.freezer_energy': 0.85 },
    );
    expect(rowsOf(card)).toEqual([
      'Dishwasher 54 % of total 1.2 kWh',
      'Freezer 38 % of total 0.85 kWh',
      'Living room 8 % of total 0.19 kWh',
    ]);
    expect(statsAsked(asked).map((m) => m['statistic_ids'])).toEqual([
      ['sensor.living_room_energy'],
    ]);
    card.remove();
  });

  it('the Energy dashboard’s devices, live, read the power the dashboard gives each', async () => {
    const { card, asked } = await draw({ period: 'live' });
    // a device the dashboard gives no power says "—" in its place, and no share is said that cannot be known
    expect(rowsOf(card)).toEqual(['Dishwasher 1.9 kW', 'Freezer 0.08 kW', 'Living room —']);
    expect(headOf(card)).toContain('Drawing now');
    expect(statsAsked(asked)).toEqual([]);
    card.remove();
    // the house's own power meter as their total reads itself, and each share is of it
    const { card: house } = await draw({ period: 'live', total: 'sensor.house_power' });
    expect(rowsOf(house).slice(0, 2)).toEqual([
      'Dishwasher 90 % of the house 1.9 kW',
      'Freezer 4 % of the house 0.08 kW',
    ]);
    expect(headOf(house)).toContain('Drawing now · 2.1 kW');
    house.remove();
  });

  it('the Energy dashboard’s devices still read the day by default, as they always did', async () => {
    const { card } = await draw({});
    expect(rowsOf(card).slice(0, 3)).toEqual([
      expect.stringMatching(/^Dishwasher .* 1\.2 kWh$/),
      expect.stringMatching(/^Freezer .* 0\.85 kWh$/),
      expect.stringMatching(/^Living room .* 0\.19 kWh$/),
    ]);
    expect(headOf(card)).toContain('Today');
    card.remove();
  });
});

describe('the Energy devices editor (#324)', () => {
  const form = devicesEditor.getConfigForm();
  const names = (schema: readonly HaFormSchemaItem[], data: Record<string, unknown>): string[] =>
    schema.flatMap((item) =>
      item.when && !item.when(data, undefined)
        ? []
        : item.schema
          ? names(item.schema, data)
          : [item.name],
    );

  it('asks what the rows read, the chips and a picker only over a period', () => {
    const live = names(form.schema, { rows: ROWS });
    expect(live).toContain('period');
    expect(live).not.toContain('show_period');
    expect(live).not.toContain('collection_key');
    const day = names(form.schema, { rows: ROWS, period: 'day' });
    expect(day).toEqual(expect.arrayContaining(['period', 'show_period', 'collection_key']));
    // the Energy dashboard's devices read a period unless asked otherwise
    expect(names(form.schema, {})).toEqual(
      expect.arrayContaining(['show_period', 'collection_key']),
    );
    expect(names(form.schema, { collection_key: 'energy_x' })).not.toContain('show_period');
  });

  it('says what it does where the config says nothing', () => {
    const defaults = devicesEditor.defaults;
    expect(defaults?.({ type: '', rows: ROWS }, undefined)).toMatchObject({ period: 'live' });
    expect(defaults?.({ type: '' }, undefined)).toMatchObject({ period: 'day' });
  });
});
