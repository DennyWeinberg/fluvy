// @vitest-environment happy-dom
import { resolveEntity, type HomeAssistant, type LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { cardForm, drawEditor, shownNames } from '../shared/fixtures/editor.js';
import { currentEntityFields } from '../shared/form.js';
import { FluvyThermostatCard, thermostatModel, type ThermostatHost } from './thermostat-card.js';
import { currentOf, type ReadingsAsk } from './readings.js';

/*
 * A thermostat's room read from another sensor (#306, `current_entity`): a stove's own reading is wrong and sometimes
 * missing, a sensor on the wall says what the room is. The model reads it, so the dial, the rows, the average and the
 * details agree; the thermostat's own is said while the sensor cannot be read.
 */

await cardsDefined();
afterEach(() => document.body.replaceChildren());

const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: '2026-12-08T09:00:00+00:00',
  last_updated: '2026-12-08T09:00:00+00:00',
});

const STATES = {
  'climate.stove': state('climate.stove', 'heat', {
    friendly_name: 'Stove',
    temperature: 21,
    current_temperature: 23.5,
    hvac_action: 'heating',
    hvac_modes: ['off', 'heat'],
    min_temp: 7,
    max_temp: 30,
    target_temp_step: 0.5,
  }),
  'climate.study': state('climate.study', 'heat', {
    friendly_name: 'Study',
    temperature: 20,
    current_temperature: 19,
    hvac_action: 'idle',
    hvac_modes: ['off', 'heat'],
  }),
  'sensor.lounge': state('sensor.lounge', '21.1', {
    friendly_name: 'Lounge temperature',
    unit_of_measurement: '°C',
    device_class: 'temperature',
  }),
  'sensor.porch': state('sensor.porch', '68', {
    friendly_name: 'Porch temperature',
    unit_of_measurement: '°F',
    device_class: 'temperature',
  }),
  'sensor.gone': state('sensor.gone', 'unavailable', {
    unit_of_measurement: '°C',
    device_class: 'temperature',
  }),
  'humidifier.nursery': state('humidifier.nursery', 'on', {
    friendly_name: 'Nursery',
    humidity: 50,
    current_humidity: 61,
  }),
  'sensor.nursery_humidity': state('sensor.nursery_humidity', '47', {
    unit_of_measurement: '%',
    device_class: 'humidity',
  }),
};

const house = (states: Record<string, unknown> = STATES): HomeAssistant =>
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
    callService: () => Promise.resolve(),
  }) as unknown as HomeAssistant;

const modelOf = (entity: string, ask?: ReadingsAsk, hass = house()) => {
  const host: ThermostatHost = {
    hass,
    rawHass: hass,
    state: (view) => view.state,
    ...(ask ? { ask } : {}),
  };
  return thermostatModel(host, resolveEntity(hass, entity));
};

type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

async function drawn(config: LovelaceCardConfig, hass = house()): Promise<CardElement> {
  const card = document.createElement(String(config.type).replace('custom:', '')) as CardElement;
  card.setConfig(config);
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

describe('a thermostat’s room from another sensor (#306)', () => {
  it('the model reads the sensor; the thermostat’s own where none is named or it cannot be read', () => {
    expect(modelOf('climate.stove').current).toBe(23.5);
    expect(modelOf('climate.stove', { current_entity: 'sensor.lounge' }).current).toBe(21.1);
    expect(modelOf('climate.stove', { current_entity: 'sensor.gone' }).current).toBe(23.5);
    expect(modelOf('climate.stove', { current_entity: 'sensor.nowhere' }).current).toBe(23.5);
    // a sensor in °F beside a thermostat in °C
    expect(modelOf('climate.stove', { current_entity: 'sensor.porch' }).current).toBe(20);
    // a humidifier's room humidity
    expect(
      modelOf('humidifier.nursery', { current_entity: 'sensor.nursery_humidity' }).current,
    ).toBe(47);
    // a sensor of the other kind says nothing: a humidity's 47 is no degrees, a temperature no humidity
    expect(modelOf('climate.stove', { current_entity: 'sensor.nursery_humidity' }).current).toBe(
      23.5,
    );
    expect(modelOf('humidifier.nursery', { current_entity: 'sensor.lounge' }).current).toBe(61);
    expect(currentOf(house(), { current_entity: 'sensor.lounge' }, '°C')).toEqual({
      value: 21.1,
      entity: 'sensor.lounge',
    });
  });

  it('the Thermostat card says the sensor’s, and draws again as it changes', async () => {
    const hass = house();
    const card = await drawn(
      {
        type: 'custom:fluvy-thermostat-card',
        entity: 'climate.stove',
        current_entity: 'sensor.lounge',
      },
      hass,
    );
    const dial = (): { current?: number } =>
      card.shadowRoot!.querySelector('fluvy-dial') as unknown as { current?: number };
    expect(dial().current).toBe(21.1);
    card.hass = {
      ...hass,
      states: {
        ...STATES,
        'sensor.lounge': state('sensor.lounge', '21.6', STATES['sensor.lounge'].attributes),
      },
    } as HomeAssistant;
    await card.updateComplete;
    expect(dial().current).toBe(21.6);
  });

  it('reads the sensor in the unit the card shows (#316), as its thermostat is', async () => {
    const card = await drawn({
      type: 'custom:fluvy-thermostat-card',
      entity: 'climate.stove',
      current_entity: 'sensor.lounge',
      temperature_unit: 'f',
    });
    // the view lands with its chunk
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
    const dial = card.shadowRoot!.querySelector('fluvy-dial') as unknown as {
      current?: number;
      value?: number;
    };
    // the lounge's 21.1 °C is 70 °F, beside the stove's 21 °C target at 70 °F
    expect([dial.current, dial.value]).toEqual([70, 70]);
    // a °F sensor beside a thermostat the card shows in °F stays as it is
    expect(
      currentOf(
        { ...house(), config: { unit_system: { temperature: '°F' } } } as HomeAssistant,
        { current_entity: 'sensor.porch' },
        '°F',
      )?.value,
    ).toBe(68);
  });

  it('the Thermostats card: each row’s figure and the average from its own sensor', async () => {
    const card = await drawn({
      type: 'custom:fluvy-thermostats-card',
      title: 'Heating',
      show_average: true,
      thermostats: [{ entity: 'climate.stove', current_entity: 'sensor.lounge' }, 'climate.study'],
    });
    const root = card.shadowRoot!;
    expect(
      [...root.querySelectorAll('.fv-row .fv-row__value')].map((value) =>
        value.textContent?.trim(),
      ),
    ).toEqual(['21.1°', '19°']);
    // (21.1 + 19) / 2
    expect(root.querySelector('.fv-card__sub')?.textContent).toContain('20.1°');
  });

  it('the editors offer the sensor, the Thermostats card’s for each thermostat', async () => {
    const element = await FluvyThermostatCard.getConfigElement();
    (element as HTMLElement & { hass: HomeAssistant }).hass = house();
    const editor = await drawEditor(element, {
      type: 'custom:fluvy-thermostat-card',
      entity: 'climate.stove',
    });
    expect(shownNames(cardForm(editor).schema)).toContain('current_entity');
    // the picker offers the room's own kind: temperatures to a climate, humidities to a humidifier
    const picker = (entity: string) =>
      currentEntityFields()
        .filter((field) => field.when?.({ entity }, house()) ?? true)
        .map(
          (field) => (field.selector as { entity: { device_class: string } }).entity.device_class,
        );
    expect(picker('climate.stove')).toEqual(['temperature']);
    expect(picker('water_heater.tank')).toEqual(['temperature']);
    expect(picker('humidifier.nursery')).toEqual(['humidity']);
  });
});
