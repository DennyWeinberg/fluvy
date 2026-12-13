// @vitest-environment happy-dom
import { resolveEntity, type HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { readSky } from '../clock/sky.js';
import { FluvyClockCard } from '../clock/clock-card.js';
import { FluvyHelloCard } from '../hello/hello-card.js';
import { cardForm, drawEditor, shownNames } from './fixtures/editor.js';
import { outside } from './weather.js';

/*
 * The temperature outside from a sensor (#325, `temperature_entity`): a boiler's outdoor probe in the weather's place
 * on the Weather card (its hero's figure and its compact head's, a tap on it opening the sensor), the Clock card's sky
 * and the greeting's weather; the forecast stays the weather's, and the weather's own figure is said while the sensor
 * cannot be read.
 */

await cardsDefined();
afterEach(() => document.body.replaceChildren());

const NOW = '2026-12-08T09:00:00.000Z';
const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: NOW,
  last_updated: NOW,
});

const STATES = {
  'weather.home': state('weather.home', 'cloudy', {
    friendly_name: 'Home',
    temperature: 9,
    temperature_unit: '°C',
    apparent_temperature: 7,
    wind_speed: 14,
  }),
  'sensor.boiler_outdoor': state('sensor.boiler_outdoor', '6.44', {
    friendly_name: 'Boiler outdoor temperature',
    unit_of_measurement: '°C',
    device_class: 'temperature',
  }),
  'sensor.gone': state('sensor.gone', 'unavailable', {
    unit_of_measurement: '°C',
    device_class: 'temperature',
  }),
};

const house = (states: Record<string, unknown> = STATES): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' } },
    states,
    // the probe is written at one decimal, as its registry says
    entities: {
      'sensor.boiler_outdoor': { entity_id: 'sensor.boiler_outdoor', display_precision: 1 },
    },
    devices: {},
    areas: {},
    user: { id: 'u', name: 'Amelia', is_admin: true },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => path,
    connection: {
      subscribeMessage: (callback: (message: unknown) => void) => {
        callback({ forecast: null });
        return Promise.resolve(() => undefined);
      },
    },
  }) as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

async function drawn(config: Record<string, unknown>, hass = house()): Promise<ShadowRoot> {
  const card = document.createElement(String(config['type']).replace('custom:', '')) as CardElement;
  card.setConfig({ _now: NOW, ...config });
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card.shadowRoot!;
}

const WEATHER = { type: 'custom:fluvy-weather-card', entity: 'weather.home' };

describe('the temperature outside from a sensor (#325)', () => {
  it('a sensor that can be read, else none', () => {
    const hass = house();
    expect(outside(resolveEntity(hass, 'sensor.boiler_outdoor'))?.number).toBe(6.44);
    expect(outside(resolveEntity(hass, 'sensor.gone'))).toBeUndefined();
    expect(outside(resolveEntity(hass, 'sensor.nowhere'))).toBeUndefined();
    expect(outside(undefined)).toBeUndefined();
  });

  it('the Weather card’s hero says the sensor’s figure, its precision and unit, and a tap opens it', async () => {
    const root = await drawn({ ...WEATHER, temperature_entity: 'sensor.boiler_outdoor' });
    const figure = root.querySelector<HTMLElement>('.fv-readout__value[role="button"]')!;
    expect(figure.textContent?.replace(/\s+/g, '')).toBe('6.4°C');
    expect(figure.getAttribute('aria-label')).toBe('Boiler outdoor temperature · 6.4 °C');
    const opened: unknown[] = [];
    root.host.addEventListener('hass-more-info', (event) =>
      opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId),
    );
    figure.click();
    expect(opened).toEqual(['sensor.boiler_outdoor']);
    // the context line stays the weather's
    expect(root.querySelector('.am-weather__hero > .fv-card__sub')?.textContent).toContain('7°');
  });

  it('the weather’s own while the sensor cannot be read, and with none named, as before', async () => {
    for (const config of [WEATHER, { ...WEATHER, temperature_entity: 'sensor.gone' }]) {
      const root = await drawn(config);
      expect(root.querySelector('.fv-readout__value[role="button"]')).toBeNull();
      expect(root.querySelector('.fv-readout__value')?.textContent?.replace(/\s+/g, '')).toBe(
        '9°C',
      );
      document.body.replaceChildren();
    }
  });

  it('the compact card’s head ends in the sensor’s figure, a button of its own', async () => {
    const root = await drawn({
      ...WEATHER,
      variant: 'compact',
      temperature_entity: 'sensor.boiler_outdoor',
    });
    const figure = root.querySelector<HTMLElement>('.am-weather__temp[role="button"]')!;
    expect(figure.textContent?.trim()).toBe('6.4°');
  });

  it('the Clock card’s sky and the greeting’s weather say it', async () => {
    const hass = house();
    const sky = readSky(
      hass,
      resolveEntity(hass, 'weather.home'),
      false,
      outside(resolveEntity(hass, 'sensor.boiler_outdoor')),
    );
    expect([sky.temperature, sky.unit, sky.feels]).toEqual([6.44, '°C', 7]);
    expect(readSky(hass, resolveEntity(hass, 'weather.home')).temperature).toBe(9);
    const hello = await drawn({
      type: 'custom:fluvy-hello-card',
      weather: 'weather.home',
      temperature_entity: 'sensor.boiler_outdoor',
    });
    expect(hello.querySelector('.hm-hello__condition')?.textContent?.trim()).toMatch(/^6°/);
    document.body.replaceChildren();
    const gone = await drawn({
      type: 'custom:fluvy-hello-card',
      weather: 'weather.home',
      temperature_entity: 'sensor.gone',
    });
    expect(gone.querySelector('.hm-hello__condition')?.textContent?.trim()).toMatch(/^9°/);
  });

  it('says the sensor in the unit the card shows (#316), a °F probe in a °C view and a °C one in a °F view', async () => {
    // a house in °F (its weather too) and its probe in °F, on a card that shows °C: 43.6 °F is 6.4 °C
    const fahrenheit = house({
      'weather.home': state('weather.home', 'cloudy', {
        friendly_name: 'Home',
        temperature: 48,
        temperature_unit: '°F',
      }),
      'sensor.probe': state('sensor.probe', '43.6', {
        friendly_name: 'Boiler outdoor temperature',
        unit_of_measurement: '°F',
        device_class: 'temperature',
      }),
    });
    const us = { ...fahrenheit, config: { unit_system: { temperature: '°F' } } } as HomeAssistant;
    const figure = async (config: Record<string, unknown>, hass: HomeAssistant) => {
      const root = await drawn(config, hass);
      // the view lands with its chunk
      await new Promise((resolve) => setTimeout(resolve, 0));
      await (root.host as CardElement).updateComplete;
      const text = root
        .querySelector('.fv-readout__value[role="button"]')
        ?.textContent?.replace(/\s+/g, '');
      document.body.replaceChildren();
      return text;
    };
    expect(
      await figure({ ...WEATHER, temperature_entity: 'sensor.probe', temperature_unit: 'c' }, us),
    ).toBe('6.4°C');
    // and the other way round: the house's °C probe, 6.44 °C, on a card that shows °F
    expect(
      await figure(
        { ...WEATHER, temperature_entity: 'sensor.boiler_outdoor', temperature_unit: 'f' },
        house(),
      ),
    ).toBe('43.6°F');
  });

  it('the editors offer it where the card shows a weather', async () => {
    for (const card of [FluvyClockCard, FluvyHelloCard]) {
      const element = await card.getConfigElement();
      const type = card === FluvyClockCard ? 'custom:fluvy-clock-card' : 'custom:fluvy-hello-card';
      const without = shownNames(cardForm(await drawEditor(element, { type })).schema);
      expect(without).not.toContain('temperature_entity');
      document.body.replaceChildren();
      const other = await card.getConfigElement();
      const shown = shownNames(
        cardForm(await drawEditor(other, { type, weather: 'weather.home' })).schema,
      );
      expect(shown).toContain('temperature_entity');
      document.body.replaceChildren();
    }
  });
});
