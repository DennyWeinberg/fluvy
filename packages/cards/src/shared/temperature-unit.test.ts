// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { catalogue, cardsDefined } from '../index.js';
import type { Card } from './base.js';
import { cardForm, drawEditor, nextConfig, shownNames } from './fixtures/editor.js';
import { drawsTemperature, visibleFields } from './form.js';
import { automatic, editorDefaults } from './rows-editor.js';

/*
 * A card's own unit of temperatures (#316, the owner's addition): `temperature_unit: c | f` in the Appearance section of
 * every card that can draw one, shown only where it can act; the person's (unset) shown and never written.
 */

beforeAll(() => cardsDefined());
afterEach(() => document.body.replaceChildren());

const state = (entity_id: string, attributes: Record<string, unknown>): HassEntity => ({
  entity_id,
  state: '21.3',
  attributes,
  last_changed: '2026-12-08T10:00:00Z',
  last_updated: '2026-12-08T10:00:00Z',
});

const hass = {
  states: Object.fromEntries(
    [
      state('sensor.lounge', { device_class: 'temperature', unit_of_measurement: '°C' }),
      state('sensor.power', { device_class: 'power', unit_of_measurement: 'W' }),
      state('sensor.loft', { unit_of_measurement: '°F' }),
      state('sensor.kitchen_air', { device_class: 'temperature', unit_of_measurement: '°C' }),
    ].map((s) => [s.entity_id, s]),
  ),
  entities: {
    'sensor.kitchen_air': { entity_id: 'sensor.kitchen_air', area_id: 'kitchen' },
    'sensor.power': { entity_id: 'sensor.power', device_id: 'plug' },
  },
  devices: { plug: { id: 'plug' } },
  areas: {
    kitchen: { area_id: 'kitchen', name: 'Kitchen' },
    hall: { area_id: 'hall', name: 'Hall' },
  },
} as unknown as HomeAssistant;

const classOf = async (tag: string): Promise<typeof Card> =>
  (await catalogue()).find(([name]) => name === tag)![1] as unknown as typeof Card;
const editorOf = async (tag: string) => (await classOf(tag)).editor();

/** Whether the editor of `tag` shows the unit for `config`, in this house. */
const offers = async (tag: string, config: Record<string, unknown>): Promise<boolean> => {
  const form = (await editorOf(tag)).getConfigForm();
  return shownNames(
    visibleFields(form.schema, { type: `custom:${tag}`, ...config }, hass),
  ).includes('temperature_unit');
};

describe('a card’s own unit of temperatures in its editor (#316)', () => {
  it('can act where its config names a temperature: an entity, a list’s, or one of a room’s', () => {
    expect(drawsTemperature({ entity: 'sensor.lounge' }, hass)).toBe(true);
    expect(drawsTemperature({ entity: 'sensor.power' }, hass)).toBe(false);
    // a unit of degrees says it with no class; a thermostat, a water heater and a weather are always in degrees
    expect(drawsTemperature({ entities: [{ entity: 'sensor.loft' }] }, hass)).toBe(true);
    expect(drawsTemperature({ entity: 'climate.lounge' }, hass)).toBe(true);
    expect(drawsTemperature({ weather: 'weather.home' }, hass)).toBe(true);
    expect(drawsTemperature({ area: 'kitchen' }, hass)).toBe(true);
    expect(drawsTemperature({ area: 'hall' }, hass)).toBe(false);
    expect(drawsTemperature({ device: 'plug' }, hass)).toBe(false);
  });

  it('is offered in the Appearance section only where it can act', async () => {
    expect(await offers('fluvy-sensor-card', { entity: 'sensor.lounge' })).toBe(true);
    expect(await offers('fluvy-sensor-card', { entity: 'sensor.power' })).toBe(false);
    expect(await offers('fluvy-tile-card', { entity: 'sensor.lounge' })).toBe(true);
    expect(await offers('fluvy-gauge-card', { entity: 'sensor.power' })).toBe(false);
    expect(await offers('fluvy-room-card', { area: 'kitchen' })).toBe(true);
    expect(await offers('fluvy-weather-card', { entity: 'weather.home' })).toBe(true);
    expect(await offers('fluvy-clock-card', {})).toBe(false);
    expect(await offers('fluvy-clock-card', { weather: 'weather.home' })).toBe(true);
    // the house's thermostats and rooms are always in degrees
    expect(await offers('fluvy-thermostats-card', {})).toBe(true);
    expect(await offers('fluvy-rooms-card', {})).toBe(true);
    // a card that never draws one never offers it
    expect(await offers('fluvy-light-card', { entity: 'sensor.lounge' })).toBe(false);
    expect(await offers('fluvy-energy-flow-card', {})).toBe(false);
  });

  it('shows the person’s, writes nothing of it, and takes the key out as it is chosen again', async () => {
    const editor = await editorOf('fluvy-sensor-card');
    const form = editor.getConfigForm();
    const config = { type: 'custom:fluvy-sensor-card', entity: 'sensor.lounge' };
    expect(editorDefaults(form, editor.defaults)?.(config, hass)).toMatchObject({
      temperature_unit: 'person',
    });
    expect(automatic('temperature_unit', 'person')).toBe(true);
    expect(automatic('temperature_unit', 'f')).toBe(false);
    const element = await drawEditor(
      await (await classOf('fluvy-sensor-card')).getConfigElement(),
      config as LovelaceCardConfig,
    );
    element.hass = hass;
    await element.updateComplete;
    let next = nextConfig(element);
    cardForm(element).change('temperature_unit', 'f');
    expect(await next).toEqual({ ...config, temperature_unit: 'f' });
    element.setConfig({ ...config, temperature_unit: 'f' } as LovelaceCardConfig);
    await element.updateComplete;
    next = nextConfig(element);
    cardForm(element).change('temperature_unit', 'person');
    expect(await next).toEqual(config);
  });
});
