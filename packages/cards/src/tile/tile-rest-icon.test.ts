// @vitest-environment happy-dom
import {
  HOUSE_DEFAULTS,
  restIcon,
  setCardDefaults,
  type HomeAssistant,
  type LovelaceCardConfig,
} from '@fluvy/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { cardForm, drawEditor, shownNames } from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import * as sliderEditor from '../slider/slider-editor.js';
import * as templateEditor from '../template/template-editor.js';
import * as tilesEditor from '../tiles/tiles-editor.js';
import { FluvyTilesCard } from '../tiles/tiles-card.js';
import { FluvyTileCard } from './tile-card.js';
import * as tileEditor from './tile-editor.js';

// every family is fetched before the tests run, the template card and the Slider card among them
beforeAll(() => cardsDefined());
afterEach(() => {
  document.body.replaceChildren();
  setCardDefaults(HOUSE_DEFAULTS.cards);
});
afterAll(() => setCardDefaults(HOUSE_DEFAULTS.cards));

/*
 * #321: a tile's icon at rest — its switch off, its sensor clear — in the accent, as ever, or grey (`rest_icon:
 * neutral`), so only what is on is coloured: the tile's own, else its card's, else the house's (Settings › Appearance ›
 * Cards). On, in a band past a threshold and out of reach, the icon is as it was; the tile keeps its size.
 */

const STAMP = '2026-12-08T19:00:00+00:00';
const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes: { friendly_name: id.split('.')[1], ...attributes },
  last_changed: STAMP,
  last_updated: STAMP,
});
const STATES = {
  'switch.kettle': state('switch.kettle', 'off'),
  'switch.heater': state('switch.heater', 'on'),
  'binary_sensor.hall': state('binary_sensor.hall', 'off', { device_class: 'motion' }),
  'sensor.cellar': state('sensor.cellar', '81', {
    unit_of_measurement: '%',
    device_class: 'humidity',
  }),
  'switch.porch': state('switch.porch', 'unavailable'),
  'media_player.den': state('media_player.den', 'off', { volume_level: 0.3 }),
};
const hass = {
  language: 'en',
  locale: { language: 'en', number_format: 'language', time_format: '24' },
  config: { unit_system: { temperature: '°C' } },
  states: STATES,
  entities: {},
  devices: {},
  areas: {},
  user: { id: 'u', is_admin: true },
  localize: (key: string) => key,
  formatEntityState: (s: { state: string }) => s.state,
  hassUrl: (path: string) => path,
  callService: () => Promise.resolve(),
} as unknown as HomeAssistant;

/** Each tile's circle's tone, in the card's order. */
async function tones(config: Record<string, unknown>): Promise<string[]> {
  const type = String(config['type'] ?? 'custom:fluvy-tile-card');
  const card = document.createElement(type.replace('custom:', '')) as HTMLElement & {
    setConfig(config: LovelaceCardConfig): void;
    hass: HomeAssistant;
    updateComplete: Promise<boolean>;
  };
  card.setConfig({ type, ...config });
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  return [...card.shadowRoot!.querySelectorAll('.fv-tile .fv-ico')].map(
    (circle) =>
      [...circle.classList].find((name) => name.startsWith('fv-ico--'))?.slice(8) ?? 'none',
  );
}

describe('a tile’s icon at rest (#321)', () => {
  it('is the accent as ever, grey where asked; on, it keeps its tone', async () => {
    expect(await tones({ entity: 'switch.kettle' })).toEqual(['accent']);
    expect(await tones({ entity: 'switch.kettle', rest_icon: 'neutral' })).toEqual(['neutral']);
    expect(await tones({ entity: 'binary_sensor.hall', rest_icon: 'neutral' })).toEqual([
      'neutral',
    ]);
    expect(await tones({ entity: 'switch.heater', rest_icon: 'neutral' })).toEqual(['accent']);
    expect(await tones({ entity: 'switch.heater', rest_icon: 'neutral', tone: 'heat' })).toEqual([
      'heat',
    ]);
  });

  it('keeps a band’s colour and the dashed ring out of reach; quiet out of reach, it rests as asked', async () => {
    const band = { thresholds: [{ value: 70, tone: 'warning' }] };
    expect(await tones({ entity: 'sensor.cellar', rest_icon: 'neutral', ...band })).toEqual([
      'warning',
    ]);
    expect(await tones({ entity: 'switch.porch', rest_icon: 'neutral' })).toEqual(['off']);
    expect(
      await tones({ entity: 'switch.porch', rest_icon: 'neutral', unavailable: 'quiet' }),
    ).toEqual(['neutral']);
  });

  it('follows the house where the card says nothing, the card’s own before it', async () => {
    setCardDefaults({ ...HOUSE_DEFAULTS.cards, restIcon: 'neutral' });
    expect(restIcon()).toBe('neutral');
    expect(await tones({ entity: 'switch.kettle' })).toEqual(['neutral']);
    expect(await tones({ entity: 'switch.kettle', rest_icon: 'accent' })).toEqual(['accent']);
    // a word that is none of them is no word: the house's
    expect(await tones({ entity: 'switch.kettle', rest_icon: 'grey' })).toEqual(['neutral']);
  });

  it('a tile of a group’s says its own before its card’s', async () => {
    const tiles = {
      type: 'custom:fluvy-tiles-card',
      rest_icon: 'neutral',
      tiles: [
        'switch.kettle',
        { entity: 'binary_sensor.hall', rest_icon: 'accent' },
        'switch.heater',
      ],
    };
    expect(await tones(tiles)).toEqual(['neutral', 'accent', 'accent']);
  });

  it('the template card’s and the Slider card’s tile rest as asked; a template always lit never rests', async () => {
    const template = { type: 'custom:fluvy-template-card', entity: 'switch.kettle' };
    expect(await tones(template)).toEqual(['accent']);
    expect(await tones({ ...template, rest_icon: 'neutral' })).toEqual(['neutral']);
    expect(await tones({ ...template, rest_icon: 'neutral', active: 'always' })).toEqual([
      'accent',
    ]);
    const slider = {
      type: 'custom:fluvy-slider-card',
      entity: 'media_player.den',
      variant: 'tile',
    };
    expect(await tones(slider)).toEqual(['accent']);
    expect(await tones({ ...slider, rest_icon: 'neutral' })).toEqual(['neutral']);
  });

  it('keeps every tile’s size: its height is its config’s, whatever its icon', () => {
    for (const size of ['large', 'compact', 'mini'] as const) {
      const config = { type: 'custom:fluvy-tile-card', entity: 'switch.kettle', size };
      expect(FluvyTileCard.layoutHeight({ ...config, rest_icon: 'neutral' })).toBe(
        FluvyTileCard.layoutHeight(config),
      );
      const group = { type: 'custom:fluvy-tiles-card', tiles: ['switch.kettle'], size };
      expect(FluvyTilesCard.layoutHeight({ ...group, rest_icon: 'neutral' })).toBe(
        FluvyTilesCard.layoutHeight(group),
      );
    }
  });
});

describe('the editors offer a tile’s icon at rest (#321)', () => {
  it('in the Tile’s, the Tiles card’s and each of its tiles’, the house’s shown and never written', async () => {
    const editor = await FluvyTileCard.getConfigElement();
    (editor as HTMLElement & { hass: HomeAssistant }).hass = hass;
    const drawn = await drawEditor(editor, {
      type: 'custom:fluvy-tile-card',
      entity: 'switch.kettle',
    });
    expect(shownNames(cardForm(drawn).schema)).toContain('rest_icon');
    for (const keys of [tileEditor.keys, tilesEditor.keys, templateEditor.keys, sliderEditor.keys])
      expect(keys).toContain('rest_icon');
    setCardDefaults({ ...HOUSE_DEFAULTS.cards, restIcon: 'neutral' });
    expect(tileEditor.defaults({ type: 'custom:fluvy-tile-card' }, hass)).toMatchObject({
      rest_icon: 'neutral',
    });
    expect(tilesEditor.defaults({ type: 'custom:fluvy-tiles-card' }, hass)).toMatchObject({
      rest_icon: 'neutral',
    });
    const item = tilesEditor.lists.find(({ key }) => key === 'tiles')!;
    expect(item.keys).toContain('rest_icon');
    expect(shownNames(item.schemaOf!({ entity: 'switch.kettle' }, {}, hass))).toContain(
      'rest_icon',
    );
  });

  it('in the template card’s while it rests, and the Slider card’s as a tile alone', () => {
    const template = (data: Record<string, unknown>) =>
      shownNames(visibleFields(templateEditor.getConfigForm().schema, data, hass));
    expect(template({ entity: 'switch.kettle' })).toContain('rest_icon');
    expect(template({ entity: 'switch.kettle', active: 'always' })).not.toContain('rest_icon');
    const slider = (data: Record<string, unknown>) =>
      shownNames(visibleFields(sliderEditor.getConfigForm().schema, data, hass));
    expect(slider({ entity: 'media_player.den', variant: 'tile' })).toContain('rest_icon');
    expect(slider({ entity: 'media_player.den' })).not.toContain('rest_icon');
  });
});
