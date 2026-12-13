// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { cardForm, drawEditor, shownFields, shownNames } from '../shared/fixtures/editor.js';
import { FluvyOpeningsCard } from './openings-card.js';
import * as openingsEditor from './openings-editor.js';

// the index defines the cards' tags before a page needs them
await cardsDefined();

/*
 * The real last change (#67): a row's `since` — a timestamp sensor, or `attribute:<name>` of its own — and the card's
 * `since_pattern` say where a row's time is read from; what does not read falls back to Home Assistant's own.
 */

const NOW = new Date('2026-10-26T12:00:00Z');
const at = (hoursAgo: number): string =>
  new Date(NOW.getTime() - hoursAgo * 3600_000).toISOString();
/** An entity as Home Assistant has it a minute after a restart: its own last change is a minute old. */
const state = (entity_id: string, value: string, attributes: Record<string, unknown> = {}) =>
  ({
    entity_id,
    state: value,
    attributes: { friendly_name: entity_id.split('.')[1]!.replace(/_/g, ' '), ...attributes },
    last_changed: at(1 / 60),
    last_updated: at(1 / 60),
  }) as HassEntity;

const STATES = [
  state('binary_sensor.front_door', 'off', { device_class: 'door' }),
  state('binary_sensor.garage_door', 'off', {
    device_class: 'garage_door',
    real_last_changed: Date.parse(at(6)) / 1000,
  }),
  state('binary_sensor.kitchen_window', 'on', { device_class: 'window' }),
  state('binary_sensor.shed', 'off', { device_class: 'door' }),
  state('sensor.front_door_real_last_changed', at(4), { device_class: 'timestamp' }),
  state('sensor.kitchen_window_real_last_changed', at(30), { device_class: 'timestamp' }),
  state('sensor.shed_real_last_changed', 'unknown', { device_class: 'timestamp' }),
  state('sensor.when', at(26), { device_class: 'timestamp' }),
  state('sensor.power', '12', { device_class: 'power', unit_of_measurement: 'W' }),
  // #105's covers: curtains open, one a third open by its position, one shut; a garage door shut
  state('cover.bank', 'open', { device_class: 'curtain', current_position: 100 }),
  state('cover.schuifpui', 'opening', { device_class: 'curtain' }),
  state('cover.kantoor', 'closed', { device_class: 'blind', current_position: 30 }),
  state('cover.slaapkamer', 'closed', { device_class: 'curtain', current_position: 0 }),
  state('cover.screen', 'closed', {}),
  state('cover.garage', 'closed', { device_class: 'garage', current_position: 0 }),
  // #102: a Shelly BLU Door/Window's tilt on ZHA, of no class
  state('binary_sensor.window_tilt', 'on'),
  // #223: a hall's motion, a landing's occupancy and a washer's vibration
  state('binary_sensor.hall_motion', 'on', { device_class: 'motion' }),
  state('binary_sensor.landing_occupancy', 'on', { device_class: 'occupancy' }),
  state('binary_sensor.washer_vibration', 'off', { device_class: 'vibration' }),
];

const hass = {
  language: 'en',
  locale: { language: 'en', number_format: 'language', time_format: '24' },
  config: { time_zone: 'UTC' },
  states: Object.fromEntries(STATES.map((s) => [s.entity_id, s])),
  entities: {},
  devices: {},
  areas: {},
  localize: (key: string) => key,
  formatEntityState: (s: { state: string }) => s.state,
} as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
  headFit: { ruler: unknown };
  watched(): readonly string[];
};

/** The card drawn at 360 on a stub ruler (8 px a glyph): the layout happy-dom has none of. */
async function draw(config: Record<string, unknown>, width = 360): Promise<CardElement> {
  const card = document.createElement('fluvy-openings-card') as CardElement;
  Object.assign(card.headFit, {
    ruler: {
      // a mini tile's state is a size smaller
      width: (cls: string, text: string) => text.length * (cls.includes('--mini') ? 6 : 8),
      pill: (_cls: string, text: string, sides: number) => text.length * 8 + sides,
      clear() {},
    },
  });
  card.setConfig({ type: 'custom:fluvy-openings-card', _now: NOW.toISOString(), ...config });
  card.hass = hass;
  card.width = width;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

/** Each row's line under its name. */
const lines = (card: CardElement): string[] =>
  [...card.shadowRoot!.querySelectorAll('.am-rows .fv-row')].map(
    (row) => row.querySelector('.fv-row__sub')?.textContent?.trim() ?? '',
  );

afterEach(() => {
  document.body.replaceChildren();
});

describe('the openings card’s real last change (#67)', () => {
  it('reads a row’s time from its since — a timestamp sensor — where Home Assistant’s own is a restart’s', async () => {
    const card = await draw({
      rows: [
        { entity: 'binary_sensor.front_door', since: 'sensor.front_door_real_last_changed' },
        'binary_sensor.kitchen_window',
      ],
    });
    const [door, window] = lines(card);
    expect(door).toMatch(/4 h/);
    expect(window).toMatch(/1 min/);
  });

  it('reads an attribute of the row’s own entity (attribute:name), an epoch in seconds', async () => {
    const card = await draw({
      rows: [{ entity: 'binary_sensor.garage_door', since: 'attribute:real_last_changed' }],
    });
    expect(lines(card)[0]).toMatch(/6 h/);
  });

  it('falls back to Home Assistant’s own where the since does not read', async () => {
    const card = await draw({
      rows: [
        { entity: 'binary_sensor.shed', since: 'sensor.shed_real_last_changed' },
        { entity: 'binary_sensor.front_door', since: 'sensor.missing' },
        { entity: 'binary_sensor.front_door', since: 'attribute:missing' },
      ],
    });
    for (const line of lines(card)) expect(line).toMatch(/1 min/);
  });

  it('derives a since for every row from the card’s pattern; a row’s own wins; none by default', async () => {
    const patterned = await draw({
      since_pattern: 'sensor.{id}_real_last_changed',
      rows: [
        'binary_sensor.front_door',
        { entity: 'binary_sensor.kitchen_window', since: 'sensor.when' },
        'binary_sensor.shed',
      ],
    });
    const [door, window, shed] = lines(patterned);
    expect(door).toMatch(/4 h/);
    expect(window).toMatch(/1 d/); // open for 26 hours: a duration
    expect(shed).toMatch(/1 min/); // its helper says unknown
    const plain = await draw({ rows: ['binary_sensor.front_door'] });
    expect(lines(plain)[0]).toMatch(/1 min/);
  });

  it('watches the sensors the rows read — their own, the pattern’s — never an attribute', async () => {
    const card = await draw({
      since_pattern: 'sensor.{id}_real_last_changed',
      rows: [
        'binary_sensor.front_door',
        { entity: 'binary_sensor.kitchen_window', since: 'sensor.when' },
        { entity: 'binary_sensor.garage_door', since: 'attribute:real_last_changed' },
      ],
    });
    expect(card.watched()).toEqual([
      'binary_sensor.front_door',
      'binary_sensor.kitchen_window',
      'binary_sensor.garage_door',
      'sensor.front_door_real_last_changed',
      'sensor.when',
    ]);
  });

  describe('its editor', () => {
    it('offers a row’s class in Home Assistant’s words, any other typed, and its own state words', () => {
      const list = openingsEditor.lists[0]!;
      expect(list.keys).toEqual(expect.arrayContaining(['device_class', 'states']));
      const named = {
        ...hass,
        localize: (key: string) => (key.endsWith('.window.name') ? 'Window' : ''),
      };
      const choices = list.choices!(
        { entity: 'binary_sensor.window_tilt' } as never,
        named as never,
      );
      const classes = choices['device_class'] ?? [];
      expect(classes.find((option) => option.value === 'window')?.label).toBe('Window');
      expect(classes.find((option) => option.value === 'garage_door')?.label).toBe('garage door');
      // the row's since keeps the house's timestamp sensors beside it
      expect(choices['since']?.length).toBe(4);
    });

    it('offers a row’s since among the house’s timestamp sensors, any other typed', () => {
      const list = openingsEditor.lists[0]!;
      const since = list.schema.find((item) => item.name === 'since');
      expect(list.keys).toContain('since');
      expect(since?.selector?.['select']).toMatchObject({ custom_value: true, options: [] });
      expect(since?.helper).toBe('editor.since_help');
      const choices = openingsEditor.choices({ type: 'custom:fluvy-openings-card' }, hass);
      expect(choices['since']?.map((option) => option.value)).toEqual([
        'sensor.front_door_real_last_changed',
        'sensor.kitchen_window_real_last_changed',
        'sensor.shed_real_last_changed',
        'sensor.when',
      ]);
      expect(choices['since']?.[0]?.label).toBe('front door real last changed');
    });

    it('offers the pattern while the rows say their times: not compact, not with the times off', async () => {
      const shown = async (config: Record<string, unknown>): Promise<string[]> => {
        const editor = await FluvyOpeningsCard.getConfigElement();
        return shownNames(
          cardForm(
            await drawEditor(editor, {
              type: 'custom:fluvy-openings-card',
              ...config,
            } as LovelaceCardConfig),
          ).schema,
        );
      };
      expect(await shown({})).toContain('since_pattern');
      expect(await shown({ variant: 'tiles' })).toContain('since_pattern');
      expect(await shown({ variant: 'compact' })).not.toContain('since_pattern');
      expect(await shown({ show_time: false })).not.toContain('since_pattern');
    });
  });
});

describe('the openings card’s fold', () => {
  it('folds after as many rows as it is asked for, past twenty too, as an automatic dashboard in full asks', async () => {
    const rows = Array.from({ length: 22 }, () => 'binary_sensor.front_door');
    const whole = await draw({ rows, max_rows: 22 });
    expect(whole.shadowRoot!.querySelectorAll('.am-rows .fv-row')).toHaveLength(22);
    // the "All sensors" row after the rows asked for
    const folded = await draw({ rows, max_rows: 20 });
    expect(folded.shadowRoot!.querySelectorAll('.am-rows .fv-row')).toHaveLength(21);
    // and its editor takes as many: a box from one, with no top
    const field = shownFields(openingsEditor.getConfigForm().schema).find(
      (item) => item.name === 'max_rows',
    );
    expect(field?.selector).toEqual({ number: { min: 1, step: 1, mode: 'box' } });
  });
});

describe('the openings card’s covers (#105)', () => {
  /** The head's badge, and each row's circle tone and value. */
  const read = (card: CardElement) => ({
    badge: card.shadowRoot!.querySelector('.fv-card__head .fv-badge')?.textContent?.trim(),
    rows: [...card.shadowRoot!.querySelectorAll('.am-rows .fv-row')].map((row) => [
      row.querySelector('.fv-ico')?.className.match(/fv-ico--(\w+)/)?.[1],
      row.querySelector('.fv-row__value')?.textContent?.trim(),
    ]),
  });

  it('counts an open cover of any class in the head and lights it, as a window: open, opening, partly open', async () => {
    const card = await draw({
      rows: ['cover.bank', 'cover.schuifpui', 'cover.kantoor', 'cover.slaapkamer', 'cover.screen'],
      max_rows: 5,
    });
    expect(read(card)).toEqual({
      badge: '3 open',
      rows: [
        ['warning', 'Open'],
        ['warning', 'Open'],
        ['warning', 'Open'],
        ['neutral', 'Closed'],
        ['neutral', 'Closed'],
      ],
    });
  });

  it('reads a garage door as it did, and says all clear while every cover is shut', async () => {
    const card = await draw({ rows: ['cover.garage', 'cover.slaapkamer'] });
    expect(read(card)).toEqual({
      badge: 'All clear',
      rows: [
        ['neutral', 'Closed'],
        ['neutral', 'Closed'],
      ],
    });
  });
});

/*
 * #102: a row read as a class of its own (`device_class`) takes its words, its icon and its alert; its own words for a
 * state (`states`) come before them. A tilt sensor of no class reads "On" and never counts.
 */
describe('a row’s own class and state words (#102)', () => {
  const values = (card: CardElement): string[] =>
    [...card.shadowRoot!.querySelectorAll('.am-rows .fv-row')].map(
      (row) => row.querySelector('.fv-row__value')?.textContent?.trim() ?? '',
    );
  const badge = (card: CardElement): string =>
    card.shadowRoot!.querySelector('.fv-card__head .fv-badge')?.textContent?.trim() ?? '';

  it('says a sensor of no class in Home Assistant’s word, and never counts it', async () => {
    const card = await draw({ rows: ['binary_sensor.window_tilt'] });
    expect(values(card)).toEqual(['On']);
    expect(badge(card)).toBe('All clear');
  });

  it('says a state in the row’s own words, still not counted without a class', async () => {
    const card = await draw({
      rows: [{ entity: 'binary_sensor.window_tilt', states: { on: 'Tilted', off: 'Closed' } }],
    });
    expect(values(card)).toEqual(['Tilted']);
    expect(badge(card)).toBe('All clear');
  });

  it('reads its words for on and off from a YAML-mode dashboard, where they reach it as true and false', async () => {
    // Home Assistant's loader reads an unquoted `on:` and `off:` as booleans: JSON hands their keys on as words
    const card = await draw({
      rows: [
        { entity: 'binary_sensor.window_tilt', states: { true: 'Tilted', false: 'Closed' } },
        { entity: 'binary_sensor.front_door', states: { true: 'Ajar', false: 'Shut' } },
        { entity: 'binary_sensor.shed', states: { on: 'Ajar', false: 'Shut', off: 'Bolted' } },
      ],
    });
    expect(values(card)).toEqual(['Tilted', 'Shut', 'Bolted']);
  });

  it('reads a row as the class it borrows: a window, open and counted; its own words before the class’s', async () => {
    const window = await draw({
      rows: [{ entity: 'binary_sensor.window_tilt', device_class: 'window' }],
    });
    expect(values(window)).toEqual(['Open']);
    expect(badge(window)).toBe('1 open');
    expect(window.shadowRoot!.querySelector('.am-rows .fv-ico--warning')).not.toBeNull();
    const tilted = await draw({
      rows: [
        { entity: 'binary_sensor.window_tilt', device_class: 'window', states: { on: 'Tilted' } },
      ],
    });
    expect(values(tilted)).toEqual(['Tilted']);
    expect(badge(tilted)).toBe('1 open');
  });

  it('reads a sensor of the wrong class as the row’s: a door read as motion is detected, an alert no more', async () => {
    const card = await draw({
      rows: [{ entity: 'binary_sensor.kitchen_window', device_class: 'motion' }],
    });
    expect(values(card)).toEqual(['Detected']);
    expect(badge(card)).toBe('All clear');
  });

  it('says its own words on a tile too', async () => {
    const card = await draw({
      variant: 'tiles',
      rows: [{ entity: 'binary_sensor.window_tilt', states: { on: 'Tilted' } }],
    });
    expect(card.shadowRoot!.querySelector('.fv-tile__state')?.textContent).toMatch(/^Tilted/);
  });
});

/*
 * #223: what is detected (motion, occupancy, presence, a vibration) is an event, until the card counts its class
 * (`alert_classes`) or a row says it is an alert (`alert`): it then takes the warning tone, the badge's count — "2
 * detected" where every alert is of them, "2 alerts" mixed — and its running time, as an open door does.
 */
describe('the openings card’s alerts for motion and the like (#223)', () => {
  const read = (card: CardElement) => ({
    badge: card.shadowRoot!.querySelector('.fv-card__head .fv-badge')?.textContent?.trim(),
    rows: [...card.shadowRoot!.querySelectorAll('.am-rows .fv-row')].map((row) => [
      row.querySelector('.fv-ico')?.className.match(/fv-ico--(\w+)/)?.[1],
      row.querySelector('.fv-row__value')?.textContent?.trim(),
    ]),
  });
  const ROWS = [
    'binary_sensor.hall_motion',
    'binary_sensor.landing_occupancy',
    'binary_sensor.front_door',
  ];

  it('counts no motion by default: an event, as before', async () => {
    expect(read(await draw({ rows: ROWS }))).toEqual({
      badge: 'All clear',
      rows: [
        ['neutral', 'Detected'],
        ['neutral', 'Detected'],
        ['neutral', 'Closed'],
      ],
    });
  });

  it('counts the classes the card names, "N detected" where every alert is one of them', async () => {
    const card = await draw({ rows: ROWS, alert_classes: ['motion', 'occupancy'] });
    expect(read(card)).toEqual({
      badge: '2 detected',
      rows: [
        ['warning', 'Detected'],
        ['warning', 'Detected'],
        ['neutral', 'Closed'],
      ],
    });
    expect(card.shadowRoot!.querySelector('.fv-card__head .fv-ico--warning')).not.toBeNull();
    // its time is how long it has been on, as an open door's
    expect(lines(card)[0]).toBe('1 min');
    // one class named: the other stays an event
    expect(read(await draw({ rows: ROWS, alert_classes: ['occupancy'] })).badge).toBe('1 detected');
  });

  it('says "N alerts" where what is detected and an opening alert together', async () => {
    const card = await draw({
      rows: ['binary_sensor.hall_motion', 'binary_sensor.kitchen_window'],
      alert_classes: ['motion'],
    });
    expect(read(card).badge).toBe('2 alerts');
  });

  it('takes a row’s own say first: an alert whatever its class, or never one', async () => {
    const card = await draw({
      rows: [
        { entity: 'binary_sensor.window_tilt', alert: true },
        { entity: 'binary_sensor.kitchen_window', alert: false },
        { entity: 'binary_sensor.hall_motion', alert: false },
        'binary_sensor.landing_occupancy',
      ],
      alert_classes: ['motion', 'occupancy'],
    });
    expect(read(card)).toEqual({
      badge: '2 alerts',
      rows: [
        ['warning', 'On'],
        ['neutral', 'Open'],
        ['neutral', 'Detected'],
        ['warning', 'Detected'],
      ],
    });
    // a row that is off is no alert, whatever it says
    const off = await draw({ rows: [{ entity: 'binary_sensor.washer_vibration', alert: true }] });
    expect(read(off).badge).toBe('All clear');
  });

  it('says what the fold hides in its kind’s words, and fills a tile', async () => {
    const folded = await draw({
      rows: [
        'binary_sensor.front_door',
        'binary_sensor.shed',
        'binary_sensor.washer_vibration',
        'binary_sensor.hall_motion',
      ],
      alert_classes: ['motion'],
      max_rows: 2,
    });
    expect(lines(folded).at(-1)).toBe('2 more · 1 detected');
    const tiles = await draw({
      variant: 'tiles',
      rows: ['binary_sensor.hall_motion', 'binary_sensor.front_door'],
      alert_classes: ['motion'],
    });
    const lit = [...tiles.shadowRoot!.querySelectorAll('.fv-tile')].map((tile) =>
      tile.classList.contains('is-on'),
    );
    expect(lit).toEqual([true, false]);
  });

  describe('its editor', () => {
    const form = shownFields(openingsEditor.getConfigForm().schema);
    const classes = form.find((item) => item.name === 'alert_classes')!;

    it('offers the classes while a row is read as one that is no alert by itself', () => {
      const when = (rows: unknown[]) => classes.when!({ rows }, hass);
      expect(classes.selector?.['select']).toMatchObject({ multiple: true });
      expect(when(['binary_sensor.front_door', 'cover.bank'])).toBe(false);
      expect(when(['binary_sensor.front_door', 'binary_sensor.hall_motion'])).toBe(true);
      // a row's own class counts, and a class of none is none to count
      expect(when([{ entity: 'binary_sensor.front_door', device_class: 'presence' }])).toBe(true);
      expect(when(['binary_sensor.window_tilt'])).toBe(false);
      expect(when([{ entity: 'binary_sensor.hall_motion', device_class: 'window' }])).toBe(false);
      // the classes outside the alerts, in Home Assistant's words
      const named = {
        ...hass,
        localize: (key: string) => (key.endsWith('.motion.name') ? 'Motion' : ''),
      } as HomeAssistant;
      const offered = openingsEditor.choices({ type: 'custom:fluvy-openings-card' }, named)[
        'alert_classes'
      ];
      expect(offered?.[0]).toEqual({ value: 'motion', label: 'Motion' });
      expect(offered?.find((option) => option.value === 'battery_charging')?.label).toBe(
        'battery charging',
      );
      expect(offered?.map((option) => option.value)).not.toContain('window');
    });

    it('offers a row’s alert: empty until chosen, always or never', () => {
      const list = openingsEditor.lists[0]!;
      const alert = list.schema.find((item) => item.name === 'alert');
      expect(list.keys).toContain('alert');
      expect(alert?.helper).toBe('editor.alert_helper');
      expect(
        (alert?.selector?.['select'] as { options: { value: string }[] }).options.map(
          (option) => option.value,
        ),
      ).toEqual(['true', 'false']);
    });
  });
});

/*
 * Half a section: a state that would leave its name under 40 goes under it, as every list's does (`fitValue`), and a
 * tile's that no tile one a row would hold at 13 takes the mini tile's 12 — never cut.
 */
describe('the openings card at half a section', () => {
  const stacked = (card: CardElement): boolean[] =>
    [...card.shadowRoot!.querySelectorAll('.am-rows .fv-row')].map((row) =>
      row.classList.contains('fv-row--stack'),
    );

  it('puts a state under its name where beside it the name would be cut to nothing, its time kept', async () => {
    const rows = [
      { entity: 'binary_sensor.hall_motion', name: 'Hall motion' },
      'binary_sensor.shed',
    ];
    expect(stacked(await draw({ rows }))).toEqual([false, false]);
    // a short name keeps its state beside it
    const narrow = await draw({ rows, alert_classes: ['motion'] }, 152);
    expect(stacked(narrow)).toEqual([true, false]);
    expect(lines(narrow)[0]).toBe('1 min');
    // a compact row's too
    expect(stacked(await draw({ rows, variant: 'compact' }, 152))).toEqual([true, false]);
  });

  it('gives a tile’s state the smaller size where one a row would not hold it', async () => {
    const tiles = (states?: Record<string, string>) =>
      draw(
        {
          variant: 'tiles',
          rows: [{ entity: 'binary_sensor.hall_motion', ...(states ? { states } : {}) }],
        },
        152,
      );
    const grid = async (states?: Record<string, string>) =>
      (await tiles(states)).shadowRoot!.querySelector('.op-tiles')!.classList;
    expect((await grid()).contains('op-tiles--small')).toBe(false);
    expect((await grid({ on: 'Bewegung erkannt' })).contains('op-tiles--small')).toBe(true);
  });

  it('declares its rows whatever its column: the lines a state under its words adds are the live card’s', () => {
    const config = { type: 'custom:fluvy-openings-card', rows: ['binary_sensor.hall_motion'] };
    expect(FluvyOpeningsCard.layoutHeight(config)).toBe(100 + 60);
  });
});
