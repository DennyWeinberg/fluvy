import { FluvyChartCard } from '../../../../packages/cards/src/chart/chart-card.js';
import '../editor-card.js';
import type { StateSeed } from '../hass.js';
import { NOW } from '../now.js';
import type { SheetSpec } from '../scenes.js';

// its chunk lands after the page has drawn: the sheet defines the card from its module, as the items sheet does
if (!customElements.get('fluvy-chart-card'))
  customElements.define('fluvy-chart-card', FluvyChartCard);

/*
 * The Chart card (#68), on the sheets' evening (Thursday 17 September 2026, 21:47): a Nordpool sensor with today's and
 * tomorrow's quarter-hour prices in `raw_today` and `raw_tomorrow` (`{start, end, value}`, 96 a day, negative at
 * Friday's sunny noon), stepped, its thresholds in their tones and its cheapest and dearest two hours marked; the same
 * sensor in the morning, before tomorrow is published; a Tibber-shaped `prices` map as columns; a Solcast forecast
 * list in kW under a kWh sensor; a weather's hourly forecast (`weather/subscribe_forecast`) after the measured
 * temperature; a sensor's history with its change on yesterday; its statistics' band; four rooms on one chart (the
 * legend under the axis), and four and six at half a section and in a narrow column; compact, tiles, empty, out of
 * reach and half a section; and at noon (#158), three rooms' day so far, a room beside the price of both days, the
 * panels' power over the solar forecast as columns, and two units on one chart (a price's columns under a temperature,
 * a power beside a humidity), full, compact and as tiles. And #264: the supply's voltage in and out of a voltage
 * optimiser beside the house's power, a readout each (the reporter's picture), each voltage with thresholds of its own;
 * the house's power over a day with its lowest and highest points; four rooms' readouts with theirs; at half a section,
 * where the readouts give way to the legend's lines; out of reach; and the supply read every half minute, a surge and
 * a sag of half a minute each that the line's points average away, said by the figures of its lowest and highest.
 * And #273: the house's electricity a day from the recorder's statistics, as columns and as a line (the reporter's
 * card), beside the outside's mean of the day, and ninety days of it by the week; a line over columns in each style, two
 * weeks of what the house used beside what its panels made as two kinds of columns, and its days under the outside's
 * band. And a week's weather by the day: its high as a line over its rain and its sun as two kinds of columns, their
 * values as the card writes them, then every one (`show_values: all`), and in a narrow column where they have no room.
 */

const QUARTER = 15 * 60_000;
const HOUR = 4 * QUARTER;
/** The sheets' midnight: Thursday's, and Friday's. */
const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()).getTime();
const TOMORROW = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + 1).getTime();
const NOW_ISO = NOW.toISOString();
/** Thursday's noon: half of today has happened. */
const NOON_ISO = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), 12).toISOString();

/** A moment as Nordpool writes it: the local time with its offset (`2026-09-17T13:00:00+02:00`). */
function local(t: number): string {
  const date = new Date(t);
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const pad = (n: number): string => String(Math.abs(Math.trunc(n))).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}:00${sign}${pad(offset / 60)}:${pad(offset % 60)}`;
}

/**
 * A day's price at an hour of it (€/kWh): a night's floor, the morning's and the evening's peaks, the sun's dip at
 * noon — on a sunny Friday below zero — and a quarter's own wobble.
 */
const price = (hour: number, sunny: number, quarter: number): number =>
  Math.round(
    (0.105 +
      0.07 * Math.exp(-((hour - 8) ** 2) / 3) +
      0.16 * Math.exp(-((hour - 19.5) ** 2) / 4) -
      sunny * Math.exp(-((hour - 13.5) ** 2) / 5) +
      0.006 * Math.sin(quarter * 1.7)) *
      1000,
  ) / 1000;

/** A day of Nordpool's quarters as `raw_today` lists them: `{start, end, value}`, 96 of them. */
const quarters = (midnight: number, sunny: number) =>
  Array.from({ length: 96 }, (_unused, q) => ({
    start: local(midnight + q * QUARTER),
    end: local(midnight + (q + 1) * QUARTER),
    value: price(q / 4, sunny, q),
  }));
const RAW_TODAY = quarters(TODAY, 0.07);
const RAW_TOMORROW = quarters(TOMORROW, 0.15);
const NOW_PRICE = RAW_TODAY[Math.floor((NOW.getTime() - TODAY) / QUARTER)]?.value ?? 0;

/** Tibber's prices as a map of hours to prices, today and tomorrow. */
const TIBBER = Object.fromEntries(
  Array.from({ length: 48 }, (_unused, h) => [
    local(TODAY + h * HOUR),
    Math.round((price(h % 24, h < 24 ? 0.06 : 0.1, h) * 1.12 + 0.06) * 1000) / 1000,
  ]),
);

/** How high the sun stands at an hour of the day, 0 at night: what the panels make and what is forecast follow it. */
const sun = (h: number): number => Math.max(0, Math.sin(((h % 24) - 7) * (Math.PI / 13)));

/** Solcast's day ahead in half hours (kW, with its tenth and ninetieth percentiles), under a sensor in kWh. */
const SOLCAST = Array.from({ length: 96 }, (_unused, i) => {
  const kw = Math.round(5.2 * sun(i / 2) ** 1.4 * (i < 48 ? 0.85 : 1) * 100) / 100;
  return {
    period_start: local(TODAY + i * 30 * 60_000),
    pv_estimate: kw,
    pv_estimate10: Math.round(kw * 0.72 * 100) / 100,
    pv_estimate90: Math.round(kw * 1.14 * 100) / 100,
  };
});

/** Two days of a room's temperature, half an hour a reading: yesterday, then today up to now. */
const room = (base: number, swing: number): number[] =>
  Array.from({ length: 96 }, (_unused, i) => {
    const hour = (i / 2) % 24;
    return (
      Math.round(
        (base +
          swing * Math.exp(-((hour - 16) ** 2) / 10) -
          0.6 * Math.exp(-((hour - 5) ** 2) / 6) +
          (i < 48 ? -0.5 : 0)) *
          10,
      ) / 10
    );
  });
const LIVING = room(20.4, 2.6);
/**
 * A room's readings up to Thursday's noon, as the recorder answers a card read then: from yesterday's midnight for its
 * first series (its change is on yesterday), from today's for the others.
 */
const toNoon = (readings: readonly number[], first: boolean): number[] =>
  readings.slice(first ? 0 : 48, 73);
const NOON_ROOMS = [
  'sensor.ch_noon_living_temperature',
  'sensor.ch_noon_office_temperature',
  'sensor.ch_noon_bedroom_temperature',
];
/**
 * The panels' power up to Thursday's noon (kW), half an hour a reading from Wednesday's midnight, a passing cloud in
 * it.
 */
const SOLAR_TO_NOON = Array.from(
  { length: 73 },
  (_unused, i) =>
    Math.round(4.6 * sun(i / 2) ** 1.4 * (0.92 + 0.06 * Math.sin(i * 1.3)) * 100) / 100,
);
/**
 * The house's power up to Thursday's noon (W), half an hour a reading from Wednesday's midnight: the kettle, the oven,
 * lunch.
 */
const POWER_TO_NOON = Array.from({ length: 73 }, (_unused, i) => {
  const hour = (i / 2) % 24;
  return Math.round(
    240 +
      1500 * Math.exp(-((hour - 7.5) ** 2) / 0.4) +
      2200 * Math.exp(-((hour - 19) ** 2) / 0.9) +
      650 * Math.exp(-((hour - 12) ** 2) / 0.6) +
      40 * Math.sin(i * 2.1),
  );
});
/** The bathroom's humidity from Thursday's midnight to noon (%), half an hour a reading: the shower at 07:30. */
const HUMIDITY_TO_NOON = Array.from(
  { length: 25 },
  (_unused, i) =>
    Math.round((54 + 14 * Math.exp(-((i / 2 - 7.5) ** 2) / 0.8) - 0.35 * (i / 2)) * 10) / 10,
);

/** The weather's next hours from the sheets' hour on: a cool night, a warm Friday afternoon. */
const FORECAST = Array.from({ length: 30 }, (_unused, h) => {
  const t = new Date(NOW).setMinutes(0, 0, 0) + (h + 1) * HOUR;
  const hour = new Date(t).getHours();
  return {
    datetime: new Date(t).toISOString(),
    condition: hour > 7 && hour < 20 ? 'sunny' : 'clear-night',
    temperature: Math.round((14.5 + 8 * Math.exp(-((hour - 15) ** 2) / 14)) * 10) / 10,
  };
});

/**
 * A week's weather by the day, from today: the high (`temperature`) and the low, the rain (mm) and the hours of sun —
 * the sun in a sensor's attribute list, as a provider's sunshine forecast comes.
 */
const WEEK_FORECAST = Array.from({ length: 7 }, (_unused, d) => ({
  datetime: new Date(TODAY + d * 24 * HOUR + 12 * HOUR).toISOString(),
  condition: d === 2 || d === 3 ? 'rainy' : 'partlycloudy',
  temperature: [19.4, 17.8, 14.6, 13.9, 16.2, 18.5, 20.1][d],
  templow: [11.2, 10.4, 9.1, 8.6, 9.3, 10.8, 12.0][d],
  precipitation: [0, 1.2, 8.4, 5.1, 0.6, 0, 0.3][d],
}));
const SUNSHINE = Array.from({ length: 7 }, (_unused, d) => ({
  datetime: new Date(TODAY + d * 24 * HOUR).toISOString(),
  sunshine: [6.5, 3.2, 0.4, 1.1, 4.8, 8.2, 9.0][d],
}));

/**
 * The supply's last six hours, five minutes a reading (#264): the grid's voltage at the meter, the house's after its
 * voltage optimiser, and the house's power (kW) — the oven at seven, the kettle at nine.
 */
const FIVE = Array.from({ length: 73 }, (_unused, i) => (i - 72) / 12 + 21.75);
const SUPPLY_IN = FIVE.map(
  (h) =>
    Math.round(
      (245.6 +
        2.2 * Math.sin(h * 2.3) +
        1.2 * Math.sin(h * 7.9) -
        0.8 * Math.cos(h * 13) +
        6.2 * Math.exp(-((h - 20.2) ** 2) / 0.03)) *
        10,
    ) / 10,
);
const SUPPLY_HOUSE = FIVE.map(
  (h) =>
    Math.round(
      (219.8 +
        0.8 * Math.sin(h * 3.1) +
        0.4 * Math.sin(h * 11.3) -
        6.4 * Math.exp(-((h - 19.1) ** 2) / 0.02)) *
        10,
    ) / 10,
);
const SUPPLY_POWER = FIVE.slice(36).map(
  (h) =>
    Math.round(
      (0.32 +
        2.9 * Math.exp(-((h - 19.1) ** 2) / 0.12) +
        2.2 * Math.exp(-((h - 21.05) ** 2) / 0.004) +
        0.08 * Math.sin(h * 17)) *
        100,
    ) / 100,
);
/**
 * The house's power over two days to the sheets' evening (kW), half an hour a reading: night, lunch, the oven;
 * yesterday a tenth more.
 */
const DAY_POWER = Array.from({ length: 97 }, (_unused, i) => {
  const hour = (i / 2 + 21.75) % 24;
  return (
    Math.round(
      (i < 48 ? 1.1 : 1) *
        (0.24 +
          0.5 * Math.exp(-((hour - 7.5) ** 2) / 0.8) +
          5.1 * Math.exp(-((hour - 13) ** 2) / 0.5) +
          2.6 * Math.exp(-((hour - 19) ** 2) / 1.2) +
          0.06 * Math.sin(i * 1.9) -
          0.05 * Math.exp(-((hour - 4) ** 2) / 1.5)) *
        100,
    ) / 100
  );
});

/**
 * The supply's last six hours read every half minute (#264): the voltage at the meter near 246 V with a surge of half a
 * minute to 254.1 V at 20:12, the house's after its optimiser near 220 V with a sag to 212.4 V at 19:31 — a tenth of
 * each point the line is drawn in, which its mean averages away — the hours of the day each reading stands at.
 */
const HALF_MINUTES = Array.from(
  { length: 721 },
  (_unused, i) =>
    NOW.getHours() + NOW.getMinutes() / 60 + NOW.getSeconds() / 3600 + (i - 720) / 120,
);
/** Whether the half minute at an hour of the day is the one read at that minute. */
const onMinute = (h: number, hour: number, minute: number): boolean =>
  Math.round((h - hour - minute / 60) * 120) === 0;
const METER_VOLTAGE = HALF_MINUTES.map(
  (h) =>
    Math.round(
      (onMinute(h, 20, 12)
        ? 254.1
        : 245.9 + 1.1 * Math.sin(h * 2.3) + 0.5 * Math.sin(h * 7.9) - 0.3 * Math.cos(h * 13)) * 10,
    ) / 10,
);
const OPTIMISED_VOLTAGE = HALF_MINUTES.slice(360).map(
  (h) =>
    Math.round(
      (onMinute(h, 19, 31) ? 212.4 : 220.1 + 0.7 * Math.sin(h * 3.1) + 0.3 * Math.sin(h * 11.3)) *
        10,
    ) / 10,
);

/** A day before the sheets' Thursday (`k` days back): its midnight. */
const dayBefore = (k: number): number =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - k).getTime();
/** A pseudo-random fraction of a day, the same on every page. */
const jitter = (t: number): number => (((Math.sin(t / 8.64e7) * 43758.5453) % 1) + 1) % 1;
/** How far a day stands into the winter: 1 in mid-January, −1 in mid-July. */
const wintry = (t: number): number => {
  const date = new Date(t);
  return Math.cos(((date.getMonth() + (date.getDate() - 15) / 30) / 12) * 2 * Math.PI);
};
/** Thursday's share of its day so far: the recorder's day is what it has compiled by 21:00. */
const SO_FAR = (NOW.getHours() + NOW.getMinutes() / 60) / 24;
/**
 * The house's electricity a day (kWh), a year of it to the sheets' Thursday, today so far (#273): about 10 a weekday,
 * more at the weekend and in the winter, a week away in August.
 */
const electricity = (t: number): number => {
  const date = new Date(t);
  const away = date.getMonth() === 7 && date.getDate() >= 10 && date.getDate() <= 16;
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const day = away
    ? 2.9 + 0.6 * jitter(t)
    : 10.1 + 2.8 * wintry(t) + (weekend ? 3.6 : 0) + 2.4 * (jitter(t) - 0.5);
  return Math.round(day * (t === dayBefore(0) ? SO_FAR : 1) * 100) / 100;
};
/**
 * The outside's mean of a day (°C): late summer's warm days cooling into September's, a spell of weather every week
 * or so.
 */
const outside = (t: number): number =>
  Math.round(
    (12.4 - 6.8 * wintry(t) + 1.8 * Math.sin(t / (1.3 * 8.64e7)) + 1.2 * (jitter(t * 3) - 0.5)) *
      10,
  ) / 10;
/** What the panels made a day (kWh): a sunny September day's 10 or so, less on a grey one; today's sun has set. */
const solar = (t: number): number =>
  Math.round((6 - 9 * wintry(t)) * (0.45 + 0.55 * jitter(t * 7)) * 100) / 100;
/** Each day's figure, by statistic id. */
const DAILY: Readonly<Record<string, (t: number) => number>> = {
  'sensor.ch_electricity_used': electricity,
  'sensor.ch_solar_produced': solar,
  'sensor.ch_outside_temperature': outside,
};
/** A day's swing about its mean outside (°C): the night's low under it, the afternoon's high over it. */
const swing = (t: number): readonly [number, number] => [
  2.6 + 2 * jitter(t * 5),
  3.4 + 2.2 * jitter(t * 11),
];

/** Where the bucket of `period` that holds a day starts and ends (Home Assistant's weeks start on Monday). */
const bucketOf = (t: number, period: string): readonly [number, number] => {
  const d = new Date(t);
  const [y, m, day] = [d.getFullYear(), d.getMonth(), d.getDate()];
  if (period === 'week') {
    const monday = day - ((d.getDay() + 6) % 7);
    return [new Date(y, m, monday).getTime(), new Date(y, m, monday + 7).getTime()];
  }
  if (period === 'month') return [new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime()];
  return [new Date(y, m, day).getTime(), new Date(y, m, day + 1).getTime()];
};

/**
 * What the recorder keeps of the meters and the outside by the day, the week or the month (`DAILY`), up to today so
 * far: a meter's `change` added up, a measurement's `mean` the days' (their lowest and highest with it, each day's
 * swing about its mean).
 */
const dailyStatistics = (message: Record<string, unknown>): unknown => {
  const period = String(message['period'] ?? 'hour');
  const ids = (message['statistic_ids'] as readonly string[]).filter((id) => id in DAILY);
  if (!ids.length || !['day', 'week', 'month'].includes(period)) return undefined;
  const from = bucketOf(Date.parse(String(message['start_time'])), period)[0];
  const to = Date.parse(String(message['end_time'] ?? NOW_ISO));
  const days = Array.from({ length: 400 }, (_unused, k) => dayBefore(399 - k));
  return Object.fromEntries(
    ids.map((id) => {
      const figure = DAILY[id] as (t: number) => number;
      const buckets = new Map<number, number[]>();
      for (const t of days) {
        const [start] = bucketOf(t, period);
        if (t >= from && t < to) buckets.set(start, [...(buckets.get(start) ?? []), t]);
      }
      const meter = id !== 'sensor.ch_outside_temperature';
      return [
        id,
        [...buckets].map(([start, ts]) => {
          const figures = ts.map(figure);
          const sum = figures.reduce((total, v) => total + v, 0);
          const tenth = (v: number): number => Math.round(v * 10) / 10;
          return {
            start,
            end: bucketOf(start, period)[1],
            ...(meter
              ? { change: Math.round(sum * 100) / 100 }
              : {
                  mean: tenth(sum / figures.length),
                  min: tenth(Math.min(...ts.map((t) => figure(t) - swing(t)[0]))),
                  max: tenth(Math.max(...ts.map((t) => figure(t) + swing(t)[1]))),
                }),
          };
        }),
      ];
    }),
  );
};

const PRICE = { unit_of_measurement: 'EUR/kWh', state_class: 'measurement' };
const TEMPERATURE = {
  unit_of_measurement: '°C',
  device_class: 'temperature',
  state_class: 'measurement',
};

const sensor = (
  id: string,
  state: string,
  name: string,
  attributes: Record<string, unknown> = {},
): StateSeed => [id, state, { friendly_name: name, ...attributes }];

/** A Chart card frozen on the sheets' moment. */
const card = (extra: Record<string, unknown>) => ({
  type: 'custom:fluvy-chart-card',
  _now: NOW_ISO,
  ...extra,
});

/** The issue's card: Nordpool's prices today and tomorrow, stepped, in their tones, the cheapest and dearest marked. */
const NORDPOOL = card({
  title: 'Electricity price',
  icon: 'bolt',
  series: [{ entity: 'sensor.ch_nordpool', tone: 'ok' }],
  span: 'today+tomorrow',
  chart: 'step',
  thresholds: [
    { tone: 'warning', value: 0.18 },
    { tone: 'danger', value: 0.26 },
  ],
  highlight: 'both',
  highlight_hours: 2,
});

const FOUR_ROOMS = [
  'sensor.ch_living_temperature',
  'sensor.ch_office_temperature',
  'sensor.ch_bedroom_temperature',
  'sensor.ch_kitchen_temperature',
];
const ROOMS = card({ title: 'Rooms', series: FOUR_ROOMS });

/** Tibber's hours as columns under the office's temperature, today at noon: €/kWh and °C, each on its own scale. */
const PRICE_UNDER_ROOM = card({
  title: 'Price and office',
  series: [
    { entity: 'sensor.ch_tibber', attribute: 'prices', kind: 'columns', name: 'Price' },
    { entity: 'sensor.ch_noon_office_temperature', name: 'Office' },
  ],
  span: 'today',
  chart: 'soft',
  _now: NOON_ISO,
});
/** The house's power beside the bathroom's humidity, today at noon: W and %, each on a scale of its own. */
const POWER_AND_HUMIDITY = card({
  title: 'Power and humidity',
  series: [
    { entity: 'sensor.ch_noon_house_power', name: 'House' },
    { entity: 'sensor.ch_noon_bathroom_humidity', name: 'Bathroom' },
  ],
  span: 'today',
  chart: 'soft',
  _now: NOON_ISO,
});

const VOLTAGE = { unit_of_measurement: 'V', device_class: 'voltage', state_class: 'measurement' };
const POWER_KW = { unit_of_measurement: 'kW', device_class: 'power', state_class: 'measurement' };

/**
 * #264, the reporter's picture: the supply's voltage in and out of the optimiser and the house's power between them,
 * a readout each; each voltage in its own thresholds (the grid's high at the meter, the house's low under it).
 */
const SUPPLY_SERIES = [
  {
    entity: 'sensor.ch_supply_voltage',
    name: 'Input',
    thresholds: [
      { value: 245, tone: 'warning' },
      { value: 253, tone: 'danger' },
    ],
  },
  { entity: 'sensor.ch_house_power', name: 'Power' },
  {
    entity: 'sensor.ch_house_voltage',
    name: 'House',
    thresholds: [{ value: 216, tone: 'warning', below: true }],
  },
];
const SUPPLY = card({
  title: 'Home',
  icon: 'bolt',
  series: SUPPLY_SERIES,
  span: '3h',
  chart: 'soft',
  readouts: true,
});
/** The same, each series' lowest and highest points under its readout. */
const SUPPLY_MARKED = SUPPLY_SERIES.map((item) => ({ ...item, highlight: 'both' }));
const SUPPLY_POINTS = card({ ...SUPPLY, series: SUPPLY_MARKED });
/**
 * The supply read every half minute, each voltage its lowest and highest under its readout, the meter's in its own
 * thresholds: the surge reads 254.1 V in the danger's ink, high over the line's top; the house's highest is its reading
 * now, which the recorder has not sent yet.
 */
const SURGE = card({
  title: 'Home',
  icon: 'bolt',
  series: [
    { ...SUPPLY_SERIES[0], entity: 'sensor.ch_meter_voltage', highlight: 'both' },
    { ...SUPPLY_SERIES[2], entity: 'sensor.ch_optimised_voltage', highlight: 'both' },
  ],
  span: '3h',
  chart: 'soft',
  readouts: true,
});
/** A statistic of `entity` by the day (#273). */
const byDay = (entity: string, extra: Record<string, unknown>) => ({
  entity,
  source: 'statistics',
  period: 'day',
  ...extra,
});
/**
 * #273, the reporter's card: the meter's days as columns and as a line, a readout each: each day's point on its
 * column's top, read by the day under the pointer in both, today so far.
 */
const DAYS_TWICE = card({
  title: 'Electricity',
  icon: 'bolt',
  series: [
    byDay('sensor.ch_electricity_used', { stat: 'change', kind: 'columns', name: 'Columns' }),
    byDay('sensor.ch_electricity_used', { stat: 'change', name: 'Line' }),
  ],
  span: '30d',
  readouts: true,
});
/** The house's days beside the outside's: kWh as columns, the day's mean as a line on a scale of its own. */
const DAYS_AND_WEATHER = card({
  title: 'Electricity and weather',
  icon: 'bolt',
  series: [
    byDay('sensor.ch_electricity_used', { stat: 'change', kind: 'columns', name: 'Used' }),
    byDay('sensor.ch_outside_temperature', { stat: 'mean', name: 'Outside' }),
  ],
  span: '30d',
  chart: 'soft',
  readouts: true,
});
/** Two weeks of what the house used beside what its panels made: two columns a day, each series its own. */
const USED_AND_MADE = card({
  title: 'Used and made',
  icon: 'bolt',
  series: [
    byDay('sensor.ch_electricity_used', { stat: 'change', kind: 'columns', name: 'Used' }),
    byDay('sensor.ch_solar_produced', { stat: 'change', kind: 'columns', name: 'Solar' }),
  ],
  span: '14d',
  readouts: true,
});
/** The house's days under the outside's: kWh as columns, the day's mean in the band of its lowest and highest. */
const DAYS_UNDER_BAND = card({
  title: 'Electricity and weather',
  icon: 'bolt',
  series: [
    byDay('sensor.ch_electricity_used', { stat: 'change', kind: 'columns', name: 'Used' }),
    byDay('sensor.ch_outside_temperature', { stat: 'mean', kind: 'band', name: 'Outside' }),
  ],
  span: '14d',
  readouts: true,
});
/** Ninety days of the meter by the week: a point a week, each in its week's middle. */
const BY_WEEK = card({
  title: 'Electricity by the week',
  icon: 'bolt',
  series: [byDay('sensor.ch_electricity_used', { stat: 'change', period: 'week', name: 'Used' })],
  span: '90d',
  chart: 'soft',
});

/** A week's weather: the high as a line over the rain and the sun as two kinds of columns. */
const WEEK_WEATHER = card({
  title: 'Weather',
  icon: 'cloudSun',
  series: [
    { entity: 'weather.ch_home', name: 'High' },
    {
      entity: 'weather.ch_home',
      value_key: 'precipitation',
      kind: 'columns',
      name: 'Rain',
    },
    {
      entity: 'sensor.ch_sunshine_forecast',
      attribute: 'forecast',
      value_key: 'sunshine',
      kind: 'columns',
      name: 'Sun',
    },
  ],
  span: 'next7d',
  chart: 'soft',
});

/** Four rooms' day, a readout each, its lowest and highest points under it. */
const ROOMS_READ = card({
  title: 'Rooms',
  series: FOUR_ROOMS.map((entity) => ({ entity, highlight: 'both' })),
  span: '24h',
  chart: 'soft',
  readouts: true,
});

export const sheet: SheetSpec = {
  states: [
    sensor('sensor.ch_nordpool', String(NOW_PRICE), 'Nordpool', {
      ...PRICE,
      currency: 'EUR',
      raw_today: RAW_TODAY,
      raw_tomorrow: RAW_TOMORROW,
      today: RAW_TODAY.map((entry) => entry.value),
      tomorrow: RAW_TOMORROW.map((entry) => entry.value),
      tomorrow_valid: true,
    }),
    // the same sensor before tomorrow's prices are published (Nordpool publishes them about one in the afternoon)
    sensor('sensor.ch_nordpool_morning', String(NOW_PRICE), 'Nordpool', {
      ...PRICE,
      raw_today: RAW_TODAY,
      raw_tomorrow: [],
      today: RAW_TODAY.map((entry) => entry.value),
      tomorrow: [],
      tomorrow_valid: false,
    }),
    sensor('sensor.ch_tibber', String(TIBBER[local(TODAY + 21 * HOUR)] ?? 0), 'Tibber price', {
      unit_of_measurement: '€/kWh',
      prices: TIBBER,
    }),
    sensor('sensor.ch_solcast_today', '18.4', 'Solar forecast today', {
      unit_of_measurement: 'kWh',
      device_class: 'energy',
      detailedForecast: SOLCAST,
    }),
    [
      'weather.ch_home',
      'clear-night',
      {
        friendly_name: 'Home',
        temperature: 16.8,
        temperature_unit: '°C',
        supported_features: 3,
      },
    ],
    sensor('sensor.ch_sunshine_forecast', String(SUNSHINE[0]?.sunshine), 'Sunshine forecast', {
      unit_of_measurement: 'h',
      forecast: SUNSHINE,
    }),
    sensor('sensor.ch_living_temperature', '21.4', 'Living room', TEMPERATURE),
    sensor('sensor.ch_office_temperature', '22.9', 'Office', TEMPERATURE),
    sensor('sensor.ch_bedroom_temperature', '19.6', 'Bedroom', TEMPERATURE),
    sensor('sensor.ch_kitchen_temperature', '21.1', 'Kitchen', TEMPERATURE),
    sensor('sensor.ch_cellar_temperature', '14.2', 'Cellar', TEMPERATURE),
    sensor('sensor.ch_bathroom_temperature', '23.4', 'Bathroom', TEMPERATURE),
    sensor('sensor.ch_hall_temperature', '18.2', 'Hall', TEMPERATURE),
    // the rooms at Thursday's noon, each reading its line's last
    sensor('sensor.ch_noon_living_temperature', '20.9', 'Living room', TEMPERATURE),
    sensor('sensor.ch_noon_office_temperature', '22.2', 'Office', TEMPERATURE),
    sensor('sensor.ch_noon_bedroom_temperature', '19.2', 'Bedroom', TEMPERATURE),
    sensor('sensor.ch_noon_solar_power', String(SOLAR_TO_NOON.at(-1)), 'Solar power', {
      unit_of_measurement: 'kW',
      device_class: 'power',
      state_class: 'measurement',
    }),
    sensor('sensor.ch_noon_house_power', String(POWER_TO_NOON.at(-1)), 'House', {
      unit_of_measurement: 'W',
      device_class: 'power',
      state_class: 'measurement',
    }),
    sensor('sensor.ch_noon_bathroom_humidity', String(HUMIDITY_TO_NOON.at(-1)), 'Bathroom', {
      unit_of_measurement: '%',
      device_class: 'humidity',
      state_class: 'measurement',
    }),
    ['sensor.ch_gone', 'unavailable', { friendly_name: 'Nordpool', ...PRICE }],
    sensor('sensor.ch_supply_voltage', String(SUPPLY_IN.at(-1)), 'Supply voltage', VOLTAGE),
    sensor('sensor.ch_house_voltage', String(SUPPLY_HOUSE.at(-1)), 'House voltage', VOLTAGE),
    sensor('sensor.ch_house_power', String(SUPPLY_POWER.at(-1)), 'House power', POWER_KW),
    sensor('sensor.ch_day_power', String(DAY_POWER.at(-1)), 'House power', POWER_KW),
    ['sensor.ch_supply_gone', 'unavailable', { friendly_name: 'Supply voltage', ...VOLTAGE }],
    sensor('sensor.ch_meter_voltage', String(METER_VOLTAGE.at(-1)), 'Meter voltage', VOLTAGE),
    // its reading now over every one the recorder has sent
    sensor('sensor.ch_optimised_voltage', '221.6', 'House voltage', VOLTAGE),
    sensor('sensor.ch_electricity_used', '18342.61', 'Electricity used', {
      unit_of_measurement: 'kWh',
      device_class: 'energy',
      state_class: 'total_increasing',
    }),
    sensor('sensor.ch_outside_temperature', '13.8', 'Outside temperature', TEMPERATURE),
    sensor('sensor.ch_solar_produced', '4210.37', 'Solar produced', {
      unit_of_measurement: 'kWh',
      device_class: 'energy',
      state_class: 'total_increasing',
    }),
  ],
  history: {
    'sensor.ch_living_temperature': LIVING,
    'sensor.ch_office_temperature': room(21.6, 3.1),
    'sensor.ch_bedroom_temperature': room(18.9, 1.4),
    'sensor.ch_kitchen_temperature': room(20.2, 2.2),
    'sensor.ch_cellar_temperature': [],
    'sensor.ch_bathroom_temperature': room(22.8, 2.6),
    'sensor.ch_hall_temperature': room(17.6, 1.1),
    'sensor.ch_noon_living_temperature': toNoon(LIVING, true),
    'sensor.ch_noon_office_temperature': toNoon(room(21.6, 3.1), false),
    'sensor.ch_noon_bedroom_temperature': toNoon(room(18.9, 1.4), false),
    'sensor.ch_noon_solar_power': SOLAR_TO_NOON,
    'sensor.ch_noon_house_power': POWER_TO_NOON,
    'sensor.ch_noon_bathroom_humidity': HUMIDITY_TO_NOON,
    'sensor.ch_supply_voltage': SUPPLY_IN,
    'sensor.ch_house_voltage': SUPPLY_HOUSE.slice(36),
    'sensor.ch_house_power': SUPPLY_POWER,
    'sensor.ch_day_power': DAY_POWER,
    'sensor.ch_meter_voltage': METER_VOLTAGE,
    'sensor.ch_optimised_voltage': OPTIMISED_VOLTAGE,
  },
  statistics: {
    'sensor.ch_living_temperature': {
      kind: 'measurement',
      hourly: LIVING.filter((_v, i) => i % 2),
    },
  },
  ws: {
    'recorder/statistics_during_period': dailyStatistics,
    'weather/subscribe_forecast': (message) =>
      message['entity_id'] === 'weather.ch_home'
        ? {
            type: message['forecast_type'],
            forecast: message['forecast_type'] === 'hourly' ? FORECAST : WEEK_FORECAST,
          }
        : undefined,
  },
  frames: [
    { title: 'Chart · Nordpool', cards: [NORDPOOL] },
    {
      title: 'Chart · Nordpool before tomorrow',
      cards: [{ ...NORDPOOL, series: [{ entity: 'sensor.ch_nordpool_morning', tone: 'ok' }] }],
    },
    {
      title: 'Chart · Tibber',
      cards: [
        card({
          title: 'Tibber',
          series: [{ entity: 'sensor.ch_tibber', attribute: 'prices', kind: 'columns' }],
          span: 'today+tomorrow',
          highlight: 'min',
          highlight_hours: 3,
        }),
      ],
    },
    {
      title: 'Chart · solar forecast',
      cards: [
        card({
          title: 'Solar forecast',
          icon: 'sun',
          series: [{ entity: 'sensor.ch_solcast_today', unit: 'kW', kind: 'area', tone: 'solar' }],
          span: 'today+tomorrow',
          chart: 'soft',
        }),
      ],
    },
    {
      title: 'Chart · measured and forecast',
      cards: [
        card({
          title: 'Temperature',
          series: [
            { entity: 'sensor.ch_living_temperature', name: 'Living room' },
            // the palette's fourth series colour, whatever the palette
            { entity: 'weather.ch_home', name: 'Outside', color: 'graph-4' },
          ],
          span: 'today+tomorrow',
          chart: 'soft',
        }),
      ],
    },
    {
      title: 'Chart · history',
      cards: [card({ series: ['sensor.ch_living_temperature'] })],
    },
    // the recorder's statistics end on the page's last whole hour: this card reads the page's clock, not the sheets'
    {
      title: 'Chart · statistics',
      cards: [
        {
          type: 'custom:fluvy-chart-card',
          series: [{ entity: 'sensor.ch_living_temperature', source: 'statistics' }],
          chart: 'step',
        },
      ],
    },
    // Solcast's tenth and ninetieth percentiles as the band behind its estimate
    {
      title: 'Chart · forecast band',
      cards: [
        card({
          title: 'Solar forecast',
          series: [{ entity: 'sensor.ch_solcast_today', unit: 'kW', kind: 'band', tone: 'solar' }],
          span: 'today',
          chart: 'band',
          show_head: false,
        }),
      ],
    },
    { title: 'Chart · four rooms', cards: [ROOMS] },
    { title: 'Chart · compact', cards: [{ ...NORDPOOL, variant: 'compact' }] },
    {
      title: 'Chart · plot height',
      cards: [
        { ...NORDPOOL, plot_height: 240 },
        { ...NORDPOOL, variant: 'compact', plot_height: 200 },
      ],
    },
    {
      title: 'Chart · tiles',
      cards: [
        { ...NORDPOOL, variant: 'tile', title: 'Price', cols: 6 },
        card({ series: ['sensor.ch_living_temperature'], variant: 'tile', cols: 6 }),
      ],
    },
    {
      title: 'Chart · empty',
      cards: [card({ series: ['sensor.ch_cellar_temperature'] })],
    },
    {
      title: 'Chart · out of reach',
      cards: [card({ series: ['sensor.ch_gone'], span: 'today+tomorrow', chart: 'step' })],
    },
    // four rooms and six at half a section and in a narrow column (211, 266: half a wider one): the legend one a row
    // where its columns would cut the names, the plot giving up the lines it takes, the card at its height
    {
      title: 'Chart · rooms at half a section',
      heights: [152, 172, 211, 266],
      cards: [
        { ...ROOMS, cols: 6 },
        card({
          title: 'Rooms',
          series: [...FOUR_ROOMS, 'sensor.ch_bathroom_temperature', 'sensor.ch_hall_temperature'],
          cols: 6,
        }),
      ],
    },
    {
      title: 'Chart · half a section',
      heights: [152, 172],
      cards: [
        { ...NORDPOOL, cols: 6 },
        card({ series: ['sensor.ch_living_temperature'], cols: 6 }),
      ],
    },
    // #158: the readings up to now stand at their own times, whole; only what runs past now is dashed
    {
      title: 'Chart · today at noon',
      cards: [
        card({
          title: 'Temperature',
          series: NOON_ROOMS,
          span: 'today',
          chart: 'classic',
          _now: NOON_ISO,
        }),
      ],
    },
    {
      title: 'Chart · today and tomorrow at noon',
      cards: [
        card({
          title: 'Living room and price',
          series: [
            { entity: 'sensor.ch_noon_living_temperature', name: 'Living room' },
            { entity: 'sensor.ch_nordpool', name: 'Price', curve: 'step' },
          ],
          span: 'today+tomorrow',
          chart: 'soft',
          _now: NOON_ISO,
        }),
      ],
    },
    // the panels' power over Solcast's forecast as columns: now marked once, on the line's end, the hours to come
    // hollow
    {
      title: 'Chart · a line over columns at noon',
      cards: [
        card({
          title: 'Solar power',
          series: [
            { entity: 'sensor.ch_noon_solar_power', name: 'Measured' },
            { entity: 'sensor.ch_solcast_today', unit: 'kW', kind: 'columns', name: 'Forecast' },
          ],
          span: 'today',
          chart: 'soft',
          _now: NOON_ISO,
        }),
      ],
    },
    // two units on one chart: each unit's series on a scale of their own, every series the plot's height; the ticks
    // the columns', else the first series' (a price's columns under a temperature, a power beside a humidity)
    { title: 'Chart · two units', cards: [PRICE_UNDER_ROOM, POWER_AND_HUMIDITY] },
    {
      title: 'Chart · two units, compact and tiles',
      cards: [
        { ...PRICE_UNDER_ROOM, variant: 'compact' },
        { ...PRICE_UNDER_ROOM, variant: 'tile', cols: 6 },
        { ...POWER_AND_HUMIDITY, variant: 'tile', cols: 6 },
      ],
    },
    // #264: a readout each, as the several sensors' card lays them: the reporter's picture, then with each series'
    // lowest and highest points under its readout
    { title: 'Chart · readouts', cards: [SUPPLY] },
    { title: 'Chart · readouts, lowest and highest', cards: [SUPPLY_POINTS] },
    // a lone series' lowest and highest points: dots on its line and pills in the row ("High 5.4 kW · 13:00"); as
    // columns, the two lit with their figures over them
    {
      title: 'Chart · lowest and highest',
      cards: [
        card({
          title: 'House power',
          series: [{ entity: 'sensor.ch_day_power', highlight: 'both' }],
          span: '24h',
          chart: 'soft',
        }),
        card({
          title: 'House power',
          series: [{ entity: 'sensor.ch_day_power', kind: 'columns', highlight: 'both' }],
          span: '24h',
          chart: 'soft',
        }),
      ],
    },
    // two series of one unit, each in thresholds of its own, and a power in its own unit's: the legend's figures in
    // their bands' inks
    {
      title: 'Chart · thresholds of its own',
      cards: [
        card({
          title: 'Supply',
          series: [
            SUPPLY_SERIES[0],
            SUPPLY_SERIES[2],
            {
              entity: 'sensor.ch_house_power',
              name: 'Power',
              thresholds: [{ value: 3, tone: 'danger' }],
            },
          ],
          span: '3h',
          chart: 'soft',
        }),
      ],
    },
    // four series a readout each, two lines of them (the card's 364), and six without their points
    {
      title: 'Chart · four readouts',
      cards: [
        ROOMS_READ,
        card({
          title: 'Rooms',
          series: [...FOUR_ROOMS, 'sensor.ch_bathroom_temperature', 'sensor.ch_hall_temperature'],
          span: '24h',
          chart: 'soft',
          readouts: true,
        }),
      ],
    },
    // at half a section a name would be cut in a column: the readouts give way to the legend's lines, one a row
    {
      title: 'Chart · readouts at half a section',
      heights: [152, 172, 211, 266],
      cards: [
        { ...SUPPLY_POINTS, cols: 6 },
        { ...ROOMS_READ, cols: 6 },
      ],
    },
    // out of reach: the readout keeps its place and says "—", its key in the off ink; a lone series' points are
    // its window's
    {
      title: 'Chart · readouts out of reach',
      cards: [
        card({
          ...SUPPLY_POINTS,
          series: [
            { ...SUPPLY_MARKED[0], entity: 'sensor.ch_supply_gone' },
            ...SUPPLY_MARKED.slice(1),
          ],
        }),
        card({
          title: 'Supply voltage',
          series: [{ entity: 'sensor.ch_supply_gone', highlight: 'both' }],
          span: '3h',
          chart: 'soft',
        }),
      ],
    },
    // #273: a statistic's line by the day stands each day's figure in its middle, over its column, and is read by the
    // day under the pointer in both — the reporter's card, at a phone's column and across a desktop's
    { title: 'Chart · a day’s use as columns and as a line', cards: [DAYS_TWICE] },
    {
      title: 'Chart · a day’s use as columns and as a line, a phone',
      width: 360,
      cards: [DAYS_TWICE],
    },
    { title: 'Chart · a day’s use beside the weather', cards: [DAYS_AND_WEATHER] },
    { title: 'Chart · ninety days by the week', cards: [BY_WEEK] },
    {
      title: 'Chart · a day’s use at half a section',
      heights: [152, 172, 211, 266],
      cards: [
        { ...DAYS_TWICE, cols: 6 },
        { ...BY_WEEK, cols: 6 },
      ],
    },
    // a surge and a sag of half a minute, which the line's points average away: the figures are the readings' own,
    // each at its moment, its dot on the line at the point that holds it; the reading now counts
    {
      title: 'Chart · a surge, lowest and highest',
      cards: [
        SURGE,
        card({
          title: 'Supply voltage',
          series: [
            {
              entity: 'sensor.ch_meter_voltage',
              highlight: 'both',
              thresholds: SUPPLY_SERIES[0]?.thresholds,
            },
          ],
          span: '3h',
          chart: 'soft',
        }),
      ],
    },
    // columns with a line over them, in the house's styles: the columns quiet in their tone, the read one lit, the line
    // over them bare and honest to its points; two kinds of columns side by side; columns under a band
    {
      title: 'Chart · a line over columns in each style',
      width: 360,
      cards: [
        { ...DAYS_AND_WEATHER, chart: 'classic' },
        DAYS_AND_WEATHER,
        { ...DAYS_AND_WEATHER, chart: 'glow' },
        { ...DAYS_AND_WEATHER, chart: 'step' },
      ],
    },
    { title: 'Chart · two kinds of columns', width: 360, cards: [USED_AND_MADE] },
    { title: 'Chart · columns under a band', width: 360, cards: [DAYS_UNDER_BAND] },
    // a week's weather, its columns' values as the card writes them (none under a line), then every one
    // (show_values: all); in a narrow column, where seven days of two columns have no room for them: none, not some
    {
      title: 'Chart · a week’s weather, every value',
      width: 360,
      cards: [WEEK_WEATHER, { ...WEEK_WEATHER, show_values: 'all' }],
    },
    {
      title: 'Chart · a week’s weather in a narrow column',
      width: 211,
      cards: [{ ...WEEK_WEATHER, show_values: 'all' }],
    },
    // the editor (1.27): its layout, then its head, its window and readouts, the chart, its look
    {
      title: 'The editor · a chart, in its sections',
      // the "Edit card" dialog's width; Home Assistant's form, not a card of ours to measure
      width: 560,
      measure: false,
      cards: [{ type: 'custom:pg-editor-card', card: SURGE }],
    },
  ],
};
