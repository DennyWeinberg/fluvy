// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig, LovelaceConfigForm } from '@fluvy/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import * as roomEditor from '../room/room-editor.js';
import { shownNames } from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import { entryOf, itemOf, type EditorDefaults } from '../shared/rows-editor.js';
import * as templateEditor from '../template/template-editor.js';
import * as tilesEditor from '../tiles/tiles-editor.js';
import * as tileEditor from './tile-editor.js';

// every card is defined before the tests run, its family fetched (a player's words among them)
beforeAll(() => cardsDefined());

/*
 * A compact tile's line of its own (1.27, Discussion #262): its own slider (`slider`) and rounds at its end
 * (`quick_actions`), each asked of the tile and nothing without it; the rounds as many as the tile's width holds, a
 * kind's own controls by one word, giving way as a set; and the editors that offer them where they act.
 */

const STAMP = '2026-11-28T08:00:00+00:00';
const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
});
/** A cover that opens, closes, stops and takes a position; one that only opens and closes. */
const TRAVELS = 15;
const OPENS = 3;
/** A player that pauses, takes a volume, skips, turns on and off and plays; a robot that starts, pauses and docks. */
const PLAYER = 1 | 4 | 32 | 128 | 256 | 16384;
const ROBOT = 4 | 16 | 8192;

const STATES = {
  'light.lamp': state('light.lamp', 'on', {
    friendly_name: 'Floor lamp',
    brightness: 89,
    supported_color_modes: ['brightness'],
    color_mode: 'brightness',
  }),
  'light.bulb': state('light.bulb', 'on', {
    friendly_name: 'Bulb',
    supported_color_modes: ['onoff'],
  }),
  'switch.plug': state('switch.plug', 'on', { friendly_name: 'Plug' }),
  'cover.blind': state('cover.blind', 'open', {
    friendly_name: 'Blind',
    supported_features: TRAVELS,
    current_position: 60,
  }),
  'cover.curtain': state('cover.curtain', 'open', {
    friendly_name: 'Curtain',
    supported_features: OPENS,
  }),
  'valve.garden': state('valve.garden', 'open', {
    friendly_name: 'Garden water',
    supported_features: 11,
  }),
  'media_player.speaker': state('media_player.speaker', 'playing', {
    friendly_name: 'Speaker',
    supported_features: PLAYER,
    volume_level: 0.3,
  }),
  'media_player.tv': state('media_player.tv', 'off', {
    friendly_name: 'Television',
    supported_features: PLAYER,
  }),
  'vacuum.robot': state('vacuum.robot', 'docked', {
    friendly_name: 'Robot',
    supported_features: ROBOT,
  }),
  'scene.reading': state('scene.reading', STAMP, { friendly_name: 'Reading' }),
  'select.strip': state('select.strip', 'Sunset', {
    friendly_name: 'Strip scene',
    options: ['Sunset', 'Aurora'],
  }),
};

interface Call {
  readonly domain: string;
  readonly service: string;
  readonly data: Record<string, unknown> | undefined;
}

const house = (states: Record<string, unknown> = STATES, calls: Call[] = []): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' } },
    states,
    entities: {},
    devices: {},
    areas: {},
    user: { id: 'u', is_admin: true },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => path,
    callService: (domain: string, service: string, data?: Record<string, unknown>) => {
      calls.push({ domain, service, data });
      return Promise.resolve();
    },
  }) as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

async function draw(config: LovelaceCardConfig, width = 360, hass = house()): Promise<CardElement> {
  const card = document.createElement(String(config.type).replace('custom:', '')) as CardElement;
  card.setConfig(config);
  card.hass = hass;
  (card as unknown as { width: number }).width = width;
  document.body.append(card);
  await card.updateComplete;
  // the line's chunk lands on the first tile that asks for it, and the card draws again
  await import('./line.js');
  await new Promise((resolve) => setTimeout(resolve));
  await card.updateComplete;
  return card;
}
const compact = (entity: string, more: Record<string, unknown> = {}): LovelaceCardConfig => ({
  type: 'custom:fluvy-tile-card',
  entity,
  size: 'compact',
  ...more,
});
const article = (card: CardElement): HTMLElement =>
  card.shadowRoot!.querySelector<HTMLElement>('article.fv-tile')!;
/** What a reader hears for each of a tile's rounds, and whether it takes a tap. */
const rounds = (card: CardElement): string[] =>
  [...article(card).querySelectorAll('.lt-bulbs .lt-bulb')].map(
    (round) =>
      `${round.getAttribute('aria-label')}${round.getAttribute('aria-disabled') === 'true' ? ' (none)' : ''}`,
  );
const band = (card: CardElement) => article(card).querySelector('fluvy-ruler[look="fill"]');

afterEach(() => document.body.replaceChildren());

describe('nothing changes without the keys', () => {
  it('a compact tile draws as it did: no band, no rounds, the same tile as one that says no', async () => {
    const plain = article(await draw(compact('light.lamp'))).outerHTML;
    document.body.replaceChildren();
    const said = article(await draw(compact('light.lamp', { slider: false }))).outerHTML;
    expect(said).toBe(plain);
    expect(plain).not.toContain('fluvy-ruler');
    expect(plain).not.toContain('lt-bulbs');
  });

  it('the house’s fill alone never makes a compact tile a slider', async () => {
    const card = await draw(compact('light.lamp', { slider_style: 'fill' }));
    expect(band(card)).toBeNull();
  });

  it('a large tile and a mini one are no line of their own: their slider is the style’s', async () => {
    for (const size of ['large', 'mini']) {
      const card = await draw(
        compact('light.lamp', { size, slider: true, quick_actions: 'controls' }),
      );
      expect(article(card).querySelector('.fv-tile--fill > fluvy-ruler, .lt-bulbs')).toBeNull();
      document.body.replaceChildren();
    }
  });
});

describe('the tile its own slider (`slider`)', () => {
  it('covers the tile with the fill’s band, its tap and its hold the tile’s', async () => {
    const card = await draw(compact('light.lamp', { slider: true }));
    const ruler = band(card) as HTMLElement & { length: number; band: number; value: number };
    expect(ruler).not.toBeNull();
    expect([ruler.length, ruler.band, ruler.value]).toEqual([360, 76, 35]);
    expect(article(card).classList.contains('fv-tile--fill')).toBe(true);
  });

  it('is asked only where its entity is set to a level: a plug, a bulb that does not dim', async () => {
    for (const entity of ['switch.plug', 'light.bulb']) {
      expect(band(await draw(compact(entity, { slider: true })))).toBeNull();
      document.body.replaceChildren();
    }
  });

  it('a group’s word reaches its tiles, and a tile may say otherwise', async () => {
    const card = await draw({
      type: 'custom:fluvy-tiles-card',
      columns: 1,
      slider: true,
      tiles: ['light.lamp', { entity: 'cover.blind', slider: false }],
    });
    const drawn = [...card.shadowRoot!.querySelectorAll('article.fv-tile')].map((tile) =>
      Boolean(tile.querySelector('fluvy-ruler[look="fill"]')),
    );
    expect(drawn).toEqual([true, false]);
  });

  it('keeps its height from its config: 88 with a name in two lines, 84 inside a room', async () => {
    const two = band(await draw(compact('light.lamp', { slider: true, name_lines: '2' }))) as
      (HTMLElement & { band: number }) | null;
    expect(two?.band).toBe(88);
  });
});

describe('rounds at its end (`quick_actions`)', () => {
  it('a kind’s own controls by one word: a blind’s open, stop and close; a valve’s too', async () => {
    expect(rounds(await draw(compact('cover.blind', { quick_actions: 'controls' })))).toEqual([
      'Open',
      'Stop',
      'Close',
    ]);
    document.body.replaceChildren();
    // open with no position to say more, it has nothing to open, as Home Assistant's own controls say
    expect(rounds(await draw(compact('valve.garden', { quick_actions: ['controls'] })))).toEqual([
      'Open (none)',
      'Stop',
      'Close',
    ]);
  });

  it('a set gives way whole: stop first, then all of it; one that only opens and closes has no stop', async () => {
    expect(rounds(await draw(compact('cover.blind', { quick_actions: 'controls' }), 266))).toEqual([
      'Open',
      'Close',
    ]);
    document.body.replaceChildren();
    expect(rounds(await draw(compact('cover.blind', { quick_actions: 'controls' }), 230))).toEqual(
      [],
    );
    document.body.replaceChildren();
    expect(rounds(await draw(compact('cover.curtain', { quick_actions: 'controls' })))).toEqual([
      'Open (none)',
      'Close',
    ]);
  });

  it('a player’s play or pause and its next, the next none while it is off; a robot’s start and its dock', async () => {
    expect(
      rounds(await draw(compact('media_player.speaker', { quick_actions: 'controls' }))),
    ).toEqual(['Pause', 'Next']);
    document.body.replaceChildren();
    expect(rounds(await draw(compact('media_player.tv', { quick_actions: 'controls' })))).toEqual([
      'Play',
      'Next (none)',
    ]);
    document.body.replaceChildren();
    expect(rounds(await draw(compact('vacuum.robot', { quick_actions: 'controls' })))).toEqual([
      'Start',
      'Return to dock (none)',
    ]);
  });

  it('a blind all the way open has nothing to open: its round keeps its place and takes no tap', async () => {
    const open = {
      ...STATES,
      'cover.blind': state('cover.blind', 'open', {
        ...STATES['cover.blind'].attributes,
        current_position: 100,
      }),
    };
    const card = await draw(
      compact('cover.blind', { quick_actions: 'controls' }),
      360,
      house(open),
    );
    expect(rounds(card)).toEqual(['Open (none)', 'Stop', 'Close']);
  });

  it('stand beside the name, all of a short one and 96 of a long one, as a row’s quick actions do', async () => {
    const named = (name: string) =>
      house({
        ...STATES,
        'cover.blind': state('cover.blind', 'open', {
          ...STATES['cover.blind'].attributes,
          friendly_name: name,
        }),
      });
    const at = async (name: string) => {
      const said = rounds(
        await draw(compact('cover.blind', { quick_actions: 'controls' }), 300, named(name)),
      );
      document.body.replaceChildren();
      return said;
    };
    expect(await at('Blind')).toEqual(['Open', 'Stop', 'Close']);
    expect(await at('Living room blind by the window')).toEqual(['Open', 'Close']);
  });

  it('are counted by the width and the name alone: a blind on its way keeps its stop whatever its line says', async () => {
    const moving = {
      ...STATES,
      'cover.blind': state('cover.blind', 'opening', { ...STATES['cover.blind'].attributes }),
    };
    for (const width of [266, 300]) {
      const still = rounds(
        await draw(compact('cover.blind', { quick_actions: 'controls' }), width),
      );
      document.body.replaceChildren();
      const going = rounds(
        await draw(compact('cover.blind', { quick_actions: 'controls' }), width, house(moving)),
      );
      document.body.replaceChildren();
      // the stop, and how many rounds stand: one with nothing to do now keeps its place
      expect(going.map((said) => said.replace(' (none)', ''))).toEqual(
        still.map((said) => said.replace(' (none)', '')),
      );
    }
  });

  it('an entity’s round runs what it stands for: a scene, a select’s next option; none is the tile’s', async () => {
    const calls: Call[] = [];
    const card = await draw(
      compact('light.lamp', { quick_actions: ['scene.reading', 'select.strip'] }),
      360,
      house(STATES, calls),
    );
    expect(rounds(card)).toEqual(['Reading', 'Strip scene']);
    const [scene, select] = article(card).querySelectorAll<HTMLElement>('.lt-bulbs .lt-bulb');
    scene!.click();
    select!.click();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(calls.map(({ domain, service }) => `${domain}.${service}`)).toEqual([
      'scene.turn_on',
      'select.select_next',
    ]);
  });

  it('a round’s entity is watched: a change of it draws the tile again', async () => {
    const card = await draw(compact('light.lamp', { quick_actions: ['light.bulb'] }));
    const lit = () =>
      article(card).querySelector('.lt-bulbs .lt-bulb')!.classList.contains('is-on');
    expect(lit()).toBe(true);
    card.hass = house({
      ...STATES,
      'light.bulb': state('light.bulb', 'off', STATES['light.bulb'].attributes),
    });
    await card.updateComplete;
    expect(lit()).toBe(false);
  });
});

describe('the editors offer them where they act', () => {
  const form = (
    editor: { getConfigForm(): LovelaceConfigForm; defaults: EditorDefaults },
    config: Record<string, unknown>,
  ): string[] => {
    const data = { type: 'custom:fluvy-tile-card', ...config } as LovelaceCardConfig;
    const shown = { ...editor.defaults(data, house()), ...data };
    return shownNames(visibleFields(editor.getConfigForm().schema, shown, house()));
  };

  it('the tile: its slider where a compact tile’s entity is set to a level and it has no rocker', () => {
    const shows = (config: Record<string, unknown>) => form(tileEditor, config).includes('slider');
    expect(shows({ entity: 'light.lamp', size: 'compact' })).toBe(true);
    expect(shows({ entity: 'cover.blind', size: 'compact' })).toBe(true);
    expect(shows({ entity: 'light.lamp' })).toBe(false);
    expect(shows({ entity: 'switch.plug', size: 'compact' })).toBe(false);
    expect(shows({ entity: 'light.lamp', size: 'compact', switch_style: 'rocker' })).toBe(false);
    const rounds = tileEditor.lists.find((list) => list.key === 'quick_actions')!;
    expect(rounds.when?.({ size: 'compact' }, house())).toBe(true);
    expect(rounds.when?.({ size: 'large' }, house())).toBe(false);
  });

  it('the tile’s rounds: its controls by their word, an entity by its id, each written as it is read', () => {
    const list = tileEditor.QUICK_ACTIONS;
    for (const entry of ['controls', 'scene.reading', { entity: 'scene.reading', name: 'Read' }])
      expect(entryOf(itemOf(entry, list)!, list)).toEqual(entry);
  });

  it('a group: its slider where a tile is set to a level; each tile’s slider and rounds, read and written as written', () => {
    expect(form(tilesEditor, { tiles: ['light.lamp'] }).includes('slider')).toBe(true);
    expect(form(tilesEditor, { tiles: ['switch.plug'] }).includes('slider')).toBe(false);
    const [list] = tilesEditor.lists;
    const fields = (item: Record<string, unknown>, card: Record<string, unknown> = {}) =>
      list!.schemaOf!(item, card, house()).map((field) => field.name);
    expect(fields({ entity: 'light.lamp' })).toEqual(
      expect.arrayContaining(['slider', 'quick_actions']),
    );
    expect(fields({ entity: 'switch.plug' })).not.toContain('slider');
    expect(fields({ entity: 'light.lamp' }, { size: 'large' })).not.toContain('quick_actions');
    for (const entry of [
      { entity: 'cover.blind', quick_actions: ['controls', 'scene.reading'] },
      {
        entity: 'cover.blind',
        slider: true,
        quick_actions: [{ entity: 'scene.reading', name: 'Read' }],
      },
    ])
      expect(entryOf(itemOf(entry, list!)!, list!)).toEqual(entry);
    // one entry without its list is read as a list of it
    expect(
      itemOf({ entity: 'cover.blind', quick_actions: 'controls' }, list!)?.['quick_actions'],
    ).toEqual([{ group: 'controls' }]);
  });

  it('a room’s tiles may be its sliders, never rounds: two a row inside a card hold none beside a name', () => {
    const [tiles] = roomEditor.lists;
    const fields = tiles!.schemaOf!({ entity: 'light.lamp' }, {}, house()).map(
      (field) => field.name,
    );
    expect(fields).toContain('slider');
    expect(fields).not.toContain('quick_actions');
    expect(form(roomEditor, { area: 'living', controls: 'tiles' }).includes('slider')).toBe(true);
  });

  it('the template card: its compact tile’s slider and rounds, as the tile’s', () => {
    expect(form(templateEditor, { entity: 'light.lamp' }).includes('slider')).toBe(true);
    expect(
      form(templateEditor, {
        entity: 'light.lamp',
        variant: 'large',
      }).includes('slider'),
    ).toBe(false);
    const rounds = templateEditor.lists.find((list) => list.key === 'quick_actions')!;
    expect(rounds.when?.({ variant: 'card' }, house())).toBe(true);
    expect(rounds.when?.({ variant: 'mini' }, house())).toBe(false);
  });
});
