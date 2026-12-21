// @vitest-environment happy-dom
import {
  TOGGLE_DOMAINS,
  type ActionConfig,
  type HomeAssistant,
  type LovelaceCardConfig,
} from '@fluvy/core';
import { render } from 'lit';
import { describe, expect, it } from 'vitest';
import { buttonEntry, buttonsPart, ownKey, partsEntities, quickPart, type Key } from './buttons.js';
import {
  buttonsHeight,
  buttonsListed,
  deviceHeights,
  headPart,
  ordersParts,
  partsHeight,
  partsOf,
  quickHeight,
} from './parts.js';
import { partsEditor } from './parts-editor.js';
import type { RoundsHost } from './rounds.js';

/*
 * A card's parts in an order of the person's own, keys of their own and small rounds across it (#284): the engine the
 * Vehicle, Vacuum, Lock and Alarm cards share — what a config draws and what it adds to the card's height, from the
 * config alone; what a key does by what it is; what the editor offers and hides.
 */

const config = (own: Record<string, unknown>): LovelaceCardConfig => ({ type: 'x', ...own });
const ALL = ['head', 'body', 'rows', 'foot'] as const;
const shows = { head: true, body: true, rows: false, foot: 1 };

describe('the parts a config draws', () => {
  it('draws the card’s own order where it names none, an empty list naming none', () => {
    expect(partsOf(config({}), ALL, shows)).toEqual(['head', 'body', 'foot']);
    expect(partsOf(config({ sections: [] }), ALL, shows)).toEqual(['head', 'body', 'foot']);
    // a card's own order may differ from its list of parts
    expect(partsOf(config({}), ALL, shows, ['body', 'head'])).toEqual(['body', 'head']);
    expect(ordersParts(config({}))).toBe(false);
    expect(ordersParts(config({ sections: [] }))).toBe(false);
  });

  it('draws the parts named in their order, each once, leaving out a word it does not know and a part with nothing', () => {
    const named = config({ sections: ['foot', 'head', 'foot', 'rows', 'constructor', 7] });
    expect(partsOf(named, ALL, shows)).toEqual(['foot', 'head']);
    expect(ordersParts(named)).toBe(true);
  });

  it('adds each part 16 under the one before, nothing for one with nothing to draw, a head left empty taking its gap', () => {
    expect(partsHeight(['head', 'body'], { head: 44, body: 100 })).toBe(20 + 44 + 16 + 100 + 20);
    expect(partsHeight(['head', 'body'], { head: 44, body: null })).toBe(20 + 44 + 20);
    // a head with nothing in it (#259): the first part at the card's 20
    const lock = { type: 'custom:fluvy-lock-card' };
    const empty = { ...lock, show_icon: 'never', name_lines: 0, subtitle: '', show_badge: false };
    expect(headPart(empty)).toBeNull();
    expect(headPart(lock)).toBe(44);
    expect(partsHeight(['head', 'body'], { head: null, body: 100 })).toBe(20 + 100 + 20);
    // a head its card says is never left empty (a light's, with its switch): its 44 whatever it hides
    expect(headPart(empty, false)).toBe(44);
  });

  it('keeps the room a part asks over itself where it follows another, none where it starts the card (#284)', () => {
    const heights = { head: 44, body: 100 };
    // a cover's position keeps 24 over its ruler for its knob, past its end
    expect(partsHeight(['head', 'body'], heights, { body: 24 })).toBe(20 + 44 + 24 + 100 + 20);
    expect(partsHeight(['body', 'head'], heights, { body: 24 })).toBe(20 + 100 + 16 + 44 + 20);
    // …and where it follows a head left with nothing in it, it starts the card
    expect(partsHeight(['head', 'body'], { head: null, body: 100 }, { body: 24 })).toBe(140);
  });

  it('draws rows of one list that follow one another in it, none between them (#284)', () => {
    type Part = 'head' | 'swing' | 'turn';
    const heights: Record<Part, number | null> = { head: 44, swing: 60, turn: 60 };
    const joins: Part[] = ['swing', 'turn'];
    expect(partsHeight<Part>(['head', 'swing', 'turn'], heights, undefined, joins)).toBe(
      20 + 44 + 16 + 120 + 20,
    );
    // apart, each its own list
    expect(partsHeight<Part>(['swing', 'head', 'turn'], heights, undefined, joins)).toBe(
      20 + 60 + 16 + 44 + 16 + 60 + 20,
    );
    // the first with nothing to draw: the second its own list, 16 under what it follows
    expect(
      partsHeight<Part>(['head', 'swing', 'turn'], { ...heights, swing: null }, undefined, joins),
    ).toBe(20 + 44 + 16 + 60 + 20);
  });

  it('counts the keys and the quick actions a config lists, from the config alone', () => {
    const keys = config({
      buttons: [
        'button.bin',
        'not an id',
        { entity: 'switch.quiet' },
        { name: 'Hallway', tap_action: { action: 'navigate', navigation_path: '/h' } },
        { name: 'Nothing' },
        null,
      ],
    });
    expect(buttonsListed(keys)).toHaveLength(3);
    // five a row at a 360 column: a round and its name, 12 between rows
    expect(buttonsHeight(keys)).toBe(64);
    expect(buttonsHeight(config({ buttons: Array(6).fill('button.bin') }))).toBe(64 + 12 + 64);
    expect(buttonsHeight(config({}))).toBe(0);
    expect(quickHeight(config({ quick_actions: ['sensor.a'] }))).toBe(44);
    expect(quickHeight(config({ quick_actions: ['sensor.a'], show_quick_states: true }))).toBe(64);
    expect(
      quickHeight(
        config({
          quick_actions: ['sensor.a'],
          show_quick_states: true,
          quick_state_position: 'beside',
        }),
      ),
    ).toBe(44);
    expect(quickHeight(config({ quick_actions: [] }))).toBe(0);
    expect(deviceHeights(config({ rows: ['sensor.a', 'sensor.b'] })).rows).toBe(120);
    expect(deviceHeights(config({ rows: ['sensor.a'], show_rows: false })).rows).toBe(0);
  });

  it('follows the entities its keys and its quick actions name', () => {
    expect(
      partsEntities(
        config({
          buttons: ['button.bin', { entity: 'script.kitchen' }, { tap_action: { action: 'none' } }],
          quick_actions: ['sensor.filter', { entity: 'binary_sensor.bin' }, 'lights'],
        }),
      ),
    ).toEqual(['button.bin', 'script.kitchen', 'sensor.filter', 'binary_sensor.bin']);
  });
});

/** A house of a button, a switch on, a script, a sensor and a lock; the calls and the actions run through the host. */
function host(toggles?: ReadonlySet<string>) {
  const ran: Array<[ActionConfig, string | undefined]> = [];
  const calls: Array<[string, string, Record<string, unknown>]> = [];
  const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
    entity_id: id,
    state: value,
    attributes: { friendly_name: id.split('.')[1], ...attributes },
    last_changed: '',
    last_updated: '',
  });
  const hass = {
    language: 'en',
    states: Object.fromEntries(
      [
        state('button.bin', 'unknown'),
        state('switch.quiet', 'on'),
        state('script.kitchen', 'off'),
        state('sensor.filter', '64', { unit_of_measurement: '%' }),
        state('lock.door', 'locked'),
      ].map((s) => [s.entity_id, s]),
    ),
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
  } as unknown as HomeAssistant;
  const rounds: RoundsHost & { width: number } = {
    hass,
    toggles,
    state: (view) => view.state,
    expect: () => undefined,
    call: (domain, service, data) => calls.push([domain, service, data]),
    run: (action, entity) => ran.push([action, entity]),
    tapper: (_of, _at, tap) => tap,
    accent: (colour) => (typeof colour === 'string' ? colour : undefined),
    ruler: { width: (_cls: string, text: string) => text.length * 7, pill: () => 64 },
    root: undefined,
    width: 320,
  };
  return { rounds, ran, calls };
}

describe('a key of the person’s own', () => {
  it('matches the card device by default and follows an external condition even while hidden', () => {
    const { rounds } = host();
    const box = document.createElement('div');
    const config = {
      type: 'x',
      entity: 'switch.quiet',
      buttons: [
        { entity: 'script.kitchen', show_when: { state: 'on' } },
        { entity: 'button.bin', show_when: { entity: 'sensor.filter', above: 70 } },
      ],
    };
    expect(partsEntities(config)).toContain('sensor.filter');
    render(buttonsPart(rounds, config), box);
    expect(box.textContent?.trim()).toBe('kitchen');
    render(buttonsPart(rounds, { ...config, entity: 'script.kitchen' }), box);
    expect(box.querySelector('.vh-control')).toBeNull();
  });

  it('presses a button, runs a script and switches a switch, each by what it is, among a card’s keys', () => {
    const { rounds, ran, calls } = host();
    const box = document.createElement('div');
    render(
      buttonsPart(rounds, {
        type: 'x',
        buttons: ['button.bin', 'script.kitchen', { entity: 'switch.quiet', name: 'Quiet' }],
      }),
      box,
    );
    const keys = [
      ...box.querySelectorAll<HTMLButtonElement & { fvTap?: () => void }>('.vh-control'),
    ];
    expect(keys.map((key) => key.querySelector('.vh-control__word')?.textContent)).toEqual([
      'bin',
      'kitchen',
      'Quiet',
    ]);
    // three a row, the switch lit while on
    expect(
      box.querySelector<HTMLElement>('.vh-controls')!.style.getPropertyValue('--vh-cols'),
    ).toBe('3');
    expect(keys[2]!.querySelector('.fv-ico')!.className).not.toContain('fv-ico--neutral');
    for (const key of keys) key.fvTap?.();
    expect(ran.map(([action, entity]) => `${action.action} ${entity}`)).toEqual([
      'toggle button.bin',
      'toggle script.kitchen',
    ]);
    expect(calls).toEqual([['switch', 'turn_off', { entity_id: ['switch.quiet'] }]]);
  });

  it('asks first where it says so, and an action of its own runs as it says, never lit', () => {
    const { rounds, ran } = host(TOGGLE_DOMAINS);
    const asked = ownKey(rounds, { entity: 'script.kitchen', confirm: true });
    asked.onTap?.();
    // a script's own run (the rounds' toggle) asks Home Assistant's own question first
    expect(ran.at(-1)?.[0]).toMatchObject({ action: 'toggle', confirmation: true });
    const action: Key = ownKey(rounds, {
      name: 'Hallway',
      icon: 'fluvy:door',
      color: 'teal',
      tap_action: { action: 'navigate', navigation_path: '/home/hallway' },
    });
    expect(action).toMatchObject({
      word: 'Hallway',
      tone: 'neutral',
      tinted: true,
      accent: 'teal',
    });
    expect(action.onHold).toBeUndefined();
    action.onTap?.();
    expect(ran.at(-1)).toEqual([
      { action: 'navigate', navigation_path: '/home/hallway' },
      undefined,
    ]);
    expect(buttonEntry('button.bin')).toEqual({ entity: 'button.bin' });
  });
});

describe('the quick actions across a card', () => {
  it('switch only what is safe to switch, a hold opening the details', () => {
    const { rounds, ran, calls } = host();
    const box = document.createElement('div');
    render(
      quickPart(rounds, {
        type: 'x',
        quick_actions: ['switch.quiet', 'script.kitchen', 'lock.door'],
      }),
      box,
    );
    const drawn = [
      ...box.querySelectorAll<HTMLElement & { fvTap?: () => void; fvHold?: () => void }>(
        '.lt-bulb',
      ),
    ];
    expect(drawn).toHaveLength(3);
    expect(box.querySelector('.vh-quick')!.classList.contains('is-under')).toBe(false);
    for (const round of drawn) round.fvTap?.();
    // the switch goes off; the script opens its details, never run by a slip; the lock asks before it unlocks
    expect(calls).toEqual([['switch', 'turn_off', { entity_id: ['switch.quiet'] }]]);
    expect(ran.map(([action]) => action.action)).toEqual(['more-info', 'toggle']);
    drawn[0]!.fvHold?.();
    expect(ran.at(-1)).toEqual([{ action: 'more-info' }, 'switch.quiet']);
  });
});

describe('the parts in the editor', () => {
  const editor = partsEditor(ALL, (own) => partsOf(own, ALL, shows), {
    head: 'editor.section_head',
    body: 'editor.controls',
    rows: 'option.rows',
    foot: 'editor.buttons',
  });

  it('offers the parts the card can draw, and shows its own order until one is chosen', () => {
    expect(editor.choices({}).map((choice) => choice.value)).toEqual(['head', 'body', 'foot']);
    expect(editor.standing({ sections: ['foot'] })).toEqual(['head', 'body', 'foot']);
    expect(editor.ordered({})).toBe(false);
    // the list as the editor shows it where the config names none is no order of the person's own
    expect(editor.ordered({ sections: ['head', 'body', 'foot'] })).toBe(false);
    expect(editor.ordered({ sections: ['foot', 'head'] })).toBe(true);
  });

  it('steps a part’s switch aside once the card orders its parts, but while it is off', () => {
    const when = editor.partSwitch('show_rows').when!;
    expect(when({}, undefined)).toBe(true);
    expect(when({ sections: ['foot', 'head'] }, undefined)).toBe(false);
    expect(when({ sections: ['foot', 'head'], show_rows: false }, undefined)).toBe(true);
    // one the list asks for by naming it goes with the list
    expect(
      editor.partSwitch('show_rows', true).when!(
        { sections: ['foot'], show_rows: false },
        undefined,
      ),
    ).toBe(false);
  });
});
