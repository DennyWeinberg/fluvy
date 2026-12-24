import { FluvyChartCard } from '../../../../packages/cards/src/chart/chart-card.js';
import type { StateSeed } from '../hass.js';
import { NOW } from '../now.js';
import type { SheetSpec } from '../scenes.js';

if (!customElements.get('fluvy-chart-card'))
  customElements.define('fluvy-chart-card', FluvyChartCard);

/*
 * Day marks on windows that look back (`day_marks` on a rolling span), on the sheets' evening (Thursday 17 September
 * 2026, 21:47): the garage door over the last seven days — how far it stood open as a stepped line, open or closed as
 * a strip under it — out in the morning and back in the evening on weekdays, open a while round noon at the weekend;
 * plain, then with a line at every midnight and the weekend shaded; the same over two days, a day and a month (the
 * hall's temperature), at a phone's width and in half a section, where a month's lines give way to its weekends.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW_ISO = NOW.toISOString();
/** Thursday's midnight: the days below are counted from it (negative: the days before). */
const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()).getTime();
const at = (day: number, hour: number, minute = 0): number =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + day, hour, minute).getTime();

const POSITION = 'sensor.dm_garage_door_position';
const DOOR = 'binary_sensor.dm_garage_door';
const HALL = 'sensor.dm_hall_temperature';

/** A thing's changes of state: from each moment, its state until the next. */
type Changes = ReadonlyArray<readonly [number, string]>;

const stateAt = (changes: Changes, t: number): string => {
  let state = changes[0]?.[1] ?? 'unknown';
  for (const [from, said] of changes) if (from <= t) state = said;
  return state;
};

/** A pseudo-random fraction of an index, the same on every page. */
const noise = (i: number): number => (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1;

/**
 * Thirty-one days of the garage door: on a weekday out at 07:30-ish and in at 17:45-ish, on a Saturday or Sunday open
 * an hour or two round noon, now and then left half open to air it. Each opening takes a minute to run.
 */
const garage = (() => {
  const position: Array<[number, string]> = [[at(-31, 0), '0']];
  const door: Array<[number, string]> = [[at(-31, 0), 'off']];
  const open = (from: number, to: number, height: number) => {
    position.push([from, String(height)], [to, '0']);
    door.push([from, 'on'], [to, 'off']);
  };
  for (let day = -30; day <= 0; day++) {
    const weekday = new Date(at(day, 12)).getDay();
    const wiggle = (n: number) => Math.round(noise(day * 7 + n) * 20);
    if (weekday === 0 || weekday === 6) {
      open(at(day, 11, wiggle(1)), at(day, 12 + (wiggle(2) % 2), wiggle(3)), 100);
      if (noise(day) > 0.5) open(at(day, 16, wiggle(4)), at(day, 16, 30 + wiggle(5)), 40);
    } else {
      open(at(day, 7, 25 + wiggle(1)), at(day, 7, 27 + wiggle(1)), 100);
      open(at(day, 17, 40 + wiggle(2)), at(day, 17, 42 + wiggle(2)), 100);
    }
  }
  const until = (changes: Array<[number, string]>): Changes =>
    changes.filter(([t]) => t <= NOW.getTime()).sort((a, b) => a[0] - b[0]);
  return { position: until(position), door: until(door) };
})();

/** The hall's temperature every half hour for a month: cooler nights, warmer evenings, a cold snap last week. */
const hall: Changes = (() => {
  const out: Array<[number, string]> = [];
  for (let t = at(-31, 0); t <= NOW.getTime(); t += 30 * MINUTE) {
    const hour = (t - TODAY) / HOUR;
    const daily = Math.sin(((hour % 24) - 9) * (Math.PI / 12));
    const snap = Math.abs(hour / 24 + 9) < 2 ? -1.6 : 0;
    out.push([t, (20.4 + 1.1 * daily + snap + noise(t / HOUR) * 0.3).toFixed(1)]);
  }
  return out;
})();

const RECORDED: Readonly<Record<string, Changes>> = {
  [POSITION]: garage.position,
  [DOOR]: garage.door,
  [HALL]: hall,
};

/** A thing's changes as `history/history_during_period` sends them: its state at the window's start, each change in it. */
const rowsOf = (changes: Changes, start: number, end: number) => {
  const to = Math.min(end, NOW.getTime());
  return [
    { s: stateAt(changes, start), lu: start / 1000 },
    ...changes.filter(([t]) => t > start && t <= to).map(([t, s]) => ({ s, lu: t / 1000 })),
  ];
};

const seed = (id: string, name: string, attributes: Record<string, unknown> = {}): StateSeed => [
  id,
  stateAt(RECORDED[id] ?? [], NOW.getTime()),
  { friendly_name: name, ...attributes },
];

/** A Chart card frozen on the sheets' moment. */
const card = (extra: Record<string, unknown>) => ({
  type: 'custom:fluvy-chart-card',
  _now: NOW_ISO,
  ...extra,
});

/** The garage door over a week: how far open as a stepped line, each slot its highest, open or closed as a strip under it. */
const GARAGE = card({
  title: 'Garage door',
  icon: 'garage',
  series: [
    { entity: POSITION, name: 'Position', curve: 'step', stat: 'max' },
    { entity: DOOR, kind: 'states', name: 'Door' },
  ],
  span: '7d',
  show_head: false,
});
const MARKED = { ...GARAGE, day_marks: true };
const HALL_MONTH = card({
  title: 'Hall',
  series: [{ entity: HALL, name: 'Hall' }],
  span: '30d',
  chart: 'soft',
  day_marks: true,
});

export const sheet: SheetSpec = {
  states: [
    seed(POSITION, 'Garage door position', { unit_of_measurement: '%' }),
    seed(DOOR, 'Garage door', { device_class: 'garage_door' }),
    seed(HALL, 'Hall temperature', {
      unit_of_measurement: '°C',
      device_class: 'temperature',
      state_class: 'measurement',
    }),
  ],
  ws: {
    'history/history_during_period': (message) => {
      const ids = (message['entity_ids'] as readonly string[]).filter((id) => id in RECORDED);
      if (!ids.length) return undefined;
      const start = Date.parse(String(message['start_time']));
      const end = Date.parse(String(message['end_time']));
      return Object.fromEntries(ids.map((id) => [id, rowsOf(RECORDED[id] ?? [], start, end)]));
    },
  },
  frames: [
    // the plain week, then the same week with its midnights and its weekend (Saturday 12 and Sunday 13 September)
    { title: 'Day marks · a week back, plain', cards: [GARAGE] },
    { title: 'Day marks · a week back, marked', cards: [MARKED] },
    { title: 'Day marks · a week back, a phone', width: 360, cards: [MARKED] },
    {
      title: 'Day marks · a week back, half a section',
      heights: [152, 172, 211, 266],
      cards: [{ ...MARKED, cols: 6 }],
    },
    // two days: Wednesday's and Thursday's midnights, no weekend inside; a day: its one midnight
    {
      title: 'Day marks · two days and one',
      cards: [
        { ...MARKED, span: '48h', cols: 6 },
        { ...MARKED, span: '24h', cols: 6 },
      ],
    },
    // a month: a line at each midnight on the wide card; at half a section the days stand under 12 apart, its
    // weekends alone stay
    { title: 'Day marks · a month back', cards: [HALL_MONTH] },
    {
      title: 'Day marks · a month back, half a section',
      heights: [152, 172, 211, 266],
      cards: [{ ...HALL_MONTH, cols: 6 }],
    },
  ],
};
