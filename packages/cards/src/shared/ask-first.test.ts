// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { shownNames } from './fixtures/editor.js';
import { visibleFields } from './form.js';
import * as coverEditor from '../cover/cover-editor.js';
import * as lightEditor from '../light/light-editor.js';

/*
 * A Light card's and a Cover card's taps ask first where asked (#384, `confirm`, a tile's "Ask first"): the light's
 * switch, the cover's open and close, its presets and its favourites wait for Home Assistant's own dialog, nothing
 * moving before its yes; the cover's stop never asks, and neither card asks where it is not asked to.
 */

beforeAll(() => cardsDefined());

const STAMP = '2026-12-23T09:00:00+00:00';
const state = (id: string, value: string, attributes: Record<string, unknown>): HassEntity => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
  context: { id: '', parent_id: null, user_id: null },
});
/* cover: OPEN 1 · CLOSE 2 · SET_POSITION 4 · STOP 8 · OPEN_TILT 16 · CLOSE_TILT 32 · STOP_TILT 64 · SET_TILT 128 */
const STATES = {
  'light.desk': state('light.desk', 'off', {
    friendly_name: 'Desk lamp',
    supported_color_modes: ['brightness'],
  }),
  'cover.office': state('cover.office', 'open', {
    friendly_name: 'Office blind',
    device_class: 'blind',
    supported_features: 255,
    current_position: 65,
    current_tilt_position: 50,
  }),
};

/** The house with the calls it is sent kept, its sentence for a dialog that names an action. */
const calling = () => {
  const calls: unknown[][] = [];
  const hass = {
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' }, time_zone: 'UTC' },
    states: STATES,
    entities: {},
    devices: {},
    areas: {},
    themes: { darkMode: false },
    localize: (key: string, args?: { action?: string }) =>
      key === 'ui.panel.lovelace.cards.actions.action_confirmation'
        ? `Are you sure you want to run action "${args?.action}"?`
        : key,
    formatEntityState: (s: { state: string }) => s.state,
    callService: (...call: unknown[]) => (calls.push(call), Promise.resolve()),
  } as unknown as HomeAssistant;
  return { hass, calls };
};

type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
};

const draw = async (
  type: string,
  config: Record<string, unknown>,
  hass: HomeAssistant,
): Promise<ShadowRoot> => {
  const card = document.createElement(type) as CardElement;
  card.setConfig({ type: `custom:${type}`, ...config });
  card.hass = hass;
  card.width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card.shadowRoot!;
};

/**
 * Home Assistant's root as it answers a tap asked about first: the action from the element that asked, its yes
 * handed back from that element as `ll-custom`.
 */
let asked: { node: EventTarget; action: Record<string, unknown> }[] = [];
const ask = (event: Event): void =>
  void asked.push({
    node: event.composedPath()[0]!,
    action: (event as CustomEvent<{ config: { tap_action: Record<string, unknown> } }>).detail
      .config.tap_action,
  });
const yes = (question: (typeof asked)[number] | undefined): void =>
  void question?.node.dispatchEvent(
    new CustomEvent('ll-custom', { detail: question.action, bubbles: true, composed: true }),
  );
document.addEventListener('hass-action', ask);
afterEach(() => {
  asked = [];
  document.body.replaceChildren();
});

const all = (root: ParentNode, selector: string): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>(selector),
];
const action = (root: ParentNode, label: string): HTMLElement =>
  all(root, '.fv-action').find((button) => button.getAttribute('aria-label') === label)!;

describe('a Light card’s switch asks first where asked (#384)', () => {
  it('runs its toggle through Home Assistant’s dialog, nothing sent before', async () => {
    const { hass, calls } = calling();
    const root = await draw('fluvy-light-card', { entity: 'light.desk', confirm: true }, hass);
    root.querySelector<HTMLElement>('.fv-hit')!.click();
    expect(calls).toEqual([]);
    expect(asked.map(({ action }) => action)).toEqual([
      {
        action: 'perform-action',
        perform_action: 'light.turn_on',
        target: { entity_id: 'light.desk' },
        confirmation: true,
      },
    ]);
  });

  it('only applies a live drag once, after confirmation, even if HA repeats its event', async () => {
    const { hass, calls } = calling();
    const root = await draw(
      'fluvy-light-card',
      { entity: 'light.desk', confirm: true, live_update: true },
      hass,
    );
    const ruler = root.querySelector('fluvy-ruler')!;
    for (const type of ['fluvy-input', 'fluvy-change'])
      ruler.dispatchEvent(new CustomEvent(type, { detail: { value: 38 } }));
    expect(asked).toHaveLength(1);
    expect(calls).toEqual([]);
    yes(asked[0]);
    yes(asked[0]);
    expect(calls).toEqual([
      ['light', 'turn_on', { brightness_pct: 38 }, { entity_id: 'light.desk' }],
    ]);
  });

  it('switches at once where it is not asked to', async () => {
    const { hass, calls } = calling();
    const root = await draw('fluvy-light-card', { entity: 'light.desk' }, hass);
    root.querySelector<HTMLElement>('.fv-hit')!.click();
    expect(asked).toEqual([]);
    expect(calls).toEqual([['light', 'turn_on', {}, { entity_id: 'light.desk' }]]);
  });

  it('its editor offers "Ask first"', () => {
    expect(
      shownNames(visibleFields(lightEditor.getConfigForm().schema, { entity: 'light.desk' })),
    ).toContain('confirm');
  });
});

describe('a Cover card’s travel asks first where asked, its stop never (#384)', () => {
  const asking = {
    entity: 'cover.office',
    confirm: true,
    position_presets: [0, 100],
    favorites: [{ name: 'Shade', position: 30, tilt: 40 }],
  };

  it('open, close, a preset and a favourite wait for the yes, then run as they would have', async () => {
    const { hass, calls } = calling();
    const root = await draw('fluvy-cover-card', asking, hass);
    action(root, 'Close').click();
    action(root, 'Open').click();
    all(root, '.cv-presets .fv-chip')[0]!.click();
    all(root, '.fv-chip').at(-1)!.click();
    expect(calls).toEqual([]);
    expect(asked.map(({ action }) => action)).toEqual(
      ['Close', 'Open', 'Closed', 'Shade'].map((what) => ({
        action: 'fire-dom-event',
        confirmation: { text: `Are you sure you want to run action "Office blind: ${what}"?` },
      })),
    );
    for (const question of asked) yes(question);
    expect(calls.map(([domain, service, data]) => [domain, service, data])).toEqual([
      ['cover', 'close_cover', {}],
      ['cover', 'open_cover', {}],
      ['cover', 'set_cover_position', { position: 0 }],
      ['cover', 'set_cover_position', { position: 30 }],
      ['cover', 'set_cover_tilt_position', { tilt_position: 40 }],
    ]);
  });

  it('asks before dragging the blind, discarding a late yes if the card is gone', async () => {
    const { hass, calls } = calling();
    const root = await draw('fluvy-cover-card', asking, hass);
    const ruler = root.querySelector('fluvy-ruler')!;
    ruler.dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 40 } }));
    expect(asked).toHaveLength(1);
    root.host.remove();
    yes(asked[0]);
    expect(calls).toEqual([]);
  });

  it('its stop stops at once, asked or not', async () => {
    const { hass, calls } = calling();
    const root = await draw('fluvy-cover-card', asking, hass);
    action(root, 'Stop').click();
    expect(asked).toEqual([]);
    expect(calls.map(([domain, service]) => [domain, service])).toEqual([['cover', 'stop_cover']]);
  });

  it('moves at once where it is not asked to', async () => {
    const { hass, calls } = calling();
    const root = await draw('fluvy-cover-card', { ...asking, confirm: undefined }, hass);
    action(root, 'Close').click();
    expect(asked).toEqual([]);
    expect(calls.map(([domain, service]) => [domain, service])).toEqual([['cover', 'close_cover']]);
  });

  it('its editor offers "Ask first"', () => {
    expect(
      shownNames(visibleFields(coverEditor.getConfigForm().schema, { entity: 'cover.office' })),
    ).toContain('confirm');
  });
});
