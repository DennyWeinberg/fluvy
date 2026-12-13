// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { cardForm, drawEditor, shownNames } from '../shared/fixtures/editor.js';
import { FluvyTileCard } from './tile-card.js';

/*
 * A tile's switch asks first (D#342): the person's `confirmation` on the tile's toggle was asked by its body's tap
 * alone, while its switch, its rocker and its circle where it is the switch flipped at once. Each now runs the tile's
 * own toggle; and `confirm: true` ("Ask first") makes whatever switches the tile ask, on a tile, a group's tile and a
 * room's, its details and its slider never.
 */

await cardsDefined();

const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: '2026-12-08T09:00:00+00:00',
  last_updated: '2026-12-08T09:00:00+00:00',
});

const STATES = {
  'switch.printer': state('switch.printer', 'on', { friendly_name: '3D printer' }),
  'switch.kettle': state('switch.kettle', 'off', { friendly_name: 'Kettle' }),
  'light.desk': state('light.desk', 'on', {
    friendly_name: 'Desk lamp',
    brightness: 128,
    supported_color_modes: ['brightness'],
  }),
  'cover.awning': state('cover.awning', 'closed', {
    friendly_name: 'Awning',
    supported_features: 15,
    current_position: 0,
  }),
  'lock.front': state('lock.front', 'locked', { friendly_name: 'Front door' }),
  'sensor.office': state('sensor.office', '21.5', {
    friendly_name: 'Office',
    unit_of_measurement: '°C',
    device_class: 'temperature',
  }),
};

/** The house with the calls it is sent kept. */
const calling = () => {
  const calls: unknown[][] = [];
  const hass = {
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    states: STATES,
    entities: {},
    devices: {},
    areas: { study: { area_id: 'study', name: 'Study', picture: null, icon: null } },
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

/** The card on the page, once a rocker it asks for has landed. */
async function drawn(config: LovelaceCardConfig, hass: HomeAssistant): Promise<HTMLElement[]> {
  const card = document.createElement(String(config.type).replace('custom:', '')) as CardElement;
  card.setConfig(config);
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  const waiting = (): boolean =>
    [...card.shadowRoot!.querySelectorAll('.fv-hit--rocker')].some((hit) => !hit.firstElementChild);
  for (let turn = 0; turn < 200 && waiting(); turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
    await card.updateComplete;
  }
  return [...card.shadowRoot!.querySelectorAll<HTMLElement>('.fv-tile')];
}

const TILE = 'custom:fluvy-tile-card';
const ASKS = { action: 'toggle', confirmation: { text: 'Switch the printer?' } };
const sw = (tile: HTMLElement): HTMLElement => tile.querySelector<HTMLElement>('.fv-hit')!;
const circle = (tile: HTMLElement): HTMLElement =>
  tile.querySelector<HTMLElement>('.fv-tile__head > .fv-ico, .fv-tile > .fv-ico')!;
const body = (tile: HTMLElement): HTMLElement => tile.querySelector<HTMLElement>('.fv-tile__tap')!;
const rocker = (tile: HTMLElement): HTMLElement =>
  tile.querySelector<HTMLElement>('.fv-hit--rocker > .fv-rocker')!.parentElement!;

/** What Home Assistant's dialog was handed, the action it runs at the yes. */
let asked: Array<Record<string, unknown>> = [];
const ask = (event: Event): void =>
  void asked.push(
    (event as CustomEvent<{ config: { tap_action: Record<string, unknown> } }>).detail.config
      .tap_action,
  );
beforeEach(() => {
  asked = [];
  document.addEventListener('hass-action', ask);
});
afterEach(() => {
  document.removeEventListener('hass-action', ask);
  document.body.replaceChildren();
});

describe('a tile’s switch asks as its toggle does (D#342)', () => {
  it('its switch, its circle as the switch and its rocker run the tap’s toggle, confirmation and all', async () => {
    const { hass, calls } = calling();
    const [large] = await drawn({ type: TILE, entity: 'switch.printer', tap_action: ASKS }, hass);
    sw(large!).querySelector<HTMLElement>('[role="switch"]')!.click();
    const [bare] = await drawn(
      { type: TILE, entity: 'switch.printer', tap_action: ASKS, show_switch: false },
      hass,
    );
    circle(bare!).click();
    const [plated] = await drawn(
      { type: TILE, entity: 'switch.printer', tap_action: ASKS, switch_style: 'rocker' },
      hass,
    );
    rocker(plated!).click();
    expect(calls).toEqual([]);
    expect(asked).toHaveLength(3);
    for (const action of asked)
      expect(action).toEqual({
        action: 'perform-action',
        perform_action: 'switch.turn_off',
        target: { entity_id: 'switch.printer' },
        confirmation: { text: 'Switch the printer?' },
      });
  });

  it('a circle’s own toggle that asks, where the tap opens the details', async () => {
    const { hass, calls } = calling();
    const [tile] = await drawn(
      { type: TILE, entity: 'switch.printer', icon_tap_action: ASKS },
      hass,
    );
    sw(tile!).querySelector<HTMLElement>('[role="switch"]')!.click();
    expect(calls).toEqual([]);
    expect(asked).toHaveLength(1);
  });

  it('unasked, a switch flips at once, as before', async () => {
    const { hass, calls } = calling();
    const [tile] = await drawn({ type: TILE, entity: 'switch.printer' }, hass);
    sw(tile!).querySelector<HTMLElement>('[role="switch"]')!.click();
    expect(asked).toEqual([]);
    expect(calls).toEqual([['switch', 'turn_off', {}, { entity_id: 'switch.printer' }]]);
  });
});

describe('Ask first (confirm, D#342)', () => {
  it('whatever switches the tile asks: its switch, its circle, a compact tile’s tap, a toggle on its hold', async () => {
    const { hass, calls } = calling();
    const [large] = await drawn({ type: TILE, entity: 'switch.printer', confirm: true }, hass);
    sw(large!).querySelector<HTMLElement>('[role="switch"]')!.click();
    const [bare] = await drawn(
      { type: TILE, entity: 'switch.printer', confirm: true, show_switch: false },
      hass,
    );
    circle(bare!).click();
    const [compact] = await drawn(
      { type: TILE, entity: 'switch.printer', confirm: true, size: 'compact' },
      hass,
    );
    body(compact!).click();
    const [held] = await drawn(
      {
        type: TILE,
        entity: 'switch.printer',
        confirm: true,
        size: 'compact',
        hold_action: { action: 'toggle' },
      },
      hass,
    );
    (body(held!) as HTMLElement & { fvHold?: () => void }).fvHold?.();
    expect(calls).toEqual([]);
    expect(asked.map((action) => action['confirmation'])).toEqual([true, true, true, true]);
  });

  it('a toggle’s own words stay its own; the details and a sensor never ask', async () => {
    const { hass } = calling();
    const [own] = await drawn(
      { type: TILE, entity: 'switch.printer', confirm: true, size: 'compact', tap_action: ASKS },
      hass,
    );
    body(own!).click();
    expect(asked[0]!['confirmation']).toEqual({ text: 'Switch the printer?' });
    const [large] = await drawn({ type: TILE, entity: 'switch.printer', confirm: true }, hass);
    body(large!).click();
    const [sensor] = await drawn({ type: TILE, entity: 'sensor.office', confirm: true }, hass);
    body(sensor!).click();
    // the details are Home Assistant's to open: no dialog asked for them
    expect(asked).toHaveLength(1);
  });

  it('a blind’s rocker asks before it travels', async () => {
    const { hass, calls } = calling();
    const [tile] = await drawn(
      { type: TILE, entity: 'cover.awning', confirm: true, switch_style: 'rocker' },
      hass,
    );
    rocker(tile!).click();
    expect(calls).toEqual([]);
    expect(asked).toEqual([
      {
        action: 'perform-action',
        perform_action: 'cover.open_cover',
        target: { entity_id: 'cover.awning' },
        confirmation: true,
      },
    ]);
  });

  it('a lock tile with confirm: false still asks before unlocking: Ask first only ever adds a question', async () => {
    // "Ask first" turned on and then off writes confirm: false, which leaves the lock's own question in place
    for (const confirm of [false, undefined]) {
      const { hass, calls } = calling();
      const [tile] = await drawn(
        {
          type: TILE,
          entity: 'lock.front',
          size: 'compact',
          ...(confirm === false ? { confirm } : {}),
        },
        hass,
      );
      body(tile!).click();
      expect(asked).toHaveLength(1);
      expect(calls).toEqual([]);
      asked = [];
      document.body.replaceChildren();
    }
    // a group's tile set off, under a group that asks, asks as its action says: a switch at once, a lock first
    const { hass, calls } = calling();
    const tiles = await drawn(
      {
        type: 'custom:fluvy-tiles-card',
        confirm: true,
        tiles: [
          { entity: 'switch.kettle', confirm: false },
          { entity: 'lock.front', confirm: false },
        ],
      },
      hass,
    );
    body(tiles[0]!).click();
    body(tiles[1]!).click();
    expect(asked).toHaveLength(1);
    expect(calls).toEqual([['switch', 'turn_on', {}, { entity_id: 'switch.kettle' }]]);
  });

  it('a blind’s rocker never asks for its stop', async () => {
    const { hass, calls } = calling();
    const moving = {
      ...hass,
      states: { ...STATES, 'cover.awning': { ...STATES['cover.awning'], state: 'opening' } },
    } as HomeAssistant;
    const [tile] = await drawn(
      { type: TILE, entity: 'cover.awning', confirm: true, switch_style: 'rocker' },
      moving,
    );
    rocker(tile!).click();
    expect(asked).toEqual([]);
    expect(calls).toEqual([['cover', 'stop_cover', {}, { entity_id: 'cover.awning' }]]);
  });

  it('a group’s tiles follow it, each tile’s own say first; a room’s tile asks for itself', async () => {
    const { hass, calls } = calling();
    const tiles = await drawn(
      {
        type: 'custom:fluvy-tiles-card',
        confirm: true,
        tiles: ['switch.printer', { entity: 'switch.kettle', confirm: false }],
      },
      hass,
    );
    body(tiles[0]!).click();
    body(tiles[1]!).click();
    expect(asked).toHaveLength(1);
    expect(calls).toEqual([['switch', 'turn_on', {}, { entity_id: 'switch.kettle' }]]);
    const room = await drawn(
      {
        type: 'custom:fluvy-room-card',
        area: 'study',
        controls: 'tiles',
        tiles: [{ entity: 'switch.printer', confirm: true }],
      },
      hass,
    );
    body(room.at(-1)!).click();
    expect(asked).toHaveLength(2);
  });

  it('the editor offers it where the entity switches', async () => {
    const shown = async (entity: string): Promise<string[]> => {
      const element = await FluvyTileCard.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = calling().hass;
      return shownNames(cardForm(await drawEditor(element, { type: TILE, entity })).schema);
    };
    expect(await shown('switch.printer')).toContain('confirm');
    document.body.replaceChildren();
    expect(await shown('sensor.office')).not.toContain('confirm');
    document.body.replaceChildren();
    // a lock asks before it unlocks by itself: a switch shown off would misstate it
    expect(await shown('lock.front')).not.toContain('confirm');
  });
});
